'use strict';

const crypto = require('crypto');

const LICENSE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
const CODE_TTL_SECONDS = 10 * 60;

function nowSeconds() {
  return Math.floor(Date.now() / 1000);
}

function requiredSecret(name) {
  const value = process.env[name];
  if (!value || value === 'REPLACE_ME') {
    throw new Error(`${name} is not configured`);
  }
  return value;
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function isValidEmail(value) {
  const email = normalizeEmail(value);
  return email.length >= 5 && email.length <= 240 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPassword(value) {
  return typeof value === 'string' && value.length >= 8 && value.length <= 128;
}

function isValidDeviceId(value) {
  return (
    typeof value === 'string' &&
    value.length >= 8 &&
    value.length <= 128 &&
    /^[A-Za-z0-9._:-]+$/.test(value)
  );
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('base64url')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('base64url');
  return { salt, hash };
}

function verifyPassword(password, salt, expectedHash) {
  try {
    const actual = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHash, 'base64url');
    return expected.length === actual.length && crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function makeLicenseKey(orderId) {
  const digest = crypto
    .createHmac('sha256', requiredSecret('LICENSE_KEY_SECRET'))
    .update(`license:${orderId}`)
    .digest();

  let raw = '';
  for (let index = 0; index < 12; index += 1) {
    raw += LICENSE_ALPHABET[digest[index] % LICENSE_ALPHABET.length];
  }
  return `SLOG-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

function normalizeLicenseKey(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

function signSessionId(sessionId) {
  return crypto
    .createHmac('sha256', requiredSecret('SESSION_SECRET'))
    .update(`session:${sessionId}`)
    .digest('base64url');
}

function makeSessionToken() {
  const sessionId = crypto.randomBytes(32).toString('base64url');
  const token = `${sessionId}.${signSessionId(sessionId)}`;
  return {
    token,
    sessionHash: hashToken(token),
    expiresAt: nowSeconds() + SESSION_TTL_SECONDS,
  };
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function verifySessionToken(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [sessionId, signature] = parts;
  const expected = signSessionId(sessionId);
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) {
    return null;
  }
  return sessionId;
}

function sessionTokenFromHeader(value) {
  const header = String(value || '');
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

function hashCode(code) {
  return crypto
    .createHmac('sha256', requiredSecret('SESSION_SECRET'))
    .update(`code:${code}`)
    .digest('hex');
}

function makeEmailCode() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, '0');
}

function maskEmail(email) {
  const value = normalizeEmail(email);
  const at = value.indexOf('@');
  if (at <= 0) return '';
  return `${value.slice(0, 1)}***@${value.slice(at + 1)}`;
}

module.exports = {
  CODE_TTL_SECONDS,
  SESSION_TTL_SECONDS,
  hashCode,
  hashPassword,
  hashToken,
  isValidDeviceId,
  isValidEmail,
  isValidPassword,
  makeEmailCode,
  makeLicenseKey,
  makeSessionToken,
  maskEmail,
  normalizeEmail,
  normalizeLicenseKey,
  nowSeconds,
  sessionTokenFromHeader,
  signSessionId,
  verifyPassword,
  verifySessionToken,
};
