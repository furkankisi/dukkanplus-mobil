import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  Switch,
  Animated,
  Easing,
  Linking,
  StatusBar,
  Image,
  Dimensions
} from 'react-native';
import { BlurView } from 'expo-blur';
import * as ImagePicker from 'expo-image-picker';
import * as SplashScreen from 'expo-splash-screen';
import { useVideoPlayer, VideoView } from 'expo-video';
import {
  Sparkles,
  Users,
  Wallet,
  Plus,
  MessageCircle,
  BookOpen,
  Trash2,
  CheckCircle2,
  Phone,
  LogOut,
  ShieldCheck,
  Calendar,
  TrendingUp,
  TrendingDown,
  ChevronLeft,
  ChevronRight,
  Send,
  X,
  HandCoins,
  Menu,
  Settings,
  UsersRound,
  UserPlus,
  Building2,
  Image as ImageIcon,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Store,
  User,
  KeyRound,
  FileSpreadsheet,
  ClipboardList,
  Scissors,
  AlertTriangle,
  Palette,
  CreditCard,
  Share2,
  Edit3,
  Undo2,
  Clock
} from 'lucide-react-native';
import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  getReactNativePersistence,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  deleteUser,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';

// Native açılış ekranını video hazır olana kadar tutar (kırpılmayı önler)
SplashScreen.preventAutoHideAsync().catch(() => {});

// Açılış videosu (proje içindeki assets/splash.mp4 dosyası)
const SPLASH_VIDEO = require('./assets/splash.mp4');
const SPLASH_BG = '#CFD5DC';

// Opsiyonel Expo/Storage paketlerini güvenli yükleme
let AsyncStorage = null;
try {
  AsyncStorage = require('@react-native-async-storage/async-storage').default;
} catch (_) {
  AsyncStorage = null;
}

let FileSystem = null;
let Sharing = null;
try {
  try {
    FileSystem = require('expo-file-system/legacy');
  } catch (_) {
    FileSystem = require('expo-file-system');
  }
  Sharing = require('expo-sharing');
} catch (_) {
  FileSystem = null;
  Sharing = null;
}

// ============================================================================
// FIREBASE BULUT VERİTABANI YAPILANDIRMASI (dukkanplus-5fde2)
// ============================================================================
const MY_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCigdjbfwFRQEF9osVofkHtg3K7GvvPNCg',
  authDomain: 'dukkanplus-5fde2.firebaseapp.com',
  projectId: 'dukkanplus-5fde2',
  storageBucket: 'dukkanplus-5fde2.firebasestorage.app',
  messagingSenderId: '662050361298',
  appId: '1:662050361298:web:5c33912baed081b825420b',
  measurementId: 'G-QFGRKQYH7Y'
};

const firebaseApp = MY_FIREBASE_CONFIG.apiKey
  ? getApps().length === 0
    ? initializeApp(MY_FIREBASE_CONFIG)
    : getApps()[0]
  : null;
const db = firebaseApp ? getFirestore(firebaseApp) : null;

// Firebase Authentication (React Native kalıcı oturum ile güvenli kimlik doğrulama)
let auth = null;
if (firebaseApp) {
  try {
    auth = AsyncStorage
      ? initializeAuth(firebaseApp, {
          persistence: getReactNativePersistence(AsyncStorage)
        })
      : getAuth(firebaseApp);
  } catch (_) {
    auth = getAuth(firebaseApp);
  }
}

// ============================================================================
// SUNUCU TARAFLI OTP DOĞRULAMA YAPILANDIRMASI (Cloud Functions / Backend API)
// Kod üretimi, süre sınırı, tekrar gönderim limiti ve deneme limiti sunucuda tutulur.
// ============================================================================
const OTP_BACKEND_CONFIG = {
  requestOtpUrl: 'https://europe-west1-dukkanplus-5fde2.cloudfunctions.net/requestOtp', // Örn: 'https://europe-west1-dukkanplus-5fde2.cloudfunctions.net/requestOtp'
  verifyOtpUrl: 'https://europe-west1-dukkanplus-5fde2.cloudfunctions.net/verifyOtp'   // Örn: 'https://europe-west1-dukkanplus-5fde2.cloudfunctions.net/verifyOtp'
};

const isOtpBackendConfigured = () =>
  Boolean(OTP_BACKEND_CONFIG.requestOtpUrl && OTP_BACKEND_CONFIG.verifyOtpUrl);

// Cihazda yalnızca hassas olmayan arayüz tercihi (tema) tutulur; müşteri/kasa verisi diske düz JSON yazılmaz
const STORAGE_KEYS = {
  THEME: 'dukkanplus_theme_v1'
};

// Profil objesinden hassas şifre alanlarını temizler (Firestore'a asla şifre yazılmaz)
const sanitizeProfile = (profile) => {
  if (!profile || typeof profile !== 'object') return {};
  const { password, ...safeFields } = profile;
  return safeFields;
};

// Uygulama Tema Paletleri (Ayarlar'dan değiştirilebilir)
const THEME_PALETTES = {
  emerald: {
    key: 'emerald',
    name: 'Zümrüt Yeşili',
    primary: '#059669',
    primaryDark: '#065f46',
    dark: '#0f172a',
    accent: '#34d399',
    softBg: '#ecfdf5',
    chipBg: '#d1fae5',
    border: '#a7f3d0'
  },
  ocean: {
    key: 'ocean',
    name: 'Okyanus Mavisi',
    primary: '#2563eb',
    primaryDark: '#1e40af',
    dark: '#0f172a',
    accent: '#60a5fa',
    softBg: '#eff6ff',
    chipBg: '#dbeafe',
    border: '#bfdbfe'
  },
  royal: {
    key: 'royal',
    name: 'Gece Moru',
    primary: '#7c3aed',
    primaryDark: '#5b21b6',
    dark: '#1e1b4b',
    accent: '#c084fc',
    softBg: '#f5f3ff',
    chipBg: '#ede9fe',
    border: '#ddd6fe'
  },
  amber: {
    key: 'amber',
    name: 'Kehribar Altın',
    primary: '#d97706',
    primaryDark: '#92400e',
    dark: '#1c1917',
    accent: '#fbbf24',
    softBg: '#fffbeb',
    chipBg: '#fef3c7',
    border: '#fde68a'
  },
  crimson: {
    key: 'crimson',
    name: 'Koyu Yakut',
    primary: '#e11d48',
    primaryDark: '#9f1239',
    dark: '#18181b',
    accent: '#fb7185',
    softBg: '#fff1f2',
    chipBg: '#ffe4e6',
    border: '#fecdd3'
  }
};

const MONTHS_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık'
];
const DAYS_SHORT_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const DAILY_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '13:00',
  '13:30',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
  '17:00',
  '17:30',
  '18:00',
  '19:00'
];

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('screen');
const DOCK_WIDTH = SCREEN_WIDTH - 28;
const TAB_WIDTH = (DOCK_WIDTH - 10) / 5;

// ============================================================================
// VİDEO AÇILIŞ EKRANI BİLEŞENİ (MP4 SPLASH)
// ============================================================================
function VideoSplashOverlay({ onFinish }) {
  const opacityAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const finishedRef = useRef(false);

  const finishSplash = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;

    Animated.parallel([
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 420,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true
      }),
      Animated.timing(scaleAnim, {
        toValue: 1.05,
        duration: 420,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true
      })
    ]).start(() => {
      if (onFinish) onFinish();
    });
  };

  const player = useVideoPlayer(SPLASH_VIDEO, (p) => {
    p.loop = false;
    p.muted = true;
    p.play();
  });

  useEffect(() => {
    const hideTimer = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => {});
    }, 80);

    const endSub = player.addListener('playToEnd', () => {
      finishSplash();
    });

    const statusSub = player.addListener('statusChange', (event) => {
      const st = event?.status;
      if (st === 'readyToPlay') {
        try {
          player.play();
        } catch (_) {}
      } else if (st === 'error') {
        finishSplash();
      }
    });

    const safetyTimer = setTimeout(() => {
      finishSplash();
    }, 5500);

    return () => {
      clearTimeout(hideTimer);
      clearTimeout(safetyTimer);
      endSub.remove();
      statusSub.remove();
    };
  }, [player]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFillObject,
        {
          width: SCREEN_WIDTH,
          height: SCREEN_HEIGHT,
          backgroundColor: SPLASH_BG,
          zIndex: 9999,
          elevation: 9999,
          opacity: opacityAnim,
          transform: [{ scale: scaleAnim }]
        }
      ]}
    >
      <StatusBar barStyle="dark-content" backgroundColor={SPLASH_BG} />
      <VideoView
        player={player}
        style={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT, flex: 1 }}
        contentFit="cover"
        nativeControls={false}
        allowsFullscreen={false}
        allowsPictureInPicture={false}
      />
    </Animated.View>
  );
}

// ============================================================================
// YARDIMCI FONKSİYONLAR
// ============================================================================
const formatIso = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
};

const formatIsoToTr = (iso) => {
  if (!iso || typeof iso !== 'string') return '';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const y = Number(parts[0]);
  const m = Number(parts[1]) - 1;
  const d = Number(parts[2]);
  if (Number.isNaN(y) || Number.isNaN(m) || Number.isNaN(d)) return iso;
  return d + ' ' + (MONTHS_TR[m] || '') + ' ' + y;
};

// Hitaplarda soyadını hariç tutup sadece ismi alır (örn: "Ahmet Yılmaz" -> "Ahmet")
const getFirstNameOnly = (fullName) => {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] || '';
  return parts.slice(0, -1).join(' ');
};

const HOURS_24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES_STEP = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));
const WHEEL_ITEM_H = 40;

