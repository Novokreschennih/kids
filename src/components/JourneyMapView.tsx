import React from 'react';
import {
  ArrowRight,
  Volume2,
  VolumeX,
  Eye,
  Type,
  BookOpen,
  CheckCircle2,
  Lock,
  Music,
  Pencil,
  TrainFront,
  Sparkles,
  Image as ImageIcon,
  Star,
} from 'lucide-react';
import { LEVELS, PHONEMES, SYLLABLES } from '../engine/curriculum';
import { getCurrentCompanionStatus, getPetProgress } from '../engine/gamification';
import { getDueSrsItems, getLevelReadiness, LearnerState } from '../engine/mastery';
import { PILOT_LETTER_IDS, PILOT_STAGE_TITLES, pilotLetter } from '../engine/letterPilot';
import { playSoftChime, speakRussian } from '../utils/speech';
import { UmkaAvatar } from './UmkaAvatar';

interface JourneyMapViewProps {
  state: LearnerState;
  onStartLevel: (levelId: number) => void;
  onStartWarmup: () => void;
  onToggleSetting: (key: 'dyslexiaMode' | 'highContrast' | 'soundEnabled') => void;
  onOpenAlbum: () => void;
}

const LEVEL_STATIONS = [
  {
    Icon: Music,
    badgeBg: 'bg-sky-500 border-sky-700 text-white',
    cardTone: 'bg-sky-50/75 border-sky-200',
    barColor: 'bg-sky-500',
  },
  {
    Icon: Pencil,
    badgeBg: 'bg-rose-500 border-rose-700 text-white',
    cardTone: 'bg-rose-50/70 border-rose-200',
    barColor: 'bg-rose-500',
  },
  {
    Icon: TrainFront,
    badgeBg: 'bg-indigo-500 border-indigo-700 text-white',
    cardTone: 'bg-indigo-50/70 border-indigo-200',
    barColor: 'bg-indigo-500',
  },
  {
    Icon: Sparkles,
    badgeBg: 'bg-emerald-500 border-emerald-700 text-white',
    cardTone: 'bg-emerald-50/70 border-emerald-200',
    barColor: 'bg-emerald-500',
  },
  {
    Icon: ImageIcon,
    badgeBg: 'bg-amber-500 border-amber-700 text-white',
    cardTone: 'bg-amber-50/75 border-amber-200',
    barColor: 'bg-amber-500',
  },
  {
    Icon: BookOpen,
    badgeBg: 'bg-violet-500 border-violet-700 text-white',
    cardTone: 'bg-violet-50/70 border-violet-200',
    barColor: 'bg-violet-500',
  },
];

