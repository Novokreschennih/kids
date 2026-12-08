import React, { useEffect } from 'react';
import { Check, Palette, Sparkles, Volume2, X } from 'lucide-react';
import { speakRussian } from '../utils/speech';
import { useTheme } from './ThemeContext';
import type { ThemeIndexEntry } from './types';

function ThemePreview({ entry }: { entry: ThemeIndexEntry }) {
  const [failed, setFailed] = React.useState(false);
  if (!entry.preview || failed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-sky-100 via-amber-50 to-emerald-100 text-amber-700">
        <Sparkles className="h-8 w-8" />
      </div>
    );
  }
  return (
    <img
      src={entry.preview}
      alt=""
      aria-hidden="true"
      referrerPolicy="no-referrer"
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
    />
  );
}

export const ThemePicker: React.FC = () => {
  const { theme, themes, isPickerOpen, closePicker, setTheme } = useTheme();

  useEffect(() => {
    if (!isPickerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setTheme(theme.id);
        closePicker();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPickerOpen, theme.id, setTheme, closePicker]);

  if (!isPickerOpen) return null;

  const choose = (entry: ThemeIndexEntry) => {
    setTheme(entry.id);
    closePicker();
  };

  const keepCurrent = () => {
    setTheme(theme.id);
    closePicker();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="theme-picker-title"
    >
      <div
        className={`max-h-[calc(100dvh-2rem)] w-full ${
          themes.length >= 3 ? 'max-w-4xl' : 'max-w-3xl'
        } overflow-y-auto rounded-3xl border-2 border-amber-200 bg-[#FFFDF9] p-6 shadow-[0_24px_60px_rgba(88,63,28,0.28)] sm:p-8`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
              <Palette className="h-5 w-5" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold text-amber-900">
                <Sparkles className="h-3 w-3" />
                Мир занятий
              </div>
              <h2 id="theme-picker-title" className="mt-1 font-display text-2xl font-black text-slate-900">
                Выбери мир
              </h2>
              <p className="text-xs leading-relaxed text-slate-500">
                В каком мире будем учиться? Это только оформление — уроки и голос Умки не меняются.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => speakRussian('Выбери мир, в котором будем играть.', true, 0.9, 'sentence')}
              aria-label="Послушать подсказку"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
            >
              <Volume2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={keepCurrent}
              aria-label="Закрыть выбор мира"
              className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div
          className={`mt-5 grid grid-cols-1 gap-3.5 ${
            themes.length >= 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
          }`}
        >
          {themes.map((entry) => {
            const isActive = entry.id === theme.id;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => choose(entry)}
                className={`group overflow-hidden rounded-2xl border-2 bg-white text-left shadow-sm transition-colors cursor-pointer ${
                  isActive
                    ? 'border-violet-400 ring-2 ring-violet-200'
                    : 'border-slate-200 hover:border-violet-300'
                }`}
              >
                <div className="relative h-36 overflow-hidden bg-slate-100">
                  <ThemePreview entry={entry} />
                  {isActive && (
                    <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-violet-600 px-2.5 py-1 text-[11px] font-extrabold text-white shadow-sm">
                      <Check className="h-3 w-3" />
                      Сейчас
                    </span>
                  )}
                </div>
                <div className="space-y-1 p-4">
                  <div className="font-display text-lg font-black text-slate-900">{entry.label}</div>
                  {entry.tagline && (
                    <div className="text-xs leading-relaxed text-slate-500">{entry.tagline}</div>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {themes.length < 2 && (
          <p className="mt-4 rounded-xl bg-sky-50 px-3 py-2 text-xs leading-relaxed text-sky-800">
            Пока доступен один мир. Новые миры появятся позже — их можно добавить без изменения уроков.
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={keepCurrent}
            className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Оставить этот мир
          </button>
        </div>
      </div>
    </div>
  );
};
