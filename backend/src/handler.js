'use strict';

const crypto = require('crypto');
const db = require('./db');
const monecle = require('./monecle');
const { PLANS } = require('./plans');
const {
  hashPassword,
  hashToken,
  isValidDeviceId,
  isValidEmail,
  isValidPassword,
  makeLicenseKey,
  makeSessionToken,
  normalizeEmail,
  normalizeLicenseKey,
  nowSeconds,
  sessionTokenFromHeader,
  verifyPassword,
  verifySessionToken,
} = require('./security');

const MAX_BODY_BYTES = 64 * 1024;

class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code || 'error';
  }
}

function allowedOrigins() {
  return String(process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}

function corsHeaders(event) {
  const headers = event.headers || {};
  let origin = '';
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === 'origin') {
      origin = value;
      break;
    }
  }
  const allowed = allowedOrigins();
  const allowOrigin = allowed.includes(origin)
    ? origin
    : allowed[0] || 'https://slogomir-kids.netlify.app';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type, authorization, x-admin-token',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function response(event, statusCode, body) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...corsHeaders(event),
    },
    body: JSON.stringify(body),
    isBase64Encoded: false,
  };
}

function header(event, name) {
  const headers = event.headers || {};
  const wanted = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === wanted) return value;
  }
  return '';
}

function readBody(event) {
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body || '', 'base64').toString('utf8')
    : String(event.body || '');
  if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
    throw new HttpError(413, 'Слишком большой запрос.', 'body_too_large');
  }
  if (!raw.trim()) return {};
  const contentType = String(header(event, 'content-type') || '').toLowerCase();
  if (contentType.includes('application/x-www-form-urlencoded')) {
    return Object.fromEntries(new URLSearchParams(raw));
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'Некорректный JSON.', 'invalid_json');
  }
}

function route(event) {
  const method = String(event.httpMethod || '').toUpperCase();
  const rawPath =
    event.path ||
    (event.requestContext && event.requestContext.http && event.requestContext.http.path) ||
    '/';
  const path = String(rawPath).replace(/\/+$/, '') || '/';
  return { method, path };
}

function effectiveLicenseStatus(license) {
  if (license.status !== 'active') return license.status;
  // expiresAt = 0 is the lifetime sentinel.
  return license.expiresAt === 0 || license.expiresAt > nowSeconds() ? 'active' : 'expired';
}

function publicLicense(license, devices) {
  return {
    licenseKey: license.licenseKey,
    plan: license.plan,
    planLabel: PLANS[license.plan]?.label || license.plan,
    status: effectiveLicenseStatus(license),
    expiresAt: license.expiresAt,
    lifetime: license.expiresAt === 0,
    maxDevices: license.maxDevices,
    childLimit: license.childLimit,
    devices: devices.map((device) => ({
      deviceId: device.deviceId,
      deviceName: device.deviceName,
      createdAt: device.createdAt,
      lastSeenAt: device.lastSeenAt,
    })),
  };
}

async function licensesForAccount(email) {
  const licenses = await db.listAccountLicenses(email);
  return Promise.all(
    licenses.map(async (license) => publicLicense(license, await db.listDevices(license.licenseKey)))
  );
}

async function createSession(event, email, deviceId) {
  const session = makeSessionToken();
  await db.createSession({
    sessionHash: session.sessionHash,
    email,
    createdAt: nowSeconds(),
    expiresAt: session.expiresAt,
    deviceId: deviceId || '',
    userAgent: String(header(event, 'user-agent') || '').slice(0, 300),
  });
  return session.token;
}

async function requireSession(event) {
  const token = sessionTokenFromHeader(header(event, 'authorization'));
  if (!token || !verifySessionToken(token)) {
    throw new HttpError(401, 'Требуется вход в аккаунт.', 'auth_required');
  }
  const sessionHash = hashToken(token);
  const session = await db.getSession(sessionHash);
  if (!session || session.revoked || session.expiresAt <= nowSeconds()) {
    throw new HttpError(401, 'Сессия истекла. Войдите снова.', 'session_expired');
  }
  const account = await db.getAccount(session.email);
  if (!account || account.status !== 'active') {
    throw new HttpError(401, 'Аккаунт недоступен.', 'account_unavailable');
  }
  return { token, sessionHash, session, account };
}

