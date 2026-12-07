import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, Share2, Smartphone } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function isStandaloneMode() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export const PwaInstallCard: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(isStandaloneMode);
  const [isIos, setIsIos] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    setIsIos(/iphone|ipad|ipod/i.test(navigator.userAgent));

    const handlePrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    if (choice.outcome === 'accepted') {
      setInstalled(true);
    } else {
      setStatus('Установка отменена — можно попробовать позже.');
    }
  };

  return (
    <section className="rounded-3xl border border-sky-200 bg-gradient-to-br from-sky-50 via-white to-violet-50 p-6">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-sky-700">
          <Smartphone className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-black text-slate-900">Слогомир на телефоне</h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            Приложение можно установить на домашний экран: быстрый запуск, полноэкранный режим и
            офлайн-оболочка. Локальные звуки кэшируются после первого прослушивания; для AI,
            озвучки и аккаунта нужен интернет.
          </p>

          {installed ? (
            <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4" />
              Приложение уже установлено
            </div>
          ) : deferredPrompt ? (
            <button
              type="button"
              onClick={install}
              className="btn-toy mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-3 font-display text-sm font-extrabold text-white border-b-4 border-sky-800 hover:bg-sky-700 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Установить приложение
            </button>
          ) : isIos ? (
            <div className="mt-3 rounded-xl border border-sky-200 bg-white/80 p-3 text-sm text-slate-700">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <Share2 className="h-4 w-4 text-sky-700" />
                Как установить на iPhone или iPad
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Откройте сайт в Safari → «Поделиться» → «На экран „Домой“» → «Добавить».
              </p>
            </div>
          ) : (
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              Откройте меню браузера и выберите «Установить приложение» или «Добавить на главный
              экран».
            </p>
          )}

          {status && <p className="mt-2 text-xs font-semibold text-slate-500">{status}</p>}
        </div>
      </div>
    </section>
  );
};
