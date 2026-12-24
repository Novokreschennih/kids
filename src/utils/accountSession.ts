export interface AccountSession {
  token: string;
  email: string;
}

export interface PendingCheckout {
  plan: 'pro' | 'family';
  email: string;
  startedAt: number;
  knownLicenseKeys: string[];
}

const SESSION_KEY = 'slogomir_account_session_v1';
const DEVICE_KEY = 'slogomir_device_id_v1';
const PENDING_CHECKOUT_KEY = 'slogomir_checkout_pending_v1';
const PENDING_CHECKOUT_TTL_MS = 2 * 60 * 60 * 1000;

function readStorage(key: string): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function writeStorage(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota errors.
  }
}

function removeStorage(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors.
  }
}

export function loadSession(): AccountSession | null {
  const raw = readStorage(SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AccountSession>;
    return typeof parsed.token === 'string' && parsed.token
      ? { token: parsed.token, email: parsed.email || '' }
      : null;
  } catch {
    return null;
  }
}

export function saveSession(session: AccountSession): void {
  writeStorage(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage errors.
  }
}

/**
 * Запоминает, что родитель ушёл на оплату Monecle. После возврата в
 * приложение кабинет сам проверит, не появилась ли новая лицензия.
 */
export function markCheckoutPending(input: {
  plan: 'pro' | 'family';
  email: string;
  knownLicenseKeys: string[];
}): void {
  const pending: PendingCheckout = {
    plan: input.plan,
    email: input.email.trim().toLowerCase(),
    startedAt: Date.now(),
    knownLicenseKeys: Array.from(new Set(input.knownLicenseKeys)),
  };
  writeStorage(PENDING_CHECKOUT_KEY, JSON.stringify(pending));
}

export function loadPendingCheckout(now = Date.now()): PendingCheckout | null {
  const raw = readStorage(PENDING_CHECKOUT_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PendingCheckout>;
    const startedAt = Number(parsed.startedAt);
    const expired =
      !Number.isFinite(startedAt) ||
      startedAt <= 0 ||
      now - startedAt > PENDING_CHECKOUT_TTL_MS ||
      startedAt - now > 60_000;
    if ((parsed.plan !== 'pro' && parsed.plan !== 'family') || expired) {
      clearPendingCheckout();
      return null;
    }
    return {
      plan: parsed.plan,
      email: typeof parsed.email === 'string' ? parsed.email.trim().toLowerCase() : '',
      startedAt,
      knownLicenseKeys: Array.isArray(parsed.knownLicenseKeys)
        ? parsed.knownLicenseKeys.filter((key): key is string => typeof key === 'string')
        : [],
    };
  } catch {
    clearPendingCheckout();
    return null;
  }
}

export function clearPendingCheckout(): void {
  removeStorage(PENDING_CHECKOUT_KEY);
}

/** Stable per-browser identifier used for license/device binding. */
export function deviceId(): string {
  const existing = readStorage(DEVICE_KEY);
  if (existing) return existing;
  const next =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `device-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  writeStorage(DEVICE_KEY, next);
  return next;
}

/**
 * Authorization header for AI/TTS calls when a parent account is signed in.
 * Returns an empty object for signed-out users so paid endpoints are not called.
 */
export function getAiAuthHeaders(): Record<string, string> {
  const token = loadSession()?.token;
  if (!token) return {};
  return {
    Authorization: `Bearer ${token}`,
    'X-Device-Id': deviceId(),
  };
}
