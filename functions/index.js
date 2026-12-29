/* eslint-disable */
/**
 * DükkanPlus — Sunucu Taraflı 2FA (OTP) ve Tam Hesap Silme Cloud Functions
 *
 * Dağıtım:
 *   firebase deploy --only functions,firestore:rules
 *
 * Gerekli Gizli Anahtarlar (Secrets):
 *   firebase functions:secrets:set SMTP_USER
 *   firebase functions:secrets:set SMTP_PASS
 *   firebase functions:secrets:set OTP_PEPPER
 */

const crypto = require('crypto');
const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');
const nodemailer = require('nodemailer');

admin.initializeApp();
const db = admin.firestore();

const SMTP_USER = defineSecret('SMTP_USER');
const SMTP_PASS = defineSecret('SMTP_PASS');
const OTP_PEPPER = defineSecret('OTP_PEPPER');

const REGION = 'europe-west1';
const OTP_TTL_MS = 5 * 60 * 1000;               // Kod geçerlilik süresi: 5 dakika
const RESEND_COOLDOWN_MS = 60 * 1000;           // Tekrar gönderim bekleme süresi: 60 saniye
const MAX_VERIFY_ATTEMPTS = 5;                  // Maksimum yanlış deneme hakkı
const MFA_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // Doğrulanmış oturum süresi: 12 saat

// Kötüye kullanım koruması (P1): 15 dakikalık pencere içinde e-posta ve IP sınırları
const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_OTP_PER_EMAIL_WINDOW = 6;
const MAX_OTP_PER_IP_WINDOW = 15;

// Firebase ID Token doğrulama yardımcısı
async function verifyBearerToken(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new Error('Eksik yetkilendirme başlığı.');
  }
  const idToken = authHeader.slice(7).trim();
  return admin.auth().verifyIdToken(idToken, true);
}

// İstemci IP adresini güvenli şekilde çıkarır ve hash'ler (açık IP saklamamak için)
function getClientIpHash(req, pepper) {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const rawIp = forwarded || req.ip || 'unknown';
  return crypto.createHmac('sha256', pepper).update(`ip:${rawIp}`).digest('hex').slice(0, 32);
}

// E-posta adresini rate-limit anahtarı için hash'ler
function getEmailHash(email, pepper) {
  return crypto
    .createHmac('sha256', pepper)
    .update(`email:${String(email).trim().toLowerCase()}`)
    .digest('hex')
    .slice(0, 32);
}

// Atomik rate-limit sayacı (IP ve E-posta bazlı genel kötüye kullanım koruması)
async function assertRateLimit(bucketId, maxRequests, windowMs, errorMessage) {
  const ref = db.doc(`_server_rate_limits/${bucketId}`);
  const nowMs = Date.now();

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      tx.set(ref, { count: 1, windowStartMs: nowMs, updatedAtMs: nowMs });
      return;
    }
    const data = snap.data() || {};
    const windowStart = Number(data.windowStartMs) || 0;
    const count = Number(data.count) || 0;

    if (nowMs - windowStart >= windowMs) {
      tx.set(ref, { count: 1, windowStartMs: nowMs, updatedAtMs: nowMs });
      return;
    }
    if (count >= maxRequests) {
      const waitMin = Math.max(1, Math.ceil((windowMs - (nowMs - windowStart)) / 60000));
      const err = new Error(`${errorMessage} (${waitMin} dk sonra tekrar deneyin.)`);
      err.statusCode = 429;
      throw err;
    }
    tx.update(ref, { count: count + 1, updatedAtMs: nowMs });
  });
}

// Kullanıcının belirtilen işletmenin sahibi veya AKTİF personeli olduğunu doğrular
async function assertShopMembership(uid, shopId) {
  if (!shopId || typeof shopId !== 'string') {
    throw new Error('Geçersiz işletme kimliği.');
  }
  if (uid === shopId) return { isOwner: true };

  const shopSnap = await db.doc(`shops/${shopId}`).get();
  if (shopSnap.exists && shopSnap.data().ownerUid === uid) {
    return { isOwner: true };
  }

  const staffSnap = await db.doc(`shops/${shopId}/staff/${uid}`).get();
  if (staffSnap.exists) {
    const staffData = staffSnap.data() || {};
    if (staffData.active === false || staffData.status === 'disabled') {
      throw new Error('Personel hesabınız pasifleştirildiği için işlem yapılamaz.');
    }
    return { isOwner: false };
  }

  throw new Error('Bu işletme için işlem yapma yetkiniz yok.');
}

