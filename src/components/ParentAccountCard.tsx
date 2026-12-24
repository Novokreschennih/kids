import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  Monitor,
  ShoppingBag,
  Smartphone,
  UserRound,
} from 'lucide-react';
import {
  clearPendingCheckout,
  loadPendingCheckout,
  markCheckoutPending,
  type PendingCheckout,
} from '../utils/accountSession';
import {
  Account,
  AccountApiError,
  activateLicense,
  clearSession,
  createMonecleCheckout,
  deactivateDevice,
  deviceId,
  fetchAccount,
  loadSession,
  loginAccount,
  logoutAccount,
  registerAccount,
  saveSession,
} from '../utils/slogomirAccount';

function formatDate(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function maskedKey(key: string): string {
  return key.length > 8 ? `${key.slice(0, 5)}••••${key.slice(-4)}` : key;
}

function statusLabel(status: string): string {
  if (status === 'active') return 'Активна';
  if (status === 'expired') return 'Истекла';
  if (status === 'revoked') return 'Отозвана';
  return status;
}

export const ParentAccountCard: React.FC = () => {
  const [session, setSession] = useState(() => loadSession());
  const [account, setAccount] = useState<Account | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [licenseKey, setLicenseKey] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [pendingCheckout, setPendingCheckout] = useState<PendingCheckout | null>(() =>
    loadPendingCheckout()
  );
  const [checkingPayment, setCheckingPayment] = useState(false);
  const pendingForSession =
    session &&
    pendingCheckout &&
    pendingCheckout.email === session.email.trim().toLowerCase()
      ? pendingCheckout
      : null;

  useEffect(() => {
    if (!session) {
      setAccount(null);
      return;
    }
    let active = true;
    setBusy('account');
    fetchAccount(session.token)
      .then((next) => {
        if (active) setAccount(next);
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof AccountApiError && err.status === 401) {
          clearSession();
          setSession(null);
          setAccount(null);
        } else {
          setError(err instanceof Error ? err.message : 'Не удалось загрузить аккаунт.');
        }
      })
      .finally(() => {
        if (active) setBusy(null);
      });
    return () => {
      active = false;
    };
  }, [session?.token]);

  const checkPendingPayment = useCallback(
    async (manual = false) => {
      if (!session) return;
      const pending = loadPendingCheckout();
      if (!pending || pending.email !== session.email.trim().toLowerCase()) {
        setPendingCheckout(null);
        return;
      }
      if (manual) setCheckingPayment(true);
      try {
        const next = await fetchAccount(session.token);
        const knownKeys = new Set(pending.knownLicenseKeys);
        const newLicense = next.licenses.find(
          (license) => license.plan === pending.plan && !knownKeys.has(license.licenseKey)
        );
        setAccount(next);
        if (newLicense) {
          clearPendingCheckout();
          setPendingCheckout(null);
          setNotice('Оплата получена — лицензия появилась в аккаунте. Активируйте её на этом устройстве.');
        }
      } catch (err) {
        if (err instanceof AccountApiError && err.status === 401) {
          clearSession();
          setSession(null);
          setAccount(null);
          setPendingCheckout(null);
        }
      } finally {
        if (manual) setCheckingPayment(false);
      }
    },
    [session]
  );

  useEffect(() => {
    if (!session || !pendingForSession) return;
    let disposed = false;
    const pollStartedAt = Date.now();
    const autoPollWindowMs = 5 * 60 * 1000;
    const tick = () => {
      if (disposed || document.visibilityState === 'hidden') return;
      if (Date.now() - pollStartedAt > autoPollWindowMs) return;
      void checkPendingPayment();
    };
    const timer = window.setInterval(tick, 10_000);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    void checkPendingPayment();
    return () => {
      disposed = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, [session, pendingForSession, checkPendingPayment]);

  const handleAuth = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy('auth');
    setError(null);
    setNotice(null);
    try {
      const result =
        authMode === 'login'
          ? await loginAccount(email.trim(), password)
          : await registerAccount(email.trim(), password);
      saveSession({ token: result.token, email: result.account.email });
      setSession({ token: result.token, email: result.account.email });
      setAccount(result.account);
      setPassword('');
      setNotice(authMode === 'login' ? 'Вы вошли в аккаунт.' : 'Аккаунт создан.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось выполнить вход.');
    } finally {
      setBusy(null);
    }
  };

  const handleLogout = async () => {
    if (!session || busy) return;
    setBusy('logout');
    setError(null);
    try {
      await logoutAccount(session.token);
    } catch {
      // Clear the local session even if the server is unavailable.
    } finally {
      clearSession();
      clearPendingCheckout();
      setSession(null);
      setAccount(null);
      setPendingCheckout(null);
      setBusy(null);
      setNotice(null);
    }
  };

  const handleActivate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!session || busy || !licenseKey.trim()) return;
    setBusy('activate');
    setError(null);
    setNotice(null);
    try {
      const result = await activateLicense(session.token, licenseKey.trim());
      setAccount(result.account);
      setLicenseKey('');
      setNotice('Лицензия активирована на этом устройстве.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось активировать лицензию.');
    } finally {
      setBusy(null);
    }
  };

  const handleBuy = async (plan: 'pro' | 'family') => {
    if (!session || busy) return;
    setBusy(`buy:${plan}`);
    setCheckoutError(null);
    try {
      const checkout = await createMonecleCheckout(session.token, plan);
      markCheckoutPending({
        plan: checkout.plan,
        email: checkout.email,
        knownLicenseKeys: account?.licenses.map((license) => license.licenseKey) ?? [],
      });
      setPendingCheckout(loadPendingCheckout());
      window.location.href = checkout.url;
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Оплата временно недоступна.');
      setBusy(null);
    }
  };

  const handleActivateStoredLicense = async (targetLicenseKey: string) => {
    if (!session || busy) return;
    setBusy(`activate:${targetLicenseKey}`);
    setError(null);
    setNotice(null);
    try {
      const result = await activateLicense(session.token, targetLicenseKey);
      setAccount(result.account);
      setNotice('Лицензия активирована на этом устройстве.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось активировать лицензию.');
    } finally {
      setBusy(null);
    }
  };

  const handleDeactivate = async (targetLicenseKey: string, targetDeviceId: string) => {
    if (!session || busy) return;
    setBusy(`device:${targetDeviceId}`);
    setError(null);
    setNotice(null);
    try {
      const result = await deactivateDevice(session.token, targetLicenseKey, targetDeviceId);
      setAccount(result.account);
      setNotice('Устройство отвязано.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось отвязать устройство.');
    } finally {
      setBusy(null);
    }
  };

  if (!session) {
    return (
      <section className="rounded-3xl border-2 border-sky-200 bg-white p-6 sm:p-7">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-sky-700">
            <UserRound className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-sky-700">Ранний доступ</div>
            <h2 className="mt-1 font-display text-2xl font-black text-slate-900">Аккаунт родителя</h2>
            <p className="mt-1 text-sm text-slate-600">
              Войдите, чтобы привязать лицензию PRO, управлять устройствами и сохранять доступ к
              купленным функциям.
            </p>
          </div>
        </div>

        <div className="mt-5 flex gap-2 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setAuthMode('login');
              setError(null);
            }}
            className={`min-h-10 flex-1 rounded-lg px-3 py-2 text-sm font-bold transition-colors cursor-pointer ${
              authMode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Войти
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode('register');
              setError(null);
            }}
            className={`min-h-10 flex-1 rounded-lg px-3 py-2 text-sm font-bold transition-colors cursor-pointer ${
              authMode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Создать аккаунт
          </button>
        </div>

        <form onSubmit={handleAuth} className="mt-4 space-y-3">
          <label className="block text-sm font-semibold text-slate-800">
            Email
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="parent@example.com"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-800">
            Пароль
            <input
              type="password"
              required
              minLength={8}
              autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Не менее 8 символов"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </label>
          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          )}
          {notice && (
            <div role="status" className="flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              {notice}
            </div>
          )}
          <button
            type="submit"
            disabled={Boolean(busy)}
            className="btn-toy inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-3 font-display font-extrabold text-white border-b-4 border-sky-800 hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
          >
            {busy === 'auth' ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            {authMode === 'login' ? 'Войти в аккаунт' : 'Создать аккаунт'}
          </button>
          <p className="text-xs text-slate-500">
            Сейчас это ранний доступ: пароль нужен для входа на этом сайте. Восстановление пароля
            появится вместе с поддержкой.
          </p>
        </form>
      </section>
    );
  }

  return (
    <section className="rounded-3xl border-2 border-sky-200 bg-white p-6 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase tracking-wide text-sky-700">Аккаунт родителя</div>
          <h2 className="mt-1 break-all font-display text-base font-black text-slate-900 sm:text-xl">
            {session.email}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Лицензии привязаны к аккаунту. Устройства можно отвязывать в любой момент.
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={Boolean(busy)}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
        >
          {busy === 'logout' ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
          Выйти
        </button>
      </div>

      {error && (
        <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="mt-4 flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}

      <div className="mt-5 rounded-2xl border border-violet-200 bg-violet-50/60 p-4">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-4 w-4 text-violet-700" />
          <h3 className="font-display text-base font-extrabold text-slate-900">Купить лицензию</h3>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Оплата откроется на защищённой странице Monecle. На странице оплаты укажите email
          аккаунта <strong className="font-semibold text-slate-800">{session.email}</strong> —
          лицензия появится здесь в течение минуты после оплаты. Затем нажмите
          «Активировать на этом устройстве».
        </p>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => handleBuy('pro')}
            disabled={Boolean(busy)}
            className="btn-toy inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-violet-300 bg-white px-3 py-2 text-xs font-extrabold text-violet-900 hover:bg-violet-100 disabled:opacity-60 cursor-pointer"
          >
            {busy === 'buy:pro' ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingBag className="h-4 w-4" />}
            PRO · 1 490 ₽ навсегда
          </button>
          <button
            type="button"
            onClick={() => handleBuy('family')}
            disabled={Boolean(busy)}
            className="btn-toy inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-600 px-3 py-2 text-xs font-extrabold text-white border-b-4 border-violet-800 hover:bg-violet-700 disabled:opacity-60 cursor-pointer"
          >
            {busy === 'buy:family' ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingBag className="h-4 w-4" />}
            Семья · 1 990 ₽ навсегда
          </button>
        </div>
        {checkoutError && (
          <div role="alert" className="mt-3 rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-800">
            {checkoutError}
          </div>
        )}
      </div>

      {pendingForSession && (
        <div
          data-testid="account-payment-pending"
          className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-sky-200 bg-sky-50/80 p-4"
        >
          <Loader2
            className={`h-5 w-5 shrink-0 text-sky-600 ${checkingPayment ? 'animate-spin' : ''}`}
          />
          <div className="min-w-0 flex-1">
            <div className="font-display text-sm font-extrabold text-slate-900">
              Проверяем оплату…
            </div>
            <p className="mt-0.5 text-xs leading-snug text-slate-600">
              Как только Monecle подтвердит заказ, лицензия появится здесь автоматически.
              Обычно это занимает до минуты.
            </p>
          </div>
          <button
            type="button"
            data-testid="account-payment-check-btn"
            onClick={() => void checkPendingPayment(true)}
            disabled={checkingPayment}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-sky-300 bg-white px-3 py-2 text-xs font-bold text-sky-800 hover:bg-sky-100 disabled:opacity-60 cursor-pointer"
          >
            {checkingPayment ? 'Проверяем…' : 'Проверить сейчас'}
          </button>
        </div>
      )}

      {busy === 'account' && !account ? (
        <div className="mt-5 flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Загружаем лицензии...
        </div>
      ) : account?.licenses.length ? (
        <div className="mt-5 space-y-4">
          {account.licenses.map((license) => {
            const currentDeviceId = deviceId();
            const boundToThisDevice = license.devices.some(
              (device) => device.deviceId === currentDeviceId
            );
            const canActivateHere =
              license.status === 'active' &&
              !boundToThisDevice &&
              license.devices.length < license.maxDevices;
            return (
            <div key={license.licenseKey} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="font-display text-lg font-black text-slate-900">
                    {license.planLabel}
                  </div>
                  <div className="text-xs font-mono text-slate-500">{maskedKey(license.licenseKey)}</div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                    license.status === 'active'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {statusLabel(license.status)}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600">
                <div>
                  {license.expiresAt === 0
                    ? 'Срок: бессрочно'
                    : `Действует до: ${formatDate(license.expiresAt)}`}
                </div>
                <div>
                  Устройства: {license.devices.length} / {license.maxDevices}
                </div>
                <div>Профили детей: до {license.childLimit}</div>
              </div>
              {license.status === 'active' && !boundToThisDevice && (
                <div className="mt-3">
                  {canActivateHere ? (
                    <button
                      type="button"
                      onClick={() => handleActivateStoredLicense(license.licenseKey)}
                      disabled={Boolean(busy)}
                      className="btn-toy inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60 cursor-pointer"
                    >
                      {busy === `activate:${license.licenseKey}` ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <KeyRound className="h-4 w-4" />
                      )}
                      Активировать на этом устройстве
                    </button>
                  ) : (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                      Достигнут лимит устройств. Отвяжите одно из устройств ниже, чтобы
                      активировать лицензию здесь.
                    </div>
                  )}
                </div>
              )}
              <div className="mt-3 space-y-2">
                {license.devices.map((device) => (
                  <div key={device.deviceId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-slate-200 px-3 py-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                      {/Mobi|Android|iPhone|iPad/i.test(device.deviceName) ? (
                        <Smartphone className="h-4 w-4 text-sky-600" />
                      ) : (
                        <Monitor className="h-4 w-4 text-sky-600" />
                      )}
                      {device.deviceId === deviceId() ? 'Это устройство' : device.deviceName || 'Устройство'}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeactivate(license.licenseKey, device.deviceId)}
                      disabled={Boolean(busy)}
                      className="text-xs font-bold text-rose-700 hover:text-rose-900 disabled:opacity-50 cursor-pointer"
                    >
                      Отвязать
                    </button>
                  </div>
                ))}
                {license.devices.length === 0 && (
                  <div className="text-xs text-slate-500">Пока не привязано ни одного устройства.</div>
                )}
              </div>
            </div>
            );
          })}
        </div>
      ) : (
        <div className="mt-5 rounded-2xl border border-dashed border-sky-300 bg-sky-50/60 p-4 text-sm text-slate-700">
          Лицензия пока не активирована. Введите ключ, полученный после покупки.
        </div>
      )}

      <form onSubmit={handleActivate} className="mt-5 space-y-3 border-t border-slate-200 pt-5">
        <label className="block text-sm font-semibold text-slate-800">
          Ключ активации
          <input
            type="text"
            required
            value={licenseKey}
            onChange={(event) => setLicenseKey(event.target.value.toUpperCase())}
            placeholder="SLOG-XXXX-XXXX-XXXX"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm uppercase tracking-wide focus:border-sky-500 focus:outline-none"
          />
        </label>
        <button
          type="submit"
          disabled={Boolean(busy) || !licenseKey.trim()}
          className="btn-toy inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 font-display font-extrabold text-white border-b-4 border-violet-800 hover:bg-violet-700 disabled:opacity-60 cursor-pointer"
        >
          {busy === 'activate' ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
          Активировать на этом устройстве
        </button>
      </form>
    </section>
  );
};