// Apple Tarzı Kaydırmalı Saat & Dakika Tekerleği (iOS Wheel Picker)
function AppleTimeWheelPicker({ value, onChange, accentColor }) {
  const [hhRaw, mmRaw] = (value || '12:00').split(':');
  const selectedHour = HOURS_24.includes(hhRaw) ? hhRaw : '12';
  const nearestMin = MINUTES_STEP.reduce((prev, curr) =>
    Math.abs(Number(curr) - Number(mmRaw || 0)) < Math.abs(Number(prev) - Number(mmRaw || 0))
      ? curr
      : prev
  );

  const hourScrollRef = useRef(null);
  const minScrollRef = useRef(null);

  useEffect(() => {
    const hIdx = Math.max(0, HOURS_24.indexOf(selectedHour));
    const mIdx = Math.max(0, MINUTES_STEP.indexOf(nearestMin));
    const t = setTimeout(() => {
      hourScrollRef.current?.scrollTo({ y: hIdx * WHEEL_ITEM_H, animated: false });
      minScrollRef.current?.scrollTo({ y: mIdx * WHEEL_ITEM_H, animated: false });
    }, 60);
    return () => clearTimeout(t);
  }, []);

  const handleHourEnd = (e) => {
    const y = e.nativeEvent.contentOffset.y;
    const idx = Math.max(0, Math.min(HOURS_24.length - 1, Math.round(y / WHEEL_ITEM_H)));
    onChange(HOURS_24[idx] + ':' + nearestMin);
  };

  const handleMinEnd = (e) => {
    const y = e.nativeEvent.contentOffset.y;
    const idx = Math.max(0, Math.min(MINUTES_STEP.length - 1, Math.round(y / WHEEL_ITEM_H)));
    onChange(selectedHour + ':' + MINUTES_STEP[idx]);
  };

  return (
    <View style={styles.appleWheelBox}>
      <View
        pointerEvents="none"
        style={[
          styles.appleWheelHighlight,
          { borderColor: accentColor || '#059669' }
        ]}
      />
      <ScrollView
        ref={hourScrollRef}
        style={styles.appleWheelCol}
        showsVerticalScrollIndicator={false}
        snapToInterval={WHEEL_ITEM_H}
        decelerationRate="fast"
        nestedScrollEnabled
        onMomentumScrollEnd={handleHourEnd}
        onScrollEndDrag={handleHourEnd}
        contentContainerStyle={{ paddingVertical: WHEEL_ITEM_H }}
      >
        {HOURS_24.map((h) => {
          const isAct = h === selectedHour;
          return (
            <TouchableOpacity
              key={h}
              activeOpacity={0.7}
              onPress={() => {
                const idx = HOURS_24.indexOf(h);
                hourScrollRef.current?.scrollTo({ y: idx * WHEEL_ITEM_H, animated: true });
                onChange(h + ':' + nearestMin);
              }}
              style={styles.appleWheelItem}
            >
              <Text
                style={[
                  styles.appleWheelTxt,
                  isAct && { color: '#0f172a', fontWeight: '900', fontSize: 18 }
                ]}
              >
                {h}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <Text style={styles.appleWheelColon}>:</Text>

      <ScrollView
        ref={minScrollRef}
        style={styles.appleWheelCol}
        showsVerticalScrollIndicator={false}
        snapToInterval={WHEEL_ITEM_H}
        decelerationRate="fast"
        nestedScrollEnabled
        onMomentumScrollEnd={handleMinEnd}
        onScrollEndDrag={handleMinEnd}
        contentContainerStyle={{ paddingVertical: WHEEL_ITEM_H }}
      >
        {MINUTES_STEP.map((m) => {
          const isAct = m === nearestMin;
          return (
            <TouchableOpacity
              key={m}
              activeOpacity={0.7}
              onPress={() => {
                const idx = MINUTES_STEP.indexOf(m);
                minScrollRef.current?.scrollTo({ y: idx * WHEEL_ITEM_H, animated: true });
                onChange(selectedHour + ':' + m);
              }}
              style={styles.appleWheelItem}
            >
              <Text
                style={[
                  styles.appleWheelTxt,
                  isAct && { color: '#0f172a', fontWeight: '900', fontSize: 18 }
                ]}
              >
                {m}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

// Apple Tarzı Satır İçi Tarih Seçici (İstediğin Gün / Ay / Yıl)
function AppleDatePickerInline({ selectedIso, todayIso, onSelectIso, theme }) {
  const initParts = (selectedIso || todayIso).split('-').map(Number);
  const [viewYear, setViewYear] = useState(initParts[0] || new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState((initParts[1] || new Date().getMonth() + 1) - 1);

  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowIso = formatIso(tomorrowDate);

  const cells = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const offset = (first.getDay() + 6) % 7;
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const list = [];
    for (let i = 0; i < offset; i++) list.push(null);
    for (let d = 1; d <= totalDays; d++) {
      const iso =
        viewYear + '-' + String(viewMonth + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      list.push({ day: d, iso });
    }
    return list;
  }, [viewYear, viewMonth]);

  return (
    <View style={styles.appleDateBox}>
      <View style={[styles.rowBetween, { marginBottom: 8 }]}>
        <View style={[styles.rowCenter, { gap: 6 }]}>
          <TouchableOpacity
            onPress={() => {
              const p = todayIso.split('-').map(Number);
              setViewYear(p[0]);
              setViewMonth(p[1] - 1);
              onSelectIso(todayIso);
            }}
            style={[
              styles.quickDatePill,
              selectedIso === todayIso && { backgroundColor: theme.dark }
            ]}
          >
            <Text
              style={[
                styles.quickDatePillTxt,
                selectedIso === todayIso && { color: '#fff' }
              ]}
            >
              Bugün
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              const p = tomorrowIso.split('-').map(Number);
              setViewYear(p[0]);
              setViewMonth(p[1] - 1);
              onSelectIso(tomorrowIso);
            }}
            style={[
              styles.quickDatePill,
              selectedIso === tomorrowIso && { backgroundColor: theme.dark }
            ]}
          >
            <Text
              style={[
                styles.quickDatePillTxt,
                selectedIso === tomorrowIso && { color: '#fff' }
              ]}
            >
              Yarın
            </Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.rowCenter, { gap: 4 }]}>
          <TouchableOpacity
            onPress={() => {
              if (viewMonth === 0) {
                setViewMonth(11);
                setViewYear((y) => y - 1);
              } else setViewMonth((m) => m - 1);
            }}
            style={styles.miniNavBtn}
          >
            <ChevronLeft size={14} color="#0f172a" />
          </TouchableOpacity>
          <Text style={{ fontSize: 12, fontWeight: '900', color: '#0f172a', minWidth: 88, textAlign: 'center' }}>
            {MONTHS_TR[viewMonth]} {viewYear}
          </Text>
          <TouchableOpacity
            onPress={() => {
              if (viewMonth === 11) {
                setViewMonth(0);
                setViewYear((y) => y + 1);
              } else setViewMonth((m) => m + 1);
            }}
            style={styles.miniNavBtn}
          >
            <ChevronRight size={14} color="#0f172a" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.calWeekRow}>
        {DAYS_SHORT_TR.map((d) => (
          <Text key={d} style={styles.calWeekTxt}>
            {d}
          </Text>
        ))}
      </View>

      <View style={styles.calGrid}>
        {cells.map((cell, idx) => {
          if (!cell) return <View key={'dp-' + idx} style={styles.appleDateCellEmpty} />;
          const isSel = cell.iso === selectedIso;
          const isToday = cell.iso === todayIso;
          return (
            <TouchableOpacity
              key={cell.iso}
              onPress={() => onSelectIso(cell.iso)}
              style={[
                styles.appleDateCell,
                isToday && !isSel && { borderWidth: 1, borderColor: theme.primary },
                isSel && { backgroundColor: theme.primary }
              ]}
            >
              <Text
                style={[
                  styles.appleDateDayTxt,
                  isToday && !isSel && { color: theme.primary },
                  isSel && { color: '#fff', fontWeight: '900' }
                ]}
              >
                {cell.day}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const formatPhone = (raw) => {
  const digits = (raw || '').replace(/\D/g, '').slice(0, 11);
  if (!digits) return '';
  if (digits.length <= 4) return digits;
  if (digits.length <= 7) return digits.slice(0, 4) + ' ' + digits.slice(4);
  if (digits.length <= 9) {
    return digits.slice(0, 4) + ' ' + digits.slice(4, 7) + ' ' + digits.slice(7);
  }
  return (
    digits.slice(0, 4) +
    ' ' +
    digits.slice(4, 7) +
    ' ' +
    digits.slice(7, 9) +
    ' ' +
    digits.slice(9, 11)
  );
};

const isValidPhone = (val) => {
  const d = (val || '').replace(/\D/g, '');
  return d.length === 11 && d.startsWith('05');
};

const isValidEmail = (val) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((val || '').trim());

const formatTRIBAN = (raw) => {
  const clean = (raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 26);
  return clean.replace(/(.{4})/g, '$1 ').trim();
};

const maskContact = (channel, val) => {
  const clean = (val || '').trim();
  if (!clean) return '';
  if (channel === 'email') {
    const parts = clean.split('@');
    if (parts.length !== 2) return clean;
    const name = parts[0];
    const visible = name.slice(0, Math.min(2, name.length));
    return visible + '***@' + parts[1];
  }
  const digits = clean.replace(/\D/g, '');
  if (digits.length < 7) return clean;
  return digits.slice(0, 4) + ' *** ** ' + digits.slice(-2);
};

const formatNowLabel = () => {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return dd + '.' + mm + '.' + d.getFullYear() + ' ' + hh + ':' + min;
};

const generateQuarterHourSlots = (targetIso, currentTodayIso) => {
  const slots = [];
  let startMins = 0;
  if (targetIso === currentTodayIso) {
    const nowDate = new Date();
    const totalMins = nowDate.getHours() * 60 + nowDate.getMinutes();
    startMins = Math.ceil(totalMins / 15) * 15;
    if (startMins >= 24 * 60) {
      return ['23:45'];
    }
  }
  for (let m = startMins; m < 24 * 60; m += 15) {
    const hh = String(Math.floor(m / 60)).padStart(2, '0');
    const mm = String(m % 60).padStart(2, '0');
    slots.push(hh + ':' + mm);
  }
  return slots;
};

// ============================================================================
// SUNUCU TARAFLI OTP İSTEK & DOĞRULAMA İSTEMCİLERİ
// ============================================================================
const requestServerOtp = async ({ target, purpose, shopId }) => {
  if (!isOtpBackendConfigured()) {
    throw new Error(
      'Sunucu taraflı 2FA servisi (OTP_BACKEND_CONFIG) henüz yapılandırılmadı.'
    );
  }
  const idToken = auth?.currentUser ? await auth.currentUser.getIdToken() : '';
  const res = await fetch(OTP_BACKEND_CONFIG.requestOtpUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(idToken ? { Authorization: 'Bearer ' + idToken } : {})
    },
    body: JSON.stringify({
      channel: 'email',
      target,
      purpose,
      shopId
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || 'Sunucu doğrulama kodu gönderemedi (' + res.status + ')');
  }
  return {
    challengeId: data.challengeId || '',
    cooldownSeconds: Number(data.cooldownSeconds) || 60
  };
};

const verifyServerOtp = async ({ challengeId, target, code, purpose, shopId }) => {
  if (!isOtpBackendConfigured()) {
    throw new Error(
      'Sunucu taraflı 2FA doğrulama servisi (OTP_BACKEND_CONFIG) yapılandırılmadı.'
    );
  }
  const idToken = auth?.currentUser ? await auth.currentUser.getIdToken() : '';
  const res = await fetch(OTP_BACKEND_CONFIG.verifyOtpUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(idToken ? { Authorization: 'Bearer ' + idToken } : {})
    },
    body: JSON.stringify({
      challengeId,
      target,
      code,
      purpose,
      shopId
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.verified) {
    throw new Error(data.message || 'Doğrulama kodu geçersiz, süresi dolmuş veya deneme limiti aşıldı.');
  }
  return data;
};

// ============================================================================
// ANA UYGULAMA BİLEŞENİ
// ============================================================================
export default function App() {
  const [showSplash, setShowSplash] = useState(true);

  const [loggedIn, setLoggedIn] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [registerForm, setRegisterForm] = useState({
    businessName: '',
    ownerName: '',
    phone: '',
    email: '',
    password: ''
  });

  const loginIdRef = useRef(null);
  const loginPassRef = useRef(null);
  const regBizRef = useRef(null);
  const regOwnerRef = useRef(null);
  const regPhoneRef = useRef(null);
  const regEmailRef = useRef(null);
  const regPassRef = useRef(null);

  const [activeTab, setActiveTab] = useState('today');
  const [toast, setToast] = useState('');
  const [isLeftMenuOpen, setIsLeftMenuOpen] = useState(false);

  const now = new Date();
  const todayIso = formatIso(now);

  // İşletme Profili (ownerUid sunucu kurallarıyla kilitlidir; şifre alanı yoktur)
  const [businessProfile, setBusinessProfile] = useState({
    shopId: '',
    ownerUid: '',
    businessName: 'İşletmem',
    ownerName: 'Yetkili',
    iban: '',
    accountHolder: '',
    email: '',
    phone: '',
    logoUri: '',
    websiteUrl: '',
    instagramUrl: '',
    businessPhone: '',
    themeKey: 'emerald',
    twoFactorEnabled: false,
    twoFactorChannel: 'email',
    twoFactorTarget: ''
  });

  const theme = useMemo(() => {
    return THEME_PALETTES[businessProfile.themeKey] || THEME_PALETTES.emerald;
  }, [businessProfile.themeKey]);

  // Gerçek Firebase Auth UID'sine bağlı oturum kullanıcısı ve personel listesi
  const [currentUserUid, setCurrentUserUid] = useState('');
  const [staffList, setStaffList] = useState([]);
  const [pendingInvites, setPendingInvites] = useState([]);

  const activeStaff = useMemo(() => {
    const found = staffList.find((s) => s.id === currentUserUid || s.uid === currentUserUid);
    if (found) return found;
    const isUserOwner = Boolean(currentUserUid && businessProfile.ownerUid === currentUserUid);
    return {
      id: currentUserUid || 'unknown',
      uid: currentUserUid || '',
      name: businessProfile.ownerName || 'Kullanıcı',
      roleTitle: isUserOwner ? 'İşletme Sahibi (Admin)' : 'Personel',
      email: auth?.currentUser?.email || '',
      isOwner: isUserOwner,
      permissions: isUserOwner
        ? {
            canViewCash: true,
            canManageCash: true,
            canAddCustomer: true,
            canEditCustomer: true,
            canTakePayment: true,
            canManageAppointments: true
          }
        : {
            canViewCash: false,
            canManageCash: false,
            canAddCustomer: false,
            canEditCustomer: false,
            canTakePayment: false,
            canManageAppointments: false
          }
    };
  }, [staffList, currentUserUid, businessProfile.ownerUid, businessProfile.ownerName]);

  const isOwner = Boolean(activeStaff?.isOwner);

  // Takvim Durumları
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [selectedIsoDate, setSelectedIsoDate] = useState(todayIso);
  const [isDayDrawerOpen, setIsDayDrawerOpen] = useState(true);

  // Ana Veriler (Doğrudan Firestore'dan beslenir; diske şifresiz JSON yazılmaz)
  const [services, setServices] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);

  const [customerSearch, setCustomerSearch] = useState('');
  const [ledgerPeriod, setLedgerPeriod] = useState('monthly');
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());

  // Modallar
  const [isApptModalOpen, setIsApptModalOpen] = useState(false);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [txModalType, setTxModalType] = useState(null);
  const [debtModal, setDebtModal] = useState(null);
  const [deleteApptTarget, setDeleteApptTarget] = useState(null);
  const [waPaymentModal, setWaPaymentModal] = useState(null);

  const [editingApptId, setEditingApptId] = useState(null);
  const [editingCustomerId, setEditingCustomerId] = useState(null);
  const [editingTxId, setEditingTxId] = useState(null);
  const [editingServiceId, setEditingServiceId] = useState(null);
  const [apptConfirmModal, setApptConfirmModal] = useState(null);
  const [undoStack, setUndoStack] = useState([]);
  const [showApptDatePicker, setShowApptDatePicker] = useState(true);
  const [processingApptIds, setProcessingApptIds] = useState({});

  const [passwordFlow, setPasswordFlow] = useState(null);
  const [showResetPass, setShowResetPass] = useState(false);
  const [twoFactorModal, setTwoFactorModal] = useState(null);
  const [isDeleteAccountModalOpen, setIsDeleteAccountModalOpen] = useState(false);
  const [deleteAccountPassword, setDeleteAccountPassword] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  // Form Durumları
  const [apptForm, setApptForm] = useState({
    customerName: '',
    phone: '',
    gender: 'male',
    service: '',
    isoDate: todayIso,
    time: generateQuarterHourSlots(todayIso, todayIso)[0] || '15:00',
    price: '',
    saveToContacts: true
  });
  const [custForm, setCustForm] = useState({
    name: '',
    phone: '',
    gender: 'male',
    note: ''
  });
  const [txForm, setTxForm] = useState({ title: '', amount: '' });
  const [debtForm, setDebtForm] = useState({ amount: '' });
  const [serviceForm, setServiceForm] = useState({ name: '', price: '', duration: '30 dk' });
  const [newStaffForm, setNewStaffForm] = useState({
    name: '',
    roleTitle: 'Personel',
    email: '',
    canViewCash: false,
    canManageCash: false,
    canAddCustomer: true,
    canEditCustomer: false,
    canTakePayment: true,
    canManageAppointments: false
  });

  // Animasyon Değerleri
  const pillX = useRef(new Animated.Value(0)).current;
  const pillScale = useRef(new Animated.Value(1)).current;
  const tabFade = useRef(new Animated.Value(1)).current;
  const tabSlide = useRef(new Animated.Value(0)).current;
  const leftMenuAnim = useRef(new Animated.Value(0)).current;
  const processingApptIdsRef = useRef(new Set());
  // P0: Kayıt ve oturum açma sırasında personel daveti aktivasyonunun çift çalışmasını önleyen kilitler
  const registerInProgressRef = useRef(false);
  const bootstrapInFlightRef = useRef(false);
  const tabScales = useRef({
    today: new Animated.Value(1.06),
    calendar: new Animated.Value(1),
    customers: new Animated.Value(1),
    veresiye: new Animated.Value(1),
    finance: new Animated.Value(1)
  }).current;

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3400);
  };

  // Başlangıçta yalnızca tema tercihini oku (hassas veri yok)
  useEffect(() => {
    if (!AsyncStorage) return;
    AsyncStorage.getItem(STORAGE_KEYS.THEME)
      .then((savedTheme) => {
        if (savedTheme && THEME_PALETTES[savedTheme]) {
          setBusinessProfile((prev) => ({ ...prev, themeKey: savedTheme }));
        }
      })
      .catch(() => {});
  }, []);

  const saveThemePreference = async (themeKey) => {
    if (AsyncStorage && themeKey) {
      try {
        await AsyncStorage.setItem(STORAGE_KEYS.THEME, themeKey);
      } catch (_) {}
    }
  };

  // Geri Al (Undo) Yığınına İşlem Türüne Özel Ters İşlem Kaydet
  const pushUndoAction = (action) => {
    setUndoStack((prev) => [action, ...prev].slice(0, 25));
  };

  // Son İşlemi Rules ile %100 Uyumlu ve Atomik Ters İşlemle Geri Al
  const handleUndo = async () => {
    if (!isOwner) {
      notify('Geri alma işlemi yalnızca işletme sahibine açıktır.');
      return;
    }
    if (undoStack.length === 0) {
      notify('Geri alınacak işlem bulunmuyor.');
      return;
    }
    if (!db || !businessProfile.shopId) {
      notify('Bulut bağlantısı olmadan geri alma yapılamaz.');
      return;
    }

    const [latest, ...rest] = undoStack;
    const sId = businessProfile.shopId;

    try {
      switch (latest.type) {
        case 'create_appt': {
          await deleteDoc(doc(db, 'shops', sId, 'appointments', latest.apptId));
          if (latest.createdCustId) {
            await deleteDoc(doc(db, 'shops', sId, 'customers', latest.createdCustId)).catch(() => {});
            setCustomers((prev) => prev.filter((c) => c.id !== latest.createdCustId));
          }
          setAppointments((prev) => prev.filter((a) => a.id !== latest.apptId));
          break;
        }
        case 'update_appt': {
          await setDoc(doc(db, 'shops', sId, 'appointments', latest.prevAppt.id), latest.prevAppt);
          setAppointments((prev) =>
            prev.map((a) => (a.id === latest.prevAppt.id ? latest.prevAppt : a))
          );
          break;
        }
        case 'delete_appt': {
          await setDoc(doc(db, 'shops', sId, 'appointments', latest.prevAppt.id), latest.prevAppt);
          setAppointments((prev) => [latest.prevAppt, ...prev]);
          break;
        }
        case 'complete_cash': {
          // Atomik ters işlem: Randevuyu pending'e döndür ve ilişkili kasa kaydını sil
          const apptRef = doc(db, 'shops', sId, 'appointments', latest.prevAppt.id);
          const txRef = doc(db, 'shops', sId, 'transactions', latest.txId);
          await runTransaction(db, async (transaction) => {
            transaction.set(apptRef, latest.prevAppt);
            transaction.delete(txRef);
          });
          setAppointments((prev) =>
            prev.map((a) => (a.id === latest.prevAppt.id ? latest.prevAppt : a))
          );
          setTransactions((prev) => prev.filter((t) => t.id !== latest.txId));
          break;
        }
        case 'appt_to_credit': {
          // Atomik ters işlem: Randevuyu pending'e döndür ve müşteri borcunu eski haline getir
          const apptRef = doc(db, 'shops', sId, 'appointments', latest.prevAppt.id);
          const custRef = doc(db, 'shops', sId, 'customers', latest.custId);
          await runTransaction(db, async (transaction) => {
            transaction.set(apptRef, latest.prevAppt);
            if (latest.createdNewCustomer) {
              transaction.delete(custRef);
            } else {
              transaction.update(custRef, {
                debt: latest.prevDebt,
                updatedAt: formatNowLabel()
              });
            }
          });
          setAppointments((prev) =>
            prev.map((a) => (a.id === latest.prevAppt.id ? latest.prevAppt : a))
          );
          if (latest.createdNewCustomer) {
            setCustomers((prev) => prev.filter((c) => c.id !== latest.custId));
          } else {
            setCustomers((prev) =>
              prev.map((c) => (c.id === latest.custId ? { ...c, debt: latest.prevDebt } : c))
            );
          }
          break;
        }
        case 'debt_pay': {
          // Atomik ters işlem: Müşteri borcunu eski haline getir ve tahsilat kasa kaydını sil
          const custRef = doc(db, 'shops', sId, 'customers', latest.custId);
          const txRef = doc(db, 'shops', sId, 'transactions', latest.txId);
          await runTransaction(db, async (transaction) => {
            transaction.update(custRef, {
              debt: latest.prevDebt,
              updatedAt: formatNowLabel()
            });
            transaction.delete(txRef);
          });
          setCustomers((prev) =>
            prev.map((c) => (c.id === latest.custId ? { ...c, debt: latest.prevDebt } : c))
          );
          setTransactions((prev) => prev.filter((t) => t.id !== latest.txId));
          break;
        }
        case 'debt_add': {
          await updateDoc(doc(db, 'shops', sId, 'customers', latest.custId), {
            debt: latest.prevDebt,
            updatedAt: formatNowLabel()
          });
          setCustomers((prev) =>
            prev.map((c) => (c.id === latest.custId ? { ...c, debt: latest.prevDebt } : c))
          );
          break;
        }
        case 'create_cust': {
          await deleteDoc(doc(db, 'shops', sId, 'customers', latest.custId));
          setCustomers((prev) => prev.filter((c) => c.id !== latest.custId));
          break;
        }
        case 'update_cust': {
          await setDoc(doc(db, 'shops', sId, 'customers', latest.prevCust.id), latest.prevCust);
          setCustomers((prev) =>
            prev.map((c) => (c.id === latest.prevCust.id ? latest.prevCust : c))
          );
          break;
        }
        case 'delete_cust': {
          await setDoc(doc(db, 'shops', sId, 'customers', latest.prevCust.id), latest.prevCust);
          setCustomers((prev) => [latest.prevCust, ...prev]);
          break;
        }
        case 'create_tx': {
          await deleteDoc(doc(db, 'shops', sId, 'transactions', latest.txId));
          setTransactions((prev) => prev.filter((t) => t.id !== latest.txId));
          break;
        }
        case 'update_tx': {
          await setDoc(doc(db, 'shops', sId, 'transactions', latest.prevTx.id), latest.prevTx);
          setTransactions((prev) =>
            prev.map((t) => (t.id === latest.prevTx.id ? latest.prevTx : t))
          );
          break;
        }
        case 'delete_tx': {
          await setDoc(doc(db, 'shops', sId, 'transactions', latest.prevTx.id), latest.prevTx);
          setTransactions((prev) => [latest.prevTx, ...prev]);
          break;
        }
        case 'create_srv': {
          await deleteDoc(doc(db, 'shops', sId, 'services', latest.srvId));
          setServices((prev) => prev.filter((s) => s.id !== latest.srvId));
          break;
        }
        case 'update_srv': {
          await setDoc(doc(db, 'shops', sId, 'services', latest.prevSrv.id), latest.prevSrv);
          setServices((prev) =>
            prev.map((s) => (s.id === latest.prevSrv.id ? latest.prevSrv : s))
          );
          break;
        }
        case 'delete_srv': {
          await setDoc(doc(db, 'shops', sId, 'services', latest.prevSrv.id), latest.prevSrv);
          setServices((prev) => [latest.prevSrv, ...prev]);
          break;
        }
        default:
          notify('Bu işlem türü geri alınamıyor.');
          return;
      }

      setUndoStack(rest);
      addLog('İşlem Geri Alındı', latest.label + ' atomik olarak geri alındı');
      notify('Geri alındı: ' + latest.label);
    } catch (err) {
      notify('Geri alma sunucuda başarısız oldu: ' + (err?.message || 'Bilinmeyen hata'));
    }
  };

  // Bulut Yazma Yardımcısı: Hataları gizlemez, sonucu { ok, error } olarak döndürür
  const cloudWrite = async (fn) => {
    if (!db) return { ok: false, error: 'Veritabanı bağlantısı yok.' };
    try {
      await fn();
      return { ok: true };
    } catch (err) {
      console.warn('Bulut yazma hatası:', err?.message || err);
      return { ok: false, error: err?.message || 'Bulut kaydı başarısız.' };
    }
  };

  const addLog = async (action, detail, actorName, customShopId) => {
    const uid = auth?.currentUser?.uid || '';
    if (!uid) return;
    const id = 'log-' + Date.now();
    const entry = {
      id,
      action,
      detail,
      actor: actorName || activeStaff?.name || 'Yetkili',
      actorUid: uid,
      timestamp: formatNowLabel(),
      createdAt: serverTimestamp()
    };
    const sId = customShopId || businessProfile.shopId;
    if (db && sId) {
      const res = await cloudWrite(() => setDoc(doc(db, 'shops', sId, 'logs', id), entry));
      if (res.ok) {
        setActivityLogs((prev) => [entry, ...prev].slice(0, 80));
      }
    }
  };

  // Atomik Personel Davet Aktivasyonu (staff/{uid} + users/{uid} + davet silme tek transaction'da)
  const activateStaffInviteAtomically = async (firebaseUser, fallbackName) => {
    if (!db || !firebaseUser?.email) return null;
    const emailLower = firebaseUser.email.trim().toLowerCase();
    const inviteRef = doc(db, 'staff_invites', emailLower);
    const userMapRef = doc(db, 'users', firebaseUser.uid);
    let result = null;

    await runTransaction(db, async (transaction) => {
      const invSnap = await transaction.get(inviteRef);
      if (!invSnap.exists()) return;
      const inv = invSnap.data();
      if (inv.status !== 'pending' || !inv.shopId) return;
      const expMs = inv.expiresAt?.toMillis ? inv.expiresAt.toMillis() : 0;
      if (expMs && Date.now() >= expMs) return;

      const activatedStaff = {
        id: firebaseUser.uid,
        uid: firebaseUser.uid,
        name: inv.name || fallbackName || emailLower,
        roleTitle: inv.roleTitle || 'Personel',
        email: emailLower,
        isOwner: false,
        permissions: inv.permissions || {
          canViewCash: false,
          canManageCash: false,
          canAddCustomer: true,
          canEditCustomer: false,
          canTakePayment: true,
          canManageAppointments: false
        }
      };

      const staffRef = doc(db, 'shops', inv.shopId, 'staff', firebaseUser.uid);
      transaction.set(staffRef, activatedStaff);
      transaction.set(userMapRef, {
        uid: firebaseUser.uid,
        shopId: inv.shopId,
        name: activatedStaff.name,
        roleTitle: activatedStaff.roleTitle,
        email: emailLower,
        isOwner: false,
        permissions: activatedStaff.permissions
      });
      transaction.delete(inviteRef);

      result = { shopId: inv.shopId, staff: activatedStaff };
    });

    return result;
  };

  // Token'ın geçerli MFA veya mevcut oturuma bağlı süreli OTP taşıyıp taşımadığını denetler
  const hasValidMfaToken = async (firebaseUser) => {
    const tokenRes = await firebaseUser.getIdTokenResult(true).catch(() => null);
    const claims = tokenRes?.claims || {};
    if (claims.firebase && claims.firebase.sign_in_second_factor) {
      return true;
    }
    const until = Number(claims.mfaVerifiedUntil) || 0;
    const mfaAuthTime = Number(claims.mfaAuthTime) || 0;
    const currentAuthTime = Number(claims.auth_time) || 0;
    return until > Date.now() && mfaAuthTime > 0 && mfaAuthTime === currentAuthTime;
  };

  // İşletme profilini ve kullanıcı personel kaydını (2FA geçildikten sonra) yükler
  const loadAuthenticatedShopData = async (firebaseUser, shopId, userMapData, secConfig) => {
    const emailLower = (firebaseUser.email || '').trim().toLowerCase();
    const shopSnap = await getDoc(doc(db, 'shops', shopId)).catch(() => null);
    if (!shopSnap || !shopSnap.exists()) {
      return false;
    }

    const loadedProfile = sanitizeProfile({
      shopId,
      ownerUid: shopSnap.data().ownerUid || shopId,
      ...shopSnap.data(),
      twoFactorEnabled: Boolean(
        secConfig ? secConfig.twoFactorEnabled : shopSnap.data().twoFactorEnabled
      ),
      twoFactorChannel: secConfig?.twoFactorChannel || shopSnap.data().twoFactorChannel || 'email',
      twoFactorTarget:
        secConfig?.twoFactorTarget ||
        shopSnap.data().twoFactorTarget ||
        shopSnap.data().email ||
        emailLower
    });

    // P0 Geçiş (Migration): Eski işletmede security/config belgesi yoksa işletme sahibi girişinde otomatik oluştur
    if (!secConfig && loadedProfile.ownerUid === firebaseUser.uid) {
      await cloudWrite(() =>
        setDoc(doc(db, 'shops', shopId, 'security', 'config'), {
          twoFactorEnabled: Boolean(shopSnap.data().twoFactorEnabled),
          twoFactorChannel: shopSnap.data().twoFactorChannel || 'email',
          twoFactorTarget: shopSnap.data().twoFactorTarget || shopSnap.data().email || emailLower,
          updatedAt: formatNowLabel()
        })
      );
    }

    setBusinessProfile((prev) => ({ ...prev, ...loadedProfile }));
    if (loadedProfile.themeKey) {
      saveThemePreference(loadedProfile.themeKey);
    }

    const myStaffSnap = await getDoc(
      doc(db, 'shops', shopId, 'staff', firebaseUser.uid)
    ).catch(() => null);

    if (myStaffSnap && myStaffSnap.exists()) {
      setStaffList([{ id: myStaffSnap.id, ...myStaffSnap.data() }]);
    } else {
      const isUserOwner = loadedProfile.ownerUid === firebaseUser.uid;
      setStaffList([
        {
          id: firebaseUser.uid,
          uid: firebaseUser.uid,
          name: userMapData?.name || loadedProfile.ownerName || 'Yetkili',
          roleTitle: isUserOwner ? 'İşletme Sahibi (Admin)' : userMapData?.roleTitle || 'Personel',
          email: emailLower,
          isOwner: isUserOwner,
          permissions: isUserOwner
            ? {
                canViewCash: true,
                canManageCash: true,
                canAddCustomer: true,
                canEditCustomer: true,
                canTakePayment: true,
                canManageAppointments: true
              }
            : userMapData?.permissions || {
                canViewCash: false,
                canManageCash: false,
                canAddCustomer: false,
                canEditCustomer: false,
                canTakePayment: false,
                canManageAppointments: false
              }
        }
      ]);
    }
    return true;
  };

  // ============================================================================
  // FIREBASE AUTH OTURUM DİNLEYİCİSİ + TEK NOKTADAN DAVET AKTİVASYONU + 2FA
  // ============================================================================
  const bootstrapAuthenticatedUser = async (firebaseUser) => {
    if (!db || !firebaseUser) return;
    // Yarış durumunu önle: Aynı anda yalnızca bir oturum başlatma akışı çalışabilir
    if (bootstrapInFlightRef.current) return;
    bootstrapInFlightRef.current = true;

    try {
      const emailLower = (firebaseUser.email || '').trim().toLowerCase();
      let shopId = firebaseUser.uid;
      let userMapData = null;

      // 1) Önce users/{uid} eşleşmesine bak
      const userMapSnap = await getDoc(doc(db, 'users', firebaseUser.uid)).catch(() => null);
      if (userMapSnap && userMapSnap.exists()) {
        userMapData = userMapSnap.data();
        if (userMapData.shopId) shopId = userMapData.shopId;
      } else if (emailLower) {
        // 2) Bekleyen personel daveti varsa tek atomik transaction ile aktive et
        const activated = await activateStaffInviteAtomically(firebaseUser, '').catch(() => null);
        if (activated) {
          shopId = activated.shopId;
          userMapData = activated.staff;
        }
      }

      // 3) KİLİTLENMEYİ ÖNLEYEN 2FA KONTROLÜ:
      // Önce security/config belgesini oku; eski işletmelerde yoksa profilin okunması 2FA'ya takılırsa OTP açılır
      const secSnap = await getDoc(doc(db, 'shops', shopId, 'security', 'config')).catch(
        () => null
      );
      const secConfig = secSnap && secSnap.exists() ? secSnap.data() : null;

      if (secConfig?.twoFactorEnabled) {
        const mfaOk = await hasValidMfaToken(firebaseUser);
        if (!mfaOk) {
          const targetEmail = secConfig.twoFactorTarget || emailLower;
          setLoggedIn(false);
          setTwoFactorModal({
            mode: 'login',
            step: 'verify',
            channel: 'email',
            target: targetEmail,
            shopId,
            userMapData,
            secConfig,
            challengeId: '',
            inputCode: '',
            resendTimer: 0,
            sending: true,
            deliveryWarning: ''
          });
          await sendTwoFactorCodeInternal({
            mode: 'login',
            target: targetEmail,
            shopId
          });
          return;
        }
      }

      // 4) 2FA kapalı veya doğrulandıysa işletme profilini yükle ve oturumu aç
      const loaded = await loadAuthenticatedShopData(firebaseUser, shopId, userMapData, secConfig);
      if (loaded) {
        setLoggedIn(true);
      }
    } catch (err) {
      console.warn('Oturum profili yükleme hatası:', err?.message);
    } finally {
      bootstrapInFlightRef.current = false;
    }
  };

  useEffect(() => {
    if (!auth) return;
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setCurrentUserUid('');
        setLoggedIn(false);
        setTwoFactorModal(null);
        setAppointments([]);
        setCustomers([]);
        setTransactions([]);
        setServices([]);
        setStaffList([]);
        setActivityLogs([]);
        return;
      }

      setCurrentUserUid(firebaseUser.uid);

      // P0 Yarış Durumu Koruması: handleRegister devam ederken onAuthStateChanged paralel çalışmaz
      if (registerInProgressRef.current) {
        return;
      }

      await bootstrapAuthenticatedUser(firebaseUser);
    });
    return () => unsub();
  }, []);

  // Firestore Canlı Veri Dinleyicileri (Yetkiye göre koşullu; boş koleksiyonda yerel liste temizlenir)
  const canViewCashPerm = isOwner || Boolean(activeStaff?.permissions?.canViewCash);

  useEffect(() => {
    if (!db || !loggedIn || !businessProfile.shopId) return;
    const sId = businessProfile.shopId;
    const unsubs = [];

    unsubs.push(
      onSnapshot(
        collection(db, 'shops', sId, 'appointments'),
        (snap) => {
          if (snap.metadata.fromCache && snap.empty) return;
          setAppointments(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        },
        (err) => console.warn('Randevu dinleme hatası:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'shops', sId, 'customers'),
        (snap) => {
          if (snap.metadata.fromCache && snap.empty) return;
          setCustomers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        },
        (err) => console.warn('Müşteri dinleme hatası:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'shops', sId, 'services'),
        (snap) => {
          if (snap.metadata.fromCache && snap.empty) return;
          setServices(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        },
        (err) => console.warn('Hizmet dinleme hatası:', err.message)
      )
    );

    // Kasa dinleyicisi yalnızca canViewCash yetkisi olanlar için açılır
    if (canViewCashPerm) {
      unsubs.push(
        onSnapshot(
          collection(db, 'shops', sId, 'transactions'),
          (snap) => {
            if (snap.metadata.fromCache && snap.empty) return;
            setTransactions(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          },
          (err) => console.warn('Kasa dinleme hatası:', err.message)
        )
      );
    } else {
      setTransactions([]);
    }

    // Log ve tüm ekip dinleyicileri yalnızca işletme sahibi için açılır; personel sadece kendi belgesini dinler
    if (isOwner) {
      unsubs.push(
        onSnapshot(
          collection(db, 'shops', sId, 'logs'),
          (snap) => {
            if (snap.metadata.fromCache && snap.empty) return;
            const list = snap.docs
              .map((d) => ({ id: d.id, ...d.data() }))
              .sort((a, b) => (b.id || '').localeCompare(a.id || ''));
            setActivityLogs(list);
          },
          (err) => console.warn('Log dinleme hatası:', err.message)
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'shops', sId, 'staff'),
          (snap) => {
            if (snap.metadata.fromCache && snap.empty) return;
            setStaffList(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          },
          (err) => console.warn('Personel dinleme hatası:', err.message)
        )
      );
    } else {
      setActivityLogs([]);
      if (currentUserUid) {
        unsubs.push(
          onSnapshot(
            doc(db, 'shops', sId, 'staff', currentUserUid),
            (snap) => {
              if (snap.exists()) {
                setStaffList([{ id: snap.id, ...snap.data() }]);
              }
            },
            (err) => console.warn('Kendi personel yetki dinleme hatası:', err.message)
          )
        );
      }
    }

    return () => {
      unsubs.forEach((u) => {
        try {
          u();
        } catch (_) {}
      });
    };
  }, [loggedIn, businessProfile.shopId, isOwner, canViewCashPerm, currentUserUid]);

  // 2FA tekrar gönderme sayacı (60 sn)
  useEffect(() => {
    if (!twoFactorModal || !twoFactorModal.resendTimer || twoFactorModal.resendTimer <= 0) return;
    const timer = setTimeout(() => {
      setTwoFactorModal((prev) =>
        prev ? { ...prev, resendTimer: Math.max(0, (prev.resendTimer || 0) - 1) } : null
      );
    }, 1000);
    return () => clearTimeout(timer);
  }, [twoFactorModal?.resendTimer]);

  // ============================================================================
  // 2 AŞAMALI DOĞRULAMA (SUNUCU TARAFLI OTP + GİRİŞTE ZORUNLU DOĞRULAMA)
  // ============================================================================
  const openTwoFactorSetupModal = () => {
    if (!isOtpBackendConfigured()) {
      notify(
        '2FA aktif edilemedi: Önce OTP_BACKEND_CONFIG içindeki sunucu URL adreslerini tanımlayın.'
      );
      return;
    }
    const defaultTarget = businessProfile.twoFactorTarget || businessProfile.email || '';
    setTwoFactorModal({
      mode: 'setup',
      step: 'channel',
      channel: 'email',
      target: defaultTarget,
      challengeId: '',
      inputCode: '',
      resendTimer: 0,
      sending: false,
      deliveryWarning: ''
    });
  };

  const openTwoFactorDisableModal = async () => {
    const tgt = businessProfile.twoFactorTarget || businessProfile.email || '';
    setTwoFactorModal({
      mode: 'disable',
      step: 'verify',
      channel: 'email',
      target: tgt,
      challengeId: '',
      inputCode: '',
      resendTimer: 0,
      sending: true,
      deliveryWarning: ''
    });
    await sendTwoFactorCodeInternal({
      mode: 'disable',
      target: tgt,
      shopId: businessProfile.shopId
    });
  };

  const sendTwoFactorCodeInternal = async ({ mode, target, shopId }) => {
    const cleanTarget = (target || '').trim();
    if (!isValidEmail(cleanTarget)) {
      notify('Lütfen geçerli bir e-posta adresi girin.');
      setTwoFactorModal((prev) => (prev ? { ...prev, sending: false } : null));
      return;
    }

    setTwoFactorModal((prev) => (prev ? { ...prev, sending: true, deliveryWarning: '' } : null));

    try {
      const result = await requestServerOtp({
        target: cleanTarget,
        purpose: mode,
        shopId: shopId || businessProfile.shopId
      });

      setTwoFactorModal((prev) =>
        prev
          ? {
              ...prev,
              mode,
              step: 'verify',
              channel: 'email',
              target: cleanTarget,
              challengeId: result.challengeId,
              inputCode: '',
              resendTimer: result.cooldownSeconds || 60,
              sending: false,
              deliveryWarning: ''
            }
          : null
      );
      notify('E-posta adresinize 6 haneli doğrulama kodu gönderildi.');
    } catch (err) {
      setTwoFactorModal((prev) =>
        prev ? { ...prev, sending: false, deliveryWarning: err.message } : null
      );
      notify('Doğrulama kodu gönderilemedi: ' + err.message);
    }
  };

  const handleCloseTwoFactorModal = async () => {
    const isLoginGate = twoFactorModal?.mode === 'login';
    setTwoFactorModal(null);
    if (isLoginGate && auth) {
      // Giriş 2FA doğrulaması tamamlanmadan kapatılırsa oturumu güvenli şekilde sonlandır
      await signOut(auth).catch(() => {});
      setLoggedIn(false);
      notify('2FA doğrulaması tamamlanmadığı için giriş iptal edildi.');
    }
  };

  const handleVerifyTwoFactorCode = async () => {
    if (!twoFactorModal) return;
    const entered = (twoFactorModal.inputCode || '').trim();
    if (entered.length !== 6) {
      notify('Lütfen 6 haneli doğrulama kodunu eksiksiz girin.');
      return;
    }

    setTwoFactorModal((prev) => (prev ? { ...prev, sending: true } : null));

    try {
      await verifyServerOtp({
        challengeId: twoFactorModal.challengeId,
        target: twoFactorModal.target,
        code: entered,
        purpose: twoFactorModal.mode,
        shopId: twoFactorModal.shopId || businessProfile.shopId
      });

      if (twoFactorModal.mode === 'login') {
        const currentUser = auth?.currentUser;
        if (!currentUser) {
          throw new Error('Aktif oturum bulunamadı, lütfen tekrar giriş yapın.');
        }
        // Sunucu doğrulaması sonrası atanan süreli/oturuma bağlı MFA claim'ini almak için token'ı yenile
        const mfaOk = await hasValidMfaToken(currentUser);
        if (!mfaOk) {
          throw new Error('Sunucu MFA oturum doğrulaması alınamadı. Lütfen tekrar deneyin.');
        }
        const targetShopId = twoFactorModal.shopId || currentUser.uid;
        const loaded = await loadAuthenticatedShopData(
          currentUser,
          targetShopId,
          twoFactorModal.userMapData,
          twoFactorModal.secConfig
        );
        if (!loaded) {
          throw new Error('İşletme profili yüklenemedi.');
        }
        setTwoFactorModal(null);
        setLoggedIn(true);
        addLog('2FA Giriş Doğrulandı', 'İki aşamalı doğrulama ile oturum açıldı', undefined, targetShopId);
        notify('Güvenlik doğrulaması başarılı, hoş geldiniz!');
        return;
      }

      if (twoFactorModal.mode === 'setup') {
        const secPayload = {
          twoFactorEnabled: true,
          twoFactorChannel: 'email',
          twoFactorTarget: twoFactorModal.target,
          updatedAt: formatNowLabel()
        };
        const res = await cloudWrite(() =>
          setDoc(doc(db, 'shops', businessProfile.shopId, 'security', 'config'), secPayload, {
            merge: true
          })
        );
        if (!res.ok) {
          notify('2FA ayarı buluta kaydedilemedi: ' + res.error);
          setTwoFactorModal((prev) => (prev ? { ...prev, sending: false } : null));
          return;
        }
        setBusinessProfile((prev) => ({
          ...prev,
          twoFactorEnabled: true,
          twoFactorChannel: 'email',
          twoFactorTarget: twoFactorModal.target
        }));
        addLog(
          '2FA Aktif Edildi',
          'E-Posta (' + maskContact('email', twoFactorModal.target) + ') ile 2 aşamalı doğrulama açıldı'
        );
        setTwoFactorModal(null);
        notify('2 Aşamalı Doğrulama başarıyla aktif edildi!');
        return;
      }

      if (twoFactorModal.mode === 'disable') {
        const secPayload = {
          twoFactorEnabled: false,
          twoFactorChannel: 'email',
          twoFactorTarget: businessProfile.twoFactorTarget || businessProfile.email || '',
          updatedAt: formatNowLabel()
        };
        const res = await cloudWrite(() =>
          setDoc(doc(db, 'shops', businessProfile.shopId, 'security', 'config'), secPayload, {
            merge: true
          })
        );
        if (!res.ok) {
          notify('2FA kapatma ayarı buluta kaydedilemedi: ' + res.error);
          setTwoFactorModal((prev) => (prev ? { ...prev, sending: false } : null));
          return;
        }
        setBusinessProfile((prev) => ({ ...prev, twoFactorEnabled: false }));
        addLog('2FA Kapatıldı', '2 aşamalı doğrulama kapatıldı');
        setTwoFactorModal(null);
        notify('2 Aşamalı Doğrulama kapatıldı.');
      }
    } catch (err) {
      setTwoFactorModal((prev) => (prev ? { ...prev, sending: false } : null));
      notify(err.message || 'Doğrulama başarısız.');
    }
  };

  // ============================================================================
  // FIREBASE AUTH ŞİFRE SIFIRLAMA / DEĞİŞTİRME AKIŞI
  // ============================================================================
  const openForgotPasswordModal = () => {
    setPasswordFlow({
      mode: 'forgot',
      targetContact: loginIdentifier.includes('@') ? loginIdentifier : '',
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
      submitting: false
    });
  };

  const openPasswordChangeModal = () => {
    setPasswordFlow({
      mode: 'change',
      targetContact: auth?.currentUser?.email || businessProfile.email || '',
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
      submitting: false
    });
  };

  const handlePasswordFlowSubmit = async () => {
    if (!passwordFlow || !auth) return;

    if (passwordFlow.mode === 'forgot') {
      const email = (passwordFlow.targetContact || '').trim().toLowerCase();
      if (!isValidEmail(email)) {
        notify('Lütfen kayıtlı e-posta adresinizi girin.');
        return;
      }
      setPasswordFlow((prev) => (prev ? { ...prev, submitting: true } : null));
      try {
        await sendPasswordResetEmail(auth, email);
        setPasswordFlow(null);
        notify('Şifre sıfırlama bağlantısı e-posta adresinize gönderildi!');
      } catch (err) {
        setPasswordFlow((prev) => (prev ? { ...prev, submitting: false } : null));
        notify('Şifre sıfırlama gönderilemedi: ' + (err?.message || 'Bilinmeyen hata'));
      }
      return;
    }

    const curPass = (passwordFlow.currentPassword || '').trim();
    const np = (passwordFlow.newPassword || '').trim();
    const cp = (passwordFlow.confirmPassword || '').trim();
    if (!curPass) {
      notify('Lütfen mevcut şifrenizi girin.');
      return;
    }
    if (np.length < 6) {
      notify('Yeni şifre en az 6 karakter olmalıdır.');
      return;
    }
    if (np !== cp) {
      notify('Girdiğiniz yeni şifreler eşleşmiyor.');
      return;
    }
    const user = auth.currentUser;
    if (!user || !user.email) {
      notify('Aktif oturum bulunamadı. Lütfen tekrar giriş yapın.');
      return;
    }

    setPasswordFlow((prev) => (prev ? { ...prev, submitting: true } : null));
    try {
      const cred = EmailAuthProvider.credential(user.email, curPass);
      await reauthenticateWithCredential(user, cred);
      await updatePassword(user, np);
      addLog('Şifre Güncellendi', 'Firebase Authentication şifresi yenilendi');
      setPasswordFlow(null);
      notify('Şifreniz başarıyla güncellendi!');
    } catch (err) {
      setPasswordFlow((prev) => (prev ? { ...prev, submitting: false } : null));
      notify('Şifre güncellenemedi: Mevcut şifre hatalı veya oturum süresi dolmuş.');
    }
  };

  // ============================================================================
  // HESABIMI KALICI OLARAK SİL (Yalnızca işletme sahibi tüm dükkanı silebilir)
  // ============================================================================
  const handleConfirmDeleteAccount = async () => {
    const enteredPass = (deleteAccountPassword || '').trim();
    if (!enteredPass) {
      notify('Lütfen mevcut şifrenizi girin.');
      return;
    }
    const user = auth?.currentUser;
    if (!user || !user.email) {
      notify('Aktif oturum bulunamadı.');
      return;
    }

    setIsDeletingAccount(true);
    const sId = businessProfile.shopId;

    try {
      const cred = EmailAuthProvider.credential(user.email, enteredPass);
      await reauthenticateWithCredential(user, cred);

      if (db && sId && isOwner) {
        const subCollections = ['appointments', 'customers', 'transactions', 'services', 'staff'];
        for (const sub of subCollections) {
          try {
            const snap = await getDocs(collection(db, 'shops', sId, sub));
            for (const d of snap.docs) {
              await deleteDoc(doc(db, 'shops', sId, sub, d.id));
            }
          } catch (_) {}
        }
        try {
          await deleteDoc(doc(db, 'shops', sId));
          await deleteDoc(doc(db, 'users', user.uid));
        } catch (_) {}
      } else if (db) {
        await deleteDoc(doc(db, 'users', user.uid)).catch(() => {});
      }

      await deleteUser(user);

      setIsDeleteAccountModalOpen(false);
      setDeleteAccountPassword('');
      setLoggedIn(false);
      setAuthMode('login');
      setAppointments([]);
      setCustomers([]);
      setTransactions([]);
      setServices([]);
      setActivityLogs([]);
      notify('Hesabınız ve tüm verileriniz kalıcı olarak silindi.');
    } catch (err) {
      notify('Hesap silinemedi: Şifre hatalı veya yetki sorunu (' + (err?.code || err?.message) + ')');
    } finally {
      setIsDeletingAccount(false);
    }
  };

  // ============================================================================
  // NAVİGASYON & MENÜ ANİMASYONLARI
  // ============================================================================
  const toggleLeftMenu = () => {
    const next = !isLeftMenuOpen;
    setIsLeftMenuOpen(next);
    Animated.spring(leftMenuAnim, {
      toValue: next ? 1 : 0,
      friction: 7,
      tension: 65,
      useNativeDriver: true
    }).start();
  };

  const switchTab = (nextId) => {
    if (nextId === 'finance' && !activeStaff?.permissions?.canViewCash) {
      notify('Bu çalışanın Kasayı Görme yetkisi kapalı!');
      return;
    }
    if ((nextId === 'staff' || nextId === 'logs' || nextId === 'settings') && !isOwner) {
      notify('Bu bölüm yalnızca işletme sahibine açıktır.');
      return;
    }
    if (isLeftMenuOpen) {
      setIsLeftMenuOpen(false);
      Animated.timing(leftMenuAnim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true
      }).start();
    }
    const tabKeys = ['today', 'calendar', 'customers', 'veresiye', 'finance'];
    const idx = tabKeys.indexOf(nextId);

    tabFade.setValue(0.35);
    tabSlide.setValue(14);
    setActiveTab(nextId);

    Animated.parallel([
      Animated.timing(tabFade, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.spring(tabSlide, { toValue: 0, friction: 8, tension: 70, useNativeDriver: true })
    ]).start();

    if (idx !== -1) {
      Animated.parallel([
        Animated.spring(pillX, {
          toValue: idx * TAB_WIDTH,
          friction: 7,
          tension: 65,
          useNativeDriver: true
        }),
        Animated.sequence([
          Animated.timing(pillScale, { toValue: 0.86, duration: 90, useNativeDriver: true }),
          Animated.spring(pillScale, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true })
        ]),
        ...tabKeys.map((k) =>
          k === nextId
            ? Animated.sequence([
                Animated.timing(tabScales[k], { toValue: 0.82, duration: 85, useNativeDriver: true }),
                Animated.spring(tabScales[k], {
                  toValue: 1.07,
                  friction: 5,
                  tension: 90,
                  useNativeDriver: true
                })
              ])
            : Animated.timing(tabScales[k], { toValue: 1, duration: 160, useNativeDriver: true })
        )
      ]).start();
    }
  };

  // ============================================================================
  // GİRİŞ & KAYIT İŞLEMLERİ (FIREBASE AUTHENTICATION + PERSONEL DAVET KABULÜ)
  // ============================================================================
  const handleLogin = async () => {
    const email = loginIdentifier.trim().toLowerCase();
    const pass = loginPassword.trim();
    if (!isValidEmail(email) || !pass) {
      notify('Lütfen geçerli bir e-posta adresi ve şifre girin.');
      return;
    }
    if (!auth) {
      notify('Kimlik doğrulama servisi başlatılamadı.');
      return;
    }

    try {
      await signInWithEmailAndPassword(auth, email, pass);
      setLoginIdentifier('');
      setLoginPassword('');
    } catch (err) {
      const code = err?.code || '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        notify('E-posta veya şifre hatalı!');
      } else if (code === 'auth/too-many-requests') {
        notify('Çok fazla başarısız deneme. Lütfen biraz bekleyip tekrar deneyin.');
      } else {
        notify('Giriş yapılamadı: ' + (err?.message || code));
      }
    }
  };

  const handleRegister = async () => {
    const bName = registerForm.businessName.trim();
    const oName = registerForm.ownerName.trim();
    const mail = registerForm.email.trim().toLowerCase();
    const pass = registerForm.password.trim();
    const phoneVal = registerForm.phone.trim();

    if (!bName || !oName || !mail || !pass) {
      notify('Lütfen zorunlu alanları doldurun.');
      return;
    }
    if (!isValidEmail(mail)) {
      notify('Lütfen geçerli bir e-posta adresi girin.');
      return;
    }
    if (pass.length < 6) {
      notify('Şifre en az 6 karakter olmalıdır.');
      return;
    }
    if (phoneVal && !isValidPhone(phoneVal)) {
      notify('Telefon numarasını 05XX XXX XX XX formatında girin.');
      return;
    }
    if (!auth || !db) {
      notify('Kimlik doğrulama servisi başlatılamadı.');
      return;
    }

    // P0 Yarış Durumu Koruması: Kayıt tamamlanana kadar onAuthStateChanged'ı beklet
    registerInProgressRef.current = true;
    try {
      const cred = await createUserWithEmailAndPassword(auth, mail, pass);
      const uid = cred.user.uid;

      // Eğer bu e-posta bir işletme tarafından personel olarak davet edildiyse tek atomik işlemle bağla
      const activated = await activateStaffInviteAtomically(cred.user, oName).catch(() => null);
      if (activated) {
        setRegisterForm({ businessName: '', ownerName: '', phone: '', email: '', password: '' });
        registerInProgressRef.current = false;
        await bootstrapAuthenticatedUser(cred.user);
        notify('Personel davetiniz onaylandı, işletmeye bağlandınız!');
        return;
      }

      // Yeni işletme sahibi oluşturma
      const shopId = uid;
      const ownerPermissions = {
        canViewCash: true,
        canManageCash: true,
        canAddCustomer: true,
        canEditCustomer: true,
        canTakePayment: true,
        canManageAppointments: true
      };
      const newOwner = {
        id: uid,
        uid,
        name: oName,
        roleTitle: 'İşletme Sahibi (Admin)',
        email: mail,
        isOwner: true,
        permissions: ownerPermissions
      };

      const newProfile = sanitizeProfile({
        shopId,
        ownerUid: uid,
        businessName: bName,
        ownerName: oName,
        iban: '',
        accountHolder: oName,
        email: mail,
        phone: phoneVal || '',
        logoUri: '',
        websiteUrl: '',
        instagramUrl: '',
        businessPhone: phoneVal || '',
        themeKey: businessProfile.themeKey || 'emerald',
        twoFactorEnabled: false,
        twoFactorChannel: 'email',
        twoFactorTarget: mail
      });

      const w1 = await cloudWrite(() => setDoc(doc(db, 'shops', shopId), newProfile));
      const w2 = await cloudWrite(() =>
        setDoc(doc(db, 'shops', shopId, 'security', 'config'), {
          twoFactorEnabled: false,
          twoFactorChannel: 'email',
          twoFactorTarget: mail,
          updatedAt: formatNowLabel()
        })
      );
      const w3 = await cloudWrite(() =>
        setDoc(doc(db, 'shops', shopId, 'staff', uid), newOwner)
      );
      const w4 = await cloudWrite(() =>
        setDoc(doc(db, 'users', uid), {
          uid,
          shopId,
          name: oName,
          email: mail,
          isOwner: true,
          permissions: ownerPermissions
        })
      );

      if (!w1.ok || !w2.ok || !w3.ok || !w4.ok) {
        notify('Hesap açıldı ancak bulut profil kaydı tamamlanamadı. Bağlantınızı kontrol edin.');
        return;
      }

      setBusinessProfile(newProfile);
      setStaffList([newOwner]);
      setCurrentUserUid(uid);
      setServices([]);
      setAppointments([]);
      setCustomers([]);
      setTransactions([]);
      setRegisterForm({ businessName: '', ownerName: '', phone: '', email: '', password: '' });
      setLoggedIn(true);
      addLog('Hesap Oluşturuldu', bName + ' işletmesi kaydedildi', oName, shopId);
      notify('Hesabınız oluşturuldu, hoş geldin ' + oName + '!');
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/email-already-in-use') {
        notify('Bu e-posta adresi zaten kayıtlı. Giriş yapmayı deneyin.');
      } else if (code === 'auth/weak-password') {
        notify('Şifre çok zayıf. En az 6 karakter kullanın.');
      } else {
        notify('Kayıt oluşturulamadı: ' + (err?.message || code));
      }
    } finally {
      registerInProgressRef.current = false;
    }
  };

  const handleLogout = async () => {
    try {
      if (auth) await signOut(auth);
    } catch (_) {}
    setLoggedIn(false);
    setAppointments([]);
    setCustomers([]);
    setTransactions([]);
    setServices([]);
    setStaffList([]);
    notify('Çıkış yapıldı.');
  };

  // ============================================================================
  // MEDYA, WHATSAPP VE EXCEL (CSV) İŞLEMLERİ
  // ============================================================================
  const pickImageAsset = async (onSelect) => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      notify('Galeri erişim izni gerekli.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.7
    });
    if (!result.canceled && result.assets && result.assets[0]) {
      onSelect(result.assets[0].uri);
    }
  };

  const openWhatsAppMessage = (phone, text) => {
    const digits = (phone || '').replace(/\D/g, '');
    const intl = digits.startsWith('90')
      ? digits
      : digits.startsWith('0')
      ? '9' + digits
      : '90' + digits;
    const url = 'https://wa.me/' + intl + '?text=' + encodeURIComponent(text);
    Linking.openURL(url).catch(() => notify('WhatsApp uygulaması açılamadı.'));
  };

  const buildAppointmentWhatsAppText = (appt) => {
    const honorific = appt.gender === 'female' ? 'Hanım' : 'Bey';
    const firstName = getFirstNameOnly(appt.customerName);
    const dateText =
      appt.isoDate === todayIso
        ? 'Bugün (' + formatIsoToTr(appt.isoDate) + ')'
        : formatIsoToTr(appt.isoDate);
    let msg =
      'Merhaba ' +
      firstName +
      ' ' +
      honorific +
      ',\n' +
      businessProfile.businessName +
      ' randevu detaylarınız aşağıdadır:\n' +
      '• Tarih: ' +
      dateText +
      '\n' +
      '• Saat: ' +
      appt.time +
      '\n' +
      '• Hizmet: ' +
      appt.service;
    if (appt.price && Number(appt.price) > 0) {
      msg += '\n• Ücret: ₺' + Number(appt.price).toLocaleString('tr-TR');
    }
    if (businessProfile.instagramUrl) {
      msg += '\nInstagram: ' + businessProfile.instagramUrl;
    }
    if (businessProfile.websiteUrl) {
      msg += '\nDeğerlendirme & Web: ' + businessProfile.websiteUrl;
    }
    msg += '\nGörüşmek üzere, iyi günler dileriz.';
    return msg;
  };

  const buildIbanWhatsAppText = ({ customerName, amount, gender }) => {
    const honorific = gender === 'female' ? 'Hanım' : 'Bey';
    const firstName = getFirstNameOnly(customerName);
    const officialName =
      (businessProfile.accountHolder || '').trim() || businessProfile.ownerName || '';
    const ibanVal = (businessProfile.iban || '').trim();
    let msg =
      'Merhaba ' +
      firstName +
      ' ' +
      honorific +
      ',\n' +
      businessProfile.businessName +
      ' işletmemizdeki ödemeniz için hesap bilgilerimiz:\n';
    if (amount && Number(amount) > 0) {
      msg += '• Tutar: ₺' + Number(amount).toLocaleString('tr-TR') + '\n';
    }
    msg += '• IBAN: ' + (ibanVal || 'Belirtilmedi') + '\n';
    if (officialName) {
      msg += '• Alıcı Adı: ' + officialName;
    }
    return msg;
  };

  const shareImageAsset = async (uri, dialogTitle) => {
    if (!uri) {
      notify('Paylaşılacak görsel bulunamadı.');
      return;
    }
    if (!Sharing) {
      notify('Görsel paylaşımı için expo-sharing paketi gereklidir.');
      return;
    }
    try {
      const available = await Sharing.isAvailableAsync();
      if (!available) {
        notify('Bu cihazda görsel paylaşımı desteklenmiyor.');
        return;
      }
      await Sharing.shareAsync(uri, { dialogTitle: dialogTitle || 'Görseli Paylaş' });
    } catch (err) {
      notify('Görsel paylaşılamadı: ' + err.message);
    }
  };

  const handleExportCsv = async () => {
    if (!FileSystem || !Sharing) {
      notify('Excel paylaşımı için expo-file-system ve expo-sharing gereklidir.');
      return;
    }
    try {
      const header = 'Tarih;Tur;Aciklama;Isleyen;Tutar (TL)\n';
      const rows = filteredTx
        .map(
          (t) =>
            `"${t.dateLabel}";"${t.type === 'income' ? 'Gelir' : 'Gider'}";"${(t.title || '').replace(
              /"/g,
              '""'
            )}";"${t.createdBy || ''}";"${t.type === 'income' ? t.amount : -t.amount}"`
        )
        .join('\n');
      const baseDir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
      if (!baseDir) {
        notify('Cihazda geçici dosya dizini bulunamadı.');
        return;
      }
      const uri = baseDir + 'DukkanPlus_Kasa_' + Date.now() + '.csv';
      const utf8Encoding = (FileSystem.EncodingType && FileSystem.EncodingType.UTF8) || 'utf8';
      await FileSystem.writeAsStringAsync(uri, '\uFEFF' + header + rows, {
        encoding: utf8Encoding
      });
      await Sharing.shareAsync(uri, {
        mimeType: 'text/csv',
        UTI: 'public.comma-separated-values-text',
        dialogTitle: 'Kasa Excel Dökümü'
      });
      addLog('Excel Dışa Aktarıldı', filteredTx.length + ' kasa hareketi CSV olarak paylaşıldı');
    } catch (err) {
      notify('Excel oluşturulurken hata oluştu: ' + err.message);
    }
  };

  // ============================================================================
  // RANDEVU, MÜŞTERİ, VERESİYE, HİZMET VE KASA İŞLEMLERİ
  // ============================================================================
  const canManageAppts = isOwner || Boolean(activeStaff?.permissions?.canManageAppointments);
  const canEditCust = isOwner || Boolean(activeStaff?.permissions?.canEditCustomer);
  const canManageCash = isOwner || Boolean(activeStaff?.permissions?.canManageCash);

  const openNewApptModal = (preset = {}) => {
    if (!canManageAppts) {
      notify('Randevu ekleme/düzenleme yetkiniz kapalı!');
      return;
    }
    const targetIso = preset.isoDate || selectedIsoDate || todayIso;
    const availableSlots = generateQuarterHourSlots(targetIso, todayIso);
    setEditingApptId(null);
    setShowApptDatePicker(true);
    setApptForm({
      customerName: preset.customerName || '',
      phone: preset.phone || '',
      gender: preset.gender || 'male',
      service: preset.service || services[0]?.name || '',
      isoDate: targetIso,
      time: preset.time || availableSlots[0] || '15:00',
      price:
        preset.price !== undefined
          ? String(preset.price)
          : services[0]?.price
          ? String(services[0].price)
          : '',
      saveToContacts: preset.saveToContacts !== undefined ? preset.saveToContacts : true
    });
    setIsApptModalOpen(true);
  };

  const openEditApptModal = (appt) => {
    if (!canManageAppts) {
      notify('Randevu düzenleme yetkiniz kapalı!');
      return;
    }
    setEditingApptId(appt.id);
    setShowApptDatePicker(false);
    setApptForm({
      customerName: appt.customerName || '',
      phone: appt.phone || '',
      gender: appt.gender || 'male',
      service: appt.service || '',
      isoDate: appt.isoDate || todayIso,
      time: appt.time || '15:00',
      price: appt.price !== undefined ? String(appt.price) : '',
      saveToContacts: false
    });
    setIsApptModalOpen(true);
  };

  const handleAddAppointment = async () => {
    if (!canManageAppts) {
      notify('Randevu yönetim yetkiniz kapalı!');
      return;
    }
    if (!apptForm.customerName.trim()) {
      notify('Müşteri adını girin.');
      return;
    }
    if (!isValidPhone(apptForm.phone)) {
      notify('Geçerli cep numarası girin (05XX XXX XX XX)');
      return;
    }

    const targetIso = apptForm.isoDate || todayIso;

    if (editingApptId) {
      const prevAppt = appointments.find((a) => a.id === editingApptId);
      const updatedFields = {
        customerName: apptForm.customerName.trim(),
        phone: apptForm.phone,
        gender: apptForm.gender || 'male',
        service: apptForm.service.trim() || 'Hizmet',
        isoDate: targetIso,
        time: apptForm.time.trim() || '15:00',
        price: Number(apptForm.price) || 0
      };
      const res = await cloudWrite(() =>
        updateDoc(
          doc(db, 'shops', businessProfile.shopId, 'appointments', editingApptId),
          updatedFields
        )
      );
      if (!res.ok) {
        notify('Randevu buluta kaydedilemedi: ' + res.error);
        return;
      }
      if (prevAppt) {
        pushUndoAction({ type: 'update_appt', label: 'Randevu Düzenleme', prevAppt: { ...prevAppt } });
      }
      setAppointments((prev) =>
        prev.map((a) => (a.id === editingApptId ? { ...a, ...updatedFields } : a))
      );
      addLog(
        'Randevu Düzenlendi',
        updatedFields.customerName + ' • ' + targetIso + ' ' + updatedFields.time
      );
      setEditingApptId(null);
      setIsApptModalOpen(false);
      notify('Randevu güncellendi!');
      return;
    }

    const id = 'a-' + Date.now();
    const item = {
      id,
      customerName: apptForm.customerName.trim(),
      phone: apptForm.phone,
      gender: apptForm.gender || 'male',
      service: apptForm.service.trim() || 'Hizmet',
      isoDate: targetIso,
      time: apptForm.time.trim() || '15:00',
      price: Number(apptForm.price) || 0,
      status: 'pending',
      createdBy: activeStaff?.name || 'Yetkili'
    };

    const apptWrite = await cloudWrite(() =>
      setDoc(doc(db, 'shops', businessProfile.shopId, 'appointments', id), item)
    );
    if (!apptWrite.ok) {
      notify('Randevu buluta kaydedilemedi: ' + apptWrite.error);
      return;
    }

    setAppointments((prev) => [item, ...prev]);
    setSelectedIsoDate(targetIso);
    setIsDayDrawerOpen(true);

    let createdCustId = null;
    const exists = customers.some(
      (c) => c.name.toLowerCase() === item.customerName.toLowerCase()
    );
    if (!exists && apptForm.saveToContacts && activeStaff?.permissions?.canAddCustomer) {
      const custId = 'c-' + Date.now();
      const newCust = {
        id: custId,
        name: item.customerName,
        phone: item.phone,
        gender: item.gender,
        note: item.service + ' randevusundan eklendi',
        debt: 0,
        createdBy: activeStaff?.name || 'Yetkili'
      };
      const custWrite = await cloudWrite(() =>
        setDoc(doc(db, 'shops', businessProfile.shopId, 'customers', custId), newCust)
      );
      if (custWrite.ok) {
        createdCustId = custId;
        setCustomers((prev) => [newCust, ...prev]);
      }
    }

    pushUndoAction({
      type: 'create_appt',
      label: 'Yeni Randevu (' + item.customerName + ')',
      apptId: id,
      createdCustId
    });
    addLog('Yeni Randevu', item.customerName + ' • ' + item.isoDate + ' ' + item.time);
    setIsApptModalOpen(false);
    setApptConfirmModal({
      appt: item,
      messageText: buildAppointmentWhatsAppText(item)
    });
  };

  // Atomik Tahsilat (Firestore Transaction + Deterministik ID + Rules Eşleşmesi)
  const handleCompleteCash = async (appt) => {
    if (!activeStaff?.permissions?.canTakePayment) {
      notify('Ödeme alma yetkiniz kapalı!');
      return;
    }
    if (appt.status !== 'pending' || processingApptIdsRef.current.has(appt.id)) {
      notify('Bu randevu zaten işleniyor veya tahsil edilmiş.');
      return;
    }
    if (!db || !businessProfile.shopId) {
      notify('Bulut bağlantısı olmadan tahsilat yapılamaz.');
      return;
    }
    const priceVal = Number(appt.price) || 0;
    if (priceVal <= 0) {
      notify('Tahsilat için randevu ücreti 0 TL\'den büyük olmalıdır.');
      return;
    }

    processingApptIdsRef.current.add(appt.id);
    setProcessingApptIds((prev) => ({ ...prev, [appt.id]: true }));

    try {
      const d = new Date();
      const txId = 'tx_appt_' + appt.id;
      const apptRef = doc(db, 'shops', businessProfile.shopId, 'appointments', appt.id);
      const txRef = doc(db, 'shops', businessProfile.shopId, 'transactions', txId);

      const txPayload = {
        id: txId,
        txSource: 'appointment',
        appointmentId: appt.id,
        type: 'income',
        title: appt.customerName + ' - ' + appt.service,
        amount: priceVal,
        day: d.getDate(),
        month: d.getMonth(),
        year: d.getFullYear(),
        dateLabel: 'Bugün, ' + appt.time,
        createdBy: activeStaff?.name || 'Yetkili'
      };

      await runTransaction(db, async (transaction) => {
        const apptSnap = await transaction.get(apptRef);
        if (!apptSnap.exists()) {
          throw new Error('Randevu kaydı sunucuda bulunamadı.');
        }
        const serverAppt = apptSnap.data();
        if (serverAppt.status !== 'pending') {
          throw new Error('Bu randevu daha önce tahsil edilmiş veya veresiyeye aktarılmış.');
        }
        const serverPrice = Number(serverAppt.price) || 0;
        if (serverPrice <= 0) {
          throw new Error('Tahsilat için randevu ücreti 0 TL\'den büyük olmalıdır.');
        }
        const existingTxSnap = await transaction.get(txRef);
        if (existingTxSnap.exists()) {
          throw new Error('Bu randevu için kasa tahsilatı zaten yapılmış.');
        }
        txPayload.amount = serverPrice;
        transaction.update(apptRef, { status: 'completed', paymentTxId: txId });
        transaction.set(txRef, txPayload);
      });

      pushUndoAction({
        type: 'complete_cash',
        label: 'Peşin Tahsilat (' + appt.customerName + ')',
        prevAppt: { ...appt },
        txId
      });
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === appt.id ? { ...a, status: 'completed', paymentTxId: txId } : a
        )
      );
      setTransactions((prev) => [txPayload, ...prev]);
      addLog('Peşin Tahsilat', appt.customerName + ' • ₺' + txPayload.amount);
      notify('₺' + txPayload.amount + ' tahsil edildi!');
    } catch (err) {
      notify(err?.message || 'Tahsilat işlemi tamamlanamadı.');
    } finally {
      processingApptIdsRef.current.delete(appt.id);
      setProcessingApptIds((prev) => {
        const next = { ...prev };
        delete next[appt.id];
        return next;
      });
    }
  };

  // Atomik Veresiyeye Aktarma (Çift Tıklama, Mükerrer Borç ve Yeni Müşteri Rules Korumalı)
  const handleApptToCredit = async (appt) => {
    if (!activeStaff?.permissions?.canTakePayment) {
      notify('Veresiyeye aktarma için tahsilat yetkiniz olmalıdır.');
      return;
    }
    if (appt.status !== 'pending' || processingApptIdsRef.current.has(appt.id)) {
      notify('Bu randevu zaten işleniyor veya tamamlanmış.');
      return;
    }
    if (!db || !businessProfile.shopId) {
      notify('Bulut bağlantısı olmadan veresiye işlenemez.');
      return;
    }

    processingApptIdsRef.current.add(appt.id);
    setProcessingApptIds((prev) => ({ ...prev, [appt.id]: true }));

    try {
      const existing = customers.find(
        (c) => c.name.toLowerCase() === appt.customerName.toLowerCase()
      );
      const apptRef = doc(db, 'shops', businessProfile.shopId, 'appointments', appt.id);
      const custId = existing ? existing.id : 'c_appt_' + appt.id;
      const custRef = doc(db, 'shops', businessProfile.shopId, 'customers', custId);
      let creditedAmount = Number(appt.price) || 0;
      let prevDebtBeforeCredit = existing ? Number(existing.debt) || 0 : 0;
      let createdNewCustomer = !existing;

      await runTransaction(db, async (transaction) => {
        const apptSnap = await transaction.get(apptRef);
        if (!apptSnap.exists()) {
          throw new Error('Randevu kaydı bulunamadı.');
        }
        const serverAppt = apptSnap.data();
        if (serverAppt.status !== 'pending') {
          throw new Error('Bu randevu zaten işlenmiş.');
        }
        creditedAmount = Number(serverAppt.price) || 0;
        if (creditedAmount <= 0) {
          throw new Error('Veresiyeye aktarmak için randevu ücreti 0 TL\'den büyük olmalıdır.');
        }
        const custSnap = await transaction.get(custRef);
        if (custSnap.exists()) {
          createdNewCustomer = false;
          const curDebt = Number(custSnap.data().debt) || 0;
          prevDebtBeforeCredit = curDebt;
          // Rules uyumlu olarak yalnızca debt, lastCreditApptId ve updatedAt güncellenir
          transaction.update(custRef, {
            debt: curDebt + creditedAmount,
            lastCreditApptId: appt.id,
            updatedAt: formatNowLabel()
          });
        } else {
          createdNewCustomer = true;
          // P1: Personel yeni müşteriye veresiye aktarırken creditApptId ile atomik doğrulama yapılır
          transaction.set(custRef, {
            id: custId,
            creditApptId: appt.id,
            name: appt.customerName,
            phone: appt.phone,
            gender: appt.gender || 'male',
            note: 'Veresiye randevu',
            debt: creditedAmount,
            createdBy: activeStaff?.name || 'Yetkili'
          });
        }
        transaction.update(apptRef, { status: 'credit', creditCustomerId: custId });
      });

      pushUndoAction({
        type: 'appt_to_credit',
        label: 'Veresiyeye Aktarma (' + appt.customerName + ')',
        prevAppt: { ...appt },
        custId,
        prevDebt: prevDebtBeforeCredit,
        createdNewCustomer
      });
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === appt.id ? { ...a, status: 'credit', creditCustomerId: custId } : a
        )
      );
      addLog('Veresiyeye Aktarıldı', appt.customerName + ' • ₺' + creditedAmount);
      notify(appt.customerName + ' veresiyesine ₺' + creditedAmount + ' eklendi!');
    } catch (err) {
      notify(err?.message || 'Veresiye işlemi tamamlanamadı.');
    } finally {
      processingApptIdsRef.current.delete(appt.id);
      setProcessingApptIds((prev) => {
        const next = { ...prev };
        delete next[appt.id];
        return next;
      });
    }
  };

  // Atomik Veresiye Borç Yazma ve Tahsilat (Borç düşümü + Kasa kaydı tek Firestore Transaction içinde)
  const handleDebtAction = async () => {
    const val = Number(debtForm.amount);
    if (!debtModal || val <= 0) return;
    const { mode, customer } = debtModal;
    if (mode === 'add' && !isOwner) {
      notify('Manuel borç yazma yetkisi yalnızca işletme sahibine aittir.');
      return;
    }
    if (mode === 'pay' && !activeStaff?.permissions?.canTakePayment) {
      notify('Ödeme tahsilat yetkiniz kapalı!');
      return;
    }
    if (!db || !businessProfile.shopId) {
      notify('Bulut bağlantısı olmadan işlem yapılamaz.');
      return;
    }

    try {
      const custRef = doc(db, 'shops', businessProfile.shopId, 'customers', customer.id);
      const d = new Date();
      const txId = 'tx_debt_' + customer.id + '_' + Date.now();
      const txRef = doc(db, 'shops', businessProfile.shopId, 'transactions', txId);

      let finalDebt = 0;
      let prevDebtVal = Number(customer.debt) || 0;
      let paidAmount = 0;
      let createdTx = null;

      await runTransaction(db, async (transaction) => {
        const custSnap = await transaction.get(custRef);
        if (!custSnap.exists()) {
          throw new Error('Müşteri kaydı sunucuda bulunamadı.');
        }
        const curDebt = Number(custSnap.data().debt) || 0;
        prevDebtVal = curDebt;

        if (mode === 'add') {
          finalDebt = curDebt + val;
          transaction.update(custRef, {
            debt: finalDebt,
            updatedAt: formatNowLabel()
          });
          return;
        }

        // P1 Düzeltmesi: Borç 0 ise sahte kasa kaydı oluşmasını engelle
        paidAmount = Math.min(val, curDebt);
        if (paidAmount <= 0) {
          throw new Error('Bu müşterinin tahsil edilecek açık borcu bulunmuyor.');
        }

        finalDebt = curDebt - paidAmount;
        createdTx = {
          id: txId,
          txSource: 'debt_payment',
          customerId: customer.id,
          type: 'income',
          title: customer.name + ' - Veresiye Tahsilat',
          amount: paidAmount,
          day: d.getDate(),
          month: d.getMonth(),
          year: d.getFullYear(),
          dateLabel: 'Bugün',
          createdBy: activeStaff?.name || 'Yetkili'
        };

        // Rules uyumlu olarak yalnızca debt, lastPaymentTxId ve updatedAt güncellenir
        transaction.update(custRef, {
          debt: finalDebt,
          lastPaymentTxId: txId,
          updatedAt: formatNowLabel()
        });
        transaction.set(txRef, createdTx);
      });

      if (createdTx) {
        pushUndoAction({
          type: 'debt_pay',
          label: 'Veresiye Tahsilat (' + customer.name + ')',
          custId: customer.id,
          prevDebt: prevDebtVal,
          txId
        });
      } else {
        pushUndoAction({
          type: 'debt_add',
          label: 'Veresiye Borç Yazma (' + customer.name + ')',
          custId: customer.id,
          prevDebt: prevDebtVal
        });
      }
      setCustomers((prev) =>
        prev.map((c) => (c.id === customer.id ? { ...c, debt: finalDebt } : c))
      );
      if (createdTx) {
        setTransactions((prev) => [createdTx, ...prev]);
        addLog('Veresiye Tahsilat', customer.name + ' • ₺' + paidAmount);
      } else {
        addLog('Veresiye Borç Yazıldı', customer.name + ' • ₺' + val);
      }

      setDebtModal(null);
      setDebtForm({ amount: '' });
      notify(mode === 'add' ? 'Veresiye borcu işlendi!' : 'Tahsilat kasaya aktarıldı!');
    } catch (err) {
      notify('Veresiye işlemi tamamlanamadı: ' + (err?.message || 'Bilinmeyen hata'));
    }
  };

  const openEditCustomerModal = (c) => {
    if (!canEditCust) {
      notify('Müşteri bilgisi düzenleme yetkiniz kapalı!');
      return;
    }
    setEditingCustomerId(c.id);
    setCustForm({
      name: c.name || '',
      phone: c.phone || '',
      gender: c.gender || 'male',
      note: c.note || ''
    });
    setIsCustomerModalOpen(true);
  };

  const handleDeleteCustomer = async (c) => {
    if (!isOwner) {
      notify('Müşteri silme yetkisi yalnızca işletme sahibine aittir.');
      return;
    }
    const res = await cloudWrite(() =>
      deleteDoc(doc(db, 'shops', businessProfile.shopId, 'customers', c.id))
    );
    if (!res.ok) {
      notify('Müşteri silinemedi: ' + res.error);
      return;
    }
    pushUndoAction({ type: 'delete_cust', label: 'Müşteri Silme (' + c.name + ')', prevCust: { ...c } });
    setCustomers((prev) => prev.filter((item) => item.id !== c.id));
    addLog('Müşteri Silindi', c.name);
    notify(c.name + ' rehberden silindi.');
  };

  const openEditTxModal = (tx) => {
    if (!isOwner) {
      notify('Kasa hareketi düzenleme yalnızca işletme sahibine aittir.');
      return;
    }
    setEditingTxId(tx.id);
    setTxForm({ title: tx.title || '', amount: String(tx.amount || '') });
    setTxModalType(tx.type || 'income');
  };

  const handleDeleteTx = async (tx) => {
    if (!isOwner) {
      notify('Kasa hareketi silme yalnızca işletme sahibine aittir.');
      return;
    }
    const res = await cloudWrite(() =>
      deleteDoc(doc(db, 'shops', businessProfile.shopId, 'transactions', tx.id))
    );
    if (!res.ok) {
      notify('Kasa işlemi silinemedi: ' + res.error);
      return;
    }
    pushUndoAction({ type: 'delete_tx', label: 'Kasa İşlemi Silme', prevTx: { ...tx } });
    setTransactions((prev) => prev.filter((item) => item.id !== tx.id));
    addLog('Kasa İşlemi Silindi', tx.title + ' • ₺' + tx.amount);
    notify('Kasa işlemi silindi.');
  };

  const handleTxSubmit = async () => {
    const val = Number(txForm.amount);
    if (!txForm.title.trim() || val <= 0) {
      notify('Açıklama ve 0\'dan büyük bir tutar girin.');
      return;
    }
    if (txModalType === 'expense' && !isOwner) {
      notify('Gider ekleme yetkisi yalnızca işletme sahibine aittir.');
      return;
    }
    if (txModalType === 'income' && !canManageCash) {
      notify('Manuel gelir ekleme yetkiniz kapalı!');
      return;
    }

    if (editingTxId) {
      const prevTx = transactions.find((t) => t.id === editingTxId);
      const updatedFields = {
        type: txModalType,
        title: txForm.title.trim(),
        amount: val
      };
      const res = await cloudWrite(() =>
        updateDoc(
          doc(db, 'shops', businessProfile.shopId, 'transactions', editingTxId),
          updatedFields
        )
      );
      if (!res.ok) {
        notify('Kasa işlemi güncellenemedi: ' + res.error);
        return;
      }
      if (prevTx) {
        pushUndoAction({ type: 'update_tx', label: 'Kasa İşlemi Düzenleme', prevTx: { ...prevTx } });
      }
      setTransactions((prev) =>
        prev.map((t) => (t.id === editingTxId ? { ...t, ...updatedFields } : t))
      );
      addLog('Kasa İşlemi Düzenlendi', updatedFields.title + ' • ₺' + updatedFields.amount);
      setEditingTxId(null);
      setTxModalType(null);
      setTxForm({ title: '', amount: '' });
      notify('Kasa işlemi güncellendi!');
      return;
    }

    const d = new Date();
    const txId = 't-' + Date.now();
    const tx = {
      id: txId,
      txSource: 'manual',
      type: txModalType,
      title: txForm.title.trim(),
      amount: val,
      day: d.getDate(),
      month: selectedMonth,
      year: selectedYear,
      dateLabel: d.getDate() + ' ' + MONTHS_TR[selectedMonth],
      createdBy: activeStaff?.name || 'Yetkili'
    };
    const res = await cloudWrite(() =>
      setDoc(doc(db, 'shops', businessProfile.shopId, 'transactions', txId), tx)
    );
    if (!res.ok) {
      notify('Kasa işlemi kaydedilemedi: ' + res.error);
      return;
    }
    pushUndoAction({
      type: 'create_tx',
      label: txModalType === 'income' ? 'Gelir Ekleme' : 'Gider Ekleme',
      txId
    });
    setTransactions((prev) => [tx, ...prev]);
    addLog(
      txModalType === 'income' ? 'Gelir Eklendi' : 'Gider Eklendi',
      tx.title + ' • ₺' + tx.amount
    );
    setTxModalType(null);
    setTxForm({ title: '', amount: '' });
    notify(txModalType === 'income' ? 'Gelir kasaya eklendi!' : 'Gider kasadan düşüldü!');
  };

  const openEditServiceModal = (srv) => {
    if (!isOwner) {
      notify('Hizmet düzenleme yalnızca işletme sahibine aittir.');
      return;
    }
    setEditingServiceId(srv.id);
    setServiceForm({
      name: srv.name || '',
      price: srv.price !== undefined ? String(srv.price) : '',
      duration: srv.duration || '30 dk'
    });
    setIsServiceModalOpen(true);
  };

  const handleAddService = async () => {
    if (!isOwner) {
      notify('Hizmet yönetimi yalnızca işletme sahibine aittir.');
      return;
    }
    if (!serviceForm.name.trim()) {
      notify('Hizmet adını girin.');
      return;
    }

    if (editingServiceId) {
      const prevSrv = services.find((s) => s.id === editingServiceId);
      const updatedFields = {
        name: serviceForm.name.trim(),
        price: Number(serviceForm.price) || 0,
        duration: serviceForm.duration.trim() || '30 dk'
      };
      const res = await cloudWrite(() =>
        updateDoc(
          doc(db, 'shops', businessProfile.shopId, 'services', editingServiceId),
          updatedFields
        )
      );
      if (!res.ok) {
        notify('Hizmet güncellenemedi: ' + res.error);
        return;
      }
      if (prevSrv) {
        pushUndoAction({ type: 'update_srv', label: 'Hizmet Düzenleme', prevSrv: { ...prevSrv } });
      }
      setServices((prev) =>
        prev.map((s) => (s.id === editingServiceId ? { ...s, ...updatedFields } : s))
      );
      addLog('Hizmet Düzenlendi', updatedFields.name + ' • ₺' + updatedFields.price);
      setEditingServiceId(null);
      setServiceForm({ name: '', price: '', duration: '30 dk' });
      setIsServiceModalOpen(false);
      notify('Hizmet güncellendi!');
      return;
    }

    const id = 'srv-' + Date.now();
    const srv = {
      id,
      name: serviceForm.name.trim(),
      price: Number(serviceForm.price) || 0,
      duration: serviceForm.duration.trim() || '30 dk'
    };
    const res = await cloudWrite(() =>
      setDoc(doc(db, 'shops', businessProfile.shopId, 'services', id), srv)
    );
    if (!res.ok) {
      notify('Hizmet kaydedilemedi: ' + res.error);
      return;
    }
    pushUndoAction({ type: 'create_srv', label: 'Hizmet Ekleme (' + srv.name + ')', srvId: id });
    setServices((prev) => [srv, ...prev]);
    addLog('Hizmet Eklendi', srv.name + ' • ₺' + srv.price);
    setServiceForm({ name: '', price: '', duration: '30 dk' });
    setIsServiceModalOpen(false);
    notify('Hizmet kaydedildi!');
  };

  const handleDeleteService = async (srv) => {
    if (!isOwner) return;
    const res = await cloudWrite(() =>
      deleteDoc(doc(db, 'shops', businessProfile.shopId, 'services', srv.id))
    );
    if (!res.ok) {
      notify('Hizmet silinemedi: ' + res.error);
      return;
    }
    pushUndoAction({ type: 'delete_srv', label: 'Hizmet Silme (' + srv.name + ')', prevSrv: { ...srv } });
    setServices((prev) => prev.filter((s) => s.id !== srv.id));
    addLog('Hizmet Silindi', srv.name);
    notify('Hizmet silindi.');
  };

  const handleSaveSettings = async () => {
    if (!isOwner) {
      notify('İşletme ayarları yalnızca işletme sahibi tarafından güncellenebilir.');
      return;
    }
    // ownerUid alanı kurallar gereği mevcut değeriyle korunur, değiştirilemez
    const safeProfile = sanitizeProfile({
      ...businessProfile,
      ownerUid: businessProfile.ownerUid
    });
    const res = await cloudWrite(() =>
      updateDoc(doc(db, 'shops', safeProfile.shopId), safeProfile)
    );
    if (!res.ok) {
      notify('Ayarlar buluta kaydedilemedi: ' + res.error);
      return;
    }
    await saveThemePreference(safeProfile.themeKey);
    addLog('Ayarlar Güncellendi', 'İşletme profili, IBAN ve tema bilgileri kaydedildi');
    notify('İşletme ayarları kaydedildi!');
  };

  // Personel Yetkisini Firestore'a Kalıcı Olarak Kaydet
  const handleToggleStaffPermission = async (member, permKey, val) => {
    if (!isOwner || member.isOwner) return;
    const nextPerms = { ...member.permissions, [permKey]: val };
    const res = await cloudWrite(() =>
      updateDoc(doc(db, 'shops', businessProfile.shopId, 'staff', member.id), {
        permissions: nextPerms
      })
    );
    if (!res.ok) {
      notify('Personel yetkisi güncellenemedi: ' + res.error);
      return;
    }
    setStaffList((prev) =>
      prev.map((s) => (s.id === member.id ? { ...s, permissions: nextPerms } : s))
    );
    addLog('Personel Yetkisi Güncellendi', member.name + ' • ' + permKey + ': ' + (val ? 'Açık' : 'Kapalı'));
    notify('Yetki güncellendi!');
  };

  // ============================================================================
  // HESAPLANAN VERİLER (USEMEMO)
  // ============================================================================
  const calendarCells = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1);
    const offset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const list = [];
    for (let i = 0; i < offset; i++) list.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const iso =
        calYear +
        '-' +
        String(calMonth + 1).padStart(2, '0') +
        '-' +
        String(d).padStart(2, '0');
      const dayAppts = appointments
        .filter((a) => (a.isoDate || todayIso) === iso)
        .sort((x, y) => (x.time || '').localeCompare(y.time || ''));
      list.push({ day: d, iso, appts: dayAppts });
    }
    return list;
  }, [calYear, calMonth, appointments, todayIso]);

  const todayAppts = useMemo(() => {
    return appointments
      .filter((a) => (a.isoDate || todayIso) === todayIso)
      .sort((x, y) => (x.time || '').localeCompare(y.time || ''));
  }, [appointments, todayIso]);

  const selectedDayAppts = useMemo(() => {
    return appointments
      .filter((a) => (a.isoDate || todayIso) === selectedIsoDate)
      .sort((x, y) => (x.time || '').localeCompare(y.time || ''));
  }, [appointments, selectedIsoDate, todayIso]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.phone || '').includes(q) ||
        (c.note || '').toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  const filteredTx = useMemo(() => {
    const todayD = new Date();
    return transactions.filter((t) => {
      if (ledgerPeriod === 'daily') {
        return (
          t.day === todayD.getDate() &&
          t.month === todayD.getMonth() &&
          t.year === todayD.getFullYear()
        );
      }
      if (ledgerPeriod === 'monthly') {
        return t.month === selectedMonth && t.year === selectedYear;
      }
      return t.year === selectedYear;
    });
  }, [transactions, ledgerPeriod, selectedMonth, selectedYear]);

  const stats = useMemo(() => {
    const inc = filteredTx
      .filter((t) => t.type === 'income')
      .reduce((s, x) => s + (Number(x.amount) || 0), 0);
    const exp = filteredTx
      .filter((t) => t.type === 'expense')
      .reduce((s, x) => s + (Number(x.amount) || 0), 0);
    const rec = customers.reduce((s, c) => s + (Number(c.debt) || 0), 0);
    return { inc, exp, net: inc - exp, rec };
  }, [filteredTx, customers]);

  // ============================================================================
  // ORTAK MODALLAR (2FA + ŞİFRE SIFIRLAMA)
  // ============================================================================
  const renderTwoFactorModal = () => (
    <Modal visible={Boolean(twoFactorModal)} transparent animationType="slide">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.modalBackdrop}
      >
        <View style={styles.modalSheet}>
          <ScrollView keyboardShouldPersistTaps="always">
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>
                {twoFactorModal?.mode === 'setup'
                  ? '2 Aşamalı Doğrulama Kurulumu'
                  : twoFactorModal?.mode === 'disable'
                  ? '2FA Kapatma Doğrulaması'
                  : 'Giriş Güvenlik Doğrulaması'}
              </Text>
              <TouchableOpacity onPress={handleCloseTwoFactorModal}>
                <X size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            {twoFactorModal?.step === 'channel' ? (
              <View style={{ marginTop: 12, gap: 10 }}>
                <Text style={styles.cardSub}>
                  Girişlerde 6 haneli tek kullanımlık doğrulama kodu aşağıdaki e-posta adresine
                  gönderilecektir:
                </Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="ornek@eposta.com"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={twoFactorModal.target}
                  onChangeText={(v) =>
                    setTwoFactorModal((prev) => (prev ? { ...prev, target: v } : null))
                  }
                />
                <TouchableOpacity
                  disabled={twoFactorModal.sending}
                  onPress={() =>
                    sendTwoFactorCodeInternal({
                      mode: twoFactorModal.mode,
                      target: twoFactorModal.target,
                      shopId: businessProfile.shopId
                    })
                  }
                  style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
                >
                  <Text style={styles.primaryBtnTxt}>
                    {twoFactorModal.sending ? 'Kod Gönderiliyor...' : 'Doğrulama Kodu Gönder'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ marginTop: 12, gap: 10 }}>
                <Text style={styles.cardSub}>
                  {maskContact('email', twoFactorModal?.target)} adresine gönderilen 6 haneli kodu
                  girin.
                </Text>
                {twoFactorModal?.deliveryWarning ? (
                  <Text style={{ fontSize: 11, color: '#b45309', fontWeight: '700' }}>
                    {twoFactorModal.deliveryWarning}
                  </Text>
                ) : null}
                <TextInput
                  style={[styles.modalInput, { textAlign: 'center', letterSpacing: 6, fontSize: 18 }]}
                  placeholder="000000"
                  placeholderTextColor="#94a3b8"
                  keyboardType="number-pad"
                  maxLength={6}
                  value={twoFactorModal?.inputCode || ''}
                  onChangeText={(v) =>
                    setTwoFactorModal((prev) =>
                      prev ? { ...prev, inputCode: v.replace(/\D/g, '') } : null
                    )
                  }
                />
                <TouchableOpacity
                  disabled={twoFactorModal?.sending}
                  onPress={handleVerifyTwoFactorCode}
                  style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
                >
                  <Text style={styles.primaryBtnTxt}>
                    {twoFactorModal?.sending ? 'Doğrulanıyor...' : 'Kodu Doğrula'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={(twoFactorModal?.resendTimer || 0) > 0 || twoFactorModal?.sending}
                  onPress={() =>
                    sendTwoFactorCodeInternal({
                      mode: twoFactorModal.mode,
                      target: twoFactorModal.target,
                      shopId: businessProfile.shopId
                    })
                  }
                  style={{ alignItems: 'center', paddingVertical: 6 }}
                >
                  <Text style={[styles.cardSub, { fontWeight: '800', color: theme.primary }]}>
                    {(twoFactorModal?.resendTimer || 0) > 0
                      ? 'Tekrar gönder (' + twoFactorModal.resendTimer + ' sn)'
                      : 'Kodu Tekrar Gönder'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  const renderPasswordResetModal = () => (
    <Modal visible={Boolean(passwordFlow)} transparent animationType="slide">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.modalBackdrop}
      >
        <View style={styles.modalSheet}>
          <ScrollView keyboardShouldPersistTaps="always">
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>
                {passwordFlow?.mode === 'forgot' ? 'Şifremi Unuttum' : 'Şifre Değiştir'}
              </Text>
              <TouchableOpacity onPress={() => setPasswordFlow(null)}>
                <X size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            {passwordFlow?.mode === 'forgot' ? (
              <View style={{ marginTop: 12, gap: 10 }}>
                <Text style={styles.cardSub}>
                  Kayıtlı e-posta adresinize güvenli şifre sıfırlama bağlantısı gönderilecektir.
                </Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="ornek@eposta.com"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={passwordFlow.targetContact}
                  onChangeText={(v) =>
                    setPasswordFlow((prev) => (prev ? { ...prev, targetContact: v } : null))
                  }
                />
                <TouchableOpacity
                  disabled={passwordFlow.submitting}
                  onPress={handlePasswordFlowSubmit}
                  style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
                >
                  <Text style={styles.primaryBtnTxt}>
                    {passwordFlow.submitting ? 'Gönderiliyor...' : 'Sıfırlama Bağlantısı Gönder'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ marginTop: 12, gap: 10 }}>
                <Text style={styles.cardSub}>
                  Güvenliğiniz için mevcut şifrenizi ve yeni şifrenizi girin.
                </Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="Mevcut Şifreniz"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry={!showResetPass}
                  value={passwordFlow?.currentPassword || ''}
                  onChangeText={(v) =>
                    setPasswordFlow((prev) => (prev ? { ...prev, currentPassword: v } : null))
                  }
                />
                <TextInput
                  style={styles.modalInput}
                  placeholder="Yeni Şifre (en az 6 karakter)"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry={!showResetPass}
                  value={passwordFlow?.newPassword || ''}
                  onChangeText={(v) =>
                    setPasswordFlow((prev) => (prev ? { ...prev, newPassword: v } : null))
                  }
                />
                <TextInput
                  style={styles.modalInput}
                  placeholder="Yeni Şifre (Tekrar)"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry={!showResetPass}
                  value={passwordFlow?.confirmPassword || ''}
                  onChangeText={(v) =>
                    setPasswordFlow((prev) => (prev ? { ...prev, confirmPassword: v } : null))
                  }
                />
                <TouchableOpacity
                  onPress={() => setShowResetPass((prev) => !prev)}
                  style={{ alignSelf: 'flex-end' }}
                >
                  <Text style={[styles.cardSub, { fontWeight: '700' }]}>
                    {showResetPass ? 'Şifreyi Gizle' : 'Şifreyi Göster'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={passwordFlow?.submitting}
                  onPress={handlePasswordFlowSubmit}
                  style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
                >
                  <Text style={styles.primaryBtnTxt}>
                    {passwordFlow?.submitting ? 'Güncelleniyor...' : 'Şifreyi Güncelle'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  // ============================================================================
  // GİRİŞ & KAYIT EKRANI
  // ============================================================================
  if (!loggedIn) {
    return (
      <SafeAreaView style={[styles.authScreen, { backgroundColor: theme.dark }]}>
        <StatusBar barStyle="light-content" />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1, justifyContent: 'center' }}
        >
          <ScrollView contentContainerStyle={styles.authScroll} keyboardShouldPersistTaps="always">
            <View style={styles.authCard}>
              <View style={styles.brandRow}>
                <View style={[styles.brandBadge, { backgroundColor: theme.primary }]}>
                  <Store size={20} color="#fff" />
                </View>
                <View>
                  <Text style={[styles.brandTitle, { color: theme.primary }]}>DÜKKANPLUS</Text>
                  <Text style={styles.brandSub}>Akıllı Esnaf & İşletme Yönetimi</Text>
                </View>
              </View>

              <View style={styles.authSwitchRow}>
                <TouchableOpacity
                  onPress={() => setAuthMode('login')}
                  style={[
                    styles.authSwitchBtn,
                    authMode === 'login' && { backgroundColor: theme.dark }
                  ]}
                >
                  <Text
                    style={[styles.authSwitchTxt, authMode === 'login' && styles.authSwitchTxtActive]}
                  >
                    Giriş Yap
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setAuthMode('register')}
                  style={[
                    styles.authSwitchBtn,
                    authMode === 'register' && { backgroundColor: theme.dark }
                  ]}
                >
                  <Text
                    style={[
                      styles.authSwitchTxt,
                      authMode === 'register' && styles.authSwitchTxtActive
                    ]}
                  >
                    Hesap Oluştur
                  </Text>
                </TouchableOpacity>
              </View>

              {authMode === 'login' ? (
                <View style={styles.formGap}>
                  <Text style={styles.authHeading}>Tekrar Hoş Geldin</Text>
                  <Text style={styles.authDesc}>
                    İşletme veya davetli personel hesabınla giriş yap
                  </Text>

                  <Text style={styles.inputLabel}>E-Posta Adresi</Text>
                  <TouchableOpacity
                    activeOpacity={1}
                    onPress={() => loginIdRef.current && loginIdRef.current.focus()}
                    style={styles.inputWrap}
                  >
                    <Mail size={16} color="#94a3b8" />
                    <TextInput
                      ref={loginIdRef}
                      style={styles.inputField}
                      placeholder="ornek@dukkan.com"
                      placeholderTextColor="#94a3b8"
                      autoCapitalize="none"
                      keyboardType="email-address"
                      value={loginIdentifier}
                      onChangeText={setLoginIdentifier}
                    />
                  </TouchableOpacity>

                  <Text style={styles.inputLabel}>Şifre</Text>
                  <TouchableOpacity
                    activeOpacity={1}
                    onPress={() => loginPassRef.current && loginPassRef.current.focus()}
                    style={styles.inputWrap}
                  >
                    <Lock size={16} color="#94a3b8" />
                    <TextInput
                      ref={loginPassRef}
                      style={styles.inputField}
                      placeholder="••••••••"
                      placeholderTextColor="#94a3b8"
                      secureTextEntry={!showLoginPass}
                      value={loginPassword}
                      onChangeText={setLoginPassword}
                    />
                    <TouchableOpacity
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      onPress={() => setShowLoginPass(!showLoginPass)}
                    >
                      {showLoginPass ? (
                        <EyeOff size={16} color="#64748b" />
                      ) : (
                        <Eye size={16} color="#64748b" />
                      )}
                    </TouchableOpacity>
                  </TouchableOpacity>

                  <View style={[styles.rowBetween, { marginTop: 6 }]}>
                    <TouchableOpacity
                      onPress={() => setRememberMe(!rememberMe)}
                      style={[styles.rowCenter, { gap: 8 }]}
                    >
                      <Switch
                        value={rememberMe}
                        onValueChange={setRememberMe}
                        trackColor={{ false: '#cbd5e1', true: theme.primary }}
                      />
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155' }}>
                        Beni Hatırla
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity onPress={openForgotPasswordModal}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: theme.primary }}>
                        Şifremi Unuttum
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    onPress={handleLogin}
                    style={[styles.primaryBtn, { backgroundColor: theme.dark }]}
                  >
                    <Text style={styles.primaryBtnTxt}>Giriş Yap</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.formGap}>
                  <Text style={styles.authHeading}>İşletmeni Oluştur</Text>
                  <Text style={styles.authDesc}>
                    Yeni işletme aç veya davet edildiğin e-postayla katıl
                  </Text>

                  <Text style={styles.inputLabel}>İşletme Adı *</Text>
                  <TouchableOpacity
                    activeOpacity={1}
                    onPress={() => regBizRef.current && regBizRef.current.focus()}
                    style={styles.inputWrap}
                  >
                    <Building2 size={16} color="#94a3b8" />
                    <TextInput
                      ref={regBizRef}
                      style={styles.inputField}
                      placeholder="Örn: Yıldız Ticaret"
                      placeholderTextColor="#94a3b8"
                      value={registerForm.businessName}
                      onChangeText={(v) => setRegisterForm({ ...registerForm, businessName: v })}
                    />
                  </TouchableOpacity>

                  <Text style={styles.inputLabel}>Ad Soyad *</Text>
                  <TouchableOpacity
                    activeOpacity={1}
                    onPress={() => regOwnerRef.current && regOwnerRef.current.focus()}
                    style={styles.inputWrap}
                  >
                    <User size={16} color="#94a3b8" />
                    <TextInput
                      ref={regOwnerRef}
                      style={styles.inputField}
                      placeholder="Örn: Ahmet Yılmaz"
                      placeholderTextColor="#94a3b8"
                      value={registerForm.ownerName}
                      onChangeText={(v) => setRegisterForm({ ...registerForm, ownerName: v })}
                    />
                  </TouchableOpacity>

                  <Text style={styles.inputLabel}>Telefon Numarası (Opsiyonel)</Text>
                  <TouchableOpacity
                    activeOpacity={1}
                    onPress={() => regPhoneRef.current && regPhoneRef.current.focus()}
                    style={styles.inputWrap}
                  >
                    <Phone size={16} color="#94a3b8" />
                    <TextInput
                      ref={regPhoneRef}
                      style={styles.inputField}
                      placeholder="05XX XXX XX XX"
                      placeholderTextColor="#94a3b8"
                      keyboardType="phone-pad"
                      value={registerForm.phone}
                      onChangeText={(v) =>
                        setRegisterForm({ ...registerForm, phone: formatPhone(v) })
                      }
                    />
                  </TouchableOpacity>

                  <Text style={styles.inputLabel}>E-Posta Adresi *</Text>
                  <TouchableOpacity
                    activeOpacity={1}
                    onPress={() => regEmailRef.current && regEmailRef.current.focus()}
                    style={styles.inputWrap}
                  >
                    <Mail size={16} color="#94a3b8" />
                    <TextInput
                      ref={regEmailRef}
                      style={styles.inputField}
                      placeholder="ornek@dukkan.com"
                      placeholderTextColor="#94a3b8"
                      autoCapitalize="none"
                      keyboardType="email-address"
                      value={registerForm.email}
                      onChangeText={(v) => setRegisterForm({ ...registerForm, email: v })}
                    />
                  </TouchableOpacity>

                  <Text style={styles.inputLabel}>Şifre *</Text>
                  <TouchableOpacity
                    activeOpacity={1}
                    onPress={() => regPassRef.current && regPassRef.current.focus()}
                    style={styles.inputWrap}
                  >
                    <Lock size={16} color="#94a3b8" />
                    <TextInput
                      ref={regPassRef}
                      style={styles.inputField}
                      placeholder="En az 6 karakter"
                      placeholderTextColor="#94a3b8"
                      secureTextEntry={!showLoginPass}
                      value={registerForm.password}
                      onChangeText={(v) => setRegisterForm({ ...registerForm, password: v })}
                    />
                    <TouchableOpacity
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      onPress={() => setShowLoginPass(!showLoginPass)}
                    >
                      {showLoginPass ? (
                        <EyeOff size={16} color="#64748b" />
                      ) : (
                        <Eye size={16} color="#64748b" />
                      )}
                    </TouchableOpacity>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handleRegister}
                    style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
                  >
                    <Text style={styles.primaryBtnTxt}>Hesap Oluştur & Başla</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>

        {renderPasswordResetModal()}
        {renderTwoFactorModal()}

        {toast ? (
          <View style={styles.toastBox}>
            <Text style={styles.toastTxt}>{toast}</Text>
          </View>
        ) : null}

        {showSplash && <VideoSplashOverlay onFinish={() => setShowSplash(false)} />}
      </SafeAreaView>
    );
  }

  // ============================================================================
  // ANA UYGULAMA EKRANI
  // ============================================================================
  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle="dark-content" />

      {toast ? (
        <View style={[styles.toastBox, styles.rowCenter, { gap: 10 }]}>
          <Text style={styles.toastTxt}>{toast}</Text>
          {isOwner && undoStack.length > 0 && (
            <TouchableOpacity onPress={handleUndo} style={styles.toastUndoBtn}>
              <Undo2 size={12} color="#0f172a" />
              <Text style={styles.toastUndoTxt}>Geri Al</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : null}

      {/* Üst Bar */}
      <View style={styles.topBar}>
        <View style={styles.rowCenter}>
          {businessProfile.logoUri ? (
            <Image source={{ uri: businessProfile.logoUri }} style={styles.logoImg} />
          ) : (
            <View style={[styles.logoFallback, { backgroundColor: theme.primary }]}>
              <Building2 size={18} color="#fff" />
            </View>
          )}
          <View style={{ marginLeft: 10 }}>
            <Text style={styles.shopTitle}>{businessProfile.businessName}</Text>
            <Text style={[styles.staffBadge, { color: theme.primary }]}>
              ● {activeStaff?.name} ({isOwner ? 'Admin' : 'Personel'})
            </Text>
          </View>
        </View>
        <View style={[styles.rowCenter, { gap: 8 }]}>
          {isOwner && undoStack.length > 0 && (
            <TouchableOpacity
              onPress={handleUndo}
              style={[styles.iconPill, styles.rowCenter, { gap: 4, backgroundColor: theme.softBg }]}
            >
              <Undo2 size={14} color={theme.primaryDark} />
              <Text style={{ fontSize: 11, fontWeight: '800', color: theme.primaryDark }}>
                Geri Al
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={handleLogout} style={styles.iconPill}>
            <LogOut size={16} color="#475569" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Ana İçerik */}
      <Animated.View
        style={{
          flex: 1,
          opacity: tabFade,
          transform: [{ translateX: tabSlide }]
        }}
      >
        <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
          {/* ==================== BUGÜN ==================== */}
          {activeTab === 'today' && (
            <View style={{ gap: 12 }}>
              <View style={[styles.darkSummaryCard, { backgroundColor: theme.dark }]}>
                <View style={styles.rowBetween}>
                  <Text style={styles.darkLabel}>NET KASA DURUMU</Text>
                  <ShieldCheck size={16} color={theme.accent} />
                </View>
                <Text style={styles.darkAmount}>
                  {activeStaff?.permissions?.canViewCash
                    ? '₺' + stats.net.toLocaleString('tr-TR')
                    : '•••••• (Yetki Kapalı)'}
                </Text>
                <View style={[styles.rowBetween, { marginTop: 8 }]}>
                  <Text style={styles.amberMini}>
                    Veresiye: ₺{stats.rec.toLocaleString('tr-TR')}
                  </Text>
                  <View style={[styles.emeraldChip, { backgroundColor: theme.chipBg }]}>
                    <Text style={[styles.emeraldChipTxt, { color: theme.primaryDark }]}>
                      {todayAppts.filter((a) => a.status === 'pending').length} Bekleyen
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.rowBetween}>
                <Text style={styles.sectionHeading}>Bugünkü Rezervasyonlar</Text>
                <TouchableOpacity onPress={() => switchTab('calendar')}>
                  <Text style={[styles.linkTxt, { color: theme.primary }]}>Takvimi Aç ›</Text>
                </TouchableOpacity>
              </View>

              {todayAppts.length === 0 ? (
                <View style={[styles.card, { alignItems: 'center', paddingVertical: 26 }]}>
                  <Calendar size={28} color="#94a3b8" />
                  <Text style={[styles.cardTitle, { marginTop: 8 }]}>Bugün için kayıtlı randevu yok</Text>
                  <Text style={[styles.cardSub, { textAlign: 'center', marginTop: 4 }]}>
                    Sağ alttaki "+ Randevu" butonuna basarak ilk randevunu oluşturabilirsin.
                  </Text>
                </View>
              ) : (
                todayAppts.map((appt) => (
                  <View key={appt.id} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <View style={styles.rowCenter}>
                        <View style={[styles.timeTag, { backgroundColor: theme.softBg }]}>
                          <Text style={[styles.timeTagTxt, { color: theme.primaryDark }]}>
                            {appt.time}
                          </Text>
                        </View>
                        <View style={{ marginLeft: 10 }}>
                          <Text style={styles.cardTitle}>{appt.customerName}</Text>
                          <Text style={styles.cardSub}>{appt.service}</Text>
                          <Text style={styles.creatorTxt}>Kaydeden: {appt.createdBy}</Text>
                        </View>
                      </View>
                      <View style={styles.rowCenter}>
                        <View style={styles.priceTag}>
                          <Text style={styles.priceTagTxt}>₺{appt.price}</Text>
                        </View>
                        {canManageAppts && (
                          <>
                            <TouchableOpacity
                              onPress={() => openEditApptModal(appt)}
                              style={[styles.trashBtn, { backgroundColor: '#f1f5f9', marginRight: 5 }]}
                            >
                              <Edit3 size={14} color="#334155" />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => setDeleteApptTarget(appt)}
                              style={styles.trashBtn}
                            >
                              <Trash2 size={15} color="#e11d48" />
                            </TouchableOpacity>
                          </>
                        )}
                      </View>
                    </View>

                    <View style={[styles.rowCenter, { gap: 6, marginTop: 10, flexWrap: 'wrap' }]}>
                      <TouchableOpacity
                        onPress={() =>
                          openWhatsAppMessage(appt.phone, buildAppointmentWhatsAppText(appt))
                        }
                        style={styles.wpBtn}
                      >
                        <MessageCircle size={13} color="#166534" />
                        <Text style={styles.wpBtnTxt}>WP</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() =>
                          setWaPaymentModal({
                            customerName: appt.customerName,
                            phone: appt.phone,
                            gender: appt.gender || 'male',
                            amount: appt.price,
                            receiptUri: businessProfile.logoUri || ''
                          })
                        }
                        style={[styles.wpBtn, { backgroundColor: '#e0f2fe' }]}
                      >
                        <CreditCard size={13} color="#0369a1" />
                        <Text style={[styles.wpBtnTxt, { color: '#0369a1' }]}>IBAN At</Text>
                      </TouchableOpacity>

                      {appt.status === 'completed' ? (
                        <View style={[styles.actionBtn, { backgroundColor: '#dcfce7' }]}>
                          <CheckCircle2 size={14} color="#166534" />
                          <Text style={{ fontSize: 11, fontWeight: '800', color: '#166534' }}>
                            Tahsil Edildi
                          </Text>
                        </View>
                      ) : appt.status === 'credit' ? (
                        <View style={[styles.actionBtn, { backgroundColor: '#fef3c7' }]}>
                          <BookOpen size={14} color="#92400e" />
                          <Text style={{ fontSize: 11, fontWeight: '800', color: '#92400e' }}>
                            Veresiye
                          </Text>
                        </View>
                      ) : (
                        <>
                          <TouchableOpacity
                            disabled={Boolean(processingApptIds[appt.id])}
                            onPress={() => handleApptToCredit(appt)}
                            style={[
                              styles.actionBtn,
                              {
                                backgroundColor: '#fef3c7',
                                opacity: processingApptIds[appt.id] ? 0.5 : 1
                              }
                            ]}
                          >
                            <BookOpen size={13} color="#92400e" />
                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#92400e' }}>
                              Veresiye
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            disabled={Boolean(processingApptIds[appt.id])}
                            onPress={() => handleCompleteCash(appt)}
                            style={[
                              styles.actionBtn,
                              {
                                backgroundColor: theme.dark,
                                opacity: processingApptIds[appt.id] ? 0.5 : 1
                              }
                            ]}
                          >
                            <CheckCircle2 size={13} color={theme.accent} />
                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#fff' }}>
                              {processingApptIds[appt.id] ? 'İşleniyor...' : 'Tahsil Et'}
                            </Text>
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
                  </View>
                ))
              )}
            </View>
          )}

          {/* ==================== TAKVİM ==================== */}
          {activeTab === 'calendar' && (
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={styles.rowCenter}>
                  <TouchableOpacity
                    onPress={() => {
                      if (calMonth === 0) {
                        setCalMonth(11);
                        setCalYear((y) => y - 1);
                      } else setCalMonth((m) => m - 1);
                    }}
                    style={styles.iconPill}
                  >
                    <ChevronLeft size={16} color="#0f172a" />
                  </TouchableOpacity>
                  <Text style={[styles.sectionHeading, { marginHorizontal: 10 }]}>
                    {MONTHS_TR[calMonth]} {calYear}
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      if (calMonth === 11) {
                        setCalMonth(0);
                        setCalYear((y) => y + 1);
                      } else setCalMonth((m) => m + 1);
                    }}
                    style={styles.iconPill}
                  >
                    <ChevronRight size={16} color="#0f172a" />
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  onPress={() => {
                    setCalYear(now.getFullYear());
                    setCalMonth(now.getMonth());
                    setSelectedIsoDate(todayIso);
                    setIsDayDrawerOpen(true);
                  }}
                  style={[styles.emeraldChip, { backgroundColor: theme.chipBg }]}
                >
                  <Text style={[styles.emeraldChipTxt, { color: theme.primaryDark }]}>Bugün</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.calWeekRow}>
                {DAYS_SHORT_TR.map((d) => (
                  <Text key={d} style={styles.calWeekTxt}>
                    {d}
                  </Text>
                ))}
              </View>

              <View style={styles.calGrid}>
                {calendarCells.map((cell, idx) => {
                  if (!cell) return <View key={'e-' + idx} style={styles.calCellEmpty} />;
                  const hasAppt = cell.appts.length > 0;
                  const isSel = cell.iso === selectedIsoDate && isDayDrawerOpen;
                  return (
                    <TouchableOpacity
                      key={cell.iso}
                      onPress={() => {
                        if (selectedIsoDate === cell.iso) {
                          setIsDayDrawerOpen(!isDayDrawerOpen);
                        } else {
                          setSelectedIsoDate(cell.iso);
                          setIsDayDrawerOpen(true);
                        }
                      }}
                      style={[
                        styles.calCell,
                        hasAppt && {
                          backgroundColor: theme.softBg,
                          borderWidth: 1,
                          borderColor: theme.border
                        },
                        isSel && { backgroundColor: theme.dark }
                      ]}
                    >
                      <Text style={[styles.calDayNum, isSel && { color: '#fff' }]}>{cell.day}</Text>
                      {hasAppt && (
                        <View
                          style={[
                            styles.calBadge,
                            { backgroundColor: isSel ? theme.accent : theme.primary }
                          ]}
                        >
                          <Text style={[styles.calBadgeTxt, isSel && { color: theme.dark }]}>
                            {cell.appts.length}
                          </Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>

              {isDayDrawerOpen && (
                <View
                  style={{
                    marginTop: 14,
                    paddingTop: 12,
                    borderTopWidth: 1,
                    borderTopColor: '#e2e8f0',
                    gap: 8
                  }}
                >
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>{selectedIsoDate} Saat Dilimleri</Text>
                    <TouchableOpacity onPress={() => setIsDayDrawerOpen(false)}>
                      <Text style={styles.cardSub}>Daralt ▲</Text>
                    </TouchableOpacity>
                  </View>

                  {Array.from(new Set([...DAILY_SLOTS, ...selectedDayAppts.map((a) => a.time)]))
                    .sort((a, b) => a.localeCompare(b))
                    .map((slot) => {
                      const matches = selectedDayAppts.filter((a) => a.time === slot);
                      if (matches.length === 0) {
                        return (
                          <View key={slot} style={styles.slotFreeRow}>
                            <Text style={styles.slotFreeTime}>{slot} • Müsait</Text>
                            {canManageAppts && (
                              <TouchableOpacity
                                onPress={() =>
                                  openNewApptModal({ isoDate: selectedIsoDate, time: slot })
                                }
                                style={[styles.emeraldChip, { backgroundColor: theme.chipBg }]}
                              >
                                <Text style={[styles.emeraldChipTxt, { color: theme.primaryDark }]}>
                                  + Ekle
                                </Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        );
                      }
                      return matches.map((appt) => (
                        <View
                          key={appt.id}
                          style={[
                            styles.slotBusyCard,
                            { backgroundColor: theme.softBg, borderColor: theme.border }
                          ]}
                        >
                          <View style={styles.rowBetween}>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.cardTitle}>
                                {appt.time} • {appt.customerName} (DOLU)
                              </Text>
                              <Text style={styles.cardSub}>
                                {appt.service} • ₺{appt.price} • {appt.createdBy}
                              </Text>
                            </View>
                            {canManageAppts && (
                              <View style={[styles.rowCenter, { gap: 6 }]}>
                                <TouchableOpacity
                                  onPress={() => openEditApptModal(appt)}
                                  style={[styles.trashBtn, { backgroundColor: '#fff' }]}
                                >
                                  <Edit3 size={13} color="#334155" />
                                </TouchableOpacity>
                                <TouchableOpacity
                                  onPress={() => setDeleteApptTarget(appt)}
                                  style={styles.trashBtn}
                                >
                                  <Trash2 size={14} color="#e11d48" />
                                </TouchableOpacity>
                              </View>
                            )}
                          </View>
                        </View>
                      ));
                    })}
                </View>
              )}
            </View>
          )}

          {/* ==================== MÜŞTERİLER ==================== */}
          {activeTab === 'customers' && (
            <View style={{ gap: 10 }}>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionHeading}>Müşteri Rehberi</Text>
                {activeStaff?.permissions?.canAddCustomer && (
                  <TouchableOpacity
                    onPress={() => {
                      setEditingCustomerId(null);
                      setCustForm({ name: '', phone: '', gender: 'male', note: '' });
                      setIsCustomerModalOpen(true);
                    }}
                    style={[styles.darkMiniBtn, { backgroundColor: theme.dark }]}
                  >
                    <Plus size={14} color="#fff" />
                    <Text style={styles.darkMiniBtnTxt}>Müşteri Ekle</Text>
                  </TouchableOpacity>
                )}
              </View>

              <TextInput
                style={styles.modalInput}
                placeholder="Müşteri adı, telefon veya not ara..."
                placeholderTextColor="#94a3b8"
                value={customerSearch}
                onChangeText={setCustomerSearch}
              />

              {filteredCustomers.length === 0 ? (
                <View style={[styles.card, { alignItems: 'center', paddingVertical: 24 }]}>
                  <Users size={26} color="#94a3b8" />
                  <Text style={[styles.cardTitle, { marginTop: 8 }]}>Henüz kayıtlı müşteri yok</Text>
                  <Text style={[styles.cardSub, { marginTop: 4 }]}>
                    Yukarıdan "Müşteri Ekle" diyerek rehberini oluşturabilirsin.
                  </Text>
                </View>
              ) : (
                filteredCustomers.map((c) => (
                  <View key={c.id} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <View>
                        <Text style={styles.cardTitle}>{c.name}</Text>
                        <Text style={[styles.cardSub, { color: theme.primary, fontWeight: '700' }]}>
                          {c.phone}
                        </Text>
                        <Text style={styles.creatorTxt}>Kaydeden: {c.createdBy}</Text>
                      </View>
                      <View style={[styles.rowCenter, { gap: 6 }]}>
                        <TouchableOpacity
                          onPress={() =>
                            setWaPaymentModal({
                              customerName: c.name,
                              phone: c.phone,
                              gender: c.gender || 'male',
                              amount: c.debt || 0,
                              receiptUri: businessProfile.logoUri || ''
                            })
                          }
                          style={[styles.wpBtn, { backgroundColor: '#e0f2fe' }]}
                        >
                          <CreditCard size={13} color="#0369a1" />
                          <Text style={[styles.wpBtnTxt, { color: '#0369a1' }]}>IBAN</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() =>
                            openWhatsAppMessage(
                              c.phone,
                              'Merhaba ' +
                                getFirstNameOnly(c.name) +
                                (c.gender === 'female' ? ' Hanım' : ' Bey')
                            )
                          }
                          style={styles.wpBtn}
                        >
                          <MessageCircle size={13} color="#166534" />
                          <Text style={styles.wpBtnTxt}>WP</Text>
                        </TouchableOpacity>
                        {canEditCust && (
                          <TouchableOpacity
                            onPress={() => openEditCustomerModal(c)}
                            style={[styles.trashBtn, { backgroundColor: '#f1f5f9' }]}
                          >
                            <Edit3 size={14} color="#334155" />
                          </TouchableOpacity>
                        )}
                        {isOwner && (
                          <TouchableOpacity
                            onPress={() => handleDeleteCustomer(c)}
                            style={styles.trashBtn}
                          >
                            <Trash2 size={14} color="#e11d48" />
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                    {c.note ? <Text style={styles.noteBox}>{c.note}</Text> : null}
                    {canManageAppts && (
                      <TouchableOpacity
                        onPress={() =>
                          openNewApptModal({
                            customerName: c.name,
                            phone: c.phone,
                            gender: c.gender || 'male',
                            saveToContacts: false
                          })
                        }
                        style={[
                          styles.primaryBtn,
                          { backgroundColor: theme.dark, marginTop: 8, paddingVertical: 10 }
                        ]}
                      >
                        <Text style={styles.primaryBtnTxt}>Hızlı Randevu Ver</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ))
              )}
            </View>
          )}

          {/* ==================== VERESİYE ==================== */}
          {activeTab === 'veresiye' && (
            <View style={{ gap: 10 }}>
              <View style={styles.amberBanner}>
                <Text style={styles.amberBannerLabel}>TOPLAM VERESİYE ALACAĞI</Text>
                <Text style={styles.amberBannerAmount}>
                  ₺{stats.rec.toLocaleString('tr-TR')}
                </Text>
              </View>

              {customers.length === 0 ? (
                <View style={[styles.card, { alignItems: 'center', paddingVertical: 24 }]}>
                  <BookOpen size={26} color="#94a3b8" />
                  <Text style={[styles.cardTitle, { marginTop: 8 }]}>Veresiye kaydı yok</Text>
                </View>
              ) : (
                customers.map((c) => (
                  <View key={c.id} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <View>
                        <Text style={styles.cardTitle}>{c.name}</Text>
                        <Text style={styles.cardSub}>{c.phone}</Text>
                      </View>
                      <View
                        style={[
                          styles.debtPill,
                          { backgroundColor: c.debt > 0 ? '#ffe4e6' : '#ecfdf5' }
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '800',
                            color: c.debt > 0 ? '#be123c' : '#047857'
                          }}
                        >
                          {c.debt > 0 ? 'Borç: ₺' + c.debt : 'Temiz'}
                        </Text>
                      </View>
                    </View>

                    <View style={[styles.rowCenter, { gap: 6, marginTop: 10 }]}>
                      {isOwner && (
                        <TouchableOpacity
                          onPress={() => {
                            setDebtModal({ mode: 'add', customer: c });
                            setDebtForm({ amount: '' });
                          }}
                          style={[styles.actionBtn, { backgroundColor: '#fef3c7' }]}
                        >
                          <BookOpen size={13} color="#78350f" />
                          <Text style={{ fontSize: 11, fontWeight: '800', color: '#78350f' }}>
                            Borç Yaz
                          </Text>
                        </TouchableOpacity>
                      )}

                      {c.debt > 0 && (
                        <>
                          <TouchableOpacity
                            onPress={() =>
                              setWaPaymentModal({
                                customerName: c.name,
                                phone: c.phone,
                                gender: c.gender || 'male',
                                amount: c.debt,
                                receiptUri: businessProfile.logoUri || ''
                              })
                            }
                            style={[styles.actionBtn, { backgroundColor: '#dcfce7' }]}
                          >
                            <Send size={13} color="#166534" />
                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#166534' }}>
                              IBAN Gönder
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            onPress={() => {
                              setDebtModal({ mode: 'pay', customer: c });
                              setDebtForm({ amount: String(c.debt) });
                            }}
                            style={[styles.actionBtn, { backgroundColor: theme.dark }]}
                          >
                            <HandCoins size={13} color="#fff" />
                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#fff' }}>
                              Tahsil Et
                            </Text>
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
                  </View>
                ))
              )}
            </View>
          )}

          {/* ==================== KASA ==================== */}
          {activeTab === 'finance' && activeStaff?.permissions?.canViewCash && (
            <View style={{ gap: 10 }}>
              {(canManageCash || isOwner) && (
                <View style={[styles.rowCenter, { gap: 8 }]}>
                  {canManageCash && (
                    <TouchableOpacity
                      onPress={() => {
                        setEditingTxId(null);
                        setTxForm({ title: '', amount: '' });
                        setTxModalType('income');
                      }}
                      style={[
                        styles.actionBtn,
                        { backgroundColor: theme.primary, paddingVertical: 12 }
                      ]}
                    >
                      <TrendingUp size={15} color="#fff" />
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#fff' }}>
                        + Gelir Ekle
                      </Text>
                    </TouchableOpacity>
                  )}
                  {isOwner && (
                    <TouchableOpacity
                      onPress={() => {
                        setEditingTxId(null);
                        setTxForm({ title: '', amount: '' });
                        setTxModalType('expense');
                      }}
                      style={[styles.actionBtn, { backgroundColor: '#e11d48', paddingVertical: 12 }]}
                    >
                      <TrendingDown size={15} color="#fff" />
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#fff' }}>
                        - Gider Ekle
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              <TouchableOpacity
                onPress={handleExportCsv}
                style={[
                  styles.actionBtn,
                  {
                    backgroundColor: theme.softBg,
                    borderWidth: 1,
                    borderColor: theme.border,
                    paddingVertical: 10
                  }
                ]}
              >
                <FileSpreadsheet size={15} color={theme.primaryDark} />
                <Text style={{ fontSize: 12, fontWeight: '800', color: theme.primaryDark }}>
                  Excel (CSV) Kasa Raporu Dışa Aktar
                </Text>
              </TouchableOpacity>

              <View style={styles.periodBar}>
                {[
                  { id: 'daily', label: 'Günlük' },
                  { id: 'monthly', label: 'Aylık' },
                  { id: 'yearly', label: 'Yıllık' }
                ].map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    onPress={() => setLedgerPeriod(p.id)}
                    style={[styles.periodBtn, ledgerPeriod === p.id && styles.periodBtnActive]}
                  >
                    <Text style={[styles.periodTxt, ledgerPeriod === p.id && { color: '#0f172a' }]}>
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {ledgerPeriod !== 'daily' && (
                <View style={[styles.card, styles.rowBetween]}>
                  <TouchableOpacity
                    onPress={() => {
                      if (ledgerPeriod === 'yearly') setSelectedYear((y) => y - 1);
                      else if (selectedMonth === 0) {
                        setSelectedMonth(11);
                        setSelectedYear((y) => y - 1);
                      } else setSelectedMonth((m) => m - 1);
                    }}
                    style={styles.iconPill}
                  >
                    <ChevronLeft size={16} color="#0f172a" />
                  </TouchableOpacity>
                  <Text style={styles.cardTitle}>
                    {ledgerPeriod === 'monthly'
                      ? MONTHS_TR[selectedMonth] + ' ' + selectedYear
                      : selectedYear + ' Yılı'}
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      if (ledgerPeriod === 'yearly') setSelectedYear((y) => y + 1);
                      else if (selectedMonth === 11) {
                        setSelectedMonth(0);
                        setSelectedYear((y) => y + 1);
                      } else setSelectedMonth((m) => m + 1);
                    }}
                    style={styles.iconPill}
                  >
                    <ChevronRight size={16} color="#0f172a" />
                  </TouchableOpacity>
                </View>
              )}

              <View style={[styles.rowCenter, { gap: 8 }]}>
                <View style={[styles.card, { flex: 1 }]}>
                  <Text style={styles.cardSub}>GELİR</Text>
                  <Text style={[styles.cardTitle, { color: '#059669' }]}>+₺{stats.inc}</Text>
                </View>
                <View style={[styles.card, { flex: 1 }]}>
                  <Text style={styles.cardSub}>GİDER</Text>
                  <Text style={[styles.cardTitle, { color: '#e11d48' }]}>-₺{stats.exp}</Text>
                </View>
                <View style={[styles.card, { flex: 1, backgroundColor: theme.dark }]}>
                  <Text style={[styles.cardSub, { color: '#94a3b8' }]}>NET</Text>
                  <Text style={[styles.cardTitle, { color: '#fff' }]}>₺{stats.net}</Text>
                </View>
              </View>

              <View style={styles.card}>
                {filteredTx.length === 0 ? (
                  <Text style={[styles.cardSub, { textAlign: 'center', paddingVertical: 14 }]}>
                    Bu dönem için kasa hareketi bulunmuyor.
                  </Text>
                ) : (
                  filteredTx.map((tx) => (
                    <View key={tx.id} style={styles.txRow}>
                      <View style={{ flex: 1, paddingRight: 8 }}>
                        <Text style={styles.cardTitle}>{tx.title}</Text>
                        <Text style={styles.creatorTxt}>
                          {tx.dateLabel} • İşleyen: {tx.createdBy}
                        </Text>
                      </View>
                      <View style={[styles.rowCenter, { gap: 6 }]}>
                        <Text
                          style={{
                            fontWeight: '900',
                            color: tx.type === 'income' ? '#059669' : '#e11d48',
                            marginRight: 2
                          }}
                        >
                          {tx.type === 'income' ? '+' : '-'}₺{tx.amount}
                        </Text>
                        {isOwner && (
                          <>
                            <TouchableOpacity
                              onPress={() => openEditTxModal(tx)}
                              style={[styles.trashBtn, { backgroundColor: '#f1f5f9', padding: 6 }]}
                            >
                              <Edit3 size={13} color="#334155" />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => handleDeleteTx(tx)}
                              style={[styles.trashBtn, { padding: 6 }]}
                            >
                              <Trash2 size={13} color="#e11d48" />
                            </TouchableOpacity>
                          </>
                        )}
                      </View>
                    </View>
                  ))
                )}
              </View>
            </View>
          )}

          {/* ==================== HİZMETLERİM ==================== */}
          {activeTab === 'services' && (
            <View style={{ gap: 10 }}>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionHeading}>Hizmetler & Ürünler</Text>
                {isOwner && (
                  <TouchableOpacity
                    onPress={() => {
                      setEditingServiceId(null);
                      setServiceForm({ name: '', price: '', duration: '30 dk' });
                      setIsServiceModalOpen(true);
                    }}
                    style={[styles.darkMiniBtn, { backgroundColor: theme.dark }]}
                  >
                    <Plus size={14} color="#fff" />
                    <Text style={styles.darkMiniBtnTxt}>Hizmet Ekle</Text>
                  </TouchableOpacity>
                )}
              </View>

              {services.length === 0 ? (
                <View style={[styles.card, { alignItems: 'center', paddingVertical: 24 }]}>
                  <Scissors size={26} color="#94a3b8" />
                  <Text style={[styles.cardTitle, { marginTop: 8 }]}>Henüz hizmet eklenmedi</Text>
                  <Text style={[styles.cardSub, { marginTop: 4 }]}>
                    Kendi sektörüne ait hizmet veya ürünleri buradan tanımlayabilirsin.
                  </Text>
                </View>
              ) : (
                services.map((srv) => (
                  <View key={srv.id} style={[styles.card, styles.rowBetween]}>
                    <View>
                      <Text style={styles.cardTitle}>{srv.name}</Text>
                      <Text style={styles.cardSub}>
                        ₺{srv.price} • {srv.duration}
                      </Text>
                    </View>
                    {isOwner && (
                      <View style={[styles.rowCenter, { gap: 6 }]}>
                        <TouchableOpacity
                          onPress={() => openEditServiceModal(srv)}
                          style={[styles.trashBtn, { backgroundColor: '#f1f5f9' }]}
                        >
                          <Edit3 size={14} color="#334155" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleDeleteService(srv)}
                          style={styles.trashBtn}
                        >
                          <Trash2 size={15} color="#e11d48" />
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                ))
              )}
            </View>
          )}

          {/* ==================== LOG KAYITLARI ==================== */}
          {activeTab === 'logs' && isOwner && (
            <View style={{ gap: 10 }}>
              <Text style={styles.sectionHeading}>İşlem Geçmişi (Değiştirilemez Denetim İzi)</Text>
              <View style={styles.card}>
                {activityLogs.length === 0 ? (
                  <Text style={[styles.cardSub, { textAlign: 'center', paddingVertical: 14 }]}>
                    Henüz kayıtlı işlem logu bulunmuyor.
                  </Text>
                ) : (
                  activityLogs.map((lg) => (
                    <View key={lg.id} style={styles.txRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle}>{lg.action}</Text>
                        <Text style={styles.cardSub}>{lg.detail}</Text>
                        <Text style={styles.creatorTxt}>
                          {lg.actor} • {lg.timestamp}
                        </Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            </View>
          )}

          {/* ==================== ÇALIŞANLAR (GERÇEK FIREBASE AUTH DAVET MODELİ) ==================== */}
          {activeTab === 'staff' && isOwner && (
            <View style={{ gap: 10 }}>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionHeading}>Çalışanlar & Yetkiler</Text>
                <TouchableOpacity
                  onPress={() => setIsStaffModalOpen(true)}
                  style={[styles.darkMiniBtn, { backgroundColor: theme.dark }]}
                >
                  <UserPlus size={14} color="#fff" />
                  <Text style={styles.darkMiniBtnTxt}>Çalışan Davet Et</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.cardSub}>
                Her çalışan kendi e-posta adresiyle ayrı Firebase hesabından giriş yapar. Aşağıdaki
                yetki anahtarları doğrudan sunucu güvenlik kurallarına işlenir.
              </Text>

              {staffList.map((member) => {
                const isCur = member.id === currentUserUid;
                return (
                  <View
                    key={member.id}
                    style={[styles.card, isCur && { borderColor: theme.primary, borderWidth: 1.5 }]}
                  >
                    <View style={styles.rowBetween}>
                      <View>
                        <Text style={styles.cardTitle}>{member.name}</Text>
                        <Text style={styles.cardSub}>
                          {member.roleTitle} {member.email ? '• ' + member.email : ''}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.emeraldChip,
                          { backgroundColor: isCur ? theme.chipBg : '#f1f5f9' }
                        ]}
                      >
                        <Text
                          style={[
                            styles.emeraldChipTxt,
                            { color: isCur ? theme.primaryDark : '#475569' }
                          ]}
                        >
                          {isCur ? 'Mevcut Oturum' : member.isOwner ? 'Admin' : 'Aktif Personel'}
                        </Text>
                      </View>
                    </View>

                    <View style={{ marginTop: 10, gap: 6 }}>
                      {[
                        { key: 'canManageAppointments', label: 'Randevu Ekleme / Düzenleme Yetkisi' },
                        { key: 'canAddCustomer', label: 'Müşteri Ekleme Yetkisi' },
                        { key: 'canEditCustomer', label: 'Müşteri Bilgisi Düzenleme Yetkisi' },
                        { key: 'canTakePayment', label: 'Tahsilat & Borç İşleme Yetkisi' },
                        { key: 'canViewCash', label: 'Kasayı Görme Yetkisi' },
                        { key: 'canManageCash', label: 'Manuel Kasa Geliri Ekleme Yetkisi' }
                      ].map((perm) => (
                        <View key={perm.key} style={styles.switchRow}>
                          <Text style={styles.switchLabel}>{perm.label}</Text>
                          <Switch
                            disabled={member.isOwner}
                            value={Boolean(member.permissions?.[perm.key])}
                            onValueChange={(val) =>
                              handleToggleStaffPermission(member, perm.key, val)
                            }
                          />
                        </View>
                      ))}
                    </View>
                  </View>
                );
              })}

              {pendingInvites.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Bekleyen Personel Davetleri</Text>
                  {pendingInvites.map((inv) => (
                    <View key={inv.email} style={styles.txRow}>
                      <View>
                        <Text style={styles.cardTitle}>{inv.name}</Text>
                        <Text style={styles.cardSub}>{inv.email} • Kayıt bekleniyor</Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* ==================== İŞLETME AYARLARI ==================== */}
          {activeTab === 'settings' && isOwner && (
            <View style={{ gap: 12 }}>
              <Text style={styles.sectionHeading}>İşletme & Güvenlik Ayarları</Text>

              {/* Tema Seçimi */}
              <View style={styles.card}>
                <View style={[styles.rowCenter, { gap: 6, marginBottom: 8 }]}>
                  <Palette size={16} color={theme.primary} />
                  <Text style={styles.cardTitle}>Uygulama Teması</Text>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {Object.values(THEME_PALETTES).map((p) => {
                    const isSelected = businessProfile.themeKey === p.key;
                    return (
                      <TouchableOpacity
                        key={p.key}
                        onPress={() => {
                          setBusinessProfile((prev) => ({ ...prev, themeKey: p.key }));
                          saveThemePreference(p.key);
                          notify(p.name + ' teması uygulandı!');
                        }}
                        style={[
                          styles.themeChip,
                          isSelected && { borderColor: p.primary, backgroundColor: p.softBg }
                        ]}
                      >
                        <View style={[styles.themeDot, { backgroundColor: p.primary }]} />
                        <Text
                          style={[
                            styles.themeChipTxt,
                            isSelected && { color: p.primaryDark, fontWeight: '900' }
                          ]}
                        >
                          {p.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Logo & İşletme Adı */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Dükkan Logosu & Adı</Text>
                <View style={[styles.rowCenter, { gap: 10, marginVertical: 8 }]}>
                  {businessProfile.logoUri ? (
                    <Image source={{ uri: businessProfile.logoUri }} style={styles.logoImg} />
                  ) : null}
                  <TouchableOpacity
                    onPress={() =>
                      pickImageAsset((uri) => {
                        setBusinessProfile((prev) => ({ ...prev, logoUri: uri }));
                        notify('Dükkan logosu güncellendi!');
                      })
                    }
                    style={[styles.darkMiniBtn, { backgroundColor: theme.dark }]}
                  >
                    <ImageIcon size={14} color="#fff" />
                    <Text style={styles.darkMiniBtnTxt}>Galeriden Logo Seç</Text>
                  </TouchableOpacity>
                </View>
                <TextInput
                  style={styles.modalInput}
                  placeholder="İşletme Adı"
                  placeholderTextColor="#94a3b8"
                  value={businessProfile.businessName}
                  onChangeText={(v) => setBusinessProfile((prev) => ({ ...prev, businessName: v }))}
                />
              </View>

              {/* IBAN & Tahsilat Bilgileri */}
              <View style={styles.card}>
                <View style={[styles.rowCenter, { gap: 6 }]}>
                  <CreditCard size={15} color={theme.primary} />
                  <Text style={styles.cardTitle}>IBAN & Tahsilat Bilgileri</Text>
                </View>
                <TextInput
                  style={[styles.modalInput, { marginTop: 8 }]}
                  placeholder="TR00 0000 0000 0000 0000 0000 00"
                  placeholderTextColor="#94a3b8"
                  value={businessProfile.iban}
                  onChangeText={(v) =>
                    setBusinessProfile((prev) => ({ ...prev, iban: formatTRIBAN(v) }))
                  }
                />
                <TextInput
                  style={[styles.modalInput, { marginTop: 8 }]}
                  placeholder="IBAN'da Geçen Resmi Ad Soyad / Ünvan"
                  placeholderTextColor="#94a3b8"
                  value={businessProfile.accountHolder}
                  onChangeText={(v) =>
                    setBusinessProfile((prev) => ({ ...prev, accountHolder: v }))
                  }
                />
              </View>

              {/* İletişim & Sosyal Medya */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>İletişim, Instagram & Web Linki</Text>
                <TextInput
                  style={[styles.modalInput, { marginTop: 8 }]}
                  placeholder="E-Posta Adresi"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={businessProfile.email}
                  onChangeText={(v) => setBusinessProfile((prev) => ({ ...prev, email: v }))}
                />
                <TextInput
                  style={[styles.modalInput, { marginTop: 8 }]}
                  placeholder="İşletme Telefonu (05XX XXX XX XX)"
                  placeholderTextColor="#94a3b8"
                  keyboardType="phone-pad"
                  value={businessProfile.phone}
                  onChangeText={(v) =>
                    setBusinessProfile((prev) => ({ ...prev, phone: formatPhone(v) }))
                  }
                />
                <TextInput
                  style={[styles.modalInput, { marginTop: 8 }]}
                  placeholder="Instagram Adresi (opsiyonel)"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="none"
                  value={businessProfile.instagramUrl}
                  onChangeText={(v) => setBusinessProfile((prev) => ({ ...prev, instagramUrl: v }))}
                />
                <TextInput
                  style={[styles.modalInput, { marginTop: 8 }]}
                  placeholder="Web / Google Yorum Linki (opsiyonel)"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="none"
                  value={businessProfile.websiteUrl}
                  onChangeText={(v) => setBusinessProfile((prev) => ({ ...prev, websiteUrl: v }))}
                />

                <View style={styles.switchRow}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.switchLabel}>İki Faktörlü Doğrulama (2FA)</Text>
                    <Text style={{ fontSize: 10, color: '#047857', marginTop: 2 }}>
                      {businessProfile.twoFactorEnabled
                        ? 'Aktif (' +
                          maskContact(
                            'email',
                            businessProfile.twoFactorTarget || businessProfile.email
                          ) +
                          ') • Girişte zorunlu'
                        : isOtpBackendConfigured()
                        ? 'Açtığınızda girişte sunucu OTP doğrulaması zorunlu olur'
                        : 'Aktif etmek için OTP_BACKEND_CONFIG sunucu URL\'lerini ekleyin'}
                    </Text>
                  </View>
                  <Switch
                    value={Boolean(businessProfile.twoFactorEnabled)}
                    onValueChange={(nextVal) => {
                      if (nextVal) openTwoFactorSetupModal();
                      else openTwoFactorDisableModal();
                    }}
                  />
                </View>

                <TouchableOpacity
                  onPress={openPasswordChangeModal}
                  style={[
                    styles.actionBtn,
                    { backgroundColor: '#f1f5f9', paddingVertical: 11, marginTop: 10 }
                  ]}
                >
                  <KeyRound size={14} color="#334155" />
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#334155' }}>
                    Giriş Şifresini Değiştir
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleSaveSettings}
                  style={[styles.primaryBtn, { backgroundColor: theme.primary, marginTop: 12 }]}
                >
                  <Text style={styles.primaryBtnTxt}>Ayarları Kaydet</Text>
                </TouchableOpacity>
              </View>

              {/* Hesabımı Kalıcı Olarak Sil */}
              <View style={[styles.card, { borderColor: '#fecdd3', backgroundColor: '#fff1f2' }]}>
                <View style={[styles.rowCenter, { gap: 8 }]}>
                  <AlertTriangle size={16} color="#be123c" />
                  <Text style={[styles.cardTitle, { color: '#be123c' }]}>Tehlikeli Bölge</Text>
                </View>
                <Text style={[styles.cardSub, { color: '#9f1239', marginTop: 4 }]}>
                  Hesabınızı sildiğinizde tüm işletme verileri, randevular ve kasa kayıtları kalıcı
                  olarak kaldırılır.
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setDeleteAccountPassword('');
                    setIsDeleteAccountModalOpen(true);
                  }}
                  style={[styles.primaryBtn, { backgroundColor: '#e11d48', marginTop: 10 }]}
                >
                  <Text style={styles.primaryBtnTxt}>Hesabımı Kalıcı Olarak Sil</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      </Animated.View>

      {/* Sol Alt Yüzen Menü */}
      <View style={styles.leftFabWrap}>
        {isLeftMenuOpen && (
          <Animated.View
            style={{
              marginBottom: 10,
              gap: 8,
              opacity: leftMenuAnim,
              transform: [
                {
                  translateY: leftMenuAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [18, 0]
                  })
                }
              ]
            }}
          >
            <TouchableOpacity onPress={() => switchTab('services')} style={styles.floatingMenuItem}>
              <Scissors size={16} color="#7c3aed" />
              <Text style={styles.floatingMenuTxt}>Hizmetlerim</Text>
            </TouchableOpacity>
            {isOwner && (
              <>
                <TouchableOpacity onPress={() => switchTab('logs')} style={styles.floatingMenuItem}>
                  <ClipboardList size={16} color="#0284c7" />
                  <Text style={styles.floatingMenuTxt}>Log Kayıtları</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => switchTab('staff')} style={styles.floatingMenuItem}>
                  <UsersRound size={16} color="#1d4ed8" />
                  <Text style={styles.floatingMenuTxt}>Çalışanlar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => switchTab('settings')}
                  style={styles.floatingMenuItem}
                >
                  <Settings size={16} color="#b45309" />
                  <Text style={styles.floatingMenuTxt}>İşletme Ayarları</Text>
                </TouchableOpacity>
              </>
            )}
          </Animated.View>
        )}

        <TouchableOpacity
          onPress={toggleLeftMenu}
          style={[
            styles.leftFabBtn,
            { backgroundColor: isLeftMenuOpen ? theme.primary : theme.dark }
          ]}
        >
          {isLeftMenuOpen ? <X size={20} color="#fff" /> : <Menu size={20} color="#fff" />}
        </TouchableOpacity>
      </View>

      {/* Sağ Alt Yüzen Randevu Butonu */}
      {canManageAppts && (
        <TouchableOpacity
          onPress={() => openNewApptModal()}
          style={[styles.rightFabBtn, { backgroundColor: theme.primary }]}
        >
          <Plus size={18} color="#fff" />
          <Text style={styles.rightFabTxt}>Randevu</Text>
        </TouchableOpacity>
      )}

      {/* Glassmorphism Alt Navigasyon */}
      <BlurView intensity={85} tint="light" style={styles.glassDock}>
        <Animated.View
          style={[
            styles.slidingPill,
            {
              width: TAB_WIDTH,
              backgroundColor: theme.dark,
              transform: [{ translateX: pillX }, { scale: pillScale }]
            }
          ]}
        />
        {[
          { id: 'today', label: 'Bugün', Icon: Sparkles },
          { id: 'calendar', label: 'Takvim', Icon: Calendar },
          { id: 'customers', label: 'Müşteri', Icon: Users },
          { id: 'veresiye', label: 'Veresiye', Icon: BookOpen },
          { id: 'finance', label: 'Kasa', Icon: Wallet }
        ].map((t) => {
          const isAct = activeTab === t.id;
          const IconComp = t.Icon;
          return (
            <TouchableOpacity
              key={t.id}
              onPress={() => switchTab(t.id)}
              style={styles.dockTab}
              activeOpacity={0.8}
            >
              <Animated.View
                style={{
                  alignItems: 'center',
                  transform: [{ scale: tabScales[t.id] }]
                }}
              >
                <IconComp size={17} color={isAct ? theme.accent : '#475569'} />
                <Text style={[styles.dockLabel, isAct && { color: '#fff' }]}>{t.label}</Text>
              </Animated.View>
            </TouchableOpacity>
          );
        })}
      </BlurView>

      {/* ==================== RANDEVU EKLEME / DÜZENLEME MODALI ==================== */}
      <Modal visible={isApptModalOpen} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalSheet}>
            <ScrollView keyboardShouldPersistTaps="always" showsVerticalScrollIndicator={false}>
              <View style={styles.rowBetween}>
                <Text style={styles.modalTitle}>
                  {editingApptId ? 'Randevuyu Düzenle' : 'Yeni Randevu'}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setEditingApptId(null);
                    setIsApptModalOpen(false);
                  }}
                >
                  <X size={20} color="#64748b" />
                </TouchableOpacity>
              </View>

              <TextInput
                style={[styles.modalInput, { marginTop: 12 }]}
                placeholder="Müşteri Adı Soyadı"
                placeholderTextColor="#94a3b8"
                value={apptForm.customerName}
                onChangeText={(v) => setApptForm({ ...apptForm, customerName: v })}
              />

              <TextInput
                style={[styles.modalInput, { marginTop: 10 }]}
                placeholder="05XX XXX XX XX"
                placeholderTextColor="#94a3b8"
                keyboardType="phone-pad"
                value={apptForm.phone}
                onChangeText={(v) => setApptForm({ ...apptForm, phone: formatPhone(v) })}
              />

              <View style={[styles.rowCenter, { gap: 8, marginTop: 10 }]}>
                {[
                  { id: 'male', label: 'Bey' },
                  { id: 'female', label: 'Hanım' }
                ].map((g) => (
                  <TouchableOpacity
                    key={g.id}
                    onPress={() => setApptForm({ ...apptForm, gender: g.id })}
                    style={[
                      styles.actionBtn,
                      {
                        backgroundColor: apptForm.gender === g.id ? theme.dark : '#f1f5f9',
                        paddingVertical: 9
                      }
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '800',
                        color: apptForm.gender === g.id ? '#fff' : '#475569'
                      }}
                    >
                      {g.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {!editingApptId && (
                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>Bu müşteriyi rehbere de kaydet</Text>
                  <Switch
                    value={apptForm.saveToContacts}
                    onValueChange={(v) => setApptForm({ ...apptForm, saveToContacts: v })}
                  />
                </View>
              )}

              {services.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginTop: 10 }}
                  contentContainerStyle={{ gap: 6 }}
                >
                  {services.map((srv) => (
                    <TouchableOpacity
                      key={srv.id}
                      onPress={() =>
                        setApptForm({
                          ...apptForm,
                          service: srv.name,
                          price: String(srv.price)
                        })
                      }
                      style={[
                        styles.timeSlotChip,
                        apptForm.service === srv.name && {
                          backgroundColor: theme.dark,
                          borderColor: theme.dark
                        }
                      ]}
                    >
                      <Text
                        style={[
                          styles.timeSlotChipTxt,
                          apptForm.service === srv.name && { color: '#fff' }
                        ]}
                      >
                        {srv.name} (₺{srv.price})
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}

              <TextInput
                style={[styles.modalInput, { marginTop: 10 }]}
                placeholder="Hizmet / İşlem Açıklaması"
                placeholderTextColor="#94a3b8"
                value={apptForm.service}
                onChangeText={(v) => setApptForm({ ...apptForm, service: v })}
              />

              <TouchableOpacity
                onPress={() => setShowApptDatePicker((prev) => !prev)}
                style={[styles.applePickerHeaderRow, { marginTop: 12 }]}
              >
                <View style={[styles.rowCenter, { gap: 6 }]}>
                  <Calendar size={15} color={theme.primary} />
                  <Text style={styles.applePickerLabel}>Tarih</Text>
                </View>
                <View style={[styles.appleValueBadge, { backgroundColor: theme.softBg }]}>
                  <Text style={[styles.appleValueTxt, { color: theme.primaryDark }]}>
                    {formatIsoToTr(apptForm.isoDate || todayIso)}
                  </Text>
                </View>
              </TouchableOpacity>

              {showApptDatePicker && (
                <AppleDatePickerInline
                  selectedIso={apptForm.isoDate || todayIso}
                  todayIso={todayIso}
                  onSelectIso={(iso) => setApptForm((prev) => ({ ...prev, isoDate: iso }))}
                  theme={theme}
                />
              )}

              <View style={[styles.applePickerHeaderRow, { marginTop: 10 }]}>
                <View style={[styles.rowCenter, { gap: 6 }]}>
                  <Clock size={15} color={theme.primary} />
                  <Text style={styles.applePickerLabel}>Saat Seçimi</Text>
                </View>
                <View style={[styles.appleValueBadge, { backgroundColor: theme.softBg }]}>
                  <Text style={[styles.appleValueTxt, { color: theme.primaryDark }]}>
                    {apptForm.time || '12:00'}
                  </Text>
                </View>
              </View>

              <AppleTimeWheelPicker
                value={apptForm.time || '12:00'}
                onChange={(nextTime) => setApptForm((prev) => ({ ...prev, time: nextTime }))}
                accentColor={theme.primary}
              />

              <TextInput
                style={[styles.modalInput, { marginTop: 10 }]}
                placeholder="Ücret (₺)"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
                value={apptForm.price}
                onChangeText={(v) => setApptForm({ ...apptForm, price: v })}
              />

              <TouchableOpacity
                onPress={handleAddAppointment}
                style={[styles.primaryBtn, { backgroundColor: theme.primary, marginTop: 14 }]}
              >
                <Text style={styles.primaryBtnTxt}>
                  {editingApptId ? 'Değişiklikleri Kaydet' : 'Randevuyu Kaydet'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ==================== REZERVASYON SONRASI ÖNİZLEME & WHATSAPP GÖNDERİMİ ==================== */}
      <Modal visible={Boolean(apptConfirmModal)} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalSheet}>
            <ScrollView keyboardShouldPersistTaps="always" showsVerticalScrollIndicator={false}>
              <View style={styles.rowBetween}>
                <View style={[styles.rowCenter, { gap: 8 }]}>
                  <CheckCircle2 size={20} color={theme.primary} />
                  <Text style={styles.modalTitle}>Rezervasyon Oluşturuldu</Text>
                </View>
                <TouchableOpacity onPress={() => setApptConfirmModal(null)}>
                  <X size={20} color="#64748b" />
                </TouchableOpacity>
              </View>

              {apptConfirmModal?.appt && (
                <View style={styles.confirmSummaryBox}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardSub}>Müşteri</Text>
                    <Text style={styles.cardTitle}>
                      {getFirstNameOnly(apptConfirmModal.appt.customerName)}{' '}
                      {apptConfirmModal.appt.gender === 'female' ? 'Hanım' : 'Bey'}
                    </Text>
                  </View>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardSub}>Tarih & Saat</Text>
                    <Text style={styles.cardTitle}>
                      {formatIsoToTr(apptConfirmModal.appt.isoDate)} • {apptConfirmModal.appt.time}
                    </Text>
                  </View>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardSub}>Hizmet</Text>
                    <Text style={styles.cardTitle}>{apptConfirmModal.appt.service}</Text>
                  </View>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardSub}>Ücret</Text>
                    <Text style={[styles.cardTitle, { color: theme.primary }]}>
                      ₺{Number(apptConfirmModal.appt.price || 0).toLocaleString('tr-TR')}
                    </Text>
                  </View>
                </View>
              )}

              <Text style={[styles.inputLabel, { marginTop: 12 }]}>
                Müşteriye Gidecek WhatsApp Mesajı
              </Text>
              <TextInput
                multiline
                style={styles.waPreviewEditor}
                value={apptConfirmModal?.messageText || ''}
                onChangeText={(txt) =>
                  setApptConfirmModal((prev) => (prev ? { ...prev, messageText: txt } : null))
                }
              />

              <TouchableOpacity
                onPress={() => {
                  if (!apptConfirmModal?.appt) return;
                  openWhatsAppMessage(
                    apptConfirmModal.appt.phone,
                    apptConfirmModal.messageText ||
                      buildAppointmentWhatsAppText(apptConfirmModal.appt)
                  );
                  setApptConfirmModal(null);
                }}
                style={[
                  styles.primaryBtn,
                  styles.rowCenter,
                  { backgroundColor: '#16a34a', gap: 8, marginTop: 12 }
                ]}
              >
                <MessageCircle size={17} color="#fff" />
                <Text style={styles.primaryBtnTxt}>WhatsApp'tan Rezervasyonu Gönder</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setApptConfirmModal(null)}
                style={[styles.primaryBtn, { backgroundColor: '#f1f5f9', marginTop: 8 }]}
              >
                <Text style={[styles.primaryBtnTxt, { color: '#334155' }]}>Kapat</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ==================== MÜŞTERİ EKLEME / DÜZENLEME MODALI ==================== */}
      <Modal visible={isCustomerModalOpen} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalSheet}>
            <ScrollView keyboardShouldPersistTaps="always">
              <View style={styles.rowBetween}>
                <Text style={styles.modalTitle}>
                  {editingCustomerId ? 'Müşteriyi Düzenle' : 'Yeni Müşteri'}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setEditingCustomerId(null);
                    setIsCustomerModalOpen(false);
                  }}
                >
                  <X size={20} color="#64748b" />
                </TouchableOpacity>
              </View>
              <TextInput
                style={[styles.modalInput, { marginTop: 12 }]}
                placeholder="Ad Soyad"
                placeholderTextColor="#94a3b8"
                value={custForm.name}
                onChangeText={(v) => setCustForm({ ...custForm, name: v })}
              />
              <TextInput
                style={[styles.modalInput, { marginTop: 10 }]}
                placeholder="05XX XXX XX XX"
                placeholderTextColor="#94a3b8"
                keyboardType="phone-pad"
                value={custForm.phone}
                onChangeText={(v) => setCustForm({ ...custForm, phone: formatPhone(v) })}
              />
              <View style={[styles.rowCenter, { gap: 8, marginTop: 10 }]}>
                {[
                  { id: 'male', label: 'Bey' },
                  { id: 'female', label: 'Hanım' }
                ].map((g) => (
                  <TouchableOpacity
                    key={g.id}
                    onPress={() => setCustForm({ ...custForm, gender: g.id })}
                    style={[
                      styles.actionBtn,
                      {
                        backgroundColor: custForm.gender === g.id ? theme.dark : '#f1f5f9',
                        paddingVertical: 9
                      }
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '800',
                        color: custForm.gender === g.id ? '#fff' : '#475569'
                      }}
                    >
                      {g.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                style={[styles.modalInput, { marginTop: 10 }]}
                placeholder="Özel Not (opsiyonel)"
                placeholderTextColor="#94a3b8"
                value={custForm.note}
                onChangeText={(v) => setCustForm({ ...custForm, note: v })}
              />
              <TouchableOpacity
                onPress={async () => {
                  if (!custForm.name.trim() || !isValidPhone(custForm.phone)) {
                    notify('Ad ve geçerli cep numarası girin!');
                    return;
                  }
                  if (editingCustomerId) {
                    const prevCust = customers.find((c) => c.id === editingCustomerId);
                    // Rules uyumlu olarak yalnızca bilgi alanları güncellenir (borç alanı ayrıdır)
                    const updatedFields = {
                      name: custForm.name.trim(),
                      phone: custForm.phone,
                      gender: custForm.gender || 'male',
                      note: custForm.note.trim(),
                      updatedAt: formatNowLabel()
                    };
                    const res = await cloudWrite(() =>
                      updateDoc(
                        doc(db, 'shops', businessProfile.shopId, 'customers', editingCustomerId),
                        updatedFields
                      )
                    );
                    if (!res.ok) {
                      notify('Müşteri güncellenemedi: ' + res.error);
                      return;
                    }
                    if (prevCust) {
                      pushUndoAction({
                        type: 'update_cust',
                        label: 'Müşteri Düzenleme',
                        prevCust: { ...prevCust }
                      });
                    }
                    setCustomers((prev) =>
                      prev.map((c) => (c.id === editingCustomerId ? { ...c, ...updatedFields } : c))
                    );
                    addLog('Müşteri Düzenlendi', updatedFields.name);
                    setEditingCustomerId(null);
                    setCustForm({ name: '', phone: '', gender: 'male', note: '' });
                    setIsCustomerModalOpen(false);
                    notify('Müşteri güncellendi!');
                    return;
                  }
                  const id = 'c-' + Date.now();
                  const newC = {
                    id,
                    name: custForm.name.trim(),
                    phone: custForm.phone,
                    gender: custForm.gender || 'male',
                    note: custForm.note.trim(),
                    debt: 0,
                    createdBy: activeStaff?.name || 'Yetkili'
                  };
                  const res = await cloudWrite(() =>
                    setDoc(doc(db, 'shops', businessProfile.shopId, 'customers', id), newC)
                  );
                  if (!res.ok) {
                    notify('Müşteri kaydedilemedi: ' + res.error);
                    return;
                  }
                  pushUndoAction({
                    type: 'create_cust',
                    label: 'Yeni Müşteri (' + newC.name + ')',
                    custId: id
                  });
                  setCustomers((prev) => [newC, ...prev]);
                  addLog('Yeni Müşteri', newC.name);
                  setCustForm({ name: '', phone: '', gender: 'male', note: '' });
                  setIsCustomerModalOpen(false);
                  notify('Müşteri kaydedildi!');
                }}
                style={[styles.primaryBtn, { backgroundColor: theme.dark, marginTop: 14 }]}
              >
                <Text style={styles.primaryBtnTxt}>
                  {editingCustomerId ? 'Değişiklikleri Kaydet' : 'Kaydet'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ==================== HİZMET EKLEME / DÜZENLEME MODALI ==================== */}
      <Modal visible={isServiceModalOpen} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalSheet}>
            <ScrollView keyboardShouldPersistTaps="always">
              <View style={styles.rowBetween}>
                <Text style={styles.modalTitle}>
                  {editingServiceId ? 'Hizmeti Düzenle' : 'Yeni Hizmet / Ürün'}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setEditingServiceId(null);
                    setIsServiceModalOpen(false);
                  }}
                >
                  <X size={20} color="#64748b" />
                </TouchableOpacity>
              </View>
              <TextInput
                style={[styles.modalInput, { marginTop: 12 }]}
                placeholder="Hizmet veya Ürün Adı"
                placeholderTextColor="#94a3b8"
                value={serviceForm.name}
                onChangeText={(v) => setServiceForm({ ...serviceForm, name: v })}
              />
              <TextInput
                style={[styles.modalInput, { marginTop: 10 }]}
                placeholder="Fiyat (₺)"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
                value={serviceForm.price}
                onChangeText={(v) => setServiceForm({ ...serviceForm, price: v })}
              />
              <TextInput
                style={[styles.modalInput, { marginTop: 10 }]}
                placeholder="Süre (Örn: 30 dk)"
                placeholderTextColor="#94a3b8"
                value={serviceForm.duration}
                onChangeText={(v) => setServiceForm({ ...serviceForm, duration: v })}
              />
              <TouchableOpacity
                onPress={handleAddService}
                style={[styles.primaryBtn, { backgroundColor: theme.primary, marginTop: 14 }]}
              >
                <Text style={styles.primaryBtnTxt}>Kaydet</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ==================== GELİR / GİDER MODALI ==================== */}
      <Modal visible={Boolean(txModalType)} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalSheet}>
            <ScrollView keyboardShouldPersistTaps="always">
              <View style={styles.rowBetween}>
                <Text style={styles.modalTitle}>
                  {editingTxId
                    ? 'Kasa İşlemini Düzenle'
                    : txModalType === 'income'
                    ? 'Kasaya Gelir Ekle'
                    : 'Kasaya Gider Ekle'}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setEditingTxId(null);
                    setTxModalType(null);
                  }}
                >
                  <X size={20} color="#64748b" />
                </TouchableOpacity>
              </View>
              <TextInput
                style={[styles.modalInput, { marginTop: 12 }]}
                placeholder="Açıklama"
                placeholderTextColor="#94a3b8"
                value={txForm.title}
                onChangeText={(v) => setTxForm({ ...txForm, title: v })}
              />
              <TextInput
                style={[styles.modalInput, { marginTop: 10 }]}
                placeholder="Tutar (₺)"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
                value={txForm.amount}
                onChangeText={(v) => setTxForm({ ...txForm, amount: v })}
              />
              <TouchableOpacity
                onPress={handleTxSubmit}
                style={[
                  styles.primaryBtn,
                  {
                    backgroundColor: txModalType === 'income' ? theme.primary : '#e11d48',
                    marginTop: 14
                  }
                ]}
              >
                <Text style={styles.primaryBtnTxt}>Kaydet</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ==================== VERESİYE BORÇ / TAHSİLAT MODALI ==================== */}
      <Modal visible={Boolean(debtModal)} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalSheet}>
            <ScrollView keyboardShouldPersistTaps="always">
              <View style={styles.rowBetween}>
                <Text style={styles.modalTitle}>
                  {debtModal?.mode === 'add' ? 'Veresiye Borç Yaz' : 'Veresiye Tahsil Et'}
                </Text>
                <TouchableOpacity onPress={() => setDebtModal(null)}>
                  <X size={20} color="#64748b" />
                </TouchableOpacity>
              </View>
              <TextInput
                style={[styles.modalInput, { marginTop: 12 }]}
                placeholder="Tutar (₺)"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
                value={debtForm.amount}
                onChangeText={(v) => setDebtForm({ amount: v })}
              />
              <TouchableOpacity
                onPress={handleDebtAction}
                style={[styles.primaryBtn, { backgroundColor: theme.dark, marginTop: 14 }]}
              >
                <Text style={styles.primaryBtnTxt}>Onayla</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ==================== IBAN & TAHSİLAT WHATSAPP MODALI ==================== */}
      <Modal visible={Boolean(waPaymentModal)} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalSheet}>
            <ScrollView keyboardShouldPersistTaps="always">
              <View style={styles.rowBetween}>
                <Text style={styles.modalTitle}>IBAN & Tahsilat Mesajı</Text>
                <TouchableOpacity onPress={() => setWaPaymentModal(null)}>
                  <X size={20} color="#64748b" />
                </TouchableOpacity>
              </View>
              <View style={[styles.noteBox, { backgroundColor: '#f0fdf4', marginTop: 12 }]}>
                <Text style={{ fontSize: 12, color: '#14532d', lineHeight: 18 }}>
                  {waPaymentModal ? buildIbanWhatsAppText(waPaymentModal) : ''}
                </Text>
                {waPaymentModal?.receiptUri ? (
                  <Image
                    source={{ uri: waPaymentModal.receiptUri }}
                    style={{ width: '100%', height: 110, borderRadius: 12, marginTop: 8 }}
                  />
                ) : null}
              </View>
              <TouchableOpacity
                onPress={() =>
                  pickImageAsset((uri) =>
                    setWaPaymentModal((prev) => (prev ? { ...prev, receiptUri: uri } : null))
                  )
                }
                style={[styles.wpBtn, { justifyContent: 'center', marginTop: 10, paddingVertical: 10 }]}
              >
                <ImageIcon size={15} color="#166534" />
                <Text style={styles.wpBtnTxt}>+ Görsel / Fiş Seç</Text>
              </TouchableOpacity>
              {waPaymentModal?.receiptUri ? (
                <TouchableOpacity
                  onPress={() =>
                    shareImageAsset(waPaymentModal.receiptUri, 'Logo / Fiş Görselini Paylaş')
                  }
                  style={[
                    styles.wpBtn,
                    {
                      backgroundColor: '#e0f2fe',
                      justifyContent: 'center',
                      marginTop: 8,
                      paddingVertical: 10
                    }
                  ]}
                >
                  <Share2 size={15} color="#0369a1" />
                  <Text style={[styles.wpBtnTxt, { color: '#0369a1' }]}>
                    Logoyu / Görseli Paylaşım Menüsüyle Gönder (WhatsApp)
                  </Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                onPress={() => {
                  const msg = buildIbanWhatsAppText(waPaymentModal);
                  openWhatsAppMessage(waPaymentModal.phone, msg);
                  setWaPaymentModal(null);
                }}
                style={[styles.primaryBtn, { backgroundColor: '#16a34a', marginTop: 10 }]}
              >
                <Text style={styles.primaryBtnTxt}>WhatsApp ile IBAN Gönder</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ==================== ÇALIŞAN DAVET MODALI (GERÇEK FIREBASE AUTH UID İLE EŞLEŞİR) ==================== */}
      <Modal visible={isStaffModalOpen} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalSheet}>
            <ScrollView keyboardShouldPersistTaps="always">
              <View style={styles.rowBetween}>
                <Text style={styles.modalTitle}>Yeni Çalışan Davet Et</Text>
                <TouchableOpacity onPress={() => setIsStaffModalOpen(false)}>
                  <X size={20} color="#64748b" />
                </TouchableOpacity>
              </View>
              <Text style={[styles.cardSub, { marginTop: 6, lineHeight: 16 }]}>
                Çalışanın e-posta adresine davet tanımlanır. Çalışan bu e-posta ile "Hesap Oluştur"
                yaptığında kendi Firebase UID'siyle otomatik olarak işletmenize ve seçtiğiniz
                yetkilere bağlanır.
              </Text>
              <TextInput
                style={[styles.modalInput, { marginTop: 12 }]}
                placeholder="Çalışan Adı Soyadı"
                placeholderTextColor="#94a3b8"
                value={newStaffForm.name}
                onChangeText={(v) => setNewStaffForm({ ...newStaffForm, name: v })}
              />
              <TextInput
                style={[styles.modalInput, { marginTop: 10 }]}
                placeholder="Çalışan E-Posta Adresi"
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
                keyboardType="email-address"
                value={newStaffForm.email}
                onChangeText={(v) => setNewStaffForm({ ...newStaffForm, email: v })}
              />

              <View style={{ marginTop: 10, gap: 6 }}>
                {[
                  { key: 'canManageAppointments', label: 'Randevu Yönetimi Yetkisi' },
                  { key: 'canAddCustomer', label: 'Müşteri Ekleme Yetkisi' },
                  { key: 'canEditCustomer', label: 'Müşteri Düzenleme Yetkisi' },
                  { key: 'canTakePayment', label: 'Tahsilat & Borç İşleme Yetkisi' },
                  { key: 'canViewCash', label: 'Kasayı Görme Yetkisi' },
                  { key: 'canManageCash', label: 'Manuel Kasa Geliri Ekleme Yetkisi' }
                ].map((perm) => (
                  <View key={perm.key} style={styles.switchRow}>
                    <Text style={styles.switchLabel}>{perm.label}</Text>
                    <Switch
                      value={Boolean(newStaffForm[perm.key])}
                      onValueChange={(val) =>
                        setNewStaffForm((prev) => ({ ...prev, [perm.key]: val }))
                      }
                    />
                  </View>
                ))}
              </View>

              <TouchableOpacity
                onPress={async () => {
                  const mail = (newStaffForm.email || '').trim().toLowerCase();
                  if (!newStaffForm.name.trim() || !isValidEmail(mail)) {
                    notify('Geçerli çalışan adı ve e-posta adresi girin.');
                    return;
                  }
                  const expiresAtDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
                  const invitePayload = {
                    shopId: businessProfile.shopId,
                    name: newStaffForm.name.trim(),
                    roleTitle: newStaffForm.roleTitle || 'Personel',
                    email: mail,
                    isOwner: false,
                    status: 'pending',
                    permissions: {
                      canViewCash: Boolean(newStaffForm.canViewCash),
                      canManageCash: Boolean(newStaffForm.canManageCash),
                      canAddCustomer: Boolean(newStaffForm.canAddCustomer),
                      canEditCustomer: Boolean(newStaffForm.canEditCustomer),
                      canTakePayment: Boolean(newStaffForm.canTakePayment),
                      canManageAppointments: Boolean(newStaffForm.canManageAppointments)
                    },
                    createdAt: serverTimestamp(),
                    expiresAt: Timestamp.fromDate(expiresAtDate)
                  };
                  const res = await cloudWrite(() =>
                    setDoc(doc(db, 'staff_invites', mail), invitePayload)
                  );
                  if (!res.ok) {
                    notify('Çalışan daveti oluşturulamadı: ' + res.error);
                    return;
                  }
                  setPendingInvites((prev) => [
                    invitePayload,
                    ...prev.filter((i) => i.email !== mail)
                  ]);
                  setNewStaffForm({
                    name: '',
                    roleTitle: 'Personel',
                    email: '',
                    canViewCash: false,
                    canManageCash: false,
                    canAddCustomer: true,
                    canEditCustomer: false,
                    canTakePayment: true,
                    canManageAppointments: false
                  });
                  setIsStaffModalOpen(false);
                  addLog('Personel Daveti Oluşturuldu', invitePayload.name + ' (' + mail + ')');
                  notify(
                    invitePayload.name + ' için 7 gün geçerli davet oluşturuldu!'
                  );
                }}
                style={[styles.primaryBtn, { backgroundColor: theme.dark, marginTop: 14 }]}
              >
                <Text style={styles.primaryBtnTxt}>Daveti Kaydet</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ==================== REZERVASYON SİLME ONAYI ==================== */}
      <Modal visible={Boolean(deleteApptTarget)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Rezervasyon İptal Edilsin mi?</Text>
            <Text style={[styles.cardSub, { marginTop: 6 }]}>
              {deleteApptTarget?.customerName} ({deleteApptTarget?.time}) randevusu silinecek.
            </Text>
            <View style={[styles.rowCenter, { gap: 10, marginTop: 16 }]}>
              <TouchableOpacity
                onPress={() => setDeleteApptTarget(null)}
                style={[styles.actionBtn, { backgroundColor: '#f1f5f9', paddingVertical: 12 }]}
              >
                <Text style={{ fontWeight: '800', color: '#334155' }}>Vazgeç</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={async () => {
                  if (!canManageAppts) {
                    notify('Randevu silme yetkiniz kapalı!');
                    return;
                  }
                  const id = deleteApptTarget.id;
                  const res = await cloudWrite(() =>
                    deleteDoc(doc(db, 'shops', businessProfile.shopId, 'appointments', id))
                  );
                  if (!res.ok) {
                    notify('Rezervasyon silinemedi: ' + res.error);
                    return;
                  }
                  pushUndoAction({
                    type: 'delete_appt',
                    label: 'Randevu Silme (' + deleteApptTarget.customerName + ')',
                    prevAppt: { ...deleteApptTarget }
                  });
                  setAppointments((prev) => prev.filter((a) => a.id !== id));
                  addLog('Randevu Silindi', deleteApptTarget.customerName);
                  setDeleteApptTarget(null);
                  notify('Rezervasyon silindi.');
                }}
                style={[styles.actionBtn, { backgroundColor: '#e11d48', paddingVertical: 12 }]}
              >
                <Text style={{ fontWeight: '800', color: '#fff' }}>Evet, Sil</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ==================== HESAP SİLME ONAY MODALI ==================== */}
      <Modal visible={isDeleteAccountModalOpen} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalSheet}>
            <View style={styles.rowBetween}>
              <Text style={[styles.modalTitle, { color: '#be123c' }]}>
                Hesabınızı Silmek İstediğinize Emin misiniz?
              </Text>
              <TouchableOpacity onPress={() => setIsDeleteAccountModalOpen(false)}>
                <X size={20} color="#64748b" />
              </TouchableOpacity>
            </View>
            <Text style={[styles.cardSub, { marginTop: 8, lineHeight: 18 }]}>
              Bu işlem geri alınamaz. İşletmenize ait tüm veriler kalıcı olarak silinecektir. Devam
              etmek için mevcut giriş şifrenizi girin:
            </Text>
            <TextInput
              style={[styles.modalInput, { marginTop: 12 }]}
              placeholder="Mevcut Şifreniz"
              placeholderTextColor="#94a3b8"
              secureTextEntry
              value={deleteAccountPassword}
              onChangeText={setDeleteAccountPassword}
            />
            <View style={[styles.rowCenter, { gap: 10, marginTop: 14 }]}>
              <TouchableOpacity
                onPress={() => setIsDeleteAccountModalOpen(false)}
                style={[styles.actionBtn, { backgroundColor: '#f1f5f9', paddingVertical: 12 }]}
              >
                <Text style={{ fontWeight: '800', color: '#334155' }}>Vazgeç</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={isDeletingAccount}
                onPress={handleConfirmDeleteAccount}
                style={[styles.actionBtn, { backgroundColor: '#e11d48', paddingVertical: 12 }]}
              >
                <Text style={{ fontWeight: '800', color: '#fff' }}>
                  {isDeletingAccount ? 'Siliniyor...' : 'Kalıcı Olarak Sil'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {renderPasswordResetModal()}
      {renderTwoFactorModal()}
      {showSplash && <VideoSplashOverlay onFinish={() => setShowSplash(false)} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F6F8F7' },
  authScreen: { flex: 1, backgroundColor: '#0f172a' },
  authScroll: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  authCard: { backgroundColor: '#fff', borderRadius: 28, padding: 22 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  brandBadge: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center'
  },
  brandTitle: { fontSize: 14, fontWeight: '900', color: '#059669' },
  brandSub: { fontSize: 11, color: '#64748b', fontWeight: '600' },
  authSwitchRow: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 14,
    padding: 4,
    marginBottom: 14
  },
  authSwitchBtn: { flex: 1, paddingVertical: 9, borderRadius: 11, alignItems: 'center' },
  authSwitchTxt: { fontSize: 12, fontWeight: '800', color: '#64748b' },
  authSwitchTxtActive: { color: '#fff' },
  formGap: { gap: 6 },
  authHeading: { fontSize: 20, fontWeight: '900', color: '#0f172a' },
  authDesc: { fontSize: 12, color: '#64748b', marginBottom: 6 },
  inputLabel: { fontSize: 11, fontWeight: '800', color: '#334155', marginTop: 4 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 48,
    gap: 8
  },
  inputField: {
    flex: 1,
    height: '100%',
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
    paddingVertical: 0
  },
  modalInput: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a'
  },
  primaryBtn: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8
  },
  primaryBtnTxt: { color: '#fff', fontSize: 13, fontWeight: '800' },
  toastBox: {
    position: 'absolute',
    top: 48,
    alignSelf: 'center',
    zIndex: 99,
    backgroundColor: '#0f172a',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 99,
    maxWidth: '90%'
  },
  toastTxt: { color: '#34d399', fontSize: 12, fontWeight: '800', textAlign: 'center' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0'
  },
  logoImg: { width: 36, height: 36, borderRadius: 12 },
  logoFallback: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center'
  },
  shopTitle: { fontSize: 15, fontWeight: '900', color: '#0f172a' },
  staffBadge: { fontSize: 11, fontWeight: '700', color: '#059669' },
  iconPill: { backgroundColor: '#f1f5f9', padding: 8, borderRadius: 12 },
  scrollBody: { padding: 14, paddingBottom: 135 },
  rowCenter: { flexDirection: 'row', alignItems: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  darkSummaryCard: { backgroundColor: '#0f172a', borderRadius: 24, padding: 18 },
  darkLabel: { fontSize: 10, fontWeight: '800', color: '#94a3b8' },
  darkAmount: { fontSize: 26, fontWeight: '900', color: '#fff', marginTop: 4 },
  amberMini: { fontSize: 12, fontWeight: '700', color: '#fcd34d' },
  emeraldChip: {
    backgroundColor: '#d1fae5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10
  },
  emeraldChipTxt: { fontSize: 11, fontWeight: '800', color: '#065f46' },
  sectionHeading: { fontSize: 14, fontWeight: '900', color: '#0f172a' },
  linkTxt: { fontSize: 12, fontWeight: '800', color: '#047857' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  timeTag: {
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10
  },
  timeTagTxt: { fontSize: 12, fontWeight: '900', color: '#047857' },
  cardTitle: { fontSize: 13, fontWeight: '800', color: '#0f172a' },
  cardSub: { fontSize: 11, color: '#64748b', marginTop: 1 },
  creatorTxt: { fontSize: 10, fontWeight: '700', color: '#0369a1', marginTop: 2 },
  priceTag: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginRight: 6
  },
  priceTagTxt: { fontSize: 12, fontWeight: '900', color: '#0f172a' },
  trashBtn: { backgroundColor: '#fff1f2', padding: 7, borderRadius: 10 },
  wpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#dcfce7',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12
  },
  wpBtnTxt: { fontSize: 11, fontWeight: '800', color: '#166534' },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 12
  },
  calWeekRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, marginBottom: 6 },
  calWeekTxt: {
    width: '13.5%',
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '800',
    color: '#94a3b8'
  },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  calCellEmpty: { width: '13.2%', height: 42 },
  calCell: {
    width: '13.2%',
    height: 42,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center'
  },
  calDayNum: { fontSize: 12, fontWeight: '800', color: '#334155' },
  calBadge: { backgroundColor: '#059669', borderRadius: 99, paddingHorizontal: 5, marginTop: 1 },
  calBadgeTxt: { fontSize: 9, fontWeight: '900', color: '#fff' },
  slotFreeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#cbd5e1'
  },
  slotFreeTime: { fontSize: 11, fontWeight: '700', color: '#64748b' },
  slotBusyCard: {
    padding: 10,
    borderRadius: 14,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#6ee7b7'
  },
  darkMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0f172a',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12
  },
  darkMiniBtnTxt: { color: '#fff', fontSize: 11, fontWeight: '800' },
  noteBox: {
    backgroundColor: '#f8fafc',
    padding: 10,
    borderRadius: 12,
    fontSize: 11,
    color: '#475569',
    marginTop: 8
  },
  amberBanner: {
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 22,
    padding: 16
  },
  amberBannerLabel: { fontSize: 10, fontWeight: '800', color: '#92400e' },
  amberBannerAmount: { fontSize: 24, fontWeight: '900', color: '#b45309', marginTop: 2 },
  debtPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8 },
  periodBar: { flexDirection: 'row', backgroundColor: '#e2e8f0', borderRadius: 12, padding: 3 },
  periodBtn: { flex: 1, paddingVertical: 6, borderRadius: 9, alignItems: 'center' },
  periodBtnActive: { backgroundColor: '#fff' },
  periodTxt: { fontSize: 11, fontWeight: '800', color: '#64748b' },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  leftFabWrap: { position: 'absolute', left: 16, bottom: 86, zIndex: 30, alignItems: 'flex-start' },
  floatingMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 5
  },
  floatingMenuTxt: { fontSize: 12, fontWeight: '800', color: '#0f172a' },
  leftFabBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6
  },
  rightFabBtn: {
    position: 'absolute',
    right: 16,
    bottom: 86,
    zIndex: 25,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#059669',
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 18,
    shadowColor: '#059669',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6
  },
  rightFabTxt: { color: '#fff', fontSize: 12, fontWeight: '900' },
  glassDock: {
    position: 'absolute',
    bottom: 14,
    left: 14,
    right: 14,
    height: 60,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 5,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.85)'
  },
  slidingPill: {
    position: 'absolute',
    left: 5,
    top: 5,
    bottom: 5,
    backgroundColor: '#0f172a',
    borderRadius: 19
  },
  dockTab: { flex: 1, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  dockLabel: { fontSize: 10, fontWeight: '800', color: '#475569', marginTop: 2 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    paddingBottom: 34,
    maxHeight: '88%'
  },
  modalTitle: { fontSize: 17, fontWeight: '900', color: '#0f172a', flex: 1 },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    marginTop: 10
  },
  switchLabel: { fontSize: 12, fontWeight: '700', color: '#065f46' },
  themeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc'
  },
  themeDot: { width: 12, height: 12, borderRadius: 6 },
  themeChipTxt: { fontSize: 11, fontWeight: '700', color: '#334155' },
  timeSlotChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  timeSlotChipTxt: { fontSize: 12, fontWeight: '800', color: '#334155' },
  toastUndoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#34d399',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99
  },
  toastUndoTxt: { color: '#0f172a', fontSize: 11, fontWeight: '900' },
  applePickerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  applePickerLabel: { fontSize: 12, fontWeight: '800', color: '#0f172a' },
  appleValueBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  appleValueTxt: { fontSize: 12, fontWeight: '900' },
  appleDateBox: {
    marginTop: 8,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    padding: 10
  },
  quickDatePill: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10
  },
  quickDatePillTxt: { fontSize: 11, fontWeight: '800', color: '#334155' },
  miniNavBtn: { backgroundColor: '#f1f5f9', padding: 6, borderRadius: 8 },
  appleDateCellEmpty: { width: '13.2%', height: 34 },
  appleDateCell: {
    width: '13.2%',
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fafc'
  },
  appleDateDayTxt: { fontSize: 12, fontWeight: '700', color: '#334155' },
  appleWheelBox: {
    marginTop: 8,
    height: WHEEL_ITEM_H * 3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
    position: 'relative'
  },
  appleWheelHighlight: {
    position: 'absolute',
    left: 14,
    right: 14,
    top: WHEEL_ITEM_H,
    height: WHEEL_ITEM_H,
    backgroundColor: 'rgba(15, 23, 42, 0.05)',
    borderRadius: 12,
    borderWidth: 1
  },
  appleWheelCol: { width: 80, height: WHEEL_ITEM_H * 3 },
  appleWheelItem: { height: WHEEL_ITEM_H, alignItems: 'center', justifyContent: 'center' },
  appleWheelTxt: { fontSize: 15, fontWeight: '700', color: '#94a3b8' },
  appleWheelColon: { fontSize: 20, fontWeight: '900', color: '#0f172a', marginHorizontal: 6 },
  confirmSummaryBox: {
    marginTop: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    padding: 12,
    gap: 8
  },
  waPreviewEditor: {
    marginTop: 6,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 14,
    padding: 12,
    fontSize: 12,
    color: '#14532d',
    lineHeight: 19,
    minHeight: 130,
    textAlignVertical: 'top'
  }
});