// OTP kodunu kriptografik olarak güvenli SHA-256 HMAC ile özetler
function hashOtp(code, challengeId, pepper) {
  return crypto
    .createHmac('sha256', pepper)
    .update(`${challengeId}:${code}`)
    .digest('hex');
}

// 6 haneli kriptografik rastgele OTP üretir
function generateSecureOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

// Zorunlu OTP_PEPPER doğrulaması (boş veya çok kısa ise kesinlikle reddeder)
function requireOtpPepper() {
  const pepper = String(OTP_PEPPER.value() || '').trim();
  if (!pepper || pepper.length < 8) {
    const err = new Error('Sunucu OTP güvenlik anahtarı (OTP_PEPPER) eksik veya geçersiz.');
    err.statusCode = 500;
    throw err;
  }
  return pepper;
}

// ============================================================================
// 1. ENDPOINT: requestOtp — Sunucu Taraflı OTP Üretir ve E-Posta ile Gönderir
// ============================================================================
exports.requestOtp = onRequest(
  { region: REGION, secrets: [SMTP_USER, SMTP_PASS, OTP_PEPPER], cors: true },
  async (req, res) => {
    if (req.method !== 'POST') {
      return res.status(405).json({ message: 'Sadece POST isteği desteklenir.' });
    }

    try {
      const otpPepper = requireOtpPepper();
      const smtpUser = String(SMTP_USER.value() || '').trim();
      const smtpPass = String(SMTP_PASS.value() || '').replace(/\s+/g, '');
      if (!smtpUser || !smtpPass) {
        return res.status(500).json({ message: 'Sunucu SMTP ayarları eksik.' });
      }

      const decoded = await verifyBearerToken(req);
      const uid = decoded.uid;
      const { shopId, purpose, target } = req.body || {};

      if (!['login', 'setup', 'disable'].includes(purpose)) {
        return res.status(400).json({ message: 'Geçersiz doğrulama amacı.' });
      }

      const membership = await assertShopMembership(uid, shopId);
      if ((purpose === 'setup' || purpose === 'disable') && !membership.isOwner) {
        return res
          .status(403)
          .json({ message: '2FA ayarlarını yalnızca işletme sahibi değiştirebilir.' });
      }

      // Hedef e-postayı sunucu tarafından doğrula
      let resolvedEmail = (decoded.email || '').trim().toLowerCase();
      if (purpose === 'setup' && target && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target.trim())) {
        resolvedEmail = target.trim().toLowerCase();
      } else {
        const secSnap = await db.doc(`shops/${shopId}/security/config`).get();
        if (secSnap.exists && secSnap.data().twoFactorTarget) {
          resolvedEmail = String(secSnap.data().twoFactorTarget).trim().toLowerCase();
        }
      }

      if (!resolvedEmail) {
        return res.status(400).json({ message: 'Doğrulama için geçerli e-posta bulunamadı.' });
      }

      // P1: IP ve E-posta bazlı genel kötüye kullanım koruması
      const ipHash = getClientIpHash(req, otpPepper);
      const emailHash = getEmailHash(resolvedEmail, otpPepper);
      await assertRateLimit(
        `otp_ip_${ipHash}`,
        MAX_OTP_PER_IP_WINDOW,
        RATE_WINDOW_MS,
        'Çok fazla doğrulama isteği gönderildi.'
      );
      await assertRateLimit(
        `otp_email_${emailHash}`,
        MAX_OTP_PER_EMAIL_WINDOW,
        RATE_WINDOW_MS,
        'Bu e-posta adresine çok fazla kod gönderildi.'
      );

      // UID bazlı 60 sn tekrar gönderim kontrolü
      const otpDocRef = db.doc(`shops/${shopId}/otp_requests/${uid}`);
      const existingSnap = await otpDocRef.get();
      const nowMs = Date.now();

      if (existingSnap.exists) {
        const prev = existingSnap.data();
        const elapsed = nowMs - (prev.createdAtMs || 0);
        if (elapsed < RESEND_COOLDOWN_MS) {
          const waitSec = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
          return res.status(429).json({
            message: `Yeni kod istemeden önce ${waitSec} saniye bekleyin.`,
            cooldownSeconds: waitSec
          });
        }
      }

      const challengeId = crypto.randomBytes(16).toString('hex');
      const plainOtp = generateSecureOtp();
      const otpHash = hashOtp(plainOtp, challengeId, otpPepper);

      // P0: Önce e-postayı gönder; SMTP başarısız olursa Firestore'a yazma (kullanıcı 60 sn kilitlenmez)
      const transporter = nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        auth: {
          user: smtpUser,
          pass: smtpPass
        }
      });

      // P0: Doğrulama kodu konu başlığında (subject) yer almaz (bildirim önizlemesinde sızmaz)
      await transporter.sendMail({
        from: `"DükkanPlus Güvenlik" <${smtpUser}>`,
        to: resolvedEmail,
        subject: 'DükkanPlus Güvenlik Doğrulama Kodunuz',
        text: `Merhaba,\n\nDükkanPlus hesabınız için tek kullanımlık 6 haneli doğrulama kodunuz:\n\n${plainOtp}\n\nBu kod 5 dakika geçerlidir. İşlemi siz başlatmadıysanız bu e-postayı dikkate almayın.`
      });

      // E-posta başarıyla gönderildikten sonra hash'li OTP kaydını Firestore'a yaz
      await otpDocRef.set({
        challengeId,
        uid,
        shopId,
        purpose,
        target: resolvedEmail,
        otpHash,
        attempts: 0,
        used: false,
        createdAtMs: nowMs,
        expiresAtMs: nowMs + OTP_TTL_MS
      });

      return res.status(200).json({
        challengeId,
        cooldownSeconds: Math.floor(RESEND_COOLDOWN_MS / 1000)
      });
    } catch (err) {
      console.error('requestOtp hatası:', err);
      const status = err.statusCode || 401;
      return res.status(status).json({ message: err.message || 'Doğrulama kodu oluşturulamadı.' });
    }
  }
);

