'use strict';

const crypto = require('crypto');
const db = require('./db');
const { PLANS } = require('./plans');
const { makeLicenseKey, nowSeconds } = require('./security');

const PAID_STATUSES = new Set(['success', 'paid', 'completed', 'succeeded']);
const REFUND_STATUSES = new Set(['refunded', 'refund', 'canceled', 'cancelled', 'failed']);
const YEAR_SECONDS = 365 * 24 * 60 * 60;

function monecleSecret() {
  const value = process.env.MONECLE_SECRET;
  return value && value !== 'REPLACE_ME' ? value : '';
}

function signatureOf(payload, key) {
  const source = { ...payload };
  delete source.signature;

  for (const value of Object.values(source)) {
    if (value !== null && typeof value === 'object') return null;
  }

  const joined = Object.keys(source)
    .sort()
    .map((name) => {
      const value = source[name];
      return value === null || value === undefined ? '' : String(value);
    })
    .join(';');

  return crypto.createHmac('sha256', key).update(joined).digest('hex');
}

function safeEqual(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false;
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function verifyRequest(payload) {
  const secret = monecleSecret();
  if (!secret) {
    return process.env.ALLOW_UNSIGNED_WEBHOOK === '1';
  }
  if (typeof payload.signature === 'string') {
    const expected = signatureOf(payload, secret);
    return expected !== null && safeEqual(payload.signature, expected);
  }
  if (typeof payload.secret === 'string') {
    return safeEqual(payload.secret, secret);
  }
  return process.env.ALLOW_UNSIGNED_WEBHOOK === '1';
}

function productPlan(productId) {
  const id = String(productId || '');
  if (!id) return null;
  if (id === String(process.env.MONECLE_PRO_PRODUCT_ID || '')) return 'pro';
  if (id === String(process.env.MONECLE_FAMILY_PRODUCT_ID || '')) return 'family';
  if (id === String(process.env.MONECLE_TEST_PRODUCT_ID || '')) return 'pro';
  return null;
}

function productIdForPlan(plan) {
  if (plan === 'pro') return String(process.env.MONECLE_PRO_PRODUCT_ID || '');
  if (plan === 'family') return String(process.env.MONECLE_FAMILY_PRODUCT_ID || '');
  return '';
}

function createCheckout({ email, name, plan }) {
  const buyerEmail = String(email || '').trim().toLowerCase();
  if (!buyerEmail || !buyerEmail.includes('@')) {
    const error = new Error('email_required');
    error.statusCode = 400;
    throw error;
  }
  if (!PLANS[plan]) {
    const error = new Error('invalid_plan');
    error.statusCode = 400;
    throw error;
  }

  const secret = monecleSecret();
  if (!secret) {
    const error = new Error('monecle_secret_not_configured');
    error.statusCode = 503;
    throw error;
  }

  const productId = productIdForPlan(plan);
  if (!productId) {
    const error = new Error('monecle_product_not_configured');
    error.statusCode = 503;
    throw error;
  }

  const apiBase = String(process.env.PUBLIC_API_URL || '').replace(/\/+$/, '');
  if (!apiBase) {
    const error = new Error('public_api_url_not_configured');
    error.statusCode = 503;
    throw error;
  }

  const appUrl = String(process.env.PUBLIC_APP_URL || 'https://slogomir-kids.netlify.app').replace(/\/+$/, '');
  const fields = {
    buyer_email: buyerEmail,
    buyer_name: String(name || '').trim() || 'Родитель',
    good_name: `Слогомир ${PLANS[plan].label} — год`,
    good_price: String(PLANS[plan].priceRub),
    success_url: `${appUrl}/?paid=1`,
    fail_url: `${appUrl}/?paid=0`,
    callback_url: `${apiBase}/monecle/webhook`,
    user_id: String(process.env.MONECLE_USER_ID || ''),
    external_good_id: productId,
  };
  fields.signature = signatureOf(fields, secret);

  return {
    action: process.env.MONECLE_PAYMENT_URL || 'https://monecle.com/payment',
    fields,
  };
}

function classify(payload) {
  const type = String(payload.type || '').toLowerCase();
  const status = String(payload.status || '').toLowerCase();
  if (type === 'new_order') return 'ignored';
  if (type.includes('refund') || REFUND_STATUSES.has(status)) return 'refund';
  if (type === 'purchase' || type === 'payment' || type === 'order') {
    return PAID_STATUSES.has(status) ? 'paid' : 'ignored';
  }
  return PAID_STATUSES.has(status) ? 'paid' : 'ignored';
}

function normalized(payload) {
  return {
    orderId: String(payload.order_id || payload.orderId || '').trim(),
    productId: String(payload.external_good_id || payload.product_id || '').trim(),
    email: String(payload.buyer_email || payload.email || '').trim().toLowerCase(),
    name: String(payload.buyer_name || payload.name || '').trim(),
    amount: String(payload.amount || payload.price || ''),
    currency: String(payload.currency || 'RUB').toUpperCase(),
    paidAt: parsePaidAt(payload.paid_at),
  };
}

function parsePaidAt(value) {
  if (!value) return nowSeconds();
  const timestamp = Date.parse(String(value));
  return Number.isFinite(timestamp) ? Math.floor(timestamp / 1000) : nowSeconds();
}

async function issueLicenseForOrder({ orderId, email, plan }) {
  const licenseKey = makeLicenseKey(orderId);
  const existing = await db.getLicense(licenseKey);
  if (existing) return existing;
  const now = nowSeconds();
  const license = {
    licenseKey,
    orderId,
    email,
    plan,
    status: 'active',
    expiresAt: now + YEAR_SECONDS,
    maxDevices: PLANS[plan].maxDevices,
    childLimit: PLANS[plan].childLimit,
    createdAt: now,
    updatedAt: now,
  };
  await db.upsertLicense(license);
  return license;
}

async function processPaid(payload) {
  const data = normalized(payload);
  if (!data.orderId) return { statusCode: 400, body: { error: 'order_id_required' } };
  if (!data.email) return { statusCode: 400, body: { error: 'buyer_email_required' } };

  const plan = productPlan(data.productId);
  if (!plan) {
    console.log('[monecle] ignored product', { orderId: data.orderId, productId: data.productId });
    return { statusCode: 200, body: { ok: true, ignored: 'product' } };
  }

  const existing = await db.getOrder(data.orderId);
  if (existing && existing.status === 'refunded') {
    return { statusCode: 200, body: { ok: true, ignored: 'refunded' } };
  }
  if (existing && existing.status === 'paid') {
    return { statusCode: 200, body: { ok: true, duplicate: true, licenseKey: existing.licenseKey } };
  }

  const license = await issueLicenseForOrder({
    orderId: data.orderId,
    email: data.email,
    plan,
  });
  await db.upsertOrder({
    orderId: data.orderId,
    email: data.email,
    plan,
    productId: data.productId,
    amount: data.amount,
    currency: data.currency,
    status: 'paid',
    licenseKey: license.licenseKey,
    paidAt: data.paidAt,
    createdAt: existing ? existing.createdAt : nowSeconds(),
    updatedAt: nowSeconds(),
    raw: JSON.stringify(payload).slice(0, 60000),
  });

  return {
    statusCode: 200,
    body: { ok: true, orderId: data.orderId, licenseKey: license.licenseKey, plan },
  };
}

async function processRefund(payload) {
  const data = normalized(payload);
  if (!data.orderId) return { statusCode: 400, body: { error: 'order_id_required' } };
  const existing = await db.getOrder(data.orderId);
  if (!existing) return { statusCode: 200, body: { ok: true, ignored: 'order_not_found' } };

  if (existing.licenseKey) {
    const license = await db.getLicense(existing.licenseKey);
    if (license) {
      await db.upsertLicense({
        ...license,
        status: 'revoked',
        updatedAt: nowSeconds(),
      });
    }
  }
  await db.upsertOrder({
    ...existing,
    status: 'refunded',
    updatedAt: nowSeconds(),
    raw: JSON.stringify(payload).slice(0, 60000),
  });
  return { statusCode: 200, body: { ok: true, refunded: true, orderId: data.orderId } };
}

async function handleWebhook(payload) {
  if (!payload || typeof payload !== 'object') {
    return { statusCode: 400, body: { error: 'invalid_json' } };
  }
  if (!verifyRequest(payload)) {
    return { statusCode: 401, body: { error: 'signature_invalid' } };
  }
  const kind = classify(payload);
  if (kind === 'paid') return processPaid(payload);
  if (kind === 'refund') return processRefund(payload);
  return { statusCode: 200, body: { ok: true, ignored: kind } };
}

module.exports = {
  classify,
  createCheckout,
  handleWebhook,
  normalized,
  processPaid,
  processRefund,
  productPlan,
  signatureOf,
  verifyRequest,
};
