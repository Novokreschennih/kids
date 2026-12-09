import { getStore } from '@netlify/blobs';
import { jsonResponse } from './polza';

const DEFAULT_API_BASE = 'https://d5dpl74ujr4hjmhhvo5j.uvah0e6r.apigw.yandexcloud.net';
const ENTITLEMENT_TTL_MS = 60_000;
const ENTITLEMENT_TIMEOUT_MS = 5_000;
const QUOTA_STORE = 'slogomir-ai-quota';

export type AiAction = 'tts' | 'story' | 'insights';

const DEFAULT_LIMITS: Record<AiAction, number> = {
  tts: 100,
  story: 10,
  insights: 5,
};

const LIMIT_ENV: Record<AiAction, string> = {
  tts: 'SLOGOMIR_TTS_DAILY_LIMIT',
  story: 'SLOGOMIR_STORY_DAILY_LIMIT',
  insights: 'SLOGOMIR_INSIGHTS_DAILY_LIMIT',
};

const QUOTA_EXHAUSTED_MESSAGE: Record<AiAction, string> = {
  tts: 'На сегодня лимит озвучки исчерпан. Попробуйте завтра.',
  story: 'На сегодня лимит личных историй исчерпан. Попробуйте завтра.',
  insights: 'На сегодня лимит ИИ-разборов исчерпан. Попробуйте завтра.',
};

export class AiAccessError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, message: string, code: string) {
    super(message);
    this.name = 'AiAccessError';
    this.status = status;
    this.code = code;
  }
}

export interface AiAccess {
  licenseKey: string;
  plan: string;
}

interface LicenseDevicePayload {
  deviceId?: unknown;
}

interface LicensePayload {
  licenseKey?: unknown;
  plan?: unknown;
  status?: unknown;
  expiresAt?: unknown;
  devices?: unknown;
}

interface EntitlementCacheEntry extends AiAccess {
  expiresAtMs: number;
}

const entitlementCache = new Map<string, EntitlementCacheEntry>();

function apiBase(): string {
  return (process.env.SLOGOMIR_API_URL || DEFAULT_API_BASE).replace(/\/+$/, '');
}

function bearerToken(req: Request): string {
  const header = (req.headers.get('authorization') || '').trim();
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match ? match[1].trim() : '';
}

/** Matches the backend's `<sessionId>.<signature>` tokens without a DB call. */
function looksLikeSessionToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{32,64}\.[A-Za-z0-9_-]{32,64}$/.test(token);
}

function requestDeviceId(req: Request): string {
  const value = (req.headers.get('x-device-id') || '').trim();
  if (!value) {
    throw new AiAccessError(
      400,
      'Не передан идентификатор устройства. Откройте приложение на этом устройстве.',
      'device_required'
    );
  }
  if (!/^[A-Za-z0-9._:-]{8,128}$/.test(value)) {
    throw new AiAccessError(400, 'Некорректный идентификатор устройства.', 'invalid_device');
  }
  return value;
}

function isLifetimeOrActive(license: LicensePayload): boolean {
  if (license.status !== 'active') return false;
  const expiresAt = Number(license.expiresAt ?? 0);
  return expiresAt === 0 || expiresAt > Math.floor(Date.now() / 1000);
}

function hasDevice(license: LicensePayload, deviceId: string): boolean {
  if (!Array.isArray(license.devices)) return false;
  return (license.devices as LicenseDevicePayload[]).some(
    (device) => device && device.deviceId === deviceId
  );
}

async function fetchEntitlement(token: string, deviceId: string): Promise<AiAccess> {
  let response: Response;
  try {
    response = await fetch(`${apiBase()}/license/status`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(ENTITLEMENT_TIMEOUT_MS),
    });
  } catch {
    throw new AiAccessError(
      503,
      'Не удалось проверить лицензию. Попробуйте ещё раз через минуту.',
      'license_check_unavailable'
    );
  }

  if (response.status === 401 || response.status === 403) {
    throw new AiAccessError(
      401,
      'Сессия истекла. Войдите в аккаунт родителя снова.',
      'auth_required'
    );
  }
  if (!response.ok) {
    throw new AiAccessError(
      503,
      'Сервис лицензий временно недоступен. Попробуйте ещё раз через минуту.',
      'license_check_unavailable'
    );
  }

  let payload: { licenses?: unknown };
  try {
    payload = (await response.json()) as { licenses?: unknown };
  } catch {
    throw new AiAccessError(
      503,
      'Сервис лицензий вернул некорректный ответ.',
      'license_check_unavailable'
    );
  }

  const licenses = Array.isArray(payload.licenses)
    ? (payload.licenses as LicensePayload[]).filter(
        (license) => license && typeof license === 'object' && isLifetimeOrActive(license)
      )
    : [];

  if (licenses.length === 0) {
    throw new AiAccessError(
      403,
      'Для этой функции нужна активная лицензия. Оформите её в родительском кабинете.',
      'license_required'
    );
  }

  const license = licenses.find((candidate) => hasDevice(candidate, deviceId));
  if (!license || typeof license.licenseKey !== 'string' || !license.licenseKey) {
    throw new AiAccessError(
      403,
      'Лицензия не привязана к этому устройству. Активируйте её в родительском кабинете.',
      'device_not_bound'
    );
  }

  return {
    licenseKey: license.licenseKey,
    plan: typeof license.plan === 'string' ? license.plan : 'unknown',
  };
}