// ============================================================================
// 2. ENDPOINT: verifyOtp — Atomik Transaction ile Kodu Doğrular ve MFA Atar
// ============================================================================
exports.verifyOtp = onRequest(
  { region: REGION, secrets: [OTP_PEPPER], cors: true },
  async (req, res) => {
    if (req.method !== 'POST') {
      return res.status(405).json({ message: 'Sadece POST isteği desteklenir.' });
    }

    try {
      const otpPepper = requireOtpPepper();
      const decoded = await verifyBearerToken(req);
      const uid = decoded.uid;
      const { challengeId, code, purpose, shopId } = req.body || {};

      if (!challengeId || !code || !/^\d{6}$/.test(String(code).trim())) {
        return res.status(400).json({ message: 'Geçerli 6 haneli doğrulama kodu girin.' });
      }

      await assertShopMembership(uid, shopId);

      const otpDocRef = db.doc(`shops/${shopId}/otp_requests/${uid}`);
      const nowMs = Date.now();

      // P0: Deneme sayısı artırımı ve tek kullanımlık silme işlemi atomik transaction içinde yapılır
      const txResult = await db.runTransaction(async (tx) => {
        const otpSnap = await tx.get(otpDocRef);
        if (!otpSnap.exists) {
          return { ok: false, status: 400, message: 'Aktif doğrulama kodu bulunamadı.' };
        }

        const data = otpSnap.data();
        if (data.used) {
          return { ok: false, status: 400, message: 'Bu doğrulama kodu daha önce kullanılmış.' };
        }
        if (data.challengeId !== challengeId || data.purpose !== purpose || data.shopId !== shopId) {
          return { ok: false, status: 400, message: 'Doğrulama oturumu eşleşmiyor.' };
        }
        if (nowMs > data.expiresAtMs) {
          tx.delete(otpDocRef);
          return { ok: false, status: 400, message: 'Doğrulama kodunun süresi dolmuş.' };
        }

        const currentAttempts = Number(data.attempts) || 0;
        if (currentAttempts >= MAX_VERIFY_ATTEMPTS) {
          tx.delete(otpDocRef);
          return {
            ok: false,
            status: 429,
            message: 'Maksimum deneme sınırı aşıldı. Yeni kod isteyin.'
          };
        }

        const expectedHash = Buffer.from(data.otpHash, 'hex');
        const actualHash = Buffer.from(
          hashOtp(String(code).trim(), challengeId, otpPepper),
          'hex'
        );
        const isMatch =
          expectedHash.length === actualHash.length &&
          crypto.timingSafeEqual(expectedHash, actualHash);

        if (!isMatch) {
          const nextAttempts = currentAttempts + 1;
          if (nextAttempts >= MAX_VERIFY_ATTEMPTS) {
            tx.delete(otpDocRef);
            return {
              ok: false,
              status: 429,
              message: 'Maksimum deneme sınırı aşıldı. Yeni kod isteyin.'
            };
          }
          tx.update(otpDocRef, { attempts: nextAttempts });
          return { ok: false, status: 400, message: 'Doğrulama kodu hatalı.' };
        }

        // Eşleşme başarılı: Kodu atomik olarak sil (tekrar kullanılamaz)
        tx.delete(otpDocRef);
        return { ok: true };
      });

      if (!txResult.ok) {
        return res.status(txResult.status).json({ message: txResult.message });
      }

      // Mevcut custom claim'leri koruyarak süreli & oturuma bağlı MFA claim'i ata
      const userRecord = await admin.auth().getUser(uid);
      const existingClaims = userRecord.customClaims || {};

      await admin.auth().setCustomUserClaims(uid, {
        ...existingClaims,
        mfaVerifiedUntil: nowMs + MFA_SESSION_TTL_MS,
        mfaAuthTime: decoded.auth_time
      });

      return res.status(200).json({
        verified: true,
        mfaVerifiedUntil: nowMs + MFA_SESSION_TTL_MS
      });
    } catch (err) {
      console.error('verifyOtp hatası:', err);
      const status = err.statusCode || 401;
      return res.status(status).json({ message: err.message || 'Doğrulama işlemi başarısız.' });
    }
  }
);

