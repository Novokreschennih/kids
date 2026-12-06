import React, { useEffect, useState } from 'react';
import { Download, Share2, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'slogomir_install_dismissed_v1';

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

export const InstallPrompt: React.FC = () => {
  const [dismissed, setDismissed] = useState(readDismissed);
  const [visible, setVisible] = useState(false);
  const [ios, setIos] = useState(false);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (dismissed || isStandaloneMode()) return;

    if (isIos()) {
      setIos(true);
      setVisible(true);
      return;
    }

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
      setVisible(true);
    };
    const handleInstalled = () => {
      setVisible(false);
      setInstallEvent(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, [dismissed]);

  const hide = (remember = true) => {
    setVisible(false);
    if (!remember) return;
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors.
    }
  };

  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    setInstallEvent(null);
    hide(choice.outcome !== 'accepted');
  };

  if (!visible || dismissed) return null;

  return (
    <div
      role="region"
      aria-label="Установка приложения"
      data-testid="install-prompt"
      className="fixed inset-x-0 bottom-4 z-40 px-3 pb-[env(safe-area-inset-bottom)] sm:px-4"
    >
      <div className="mx-auto flex max-w-md items-start gap-3 rounded-2xl border-2 border-[#DFC99B] bg-[#FFFDF9]/98 p-3.5 shadow-[0_18px_48px_rgba(88,63,28,0.22)] backdrop-blur">
        <img
          src="/icons/icon-192.png"
          alt=""
          className="h-11 w-11 shrink-0 rounded-xl border border-[#E6D3AF]"
        />
        <div className="min-w-0 flex-1">
          <p className="font-display text-sm font-black text-slate-900">Установить Слогомир</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
            {ios
              ? 'В меню «Поделиться» выберите «На экран Домой» — приложение откроется без адресной строки.'
              : 'Откроется на весь экран и будет работать офлайн, как обычное приложение.'}
          </p>
          <div className="mt-2 flex items-center gap-2">
            {ios ? (
              <button
                type="button"
                onClick={() => hide(true)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-sky-700 cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" />
                Понятно
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void install()}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-sky-700 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Установить
              </button>
            )}
            <button
              type="button"
              onClick={() => hide(true)}
              className="px-2 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Не сейчас
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => hide(true)}
          aria-label="Скрыть предложение установки"
          className="shrink-0 rounded-lg p-1 text-slate-400 hover:text-slate-900 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
