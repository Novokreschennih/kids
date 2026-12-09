export interface AccountSession {
  token: string;
  email: string;
}

const SESSION_KEY = 'slogomir_account_session_v1';
const DEVICE_KEY = 'slogomir_device_id_v1';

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
