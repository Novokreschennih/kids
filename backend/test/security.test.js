'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  hashPassword,
  makeLicenseKey,
  makeSessionToken,
  normalizeEmail,
  normalizeLicenseKey,
  verifyPassword,
  verifySessionToken,
} = require('../src/security');
const { PLANS, effectiveLicenseStatus } = require('../src/handler');

process.env.LICENSE_KEY_SECRET = process.env.LICENSE_KEY_SECRET || 'test-license-secret';
process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-session-secret';

test('license keys are deterministic and have the SLOG format', () => {
  const first = makeLicenseKey('order-123');
  const second = makeLicenseKey('order-123');
  const other = makeLicenseKey('order-456');
  assert.equal(first, second);
  assert.notEqual(first, other);
  assert.match(first, /^SLOG-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
});

test('passwords are salted and verified safely', () => {
  const password = 'correct horse battery staple';
  const first = hashPassword(password);
  const second = hashPassword(password);
  assert.notEqual(first.salt, second.salt);
  assert.notEqual(first.hash, second.hash);
  assert.equal(verifyPassword(password, first.salt, first.hash), true);
  assert.equal(verifyPassword('wrong password', first.salt, first.hash), false);
});

test('session tokens are signed and reject tampering', () => {
  const session = makeSessionToken();
  assert.ok(verifySessionToken(session.token));
  assert.equal(verifySessionToken(`${session.token}x`), null);
  assert.equal(verifySessionToken('invalid'), null);
});

test('email and license inputs are normalized', () => {
  assert.equal(normalizeEmail('  Parent@Example.COM '), 'parent@example.com');
  assert.equal(normalizeLicenseKey(' slog-abcd-efgh-ijkl '), 'SLOG-ABCD-EFGH-IJKL');
});

test('plans expose the approved device and child limits', () => {
  assert.equal(PLANS.pro.maxDevices, 2);
  assert.equal(PLANS.pro.childLimit, 3);
  assert.equal(PLANS.family.maxDevices, 5);
  assert.equal(PLANS.family.childLimit, 5);
});

test('expired licenses are reported as expired without mutating storage', () => {
  const now = Math.floor(Date.now() / 1000);
  assert.equal(
    effectiveLicenseStatus({ status: 'active', expiresAt: now + 1000 }),
    'active'
  );
  assert.equal(
    effectiveLicenseStatus({ status: 'active', expiresAt: 0 }),
    'active'
  );
  assert.equal(
    effectiveLicenseStatus({ status: 'active', expiresAt: now - 1000 }),
    'expired'
  );
  assert.equal(
    effectiveLicenseStatus({ status: 'revoked', expiresAt: now + 1000 }),
    'revoked'
  );
});