function compareSecret(left, right) {
  const a = Buffer.from(String(left || ''));
  const b = Buffer.from(String(right || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function accountPayload(account, licenses) {
  return {
    email: account.email,
    createdAt: account.createdAt,
    licenses,
  };
}

async function register(event) {
  const body = readBody(event);
  const email = normalizeEmail(body.email);
  if (!isValidEmail(email)) throw new HttpError(400, 'Введите корректный email.', 'invalid_email');
  if (!isValidPassword(body.password)) {
    throw new HttpError(400, 'Пароль должен быть от 8 до 128 символов.', 'invalid_password');
  }
  if (await db.getAccount(email)) {
    throw new HttpError(409, 'Аккаунт с таким email уже существует.', 'account_exists');
  }

  const now = nowSeconds();
  const password = hashPassword(body.password);
  const account = {
    email,
    passwordSalt: password.salt,
    passwordHash: password.hash,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  };
  await db.upsertAccount(account);
  const token = await createSession(event, email, body.deviceId);
  return response(event, 200, {
    token,
    account: accountPayload(account, []),
  });
}

async function login(event) {
  const body = readBody(event);
  const email = normalizeEmail(body.email);
  if (!isValidEmail(email) || typeof body.password !== 'string') {
    throw new HttpError(400, 'Введите email и пароль.', 'invalid_credentials');
  }
  const account = await db.getAccount(email);
  if (!account || account.status !== 'active' || !verifyPassword(body.password, account.passwordSalt, account.passwordHash)) {
    throw new HttpError(401, 'Неверный email или пароль.', 'invalid_credentials');
  }
  const token = await createSession(event, email, body.deviceId);
  return response(event, 200, {
    token,
    account: accountPayload(account, await licensesForAccount(email)),
  });
}

async function logout(event) {
  const { sessionHash } = await requireSession(event);
  await db.revokeSession(sessionHash, nowSeconds());
  return response(event, 200, { ok: true });
}

async function me(event) {
  const { account } = await requireSession(event);
  const licenses = await licensesForAccount(account.email);
  return response(event, 200, accountPayload(account, licenses));
}

async function activateLicense(event) {
  const { account } = await requireSession(event);
  const body = readBody(event);
  const licenseKey = normalizeLicenseKey(body.licenseKey);
  const deviceId = String(body.deviceId || '').trim();
  const deviceName = String(body.deviceName || '').trim().slice(0, 80);

  if (!licenseKey) throw new HttpError(400, 'Введите ключ активации.', 'license_required');
  if (!isValidDeviceId(deviceId)) throw new HttpError(400, 'Некорректный идентификатор устройства.', 'invalid_device');

  const license = await db.getLicense(licenseKey);
  if (!license) throw new HttpError(404, 'Ключ не найден.', 'license_not_found');
  if (normalizeEmail(license.email) !== account.email) {
    throw new HttpError(403, 'Ключ выдан для другого email.', 'license_email_mismatch');
  }
  if (effectiveLicenseStatus(license) !== 'active') {
    throw new HttpError(409, 'Срок действия лицензии истёк.', 'license_expired');
  }

  const devices = await db.listDevices(licenseKey);
  const existing = devices.find((device) => device.deviceId === deviceId);
  if (!existing && devices.length >= license.maxDevices) {
    throw new HttpError(
      409,
      `Достигнут лимит устройств (${license.maxDevices}). Отвяжите одно из устройств.`,
      'device_limit'
    );
  }

  const now = nowSeconds();
  await db.upsertDevice({
    licenseKey,
    deviceId,
    email: account.email,
    deviceName,
    createdAt: existing?.createdAt || now,
    lastSeenAt: now,
  });

  const updatedDevices = await db.listDevices(licenseKey);
  return response(event, 200, {
    license: publicLicense(license, updatedDevices),
    account: accountPayload(account, await licensesForAccount(account.email)),
  });
}

async function status(event) {
  const { account } = await requireSession(event);
  return response(event, 200, accountPayload(account, await licensesForAccount(account.email)));
}

async function deactivateLicense(event) {
  const { account } = await requireSession(event);
  const body = readBody(event);
  const licenseKey = normalizeLicenseKey(body.licenseKey);
  const deviceId = String(body.deviceId || '').trim();
  if (!licenseKey || !isValidDeviceId(deviceId)) {
    throw new HttpError(400, 'Укажите ключ и устройство.', 'invalid_request');
  }
  const license = await db.getLicense(licenseKey);
  if (!license || normalizeEmail(license.email) !== account.email) {
    throw new HttpError(404, 'Лицензия не найдена.', 'license_not_found');
  }
  await db.deleteDevice(licenseKey, deviceId);
  return response(event, 200, {
    license: publicLicense(license, await db.listDevices(licenseKey)),
    account: accountPayload(account, await licensesForAccount(account.email)),
  });
}

async function createCheckout(event) {
  const { account } = await requireSession(event);
  const body = readBody(event);
  const plan = String(body.plan || '').toLowerCase();
  if (!PLANS[plan]) throw new HttpError(400, 'Неизвестный тариф.', 'invalid_plan');

  try {
    return response(
      event,
      200,
      monecle.createCheckout({ email: account.email, name: body.name, plan })
    );
  } catch (error) {
    const status = Number(error && error.statusCode) || 503;
    const message =
      status === 503
        ? 'Оплата временно недоступна: платёжный провайдер ещё не настроен.'
        : error.message;
    throw new HttpError(status, message, error.message || 'checkout_failed');
  }
}

async function monecleWebhook(event) {
  const result = await monecle.handleWebhook(readBody(event));
  return response(event, result.statusCode, result.body);
}

async function monecleCron(event) {
  const token = header(event, 'x-admin-token');
  if (!compareSecret(token, process.env.ADMIN_TOKEN)) {
    throw new HttpError(401, 'Неверный административный токен.', 'admin_denied');
  }
  const summary = await monecle.pollMonecleOrders();
  return response(event, 200, { ok: true, ...summary });
}

async function issueLicense(event) {
  if (process.env.ALLOW_ADMIN_ISSUE !== '1') {
    throw new HttpError(404, 'Not found', 'not_found');
  }
  const token = header(event, 'x-admin-token');
  if (!compareSecret(token, process.env.ADMIN_TOKEN)) {
    throw new HttpError(401, 'Неверный административный токен.', 'admin_denied');
  }
  const body = readBody(event);
  const email = normalizeEmail(body.email);
  const plan = String(body.plan || '').toLowerCase();
  if (!isValidEmail(email)) throw new HttpError(400, 'Некорректный email.', 'invalid_email');
  if (!PLANS[plan]) throw new HttpError(400, 'Неизвестный тариф.', 'invalid_plan');

  const orderId = String(body.orderId || `manual-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`);
  const licenseKey = makeLicenseKey(orderId);
  const existing = await db.getLicense(licenseKey);
  if (existing) {
    return response(event, 200, { license: publicLicense(existing, []), created: false });
  }

  const now = nowSeconds();
  const license = {
    licenseKey,
    orderId,
    email,
    plan,
    status: 'active',
    expiresAt:
      body.expiresAt === undefined || body.expiresAt === null || body.expiresAt === ''
        ? 0
        : Math.max(0, Number(body.expiresAt) || 0),
    maxDevices: PLANS[plan].maxDevices,
    childLimit: PLANS[plan].childLimit,
    createdAt: now,
    updatedAt: now,
  };
  await db.upsertLicense(license);
  return response(event, 200, { license: publicLicense(license, []), created: true });
}

async function handle(event) {
  const { method, path } = route(event);
  if (method === 'OPTIONS') {
    return { statusCode: 204, headers: corsHeaders(event), body: '' };
  }

  try {
    if (method === 'GET' && path === '/health') {
      return response(event, 200, { ok: true, service: 'slogomir-api' });
    }
    await db.ensureSchema();

    if (method === 'POST' && path === '/account/register') return await register(event);
    if (method === 'POST' && path === '/account/login') return await login(event);
    if (method === 'POST' && path === '/account/logout') return await logout(event);
    if (method === 'GET' && path === '/account/me') return await me(event);
    if (method === 'POST' && path === '/license/activate') return await activateLicense(event);
    if (method === 'GET' && path === '/license/status') return await status(event);
    if (method === 'POST' && path === '/license/deactivate') return await deactivateLicense(event);
    if (method === 'POST' && path === '/checkout/monecle') return await createCheckout(event);
    if (method === 'POST' && path === '/monecle/webhook') return await monecleWebhook(event);
    if (method === 'POST' && path === '/cron/monecle') return await monecleCron(event);
    if (method === 'POST' && path === '/admin/licenses') return await issueLicense(event);

    throw new HttpError(404, 'Маршрут не найден.', 'not_found');
  } catch (error) {
    const statusCode = Number(error && error.status) || 500;
    if (statusCode >= 500) {
      console.error('Slogomir API error:', error && error.message ? error.message : error);
    }
    return response(event, statusCode, {
      error: statusCode >= 500 ? 'Внутренняя ошибка сервиса.' : error.message,
      code: error.code || 'error',
      detail:
        process.env.DEBUG_ERRORS === '1'
          ? `${error instanceof Error ? error.message : String(error)}; ${method} ${path}`.slice(0, 500)
          : undefined,
    });
  }
}

module.exports = {
  PLANS,
  effectiveLicenseStatus,
  handle,
  publicLicense,
};
