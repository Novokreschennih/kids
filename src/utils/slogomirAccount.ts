import {
  clearSession,
  deviceId,
  loadSession,
  saveSession,
  type AccountSession,
} from './accountSession';

export { clearSession, deviceId, loadSession, saveSession };
export type Session = AccountSession;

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

interface AuthResponse {
  token: string;
  account: Account;
}

const API_BASE = (
  import.meta.env.VITE_SLOGOMIR_API_URL ||
  'https://d5dpl74ujr4hjmhhvo5j.uvah0e6r.apigw.yandexcloud.net'
).replace(/\/+$/, '');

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

export function deviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Устройство';
  return /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)
    ? 'Мобильное устройство'
    : 'Компьютер';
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
