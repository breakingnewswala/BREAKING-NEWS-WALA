/**
 * BREAKING NEWS WALA (ब्रेकिंग न्यूज़ वाला)
 * Donation QR Code Configuration & Cashfree Production Payment Order Service
 *
 * Security Rules:
 * - Zero hardcoded API secrets. Read CASHFREE_APP_ID and CASHFREE_SECRET_KEY strictly from process.env.
 * - QR Code visibility is strictly controlled by Master Admin via Firestore (system_settings/donation_config).
 * - If no QR code is set or enabled === false, frontend renders a blurred placeholder.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getAuthoritativeFirestore } from '../persistence/firestoreAdapter.js';

const COLLECTION_NAME = 'system_settings';
const DOC_ID = 'donation_config';
const LOCAL_FALLBACK_FILE = path.join(process.cwd(), '.data', 'donation-config.json');

const DEFAULT_CONFIG = {
  qrImageUrl: '',
  upiId: '',
  label: 'स्वतंत्र पत्रकारिता हेतु प्रत्यक्ष UPI / QR सहयोग',
  enabled: false,
  updatedAt: null,
  updatedBy: null,
};

let memoryCache = { ...DEFAULT_CONFIG };
let cacheHydrated = false;

function normalizeConfig(raw = {}) {
  return {
    qrImageUrl: typeof raw.qrImageUrl === 'string' ? raw.qrImageUrl.trim() : '',
    upiId: typeof raw.upiId === 'string' ? raw.upiId.trim().slice(0, 120) : '',
    label:
      typeof raw.label === 'string' && raw.label.trim()
        ? raw.label.trim().slice(0, 160)
        : DEFAULT_CONFIG.label,
    enabled: Boolean(raw.enabled && typeof raw.qrImageUrl === 'string' && raw.qrImageUrl.trim()),
    updatedAt: raw.updatedAt || null,
    updatedBy: raw.updatedBy || null,
  };
}

function getCashfreeBaseUrl() {
  const mode = String(process.env.CASHFREE_ENV || 'PRODUCTION').toUpperCase();
  return mode === 'SANDBOX'
    ? 'https://sandbox.cashfree.com/pg'
    : 'https://api.cashfree.com/pg';
}

export function getCashfreeStatus() {
  const appId = String(process.env.CASHFREE_APP_ID || '').trim();
  const secretKey = String(process.env.CASHFREE_SECRET_KEY || '').trim();
  const mode = String(process.env.CASHFREE_ENV || 'PRODUCTION').toUpperCase();
  return {
    configured: Boolean(appId && secretKey),
    environment: mode === 'SANDBOX' ? 'sandbox' : 'production',
  };
}

function readLocalFallback() {
  try {
    if (fs.existsSync(LOCAL_FALLBACK_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_FALLBACK_FILE, 'utf8'));
      return normalizeConfig(parsed);
    }
  } catch {
    // ignore corrupt local fallback
  }
  return null;
}

function writeLocalFallback(config) {
  try {
    const dir = path.dirname(LOCAL_FALLBACK_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(LOCAL_FALLBACK_FILE, JSON.stringify(config, null, 2), 'utf8');
  } catch {
    // ignore read-only filesystem errors
  }
}

export async function getDonationConfig() {
  const cfStatus = getCashfreeStatus();

  try {
    const db = getAuthoritativeFirestore();
    if (db) {
      const snap = await db.collection(COLLECTION_NAME).doc(DOC_ID).get();
      if (snap.exists) {
        memoryCache = normalizeConfig(snap.data());
        cacheHydrated = true;
        return {
          ...memoryCache,
          cashfreeConfigured: cfStatus.configured,
          cashfreeEnvironment: cfStatus.environment,
        };
      }
      cacheHydrated = true;
    }
  } catch {
    // Fall back to local cache if Firestore is unavailable locally
  }

  if (!cacheHydrated) {
    const local = readLocalFallback();
    if (local) {
      memoryCache = local;
    }
    cacheHydrated = true;
  }

  return {
    ...memoryCache,
    cashfreeConfigured: cfStatus.configured,
    cashfreeEnvironment: cfStatus.environment,
  };
}

export async function saveDonationConfig(payload = {}, user = null) {
  const qrImageUrl = typeof payload.qrImageUrl === 'string' ? payload.qrImageUrl.trim() : '';

  if (qrImageUrl) {
    const isHttps = /^https:\/\/.+/i.test(qrImageUrl);
    const isDataImg = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(qrImageUrl);
    const isLocalPath = /^\/brand\/[a-zA-Z0-9._-]+$/i.test(qrImageUrl);

    if (!isHttps && !isDataImg && !isLocalPath) {
      const err = new Error('अमान्य QR कोड इमेज फॉर्मेट। कृपया PNG/JPG/WebP इमेज अपलोड करें या वैध https:// URL दर्ज करें।');
      err.statusCode = 400;
      err.code = 'ERR_INVALID_QR_IMAGE';
      throw err;
    }
    // Keep Firestore document comfortably below 1 MiB limit
    if (isDataImg && qrImageUrl.length > 900_000) {
      const err = new Error('QR कोड इमेज का आकार बहुत बड़ा है। कृपया छोटी या संपीड़ित इमेज (900KB से कम) अपलोड करें।');
      err.statusCode = 400;
      err.code = 'ERR_QR_IMAGE_TOO_LARGE';
      throw err;
    }
  }

  const nextConfig = normalizeConfig({
    qrImageUrl,
    upiId: payload.upiId,
    label: payload.label,
    enabled: payload.enabled !== undefined ? Boolean(payload.enabled) : Boolean(qrImageUrl),
    updatedAt: new Date().toISOString(),
    updatedBy: user?.email || user?.fullName || user?.id || 'MASTER_ADMIN',
  });

  memoryCache = nextConfig;
  cacheHydrated = true;
  writeLocalFallback(nextConfig);

  try {
    const db = getAuthoritativeFirestore();
    if (db) {
      await db.collection(COLLECTION_NAME).doc(DOC_ID).set(nextConfig, { merge: true });
    }
  } catch (err) {
    console.warn('[DonationConfig] Firestore write warning:', err?.message || err);
  }

  const cfStatus = getCashfreeStatus();
  return {
    ...nextConfig,
    cashfreeConfigured: cfStatus.configured,
    cashfreeEnvironment: cfStatus.environment,
  };
}

export async function createCashfreeDonationOrder({
  amount,
  customerName,
  customerPhone,
  customerEmail,
  customerCity,
  returnUrl,
} = {}) {
  const numericAmount = Math.round(Number(amount));
  if (!Number.isFinite(numericAmount) || numericAmount < 101) {
    const err = new Error('न्यूनतम सहयोग राशि ₹101 है। कृपया ₹101 या उससे अधिक राशि दर्ज करें।');
    err.statusCode = 400;
    err.code = 'ERR_INVALID_DONATION_AMOUNT';
    throw err;
  }

  const appId = String(process.env.CASHFREE_APP_ID || '').trim();
  const secretKey = String(process.env.CASHFREE_SECRET_KEY || '').trim();
  const cfStatus = getCashfreeStatus();

  if (!appId || !secretKey) {
    const err = new Error(
      'कैशफ्री पेमेंट गेटवे की API कुंजियाँ अभी सर्वर सीक्रेट्स में सक्रिय नहीं हैं। कृपया Firebase App Hosting में CASHFREE_APP_ID और CASHFREE_SECRET_KEY जोड़ें।'
    );
    err.statusCode = 503;
    err.code = 'ERR_CASHFREE_NOT_CONFIGURED';
    throw err;
  }

  const safePhone = String(customerPhone || '').replace(/\D/g, '').slice(-10) || '9999999999';
  const safeName = String(customerName || 'स्वतंत्र पत्रकारिता समर्थक').trim().slice(0, 80);
  const safeEmail =
    typeof customerEmail === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())
      ? customerEmail.trim()
      : 'support@breakingnewswala.com';
  const safeCity = String(customerCity || '').trim().slice(0, 60);

  const orderId = `BNW_SUP_${Date.now()}_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const customerId = `bnw_donor_${safePhone}_${crypto.randomBytes(2).toString('hex')}`;
  const safeReturnBase =
    typeof returnUrl === 'string' && /^https:\/\/[a-zA-Z0-9.-]+/i.test(returnUrl)
      ? returnUrl.split('?')[0]
      : 'https://breakingnewswala.com/subscription';

  const requestBody = {
    order_id: orderId,
    order_amount: numericAmount,
    order_currency: 'INR',
    customer_details: {
      customer_id: customerId,
      customer_name: safeName,
      customer_email: safeEmail,
      customer_phone: safePhone,
    },
    order_meta: {
      return_url: `${safeReturnBase}?order_id={order_id}`,
    },
    order_note: safeCity
      ? `स्वतंत्र पत्रकारिता सहयोग — ${safeCity}`
      : 'स्वतंत्र पत्रकारिता सहयोग — ब्रेकिंग न्यूज़ वाला',
  };

  const apiRes = await fetch(`${getCashfreeBaseUrl()}/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-client-id': appId,
      'x-client-secret': secretKey,
      'x-api-version': '2023-08-01',
    },
    body: JSON.stringify(requestBody),
  });

  const data = await apiRes.json().catch(() => ({}));
  if (!apiRes.ok || !data?.payment_session_id) {
    const err = new Error(
      data?.message || 'कैशफ्री ऑर्डर बनाने में समस्या आई। कृपया थोड़ी देर बाद पुनः प्रयास करें।'
    );
    err.statusCode = apiRes.status >= 400 && apiRes.status < 600 ? apiRes.status : 502;
    err.code = 'ERR_CASHFREE_ORDER_FAILED';
    throw err;
  }

  return {
    orderId: data.order_id || orderId,
    paymentSessionId: data.payment_session_id,
    environment: cfStatus.environment,
    amount: numericAmount,
    currency: 'INR',
  };
}

export async function verifyCashfreeDonationOrder(orderId) {
  const cleanId = String(orderId || '').trim();
  if (!cleanId || !/^[A-Za-z0-9_-]{6,80}$/.test(cleanId)) {
    const err = new Error('अमान्य ऑर्डर आईडी।');
    err.statusCode = 400;
    err.code = 'ERR_INVALID_ORDER_ID';
    throw err;
  }

  const appId = String(process.env.CASHFREE_APP_ID || '').trim();
  const secretKey = String(process.env.CASHFREE_SECRET_KEY || '').trim();
  if (!appId || !secretKey) {
    const err = new Error('कैशफ्री पेमेंट गेटवे अभी सर्वर पर कॉन्फ़िगर नहीं है।');
    err.statusCode = 503;
    err.code = 'ERR_CASHFREE_NOT_CONFIGURED';
    throw err;
  }

  const apiRes = await fetch(`${getCashfreeBaseUrl()}/orders/${encodeURIComponent(cleanId)}`, {
    method: 'GET',
    headers: {
      'x-client-id': appId,
      'x-client-secret': secretKey,
      'x-api-version': '2023-08-01',
    },
  });

  const data = await apiRes.json().catch(() => ({}));
  if (!apiRes.ok) {
    const err = new Error(data?.message || 'ऑर्डर स्थिति की पुष्टि नहीं हो सकी।');
    err.statusCode = apiRes.status >= 400 && apiRes.status < 600 ? apiRes.status : 502;
    err.code = 'ERR_CASHFREE_VERIFY_FAILED';
    throw err;
  }

  return {
    orderId: data.order_id || cleanId,
    orderStatus: data.order_status || 'UNKNOWN',
    amount: data.order_amount || 0,
    currency: data.order_currency || 'INR',
  };
}
