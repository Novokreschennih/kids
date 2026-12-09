import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AiAccessError,
  aiAccessErrorResponse,
  consumeAiQuota,
  requireAiAccess,
  type QuotaStore,
} from './access';

const DEVICE_ID = 'device-test-12345678';
const API_URL = 'https://api.slogomir.test';

let tokenCounter = 0;

function sessionToken(): string {
  tokenCounter += 1;
  const sessionId = `T${String(tokenCounter).padStart(2, '0')}${'a'.repeat(40)}`.slice(0, 42);
  return `${sessionId}.${'b'.repeat(43)}`;
}

function requestFor(token: string, deviceId: string | null = DEVICE_ID): Request {
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (deviceId !== null) headers['X-Device-Id'] = deviceId;
  return new Request('https://app.slogomir.ru/api/tts', { method: 'POST', headers });
}

async function expectAccessError(
  promise: Promise<unknown>,
  status: number,
  code: string
): Promise<void> {
  await assert.rejects(promise, (error: unknown) => {
    assert.ok(error instanceof AiAccessError, `expected AiAccessError, got ${String(error)}`);
    assert.equal(error.status, status);
    assert.equal(error.code, code);
    return true;
  });
}

async function withFetch(
  handler: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
  run: () => Promise<void>
): Promise<void> {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = handler as typeof fetch;
  try {
    await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function license(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    licenseKey: 'SLOG-TEST-0001',
    plan: 'pro',
    status: 'active',
    expiresAt: 0,
    devices: [{ deviceId: DEVICE_ID }],
    ...overrides,
  };
}

test('access rejects missing or malformed session tokens without a backend call', async () => {
  process.env.SLOGOMIR_API_URL = API_URL;
  let calls = 0;
  await withFetch(
    async () => {
      calls += 1;
      throw new Error('should not be called');
    },
    async () => {
      await expectAccessError(requireAiAccess(requestFor('')), 401, 'auth_required');
      await expectAccessError(requireAiAccess(requestFor('not-a-session-token')), 401, 'auth_required');
    }
  );
  assert.equal(calls, 0);
});

test('access requires a valid device id', async () => {
  process.env.SLOGOMIR_API_URL = API_URL;
  const token = sessionToken();
  let calls = 0;
  await withFetch(
    async () => {
      calls += 1;
      throw new Error('should not be called');
    },
    async () => {
      await expectAccessError(requireAiAccess(requestFor(token, null)), 400, 'device_required');
      await expectAccessError(requireAiAccess(requestFor(token, 'bad')), 400, 'invalid_device');
    }
  );
  assert.equal(calls, 0);
});

test('access fails closed when the license backend is unavailable', async () => {
  process.env.SLOGOMIR_API_URL = API_URL;
  const token = sessionToken();

  await withFetch(
    async () => {
      throw new Error('network down');
    },
    async () => {
      await expectAccessError(
        requireAiAccess(requestFor(token)),
        503,
        'license_check_unavailable'
      );
    }
  );

  await withFetch(
    async () => jsonResponse({ error: 'boom' }, 500),
    async () => {
      await expectAccessError(
        requireAiAccess(requestFor(token)),
        503,
        'license_check_unavailable'
      );
    }
  );

  await withFetch(
    async () => new Response('not json', { status: 200 }),
    async () => {
      await expectAccessError(
        requireAiAccess(requestFor(token)),
        503,
        'license_check_unavailable'
      );
    }
  );
});

test('access maps backend auth failures to 401', async () => {
  process.env.SLOGOMIR_API_URL = API_URL;
  const token = sessionToken();

  await withFetch(
    async () => jsonResponse({ error: 'unauthorized' }, 401),
    async () => {
      await expectAccessError(requireAiAccess(requestFor(token)), 401, 'auth_required');
    }
  );
});

test('access requires an active license bound to this device', async () => {
  process.env.SLOGOMIR_API_URL = API_URL;

  const noLicense = sessionToken();
  await withFetch(
    async () => jsonResponse({ licenses: [] }),
    async () => {
      await expectAccessError(requireAiAccess(requestFor(noLicense)), 403, 'license_required');
    }
  );

  const revoked = sessionToken();
  await withFetch(
    async () => jsonResponse({ licenses: [license({ status: 'revoked' })] }),
    async () => {
      await expectAccessError(requireAiAccess(requestFor(revoked)), 403, 'license_required');
    }
  );

  const expired = sessionToken();
  await withFetch(
    async () =>
      jsonResponse({
        licenses: [license({ expiresAt: Math.floor(Date.now() / 1000) - 60 })],
      }),
    async () => {
      await expectAccessError(requireAiAccess(requestFor(expired)), 403, 'license_required');
    }
  );

  const unbound = sessionToken();
  await withFetch(
    async () => jsonResponse({ licenses: [license({ devices: [] })] }),
    async () => {
      await expectAccessError(requireAiAccess(requestFor(unbound)), 403, 'device_not_bound');
    }
  );
});

test('access returns the first active license bound to the device', async () => {
  process.env.SLOGOMIR_API_URL = API_URL;
  const token = sessionToken();
  let requestedUrl = '';
  let requestedAuth = '';

  await withFetch(
    async (input, init) => {
      requestedUrl = String(input);
      requestedAuth = String((init?.headers as Record<string, string>)?.Authorization || '');
      return jsonResponse({
        licenses: [
          license({ licenseKey: 'SLOG-OTHER-0001', devices: [{ deviceId: 'other-device-01' }] }),
          license({ licenseKey: 'SLOG-FAMILY-0001', plan: 'family' }),
        ],
      });
    },
    async () => {
      const access = await requireAiAccess(requestFor(token));
      assert.deepEqual(access, { licenseKey: 'SLOG-FAMILY-0001', plan: 'family' });
    }
  );

  assert.equal(requestedUrl, `${API_URL}/license/status`);
  assert.equal(requestedAuth, `Bearer ${token}`);
});

test('access caches the entitlement per token and device for a short time', async () => {
  process.env.SLOGOMIR_API_URL = API_URL;
  const token = sessionToken();
  let calls = 0;

  await withFetch(
    async () => {
      calls += 1;
      return jsonResponse({
        licenses: [
          license({
            devices: [{ deviceId: DEVICE_ID }, { deviceId: 'device-other-12345678' }],
          }),
        ],
      });
    },
    async () => {
      await requireAiAccess(requestFor(token));
      await requireAiAccess(requestFor(token));
      assert.equal(calls, 1);

      await requireAiAccess(requestFor(token, 'device-other-12345678'));
      assert.equal(calls, 2);
    }
  );
});

test('access respects the emergency AI switch', async () => {
  process.env.SLOGOMIR_API_URL = API_URL;
  process.env.SLOGOMIR_AI_DISABLED = '1';
  try {
    const token = sessionToken();
    await expectAccessError(requireAiAccess(requestFor(token)), 503, 'ai_disabled');
  } finally {
    delete process.env.SLOGOMIR_AI_DISABLED;
  }
});

test('aiAccessErrorResponse serializes access errors and hides unknown ones', async () => {
  const known = aiAccessErrorResponse(new AiAccessError(429, 'limit', 'quota_exceeded'));
  assert.equal(known.status, 429);
  assert.deepEqual(await known.json(), { error: 'limit', code: 'quota_exceeded' });

  const unknown = aiAccessErrorResponse(new Error('secret internals'));
  assert.equal(unknown.status, 503);
  assert.deepEqual(await unknown.json(), {
    error: 'Сервис ИИ временно недоступен. Попробуйте позже.',
    code: 'ai_access_error',
  });
});

class FakeQuotaStore implements QuotaStore {
  record: { data: unknown; etag?: string } | null = null;
  writes: Array<{ key: string; value: unknown; options: Record<string, unknown> }> = [];
  conflictsLeft = 0;

  async getWithMetadata(): Promise<{ data: unknown; etag?: string } | null> {
    return this.record ? { data: structuredClone(this.record.data), etag: this.record.etag } : null;
  }

  async setJSON(
    key: string,
    value: unknown,
    options: { onlyIfNew?: true; onlyIfMatch?: string }
  ): Promise<{ modified?: boolean }> {
    this.writes.push({ key, value: structuredClone(value), options: { ...options } });

    if (options.onlyIfNew) {
      if (this.record) return { modified: false };
      if (this.conflictsLeft > 0) {
        this.conflictsLeft -= 1;
        this.record = {
          data: { day: new Date().toISOString().slice(0, 10), counts: { tts: 0, story: 0, insights: 0 } },
          etag: 'etag-competing',
        };
        return { modified: false };
      }
      this.record = { data: structuredClone(value), etag: 'etag-1' };
      return { modified: true };
    }

    if (options.onlyIfMatch) {
      if (!this.record || this.record.etag !== options.onlyIfMatch) return { modified: false };
      if (this.conflictsLeft > 0) {
        this.conflictsLeft -= 1;
        return { modified: false };
      }
      this.record = { data: structuredClone(value), etag: `etag-${this.writes.length + 1}` };
      return { modified: true };
    }

    return { modified: false };
  }
}

test('quota charges fresh and existing records and stops at the daily limit', async () => {
  process.env.SLOGOMIR_TTS_DAILY_LIMIT = '3';
  try {
    const store = new FakeQuotaStore();
    const access = { licenseKey: 'SLOG-QUOTA-0001', plan: 'pro' };

    assert.deepEqual(await consumeAiQuota(access, 'tts', store), { limit: 3, remaining: 2 });
    assert.equal((store.writes[0].options as { onlyIfNew?: boolean }).onlyIfNew, true);

    assert.deepEqual(await consumeAiQuota(access, 'tts', store), { limit: 3, remaining: 1 });
    assert.equal(typeof (store.writes[1].options as { onlyIfMatch?: string }).onlyIfMatch, 'string');

    assert.deepEqual(await consumeAiQuota(access, 'tts', store), { limit: 3, remaining: 0 });
    await expectAccessError(consumeAiQuota(access, 'tts', store), 429, 'quota_exceeded');
    assert.equal(store.writes.length, 3);
  } finally {
    delete process.env.SLOGOMIR_TTS_DAILY_LIMIT;
  }
});

test('quota resets on a new UTC day and falls back to default limits', async () => {
  process.env.SLOGOMIR_TTS_DAILY_LIMIT = 'nope';
  try {
    const store = new FakeQuotaStore();
    store.record = {
      data: { day: '2000-01-01', counts: { tts: 100, story: 100, insights: 100 } },
      etag: 'old-etag',
    };
    const access = { licenseKey: 'SLOG-QUOTA-0002', plan: 'pro' };

    assert.deepEqual(await consumeAiQuota(access, 'tts', store), { limit: 100, remaining: 99 });
    assert.deepEqual(store.record.data, {
      day: new Date().toISOString().slice(0, 10),
      counts: { tts: 1, story: 0, insights: 0 },
    });
  } finally {
    delete process.env.SLOGOMIR_TTS_DAILY_LIMIT;
  }
});

test('quota retries after an optimistic-write conflict', async () => {
  const store = new FakeQuotaStore();
  store.conflictsLeft = 1;
  const access = { licenseKey: 'SLOG-QUOTA-0003', plan: 'pro' };

  assert.deepEqual(await consumeAiQuota(access, 'tts', store), { limit: 100, remaining: 99 });
  assert.equal(store.writes.length, 2);
});

test('quota fails closed after repeated write conflicts', async () => {
  const store = new FakeQuotaStore();
  store.conflictsLeft = 100;
  const access = { licenseKey: 'SLOG-QUOTA-0004', plan: 'pro' };

  await expectAccessError(consumeAiQuota(access, 'tts', store), 503, 'quota_unavailable');
  assert.equal(store.writes.length, 8);
});