/**
 * Verifies that the request comes from a signed-in parent account whose active
 * license is bound to the current device. Cached briefly to avoid a backend
 * round-trip on every speech request.
 */
export async function requireAiAccess(req: Request): Promise<AiAccess> {
  if (process.env.SLOGOMIR_AI_DISABLED === '1') {
    throw new AiAccessError(503, 'ИИ-сервисы временно отключены. Попробуйте позже.', 'ai_disabled');
  }

  const token = bearerToken(req);
  if (!token || !looksLikeSessionToken(token)) {
    throw new AiAccessError(
      401,
      'Войдите в аккаунт родителя, чтобы пользоваться озвучкой и ИИ.',
      'auth_required'
    );
  }

  const deviceId = requestDeviceId(req);
  const cacheKey = `${token}:${deviceId}`;
  const cached = entitlementCache.get(cacheKey);
  if (cached && cached.expiresAtMs > Date.now()) {
    return { licenseKey: cached.licenseKey, plan: cached.plan };
  }

  const access = await fetchEntitlement(token, deviceId);
  if (entitlementCache.size >= 500) {
    const firstKey = entitlementCache.keys().next().value;
    if (firstKey !== undefined) entitlementCache.delete(firstKey);
  }
  entitlementCache.set(cacheKey, {
    ...access,
    expiresAtMs: Date.now() + ENTITLEMENT_TTL_MS,
  });
  return access;
}

function dailyLimit(action: AiAction): number {
  const configured = Number(process.env[LIMIT_ENV[action]]);
  return Number.isFinite(configured) && configured > 0
    ? Math.floor(configured)
    : DEFAULT_LIMITS[action];
}

interface QuotaRecord {
  day?: unknown;
  counts?: unknown;
}

/** Minimal Blobs surface used by the quota writer; injectable for tests. */
export interface QuotaStore {
  getWithMetadata(
    key: string,
    options: { type: 'json'; consistency: 'strong' }
  ): Promise<{ data: unknown; etag?: string } | null>;
  setJSON(
    key: string,
    value: unknown,
    options: { onlyIfNew?: true; onlyIfMatch?: string }
  ): Promise<{ modified?: boolean } | void>;
}

function readCounts(record: QuotaRecord | null, day: string): Record<AiAction, number> {
  const counts = record?.counts as Partial<Record<AiAction, unknown>> | undefined;
  const sameDay = record?.day === day;
  return {
    tts: sameDay ? Math.max(0, Number(counts?.tts) || 0) : 0,
    story: sameDay ? Math.max(0, Number(counts?.story) || 0) : 0,
    insights: sameDay ? Math.max(0, Number(counts?.insights) || 0) : 0,
  };
}

/**
 * Charges one unit of the per-license daily quota. Uses a conditional Blobs
 * write so concurrent requests cannot race past the limit.
 */
export async function consumeAiQuota(
  access: AiAccess,
  action: AiAction,
  storeOverride?: QuotaStore
): Promise<{ limit: number; remaining: number }> {
  const limit = dailyLimit(action);
  let store: QuotaStore;
  try {
    store = storeOverride ?? (getStore(QUOTA_STORE, { consistency: 'strong' }) as QuotaStore);
  } catch {
    throw new AiAccessError(
      503,
      'Сервис лимитов временно недоступен. Попробуйте позже.',
      'quota_unavailable'
    );
  }

  const day = new Date().toISOString().slice(0, 10);
  const key = access.licenseKey;

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const entry = await store
      .getWithMetadata(key, { type: 'json', consistency: 'strong' })
      .catch(() => null);
    const counts = readCounts(entry?.data as QuotaRecord | null, day);
    if (counts[action] >= limit) {
      throw new AiAccessError(429, QUOTA_EXHAUSTED_MESSAGE[action], 'quota_exceeded');
    }
    counts[action] += 1;

    try {
      const result = entry
        ? entry.etag
          ? await store.setJSON(key, { day, counts }, { onlyIfMatch: entry.etag })
          : null
        : await store.setJSON(key, { day, counts }, { onlyIfNew: true });
      if (result?.modified) {
        return { limit, remaining: Math.max(0, limit - counts[action]) };
      }
      // The record changed between read and write; retry with fresh state.
    } catch {
      // Another request changed the record between read and write; retry.
    }
  }

  const finalEntry = await store
    .getWithMetadata(key, { type: 'json', consistency: 'strong' })
    .catch(() => null);
  const finalCounts = readCounts(finalEntry?.data as QuotaRecord | null, day);
  if (finalCounts[action] >= limit) {
    throw new AiAccessError(429, QUOTA_EXHAUSTED_MESSAGE[action], 'quota_exceeded');
  }

  throw new AiAccessError(
    503,
    'Не удалось учесть лимит запросов. Попробуйте ещё раз.',
    'quota_unavailable'
  );
}

export function aiAccessErrorResponse(error: unknown): Response {
  if (error instanceof AiAccessError) {
    return jsonResponse({ error: error.message, code: error.code }, error.status);
  }
  console.warn(
    'AI access check failed:',
    error instanceof Error ? error.message : String(error)
  );
  return jsonResponse(
    { error: 'Сервис ИИ временно недоступен. Попробуйте позже.', code: 'ai_access_error' },
    503
  );
}
