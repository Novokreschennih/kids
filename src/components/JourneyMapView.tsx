import React from 'react';
import { ArrowRight, Volume2, VolumeX, Eye, Type, BookOpen, CheckCircle2, Lock } from 'lucide-react';
import { LEVELS, PHONEMES, SYLLABLES } from '../engine/curriculum';
import { getCurrentCompanionStatus } from '../engine/gamification';
import { getDueSrsItems, getLevelReadiness, LearnerState } from '../engine/mastery';

interface JourneyMapViewProps {
  state: LearnerState;
  onStartLevel: (levelId: number) => void;
  onToggleSetting: (key: 'dyslexiaMode' | 'highContrast' | 'soundEnabled') => void;
  onOpenAlbum: () => void;
}

export const JourneyMapView: React.FC<JourneyMapViewProps> = ({
  state,
  onStartLevel,
  onToggleSetting,
  onOpenAlbum,
}) => {
  const companion = getCurrentCompanionStatus(state);
  const dueSrs = getDueSrsItems(state);
  const masteredLettersCount = Object.values(state.items).filter((i) => i.level === 1 && i.score >= 0.75).length;
  const masteredSyllablesCount = Object.values(state.items).filter((i) => i.level === 2 && i.score >= 0.75).length;

  return (
    <div className="space-y-6" data-testid="journey-map-view">
      {/* Compact Workspace Accessibility Toolbar (below header, per design rules) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-200">
        <div className="text-sm text-slate-600">
          Ученик: <strong className="text-slate-900">{state.childName}</strong> · Мини-урок 5–8 минут · Без таймеров и штрафов
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleSetting('dyslexiaMode')}
            aria-pressed={state.settings.dyslexiaMode}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              state.settings.dyslexiaMode
                ? 'bg-sky-600 text-white border-sky-700'
                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            Лёгкое чтение
          </button>

          <button
            type="button"
            onClick={() => onToggleSetting('highContrast')}
            aria-pressed={state.settings.highContrast}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              state.settings.highContrast
                ? 'bg-slate-900 text-white border-slate-950'
                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Высокий контраст
          </button>

          <button
            type="button"
            onClick={() => onToggleSetting('soundEnabled')}
            aria-pressed={state.settings.soundEnabled}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              state.settings.soundEnabled
                ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            {state.settings.soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {state.settings.soundEnabled ? 'Озвучка включена' : 'Без звука'}
          </button>
        </div>
      </div>

      {/* Gentle screen-time break banner when limit reached */}
      {companion.shouldSuggestBreak && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="font-bold text-amber-950">Время отдохнуть и погулять!</div>
            <div className="text-sm text-amber-900">
              Сегодня уже пройдено {state.minutesPracticedToday} мин (дневная норма {state.settings.dailyLimitMinutes} мин). Поиграйте в звуки без экрана!
            </div>
          </div>
        </div>
      )}

      {/* Hero Split: Companion & Active Micro-Lesson vs Mastery Ladder */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Hero Card */}
        <div className="lg:col-span-5 hc-surface bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <img
                src="/src/assets/images/companion_owl_umka_1796011483290.jpg"
                alt="Совёнок Умка с книжкой"
                referrerPolicy="no-referrer"
                className="w-24 h-24 rounded-2xl object-cover border border-slate-200 shrink-0"
              />
              <div>
                <div className="text-xs font-medium text-slate-500">
                  Глава {companion.activeChapter.chapterNumber} · Спутник чтения
                </div>
                <h1 className="font-display text-2xl font-bold text-slate-900 mt-1" style={{ textWrap: 'balance' }}>
                  {companion.activeChapter.title}
                </h1>
              </div>
            </div>

            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              {companion.activeChapter.storyLine}
            </p>

            <div className="rounded-xl bg-slate-50 p-4 space-y-2.5 text-sm">
              <div className="font-semibold text-slate-900">Звуковой принцип без ошибок</div>
              <p className="text-slate-600 text-xs leading-relaxed">
                Учимся читать чистыми звуками («м», «л», «р»), а не названиями букв («эм», «эль»). Это помогает сразу сливать слоги.
              </p>
              {companion.nextMilestoneWords !== null && (
                <div className="text-xs text-slate-700 pt-1 border-t border-slate-200/80">
                  До следующей главы с Умкой: ещё{' '}
                  <strong className="font-mono-num">
                    {Math.max(1, companion.nextMilestoneWords - state.unlockedWords.length)}
                  </strong>{' '}
                  слово(а)
                </div>
              )}
            </div>

            {dueSrs.length > 0 && (
              <div className="rounded-xl bg-sky-50/60 border border-sky-200/70 px-4 py-3 text-xs sm:text-sm text-slate-700">
                <span className="font-semibold text-slate-900">Повторная вспышка SRS:</span>{' '}
                закрепим {dueSrs.slice(0, 3).map((d) => `«${d.label}»`).join(', ')} за пару минут.
              </div>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onStartLevel(state.currentLevel)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-sky-600 text-white font-bold text-sm sm:text-base hover:bg-sky-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Начать мини-урок
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onOpenAlbum}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-800 font-semibold text-sm hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-4 h-4 text-sky-600" />
              Альбом ({state.unlockedWords.length})
            </button>
          </div>
        </div>

        {/* Right: 6 Mastery-Based Program Levels */}
        <div className="lg:col-span-7 hc-surface bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <h2 className="font-display text-xl font-bold text-slate-900">
              Программа «С нуля» по уровням
            </h2>
            <span className="text-xs text-slate-500">Переход только после освоения навыка</span>
          </div>

          <div className="divide-y divide-slate-200">
            {LEVELS.map((lvl) => {
              const readiness = getLevelReadiness(state, lvl.id);
              const isCurrent = lvl.id === state.currentLevel;
              const prevReady = lvl.id === 0 || getLevelReadiness(state, lvl.id - 1).isReadyForNext;

              return (
                <div
                  key={lvl.id}
                  className="py-2.5 first:pt-0 last:pb-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-mono-num text-xs font-semibold text-slate-500">
                        Уровень {lvl.id}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-bold text-slate-900">{lvl.title}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-xs text-slate-500">{lvl.ageRange}</span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600">{lvl.goal}</p>
                    <div className="flex items-center gap-3 pt-1">
                      <div className="w-28 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            readiness.isReadyForNext ? 'bg-emerald-600' : 'bg-sky-600'
                          }`}
                          style={{ width: `${readiness.progressPct}%` }}
                        />
                      </div>
                      <span className="font-mono-num text-xs text-slate-500">
                        {readiness.progressPct}%
                      </span>
                      {readiness.isReadyForNext && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Освоено
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartLevel(lvl.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                      isCurrent
                        ? 'bg-sky-600 text-white hover:bg-sky-700'
                        : prevReady
                          ? 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                          : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-400'
                    }`}
                  >
                    {!prevReady && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                    {isCurrent ? 'Продолжить' : 'Открыть'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Full-width 4-column Progress & Pedagogical Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="hc-surface bg-white border border-slate-200 rounded-2xl p-5">
          <div className="text-xs text-slate-500">Освоено звуков</div>
          <div className="font-mono-num text-2xl font-bold text-slate-900 mt-1">
            {masteredLettersCount} / {PHONEMES.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Без названий букв</div>
        </div>

        <div className="hc-surface bg-white border border-slate-200 rounded-2xl p-5">
          <div className="text-xs text-slate-500">Уверенно читает слогов</div>
          <div className="font-mono-num text-2xl font-bold text-slate-900 mt-1">
            {masteredSyllablesCount} / {SYLLABLES.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Слогослияние</div>
        </div>

        <div className="hc-surface bg-white border border-slate-200 rounded-2xl p-5">
          <div className="text-xs text-slate-500">Прочитано слов сам</div>
          <div className="font-mono-num text-2xl font-bold text-slate-900 mt-1">
            {state.unlockedWords.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">В альбоме открытий</div>
        </div>

        <div className="hc-surface bg-white border border-slate-200 rounded-2xl p-5">
          <div className="text-xs text-slate-500">Сегодня на занятии</div>
          <div className="font-mono-num text-2xl font-bold text-slate-900 mt-1">
            {state.minutesPracticedToday} / {state.settings.dailyLimitMinutes} мин
          </div>
          <div className="text-xs text-slate-500 mt-1">Мягкий темп</div>
        </div>
      </div>
    </div>
  );
};
