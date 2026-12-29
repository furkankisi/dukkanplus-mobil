/* eslint-disable */
/**
 * DükkanPlus — Sunucu Taraflı 2FA (OTP) Firebase Cloud Functions
 *
 * Kurulum (Firebase CLI ile):
 *   1) firebase init functions (JavaScript seç)
 *   2) functions klasöründe: npm install nodemailer
 *   3) Ortam değişkenlerini ayarla:
 *      firebase functions:secrets:set SMTP_USER
 *      firebase functions:secrets:set SMTP_PASS
 *      firebase functions:secrets:set OTP_PEPPER
 *   4) Bu dosyayı functions/index.js olarak kaydet ve dağıt:
 *      firebase deploy --only functions
 *   5) Çıkan requestOtp ve verifyOtp URL'lerini App.js içindeki OTP_BACKEND_CONFIG'e yapıştır.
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
const OTP_TTL_MS = 5 * 60 * 1000;          // Kod geçerlilik süresi: 5 dakika
const RESEND_COOLDOWN_MS = 60 * 1000;      // Tekrar gönderim bekleme süresi: 60 saniye
const MAX_VERIFY_ATTEMPTS = 5;             // Maksimum yanlış deneme hakkı
const MFA_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // Doğrulanmış oturum süresi: 12 saat

// Firebase ID Token doğrulama yardımcısı
async function verifyBearerToken(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new Error('Eksik yetkilendirme başlığı.');
  }
  const idToken = authHeader.slice(7).trim();
  return admin.auth().verifyIdToken(idToken, true);
}

// Kullanıcının belirtilen işletmenin sahibi veya aktif personeli olduğunu doğrular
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
    return { isOwner: false };
  }

  throw new Error('Bu işletme için OTP işlemi yapma yetkiniz yok.');
}

// OTP kodunu kriptografik olarak güvenli SHA-256 hash ile özetler (Firestore'a asla açık kod yazılmaz)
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
      const decoded = await verifyBearerToken(req);
      const uid = decoded.uid;
      const { shopId, purpose, target } = req.body || {};

      if (!['login', 'setup', 'disable'].includes(purpose)) {
        return res.status(400).json({ message: 'Geçersiz doğrulama amacı.' });
      }

      const membership = await assertShopMembership(uid, shopId);
      if ((purpose === 'setup' || purpose === 'disable') && !membership.isOwner) {
        return res.status(403).json({ message: '2FA ayarlarını yalnızca işletme sahibi değiştirebilir.' });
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

      // Rate-limit kontrolü (60 sn içinde tekrar gönderimi engelle)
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

      const smtpUser = String(SMTP_USER.value() || '').trim();
      const smtpPass = String(SMTP_PASS.value() || '').replace(/\s+/g, '');
      const otpPepper = String(OTP_PEPPER.value() || '').trim();

      if (!smtpUser || !smtpPass) {
        return res.status(500).json({ message: 'Sunucu SMTP ayarları eksik.' });
      }

      const challengeId = crypto.randomBytes(16).toString('hex');
      const plainOtp = generateSecureOtp();
      const otpHash = hashOtp(plainOtp, challengeId, otpPepper);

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

      // E-posta gönderimi (Gmail SMTP SSL - gizli boşluk ve satır sonu temizlenmiş)
      const transporter = nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        auth: {
          user: smtpUser,
          pass: smtpPass
        }
      });

      await transporter.sendMail({
        from: `"DükkanPlus Güvenlik" <${smtpUser}>`,
        to: resolvedEmail,
        subject: `DükkanPlus Doğrulama Kodunuz: ${plainOtp}`,
        text: `Merhaba,\n\nDükkanPlus hesabınız için tek kullanımlık 6 haneli doğrulama kodunuz: ${plainOtp}\n\nBu kod 5 dakika geçerlidir. İşlemi siz başlatmadıysanız bu e-postayı dikkate almayın.`
      });

      return res.status(200).json({
        challengeId,
        cooldownSeconds: Math.floor(RESEND_COOLDOWN_MS / 1000)
      });
    } catch (err) {
      console.error('requestOtp hatası:', err);
      return res.status(401).json({ message: err.message || 'Doğrulama kodu oluşturulamadı.' });
    }
  }
);

// ============================================================================
// 2. ENDPOINT: verifyOtp — Kodu Doğrular ve Mevcut Claim'leri Koruyarak MFA Atar
// ============================================================================
exports.verifyOtp = onRequest(
  { region: REGION, secrets: [OTP_PEPPER], cors: true },
  async (req, res) => {
    if (req.method !== 'POST') {
      return res.status(405).json({ message: 'Sadece POST isteği desteklenir.' });
    }

    try {
      const decoded = await verifyBearerToken(req);
      const uid = decoded.uid;
      const { challengeId, code, purpose, shopId } = req.body || {};

      if (!challengeId || !code || !/^\d{6}$/.test(String(code).trim())) {
        return res.status(400).json({ message: 'Geçerli 6 haneli doğrulama kodu girin.' });
      }

      await assertShopMembership(uid, shopId);

      const otpDocRef = db.doc(`shops/${shopId}/otp_requests/${uid}`);
      const otpSnap = await otpDocRef.get();

      if (!otpSnap.exists) {
        return res.status(400).json({ message: 'Aktif doğrulama kodu bulunamadı.' });
      }

      const data = otpSnap.data();
      const nowMs = Date.now();

      if (data.used) {
        return res.status(400).json({ message: 'Bu doğrulama kodu daha önce kullanılmış.' });
      }
      if (data.challengeId !== challengeId || data.purpose !== purpose || data.shopId !== shopId) {
        return res.status(400).json({ message: 'Doğrulama oturumu eşleşmiyor.' });
      }
      if (nowMs > data.expiresAtMs) {
        await otpDocRef.delete();
        return res.status(400).json({ message: 'Doğrulama kodunun süresi dolmuş.' });
      }
      if ((data.attempts || 0) >= MAX_VERIFY_ATTEMPTS) {
        await otpDocRef.delete();
        return res.status(429).json({ message: 'Maksimum deneme sınırı aşıldı. Yeni kod isteyin.' });
      }

      const otpPepper = String(OTP_PEPPER.value() || '').trim();
      const expectedHash = Buffer.from(data.otpHash, 'hex');
      const actualHash = Buffer.from(
        hashOtp(String(code).trim(), challengeId, otpPepper),
        'hex'
      );
      const isMatch =
        expectedHash.length === actualHash.length &&
        crypto.timingSafeEqual(expectedHash, actualHash);

      if (!isMatch) {
        await otpDocRef.update({ attempts: (data.attempts || 0) + 1 });
        return res.status(400).json({ message: 'Doğrulama kodu hatalı.' });
      }

      // Kodu tek kullanımlık olarak işaretle ve sil
      await otpDocRef.delete();

      // Mevcut custom claim'leri koruyarak sunucu tarafında süreli & oturuma bağlı MFA claim'i ata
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
      return res.status(401).json({ message: err.message || 'Doğrulama işlemi başarısız.' });
    }
  }
);