export const JourneyMapView: React.FC<JourneyMapViewProps> = ({
  state,
  onStartLevel,
  onStartWarmup,
  onToggleSetting,
  onOpenAlbum,
}) => {
  const companion = getCurrentCompanionStatus(state);
  const petStage = getPetProgress(state).stage;
  const dueSrs = getDueSrsItems(state);
  const masteredLettersCount = Object.values(state.items).filter((i) => i.level === 1 && i.score >= 0.75).length;
  const masteredSyllablesCount = Object.values(state.items).filter((i) => i.level === 2 && i.score >= 0.75).length;
  const pilotCurrentLetter = pilotLetter(PILOT_LETTER_IDS[state.letterPilot.letterIndex] ?? PILOT_LETTER_IDS[0]);
  const pilotDone = PILOT_LETTER_IDS.every((id) => state.letterPilot.masteredLetters.includes(id));
  const pilotProgressPct = Math.min(
    100,
    Math.round(
      ((state.letterPilot.masteredLetters.length + state.letterPilot.completedStages.length / 3) /
        PILOT_LETTER_IDS.length) *
        100
    )
  );

  const handleUmkaTap = () => {
    playSoftChime('celebrate', state.settings.soundEnabled);
    speakRussian(`Привет, ${state.childName}! Давай поиграем со звуками!`, state.settings.soundEnabled, 0.9);
  };

  return (
    <div className="space-y-6" data-testid="journey-map-view">
      {/* Phones get the primary action before the long chapter story. */}
      <div className="grid gap-2 sm:hidden" data-testid="mobile-quick-actions">
        <button
          type="button"
          onClick={() => onStartLevel(state.currentLevel)}
          className="btn-toy inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-5 py-3 font-display text-base font-extrabold text-white hover:bg-sky-600 cursor-pointer"
        >
          Начать мини-урок
          <ArrowRight className="h-5 w-5" />
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onStartWarmup}
            className="btn-toy inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 border-emerald-300 bg-emerald-50 px-3 py-2 font-display text-xs font-extrabold text-emerald-950 hover:bg-emerald-100 cursor-pointer"
          >
            <Sparkles className="h-4 w-4 shrink-0 text-emerald-600" />
            Разминка дня
          </button>
          <button
            type="button"
            onClick={onOpenAlbum}
            className="btn-toy inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 border-amber-300 bg-amber-50 px-3 py-2 font-display text-xs font-extrabold text-amber-950 hover:bg-amber-100 cursor-pointer"
          >
            <BookOpen className="h-4 w-4 shrink-0 text-amber-700" />
            Альбом ({state.unlockedWords.length})
          </button>
        </div>
      </div>

      {/* Compact Workspace Accessibility Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-sky-200/80">
        <div className="text-sm text-slate-700">
          Ученик: <strong className="text-slate-950 font-bold">{state.childName}</strong> · Мини-урок 5–8 минут · Без таймеров и штрафов
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleSetting('dyslexiaMode')}
            aria-pressed={state.settings.dyslexiaMode}
            className={`btn-toy inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-b-2 cursor-pointer whitespace-nowrap shrink-0 ${
              state.settings.dyslexiaMode
                ? 'bg-sky-600 text-white border-sky-800'
                : 'bg-white text-slate-700 border-slate-300 hover:border-sky-400'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            Лёгкое чтение
          </button>

          <button
            type="button"
            onClick={() => onToggleSetting('highContrast')}
            aria-pressed={state.settings.highContrast}
            className={`btn-toy inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-b-2 cursor-pointer whitespace-nowrap shrink-0 ${
              state.settings.highContrast
                ? 'bg-slate-900 text-white border-slate-950'
                : 'bg-white text-slate-700 border-slate-300 hover:border-slate-500'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Высокий контраст
          </button>

          <button
            type="button"
            onClick={() => onToggleSetting('soundEnabled')}
            aria-pressed={state.settings.soundEnabled}
            className={`btn-toy inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-b-2 cursor-pointer whitespace-nowrap shrink-0 ${
              state.settings.soundEnabled
                ? 'bg-emerald-50 text-emerald-900 border-emerald-400'
                : 'bg-white text-slate-600 border-slate-300'
            }`}
          >
            {state.settings.soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {state.settings.soundEnabled ? 'Озвучка включена' : 'Без звука'}
          </button>
        </div>
      </div>

      {/* Gentle screen-time break banner when limit reached */}
      {companion.shouldSuggestBreak && (
        <div className="rounded-3xl border-2 border-amber-300 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-4 animate-card-pop">
          <div className="space-y-0.5">
            <div className="font-display font-extrabold text-amber-950">Время отдохнуть и погулять!</div>
            <div className="text-sm text-amber-900">
              Сегодня уже пройдено {state.minutesPracticedToday} мин (дневная норма {state.settings.dailyLimitMinutes} мин). Поиграйте в звуки без экрана!
            </div>
          </div>
        </div>
      )}

      {/* Hero Split: Companion & Active Micro-Lesson vs Adventure Island Path */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Hero Card */}
        <div className="lg:col-span-5 hc-surface bg-gradient-to-b from-amber-50/90 via-white to-sky-50/60 border-2 border-amber-200 rounded-3xl p-6 flex flex-col justify-between gap-5 shadow-sm">
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
              <div className="flex min-w-0 items-center gap-3.5 sm:flex-1">
                <UmkaAvatar size="lg" stage={petStage} onClick={handleUmkaTap} title="Нажми на Умку, чтобы услышать приветствие!" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-amber-800">
                    Глава {companion.activeChapter.chapterNumber} · Спутник чтения
                  </div>
                  <h1 className="mt-1 font-display text-lg font-black leading-tight text-slate-900 sm:text-2xl" style={{ textWrap: 'balance' }}>
                    {companion.activeChapter.title}
                  </h1>
                </div>
              </div>

              <button
                type="button"
                onClick={handleUmkaTap}
                aria-label="Послушать приветствие Умки"
                className="btn-toy inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-2xl border border-b-2 border-sky-300 bg-sky-100 px-3 py-2 text-xs font-extrabold text-sky-900 hover:bg-sky-200 sm:self-auto"
              >
                <Volume2 className="h-4 w-4 text-sky-700" />
                Послушать
              </button>
            </div>

            <p className="text-slate-700 text-sm sm:text-base leading-relaxed">
              {companion.activeChapter.storyLine}
            </p>

            <details className="rounded-2xl bg-sky-50/80 border border-sky-200 px-4 py-3 text-sm">
              <summary className="cursor-pointer font-display font-extrabold text-sky-950 select-none">
                Подсказка для взрослого
              </summary>
              <div className="mt-2.5 space-y-2 text-xs text-slate-700 leading-relaxed">
                <p>
                  <strong className="text-sky-950">Звуковой принцип:</strong> учимся читать чистыми звуками («м», «л», «р»), а не названиями букв («эм», «эль»). Это помогает сразу сливать слоги.
                </p>
                {companion.nextMilestoneWords !== null && (
                  <p className="text-sky-900 pt-1.5 border-t border-sky-200/80">
                    До следующей главы с Умкой: ещё{' '}
                    <strong className="font-mono-num">
                      {Math.max(1, companion.nextMilestoneWords - state.unlockedWords.length)}
                    </strong>{' '}
                    слово(а)
                  </p>
                )}
                {dueSrs.length > 0 && (
                  <p className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-emerald-950">
                    <span className="font-bold">Повторная вспышка SRS:</span>{' '}
                    закрепим {dueSrs.slice(0, 3).map((d) => `«${d.label}»`).join(', ')} за пару минут.
                  </p>
                )}
              </div>
            </details>
          </div>

          <div className="hidden space-y-2.5 pt-1 sm:block">
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
              <button
                type="button"
                onClick={() => onStartLevel(state.currentLevel)}
                className="btn-toy flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-sky-500 text-white font-display font-extrabold text-base border-b-4 border-sky-700 hover:bg-sky-600 cursor-pointer whitespace-nowrap shrink-0"
              >
                Начать мини-урок
                <ArrowRight className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={onOpenAlbum}
                className="btn-toy inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-2xl border-2 border-b-4 border-amber-300 bg-amber-50 text-amber-950 font-display font-extrabold text-sm hover:bg-amber-100 cursor-pointer whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-4 h-4 text-amber-700" />
                Альбом ({state.unlockedWords.length})
              </button>
            </div>

            <button
              type="button"
              onClick={onStartWarmup}
              data-testid="start-warmup-btn"
              className="btn-toy w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-b-4 border-emerald-300 bg-emerald-50 text-emerald-950 font-display font-extrabold text-sm hover:bg-emerald-100 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
              Разминка дня с Умкой · 5 игр
            </button>
          </div>
        </div>

        {/* Right: Colorful Adventure Trail Map */}
        <div className="lg:col-span-7 hc-surface bg-white/95 border-2 border-sky-200 rounded-3xl p-4 sm:p-6 flex flex-col justify-between shadow-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <h2 className="font-display text-2xl font-black text-slate-900">
              Программа «С нуля» по уровням
            </h2>
            <span className="text-xs font-semibold text-slate-500">
              Нажми на динамик, чтобы услышать уровень
            </span>
          </div>

          <div className="relative space-y-2.5">
            {LEVELS.map((lvl, idx) => {
              const readiness = getLevelReadiness(state, lvl.id);
              const isCurrent = lvl.id === state.currentLevel;
              const prevReady = lvl.id === 0 || getLevelReadiness(state, lvl.id - 1).isReadyForNext;
              const station = LEVEL_STATIONS[idx % LEVEL_STATIONS.length];
              const StationIcon = station.Icon;
              const displayPct = lvl.id === 1 ? pilotProgressPct : readiness.progressPct;
              const displayReady = lvl.id === 1 ? pilotDone : readiness.isReadyForNext;
              const starsEarned =
                displayPct >= 80 ? 3 : displayPct >= 40 ? 2 : displayPct > 0 ? 1 : 0;

              return (
                <div
                  key={lvl.id}
                  className={`relative rounded-2xl border-2 px-3 py-3 sm:px-3.5 sm:py-2.5 flex flex-col gap-3 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                    isCurrent
                      ? `${station.cardTone} ring-2 ring-sky-400/40`
                      : 'bg-white border-slate-200 hover:border-sky-300'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div
                      className={`w-10 h-10 sm:w-11 sm:h-11 rounded-2xl border-b-4 flex items-center justify-center shrink-0 ${station.badgeBg}`}
                      aria-hidden="true"
                    >
                      <StationIcon className="w-5 h-5" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                        <span className="font-mono-num text-xs font-bold text-slate-500">
                          Уровень {lvl.id}
                        </span>
                        <span aria-hidden="true" className="hidden text-slate-300 sm:inline">·</span>
                        <span className="font-display font-extrabold text-slate-900">{lvl.title}</span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600 leading-snug">{lvl.goal}</p>
                      {lvl.id === 1 && (
                        <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-extrabold text-rose-700">
                          <Sparkles className="h-3 w-3" />
                          {pilotDone
                            ? 'Гласные освоены · пилот'
                            : `Буква ${pilotCurrentLetter?.letter ?? 'А'} · ${PILOT_STAGE_TITLES[state.letterPilot.stage - 1]} · ${state.letterPilot.trials + 1}/3`}
                        </div>
                      )}

                      <div className="flex flex-col gap-1.5 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                        <div className="h-2.5 w-full overflow-hidden rounded-full border border-slate-200/70 bg-slate-100 sm:w-28">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              displayReady ? 'bg-emerald-500' : station.barColor
                            }`}
                            style={{ width: `${displayPct}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="font-mono-num text-xs font-bold text-slate-600">
                            {displayPct}%
                          </span>
                          <span className="inline-flex items-center gap-0.5" aria-label={`Звёзд: ${starsEarned} из 3`}>
                            {[1, 2, 3].map((starNum) => (
                              <Star
                                key={starNum}
                                className={`w-3.5 h-3.5 ${
                                  starNum <= starsEarned
                                    ? 'text-amber-500 fill-amber-400'
                                    : 'text-slate-200 fill-slate-100'
                                }`}
                              />
                            ))}
                          </span>
                          {displayReady && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Освоено
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex w-full items-center gap-2 sm:w-auto sm:shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        speakRussian(
                          `Уровень ${lvl.id}. ${lvl.title}. ${lvl.goal}`,
                          state.settings.soundEnabled,
                          0.9,
                          'sentence'
                        )
                      }
                      aria-label={`Послушать про уровень ${lvl.id}: ${lvl.title}`}
                      className="btn-toy inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-b-2 border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onStartLevel(lvl.id)}
                      className={`btn-toy min-h-11 flex-1 px-4 py-2 rounded-xl text-xs sm:text-sm font-display font-extrabold cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1.5 sm:flex-none ${
                        isCurrent
                          ? 'bg-sky-500 text-white border-b-4 border-sky-700 hover:bg-sky-600'
                          : prevReady
                            ? 'bg-emerald-50 text-emerald-900 border border-b-4 border-emerald-300 hover:bg-emerald-100'
                            : 'bg-white border border-b-4 border-slate-300 text-slate-700 hover:border-sky-400'
                      }`}
                    >
                      {!prevReady && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                      {isCurrent ? 'Продолжить' : 'Открыть'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Full-width 4-column Progress & Pedagogical Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="hc-surface bg-white/95 border-2 border-sky-200 rounded-3xl p-5">
          <div className="text-xs font-bold text-sky-700">Освоено звуков</div>
          <div className="font-mono-num text-2xl font-extrabold text-slate-900 mt-1">
            {masteredLettersCount} / {PHONEMES.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Без названий букв</div>
        </div>

        <div className="hc-surface bg-white/95 border-2 border-indigo-200 rounded-3xl p-5">
          <div className="text-xs font-bold text-indigo-700">Уверенно читает слогов</div>
          <div className="font-mono-num text-2xl font-extrabold text-slate-900 mt-1">
            {masteredSyllablesCount} / {SYLLABLES.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Слогослияние</div>
        </div>

        <div className="hc-surface bg-white/95 border-2 border-amber-200 rounded-3xl p-5">
          <div className="text-xs font-bold text-amber-700">Прочитано слов сам</div>
          <div className="font-mono-num text-2xl font-extrabold text-slate-900 mt-1">
            {state.unlockedWords.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">В альбоме открытий</div>
        </div>

        <div className="hc-surface bg-white/95 border-2 border-emerald-200 rounded-3xl p-5">
          <div className="text-xs font-bold text-emerald-700">Сегодня на занятии</div>
          <div className="font-mono-num text-2xl font-extrabold text-slate-900 mt-1">
            {state.minutesPracticedToday} / {state.settings.dailyLimitMinutes} мин
          </div>
          <div className="text-xs text-slate-500 mt-1">Мягкий темп</div>
        </div>
      </div>
    </div>
  );
};
