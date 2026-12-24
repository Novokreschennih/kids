import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearPendingCheckout,
  loadPendingCheckout,
  markCheckoutPending,
} from './accountSession';

function installFakeStorage() {
  const store = new Map<string, string>();
  const fakeWindow = {
    localStorage: {
      getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
      setItem: (key: string, value: string) => {
        store.set(key, String(value));
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    },
  } as unknown as Window;
  const holder = globalThis as unknown as { window?: Window };
  const previous = holder.window;
  holder.window = fakeWindow;
  return {
    store,
    restore() {
      if (previous === undefined) delete holder.window;
      else holder.window = previous;
    },
  };
}

test('pending checkout marker round-trips, normalizes email and dedupes license keys', () => {
  const env = installFakeStorage();
  try {
    markCheckoutPending({
      plan: 'family',
      email: '  Parent@Example.com ',
      knownLicenseKeys: ['SLOG-OLD-1', 'SLOG-OLD-1', 'SLOG-OLD-2'],
    });
    const pending = loadPendingCheckout();
    assert.ok(pending);
    assert.equal(pending.plan, 'family');
    assert.equal(pending.email, 'parent@example.com');
    assert.deepEqual(pending.knownLicenseKeys, ['SLOG-OLD-1', 'SLOG-OLD-2']);
    assert.ok(pending.startedAt > 0);
  } finally {
    env.restore();
  }
});

test('pending checkout marker expires and is removed after two hours', () => {
  const env = installFakeStorage();
  try {
    markCheckoutPending({
      plan: 'pro',
      email: 'parent@example.com',
      knownLicenseKeys: [],
    });
    assert.ok(loadPendingCheckout());
    const expired = loadPendingCheckout(Date.now() + 3 * 60 * 60 * 1000);
    assert.equal(expired, null);
    assert.equal(env.store.size, 0);
  } finally {
    env.restore();
  }
});

test('pending checkout marker validates malformed data and clears it', () => {
  const env = installFakeStorage();
  try {
    env.store.set('slogomir_checkout_pending_v1', '{bad json');
    assert.equal(loadPendingCheckout(), null);
    assert.equal(env.store.size, 0);

    env.store.set(
      'slogomir_checkout_pending_v1',
      JSON.stringify({ plan: 'unknown', email: 'a@b.ru', startedAt: Date.now(), knownLicenseKeys: [] })
    );
    assert.equal(loadPendingCheckout(), null);
    assert.equal(env.store.size, 0);

    markCheckoutPending({ plan: 'pro', email: 'a@b.ru', knownLicenseKeys: [] });
    clearPendingCheckout();
    assert.equal(env.store.size, 0);
  } finally {
    env.restore();
  }
});
