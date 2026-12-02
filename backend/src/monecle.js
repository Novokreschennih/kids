'use strict';

const crypto = require('crypto');
const db = require('./db');
const { PLANS } = require('./plans');
const { makeLicenseKey, nowSeconds } = require('./security');

const PAID_STATUSES = new Set(['success', 'paid', 'completed', 'succeeded']);
const REFUND_STATUSES = new Set(['refunded', 'refund', 'canceled', 'cancelled', 'failed']);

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

function createCheckout({ email, plan }) {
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

  const productId = productIdForPlan(plan);
  if (!productId) {
    const error = new Error('monecle_product_not_configured');
    error.statusCode = 503;
    throw error;
  }

  // Monecle's current checkout is the product page, not the legacy
  // /payment + signed-fields endpoint. The webhook is configured per product
  // in the Monecle seller cabinet.
  return {
    url: `https://monecle.com/buy/${encodeURIComponent(productId)}`,
    plan,
    planLabel: PLANS[plan].label,
    priceRub: PLANS[plan].priceRub,
    email: buyerEmail,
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
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.floor(value > 1e12 ? value / 1000 : value);
  }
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
    // Lifetime licenses use 0 as the "no expiry" sentinel.
    expiresAt: 0,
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

function monecleApiUrl() {
  return process.env.MONECLE_API_URL || 'https://monecle.com/api/';
}

async function getOrders({ dateFrom, dateTo }) {
  const secret = monecleSecret();
  const userId = String(process.env.MONECLE_USER_ID || '').trim();
  if (!secret) throw new Error('monecle_secret_not_configured');
  if (!userId) throw new Error('monecle_user_id_not_configured');

  const url = new URL(monecleApiUrl());
  url.searchParams.set('method', 'GetOrders');
  url.searchParams.set('id', userId);
  url.searchParams.set('key', secret);
  url.searchParams.set('date_from', dateFrom);
  url.searchParams.set('date_to', dateTo);
  url.searchParams.set('count', '100');

  const response = await fetch(url, {
    headers: { 'User-Agent': 'Slogomir/1.0' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`monecle_orders_http_${response.status}`);

  const data = await response.json();
  if (data.status !== 'ok') {
    throw new Error(`monecle_orders_error: ${data.message || 'unknown'}`);
  }
  return Array.isArray(data.items) ? data.items : [];
}

function orderSelection(order) {
  const goods = Array.isArray(order.goods) ? order.goods : [];
  let selected = null;
  for (const good of goods) {
    const productId = String(good.good_id || good.goodId || good.id || '');
    const plan = productPlan(productId);
    if (!plan) continue;
    if (!selected || plan === 'family') selected = { plan, productId };
    if (plan === 'family') break;
  }
  if (!selected) {
    const productId = String(order.external_good_id || order.product_id || '');
    const plan = productPlan(productId);
    if (plan) selected = { plan, productId };
  }
  return selected;
}

function shouldRefundOrder(order, existing) {
  if (!existing || existing.status !== 'paid') return false;
  const deleted = Number(order.del) === 1;
  const action = Number(order.action || 0);
  const hasStatus = order.status !== undefined && order.status !== null && order.status !== '';
  const statusText = String(order.status || '').toLowerCase();
  const isPaid =
    Number(order.status) === 1 ||
    Number(order.result_price || 0) > 0 ||
    PAID_STATUSES.has(statusText);
  return deleted || action === 2 || action === 3 || (hasStatus && !isPaid);
}

function orderPaidAt(order) {
  if (order.date_paid && order.date_paid !== '0000-00-00 00:00:00') {
    return parsePaidAt(order.date_paid);
  }
  return nowSeconds();
}

async function processMonecleOrder(order, selection) {
  return processPaid({
    type: 'purchase',
    status: 'success',
    order_id: String(order.order_id || ''),
    external_good_id: selection.productId,
    buyer_email: String(order.email || ''),
    buyer_name: String(order.name || ''),
    amount: String(order.result_price || order.total_price || ''),
    currency: 'RUB',
    paid_at: orderPaidAt(order),
    user_id: String(process.env.MONECLE_USER_ID || ''),
  });
}

async function pollMonecleOrders() {
  const today = new Date();
  const lookbackDays = Math.max(1, Number(process.env.MONECLE_RECONCILE_DAYS || 90));
  const from = new Date(today.getTime() - lookbackDays * 24 * 60 * 60 * 1000);
  const dateTo = today.toISOString().slice(0, 10);
  const dateFrom = from.toISOString().slice(0, 10);
  const orders = await getOrders({ dateFrom, dateTo });

  let processed = 0;
  let refunded = 0;
  let skipped = 0;

  for (const order of orders) {
    const orderId = String(order.order_id || '').trim();
    const selection = orderSelection(order);
    if (!orderId || !selection) {
      skipped += 1;
      continue;
    }

    const existing = await db.getOrder(orderId);
    if (existing && existing.status === 'refunded') {
      skipped += 1;
      continue;
    }

    if (shouldRefundOrder(order, existing)) {
      const result = await processRefund({ type: 'refund', status: 'refunded', order_id: orderId });
      if (result.body && result.body.refunded) refunded += 1;
      else skipped += 1;
      continue;
    }

    const statusText = String(order.status || '').toLowerCase();
    const isPaid =
      Number(order.status) === 1 ||
      Number(order.result_price || 0) > 0 ||
      PAID_STATUSES.has(statusText);
    if (Number(order.del) === 1 || !isPaid) {
      skipped += 1;
      continue;
    }

    const result = await processMonecleOrder(order, selection);
    if (result.statusCode === 200 && !result.body.duplicate) processed += 1;
    else skipped += 1;
  }

  return {
    dateFrom,
    dateTo,
    checked: orders.length,
    processed,
    refunded,
    skipped,
  };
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
  pollMonecleOrders,
  processPaid,
  processRefund,
  productPlan,
  signatureOf,
  verifyRequest,
};
