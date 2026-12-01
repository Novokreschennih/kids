'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  classify,
  createCheckout,
  normalized,
  productPlan,
  signatureOf,
  verifyRequest,
} = require('../src/monecle');

process.env.MONECLE_SECRET = 'test-monecle-secret';
process.env.MONECLE_PRO_PRODUCT_ID = 'pro-product';
process.env.MONECLE_FAMILY_PRODUCT_ID = 'family-product';
process.env.MONECLE_USER_ID = 'seller-1';
process.env.PUBLIC_API_URL = 'https://api.example.test';
process.env.PUBLIC_APP_URL = 'https://app.example.test';

test('monecle signs flat checkout fields', () => {
  const fields = { good_price: '2490', buyer_email: 'parent@example.com' };
  const signature = signatureOf(fields, 'secret');
  assert.match(signature, /^[a-f0-9]{64}$/);
  assert.equal(signature, signatureOf({ ...fields }, 'secret'));
  assert.notEqual(signature, signatureOf(fields, 'other'));
});

test('monecle webhook verifies signature and refuses tampering', () => {
  const payload = { order_id: '42', status: 'success' };
  payload.signature = signatureOf(payload, 'test-monecle-secret');
  assert.equal(verifyRequest(payload), true);
  assert.equal(verifyRequest({ ...payload, status: 'refunded' }), false);
});

test('monecle classifies paid and refund events', () => {
  assert.equal(classify({ type: 'purchase', status: 'success' }), 'paid');
  assert.equal(classify({ type: 'refund', status: 'refunded' }), 'refund');
  assert.equal(classify({ type: 'new_order', status: 'pending' }), 'ignored');
});

test('monecle maps products to Slogomir plans', () => {
  assert.equal(productPlan('pro-product'), 'pro');
  assert.equal(productPlan('family-product'), 'family');
  assert.equal(productPlan('unknown'), null);
});

test('checkout targets the selected annual plan and callback', () => {
  const checkout = createCheckout({
    email: 'Parent@Example.com',
    name: 'Родитель',
    plan: 'family',
  });
  assert.equal(checkout.action, 'https://monecle.com/payment');
  assert.equal(checkout.fields.buyer_email, 'parent@example.com');
  assert.equal(checkout.fields.good_price, '3990');
  assert.equal(checkout.fields.external_good_id, 'family-product');
  assert.equal(checkout.fields.callback_url, 'https://api.example.test/monecle/webhook');
  assert.match(checkout.fields.signature, /^[a-f0-9]{64}$/);
});

test('monecle payload normalization keeps the expected fields', () => {
  const result = normalized({
    order_id: ' 42 ',
    external_good_id: 'pro-product',
    buyer_email: ' Parent@Example.com ',
    amount: '2490',
  });
  assert.equal(result.orderId, '42');
  assert.equal(result.email, 'parent@example.com');
  assert.equal(result.productId, 'pro-product');
});