// ============================================================================
// 3. ENDPOINT: deleteAccount — Sunucu Taraflı Tam İşletme & Hesap Silme (P0)
// ============================================================================
exports.deleteAccount = onRequest({ region: REGION, cors: true }, async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Sadece POST isteği desteklenir.' });
  }

  try {
    const decoded = await verifyBearerToken(req);
    const uid = decoded.uid;

    // Yakın zamanda yeniden kimlik doğrulaması yapıldığını doğrula (son 10 dk)
    const authTimeMs = (Number(decoded.auth_time) || 0) * 1000;
    if (!authTimeMs || Date.now() - authTimeMs > 10 * 60 * 1000) {
      return res.status(403).json({
        message: 'Güvenlik nedeniyle şifrenizi tekrar doğrulamanız gerekiyor.'
      });
    }

    const userMapRef = db.doc(`users/${uid}`);
    const userMapSnap = await userMapRef.get();
    const shopId = (userMapSnap.exists && userMapSnap.data().shopId) || uid;

    const shopRef = db.doc(`shops/${shopId}`);
    const shopSnap = await shopRef.get();
    const isOwner =
      uid === shopId || (shopSnap.exists && shopSnap.data().ownerUid === uid);

    if (isOwner) {
      // 1) İşletmeye ait bekleyen tüm personel davetlerini sil (staff_invites)
      const invitesSnap = await db
        .collection('staff_invites')
        .where('shopId', '==', shopId)
        .get();
      if (!invitesSnap.empty) {
        const batch = db.batch();
        invitesSnap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }

      // 2) İşletmenin personellerine ait users/{staffUid} eşleşmelerini temizle
      const staffSnap = await db.collection(`shops/${shopId}/staff`).get();
      if (!staffSnap.empty) {
        const batch = db.batch();
        staffSnap.docs.forEach((d) => {
          batch.delete(db.doc(`users/${d.id}`));
        });
        await batch.commit();
      }

      // 3) İşletme belgesini ve TÜM alt koleksiyonlarını (appointments, customers,
      // transactions, services, staff, logs, security, otp_requests) özyinelemeli sil
      await db.recursiveDelete(shopRef);
    } else {
      // Personel kendi hesabını siliyorsa sadece kendi personel kaydını ve users/{uid} belgesini sil
      await db.doc(`shops/${shopId}/staff/${uid}`).delete().catch(() => {});
      await db.doc(`shops/${shopId}/otp_requests/${uid}`).delete().catch(() => {});
    }

    // Kullanıcının kendi users/{uid} eşleşmesini sil
    await userMapRef.delete().catch(() => {});

    // Son adım: Firebase Authentication hesabını sunucu tarafından kalıcı sil
    await admin.auth().deleteUser(uid);

    return res.status(200).json({ deleted: true });
  } catch (err) {
    console.error('deleteAccount hatası:', err);
    return res
      .status(err.statusCode || 500)
      .json({ message: err.message || 'Hesap silme işlemi tamamlanamadı.' });
  }
});