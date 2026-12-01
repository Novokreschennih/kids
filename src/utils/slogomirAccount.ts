export interface AccountDevice {
  deviceId: string;
  deviceName: string;
  createdAt: number;
  lastSeenAt: number;
}

export interface AccountLicense {
  licenseKey: string;
  plan: 'pro' | 'family' | string;
  planLabel: string;
  status: 'active' | 'expired' | 'revoked' | string;
  expiresAt: number;
  maxDevices: number;
  childLimit: number;
  devices: AccountDevice[];
}

export interface Account {
  email: string;
  createdAt: number;
  licenses: AccountLicense[];
}

interface Session {
  token: string;
  email: string;
}

interface AuthResponse {
  token: string;
  account: Account;
}

const API_BASE = (
  import.meta.env.VITE_SLOGOMIR_API_URL ||
  'https://d5dpl74ujr4hjmhhvo5j.uvah0e6r.apigw.yandexcloud.net'
).replace(/\/+$/, '');

const SESSION_KEY = 'slogomir_account_session_v1';
const DEVICE_KEY = 'slogomir_device_id_v1';

export class AccountApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, message: string, code = 'error') {
    super(message);
    this.name = 'AccountApiError';
    this.status = status;
    this.code = code;
  }
}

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

export function deviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Устройство';
  return /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)
    ? 'Мобильное устройство'
    : 'Компьютер';
}

export function loadSession(): Session | null {
  const raw = readStorage(SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<Session>;
    return typeof parsed.token === 'string' && parsed.token ? { token: parsed.token, email: parsed.email || '' } : null;
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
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

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string } = {}
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method || 'GET',
      headers: {
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new AccountApiError(0, 'Не удалось подключиться к сервису аккаунтов.');
  }

  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    code?: string;
  };
  if (!response.ok) {
    throw new AccountApiError(
      response.status,
      data.error || 'Сервис аккаунтов временно недоступен.',
      data.code
    );
  }
  return data as T;
}

export async function registerAccount(
  email: string,
  password: string
): Promise<AuthResponse> {
  return request<AuthResponse>('/account/register', {
    method: 'POST',
    body: { email, password, deviceId: deviceId() },
  });
}

export async function loginAccount(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/account/login', {
    method: 'POST',
    body: { email, password, deviceId: deviceId() },
  });
}

export async function logoutAccount(token: string): Promise<void> {
  await request('/account/logout', { method: 'POST', token });
}

export async function fetchAccount(token: string): Promise<Account> {
  const data = await request<{ email: string; createdAt: number; licenses: AccountLicense[] }>(
    '/account/me',
    { token }
  );
  return { email: data.email, createdAt: data.createdAt, licenses: data.licenses ?? [] };
}

export async function activateLicense(
  token: string,
  licenseKey: string
): Promise<{ license: AccountLicense; account: Account }> {
  return request('/license/activate', {
    method: 'POST',
    token,
    body: { licenseKey, deviceId: deviceId(), deviceName: deviceLabel() },
  });
}

export async function deactivateDevice(
  token: string,
  licenseKey: string,
  targetDeviceId: string
): Promise<{ license: AccountLicense; account: Account }> {
  return request('/license/deactivate', {
    method: 'POST',
    token,
    body: { licenseKey, deviceId: targetDeviceId },
  });
}

export interface MonecleCheckout {
  url: string;
  plan: 'pro' | 'family';
  planLabel: string;
  priceRub: number;
  email: string;
}

export async function createMonecleCheckout(
  token: string,
  plan: 'pro' | 'family'
): Promise<MonecleCheckout> {
  return request<MonecleCheckout>('/checkout/monecle', {
    method: 'POST',
    token,
    body: { plan },
  });
}
