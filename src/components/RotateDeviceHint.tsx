import React, { useEffect } from 'react';
import { RotateCw, Smartphone } from 'lucide-react';

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape' | 'portrait' | 'any') => Promise<void>;
  unlock?: () => void;
};

/**
 * Подсказка для телефона в портретной ориентации. Показывается только на детских
 * экранах; в горизонтальной ориентации и на широких экранах скрыта CSS-медиазапросом.
 * В установленном PWA дополнительно пробует зафиксировать горизонтальную ориентацию.
 */
export const RotateDeviceHint: React.FC = () => {
  useEffect(() => {
    const orientation =
      typeof screen !== 'undefined'
        ? (screen.orientation as LockableOrientation | undefined)
        : undefined;
    if (!orientation || typeof orientation.lock !== 'function') return;

    try {
      const result = orientation.lock('landscape');
      if (result && typeof result.catch === 'function') {
        void result.catch(() => {
          // Safari/iOS и обычный браузер могут отклонить блокировку — остаётся manifest + подсказка.
        });
      }
    } catch {
      // ignore
    }

    return () => {
      try {
        orientation.unlock?.();
      } catch {
        // ignore
      }
    };
  }, []);

  return (
    <div
      className="rotate-device-hint fixed inset-0 z-[100] flex-col items-center justify-center gap-4 bg-[#FFF9EE] px-6 text-center"
      data-testid="rotate-device-hint"
      role="status"
    >
      <div className="rotate-device-phone flex h-32 w-20 items-center justify-center rounded-3xl border-4 border-amber-400 bg-white shadow-lg">
        <Smartphone className="h-12 w-12 text-amber-500" strokeWidth={1.8} />
      </div>
      <div className="space-y-1">
        <div className="font-display text-2xl font-black text-slate-900">Поверни телефон</div>
        <p className="text-sm font-semibold text-slate-600">Так играть удобнее</p>
      </div>
      <RotateCw className="h-7 w-7 text-amber-500" aria-hidden />
    </div>
  );
};
