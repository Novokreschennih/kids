import React from 'react';
import { BookOpen, Check, Palette, Star } from 'lucide-react';
import umkaPortraitImg from '../assets/images/companion_owl_umka_1796011483290.jpg';
import fairytaleMapWorldImg from '../assets/images/fairytale_map_world_1796470295543.jpg';
import { LEVELS } from '../engine/curriculum';
import { getCurrentCompanionStatus } from '../engine/gamification';
import { getLevelReadiness, normalizeAdventureProgress, LearnerState } from '../engine/mastery';
import { getLetterMasteryTotals } from '../engine/letterMastery';
import {
  ADVENTURE_LEVELS,
  getEffectiveAdventureCompletedLevels,
  highestUnlockedAdventureLevel,
} from '../engine/adventure';
import {
  getPrimerLesson,
  highestUnlockedPilotLesson,
  PILOT_LESSON_COUNT,
} from '../engine/primerCourse';
import { PILOT_LETTER_IDS, pilotLetter } from '../engine/letterPilot';
import { StationArtId, StorybookStationArt } from './StorybookStationArt';
import { useTheme } from '../theme/ThemeContext';

interface JourneyMapViewProps {
  state: LearnerState;
  onStartLevel: (levelId: number) => void;
  onStartWarmup: () => void;
  onOpenPrimerCourse?: () => void;
  onOpenAdventure?: (levelNumber?: number | null) => void;
  onOpenAlbum?: () => void;
}

interface TrailStation {
  key: string;
  title: string;
  artId: StationArtId;
  levelId?: number;
  isWarmup?: boolean;
  isCurrent: boolean;
  isDone: boolean;
  starsEarned: number;
  subBadge?: string;
  onSelect: () => void;
  ariaLabel: string;
}

const STATION_RING_TONES: Record<StationArtId, string> = {
  warmup: 'border-amber-300 bg-[#FDFBF6]',
  level_0: 'border-sky-300 bg-[#FDFBF6]',
  level_1: 'border-rose-300 bg-[#FDFBF6]',
  level_2: 'border-indigo-300 bg-[#FDFBF6]',
  level_3: 'border-emerald-300 bg-[#FDFBF6]',
  level_4: 'border-amber-300 bg-[#FDFBF6]',
  level_5: 'border-violet-300 bg-[#FDFBF6]',
};

const LEVEL_SHORT_TITLES: Record<number, string> = {
  0: 'Слух',
  1: 'Звуки',
  2: 'Слоги',
  3: 'Слова',
  4: 'Фразы',
  5: 'Истории',
};

const MOBILE_STEPPING_STONES = [
  { x: 146, y: 46, rx: 7.5, ry: 4.5, rot: -12 },
  { x: 184, y: 52, rx: 8.5, ry: 5, rot: 14 },
  { x: 222, y: 48, rx: 7.5, ry: 4.5, rot: -8 },
  { x: 294, y: 88, rx: 5.5, ry: 8, rot: 16 },
  { x: 296, y: 126, rx: 6, ry: 7.5, rot: -14 },
  { x: 224, y: 162, rx: 8, ry: 4.8, rot: 10 },
  { x: 136, y: 164, rx: 7.5, ry: 4.5, rot: 8 },
  { x: 58, y: 204, rx: 5.5, ry: 8, rot: -18 },
  { x: 60, y: 242, rx: 6, ry: 7.5, rot: 12 },
  { x: 142, y: 278, rx: 8, ry: 4.8, rot: -10 },
  { x: 184, y: 272, rx: 8.5, ry: 5, rot: 14 },
  { x: 224, y: 278, rx: 7.5, ry: 4.5, rot: -12 },
  { x: 276, y: 332, rx: 7, ry: 5, rot: -34 },
  { x: 236, y: 368, rx: 8, ry: 4.8, rot: -18 },
];

const DESKTOP_STEPPING_STONES = [
  { x: 196, y: 60, rx: 10.5, ry: 6, rot: -12 },
  { x: 252, y: 70, rx: 11.5, ry: 6.5, rot: 10 },
  { x: 306, y: 76, rx: 9.5, ry: 5.5, rot: -16 },
  { x: 444, y: 62, rx: 10.5, ry: 6, rot: 14 },
  { x: 562, y: 74, rx: 9.5, ry: 5.5, rot: 18 },
  { x: 700, y: 60, rx: 10.5, ry: 6, rot: -10 },
  { x: 756, y: 72, rx: 11.5, ry: 6.5, rot: 12 },
  { x: 812, y: 74, rx: 9.5, ry: 5.5, rot: -14 },
  { x: 924, y: 124, rx: 6.5, ry: 10, rot: 14 },
  { x: 928, y: 168, rx: 7, ry: 10.5, rot: -10 },
  { x: 918, y: 212, rx: 6.5, ry: 10, rot: 22 },
  { x: 804, y: 272, rx: 10.5, ry: 6, rot: -14 },
  { x: 748, y: 260, rx: 11.5, ry: 6.5, rot: 10 },
  { x: 692, y: 266, rx: 9.5, ry: 5.5, rot: -12 },
  { x: 556, y: 274, rx: 10.5, ry: 6, rot: 16 },
  { x: 498, y: 264, rx: 11.5, ry: 6.5, rot: -10 },
  { x: 444, y: 266, rx: 9.5, ry: 5.5, rot: 12 },
];

export const JourneyMapView: React.FC<JourneyMapViewProps> = ({
  state,
  onStartLevel,
  onStartWarmup,
  onOpenPrimerCourse,
  onOpenAdventure,
  onOpenAlbum,
}) => {
  const { theme, themes, openPicker } = useTheme();
  const companion = getCurrentCompanionStatus(state);
  const masteryTotals = getLetterMasteryTotals(state.letterMastery);
  const primerCompletedPlayable = Array.from(
    new Set(
      state.primerCourse.completedLessonNumbers.filter(
        (n) => n >= 1 && n <= PILOT_LESSON_COUNT
      )
    )
  );
  const pilotHighestUnlocked = highestUnlockedPilotLesson(primerCompletedPlayable);
  const nextPrimerLessonNumber = Math.min(PILOT_LESSON_COUNT, pilotHighestUnlocked);
  const nextPrimerLesson = getPrimerLesson(nextPrimerLessonNumber);
  const primerAllPlayableDone = primerCompletedPlayable.length >= PILOT_LESSON_COUNT;
  const adventureProgress = normalizeAdventureProgress(state.adventure);
  const effectiveAdventureDone = getEffectiveAdventureCompletedLevels(
    adventureProgress.completedLevelNumbers,
    primerCompletedPlayable
  );
  const nextAdventureNumber = Math.min(
    ADVENTURE_LEVELS.length,
    Math.max(1, adventureProgress.currentLevelNumber || highestUnlockedAdventureLevel(effectiveAdventureDone))
  );
  const nextAdventureLevel =
    ADVENTURE_LEVELS.find((level) => level.levelNumber === nextAdventureNumber) ?? ADVENTURE_LEVELS[0];
  const continuePrimer = !primerAllPlayableDone;
  const echoPendingCount = Object.keys(adventureProgress.echo ?? {}).length;
  const pilotCurrentLetter = pilotLetter(
    PILOT_LETTER_IDS[state.letterPilot.letterIndex] ?? PILOT_LETTER_IDS[0]
  );
  const pilotDone = PILOT_LETTER_IDS.every((id) => state.letterPilot.masteredLetters.includes(id));
  const pilotProgressPct = Math.min(
    100,
    Math.round(
      ((state.letterPilot.masteredLetters.length + state.letterPilot.completedStages.length / 3) /
        PILOT_LETTER_IDS.length) *
        100
    )
  );

  const levelStations: TrailStation[] = LEVELS.map((lvl) => {
    const readiness = getLevelReadiness(state, lvl.id);
    const displayPct = lvl.id === 1 ? pilotProgressPct : readiness.progressPct;
    const isDone =
      lvl.id === 1
        ? pilotDone
        : state.completedLevelIds.includes(lvl.id) || readiness.isReadyForNext;
    const starsEarned =
      isDone || displayPct >= 80 ? 3 : displayPct >= 40 ? 2 : displayPct > 0 ? 1 : 0;
    const shortTitle = LEVEL_SHORT_TITLES[lvl.id] ?? `${lvl.id}. ${lvl.title}`;

    return {
      key: `level_${lvl.id}`,
      title: shortTitle,
      artId: `level_${lvl.id}` as StationArtId,
      levelId: lvl.id,
      isCurrent: lvl.id === state.currentLevel,
      isDone,
      starsEarned,
      subBadge: lvl.id === 1 && !pilotDone ? pilotCurrentLetter?.letter : undefined,
      onSelect: () => onStartLevel(lvl.id),
      ariaLabel: `${shortTitle}: ${lvl.title}${isDone ? ' — пройдено' : ''}`,
    };
  });

  const allStations: TrailStation[] = [
    {
      key: 'warmup',
      title: 'Разминка',
      artId: 'warmup',
      isWarmup: true,
      isCurrent: false,
      isDone: false,
      starsEarned: 0,
      onSelect: onStartWarmup,
      ariaLabel: 'Разминка дня с Умкой',
    },
    ...levelStations,
  ];

  const mobileGridOrder: Array<{ station: TrailStation; extraClass?: string }> = [
    { station: allStations[0] },
    { station: allStations[1] },
    { station: allStations[3] },
    { station: allStations[2] },
    { station: allStations[4] },
    { station: allStations[5] },
    { station: allStations[6], extraClass: 'col-span-2 justify-self-center' },
  ];

  const desktopTopRow = [allStations[0], allStations[1], allStations[2], allStations[3]];
  const desktopBottomRow = [allStations[6], allStations[5], allStations[4]];

  const renderStationNode = (station: TrailStation, size: 'mobile' | 'desktop') => {
    const medallionSize = size === 'mobile' ? 'w-[84px] h-[84px]' : 'w-32 h-32 xl:w-36 xl:h-36';
    const labelSize = size === 'mobile' ? 'text-[13px]' : 'text-base xl:text-lg';

    return (
      <button
        key={station.key}
        type="button"
        onClick={station.onSelect}
        data-testid={station.isWarmup ? 'start-warmup-btn' : `map-station-${station.levelId}`}
        data-current={station.isCurrent ? 'true' : 'false'}
        aria-label={station.ariaLabel}
        className="btn-toy group relative z-10 flex min-h-11 min-w-11 flex-col items-center gap-1 focus-visible:outline-2 focus-visible:outline-sky-600 cursor-pointer"
      >
        <div
          className={`relative ${medallionSize} rounded-[26px] border-[3px] border-b-[5px] p-1 shadow-md transition-transform group-hover:-translate-y-1 ${
            STATION_RING_TONES[station.artId]
          } ${
            station.isCurrent
              ? 'ring-4 ring-amber-400/80 shadow-amber-200/80'
              : station.isDone
                ? 'ring-2 ring-emerald-400/65'
                : ''
          }`}
        >
          <StorybookStationArt artId={station.artId} className="h-full w-full rounded-[20px]" />

          {station.isCurrent && (
            <span
              className="animate-owl-float absolute -top-2.5 -left-2.5 z-20 flex h-8 w-8 sm:h-9 sm:w-9 overflow-hidden rounded-full border-2 border-white bg-[#FDFBF6] shadow-md ring-2 ring-amber-400"
              aria-hidden="true"
            >
              <img
                src={umkaPortraitImg}
                alt=""
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover scale-110"
              />
            </span>
          )}

          {station.isDone && (
            <span
              className="absolute -top-2 -right-2 z-20 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-white shadow-sm"
              aria-hidden="true"
            >
              <Check className="h-3.5 w-3.5 stroke-[3]" />
            </span>
          )}

          {station.subBadge && !station.isDone && (
            <span
              className="absolute -top-2 -right-2 z-20 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-white bg-rose-500 px-1.5 font-display text-xs font-black text-white shadow-sm"
              aria-hidden="true"
            >
              {station.subBadge}
            </span>
          )}

          {station.isCurrent && (
            <span
              className="absolute -bottom-1.5 left-1/2 z-20 -translate-x-1/2 rounded-full border border-white bg-sky-600 px-2 py-0.5 text-[10px] font-extrabold leading-none text-white shadow-xs whitespace-nowrap"
              aria-hidden="true"
            >
              Сейчас
            </span>
          )}
        </div>

        <span
          className={`mt-0.5 rounded-xl bg-[#FDFBF6]/95 px-2.5 py-0.5 font-display ${labelSize} font-black leading-tight text-slate-900 shadow-xs ring-1 ring-[#DEC79F]/80 whitespace-nowrap`}
        >
          {station.title}
        </span>

        {!station.isWarmup ? (
          <span
            className="inline-flex items-center gap-0.5 rounded-full bg-white/90 px-1.5 py-0.5 shadow-2xs"
            aria-label={`Звёзд: ${station.starsEarned} из 3`}
          >
            {[1, 2, 3].map((starNum) => (
              <Star
                key={starNum}
                className={`h-3 w-3 ${
                  starNum <= station.starsEarned
                    ? 'fill-amber-400 text-amber-500'
                    : 'fill-white/80 text-slate-300'
                }`}
              />
            ))}
          </span>
        ) : (
          <span className="h-3" aria-hidden="true" />
        )}
      </button>
    );
  };

  return (
    <div className="flex-1 flex flex-col gap-3" data-testid="journey-map-view">
      {companion.shouldSuggestBreak && (
        <div className="animate-card-pop rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-xs">
          <div className="font-display text-sm font-extrabold text-amber-950">
            Умка советует отдохнуть! Сегодня уже {state.minutesPracticedToday} мин занятий.
          </div>
        </div>
      )}

      {onOpenPrimerCourse && (
        <div
          className="rounded-2xl border-2 border-[#D4B47A] bg-[#FFFDF8]/95 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs"
          data-testid="map-continue-card"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-300 bg-amber-50 text-amber-800">
              {continuePrimer ? <BookOpen className="h-5 w-5" /> : <Star className="h-5 w-5" />}
            </span>
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
                Следующий шаг · {continuePrimer ? 'Букварь' : 'Приключение'}
              </div>
              <div className="font-display text-sm sm:text-base font-black text-slate-900">
                {continuePrimer
                  ? `Урок ${nextPrimerLessonNumber}: ${nextPrimerLesson?.title ?? 'Первые звуки и буквы'}`
                  : `Поляна ${nextAdventureNumber}: ${nextAdventureLevel.title}`}
              </div>
              <div className="text-xs font-semibold leading-snug text-slate-600">
                Буквы: освоено {masteryTotals.mastered} из 33 · в работе{' '}
                {masteryTotals.practiced + masteryTotals.learning} · Букварь {primerCompletedPlayable.length}/{PILOT_LESSON_COUNT}
                {adventureProgress.completedLevelNumbers.length > 0
                  ? ` · поляны ${adventureProgress.completedLevelNumbers.length}/40`
                  : ''}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="map-continue-btn"
              onClick={() => {
                if (continuePrimer) onOpenPrimerCourse();
                else onOpenAdventure?.(nextAdventureNumber);
              }}
              className="btn-toy inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 font-display text-xs sm:text-sm font-extrabold text-white border-b-2 border-sky-700 hover:bg-sky-600 cursor-pointer whitespace-nowrap"
            >
              Продолжить
            </button>
            {onOpenAdventure && (
              <button
                type="button"
                data-testid="open-adventure-btn"
                onClick={() => onOpenAdventure?.(nextAdventureNumber)}
                className="btn-toy inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 font-display text-xs sm:text-sm font-extrabold text-white border-b-2 border-emerald-700 hover:bg-emerald-600 cursor-pointer whitespace-nowrap"
              >
                Приключение
              </button>
            )}
            <button
              type="button"
              data-testid="open-primer-course-btn"
              onClick={onOpenPrimerCourse}
              className="btn-toy inline-flex min-h-10 items-center gap-1.5 rounded-xl border-2 border-amber-300 bg-amber-50 px-3.5 py-2 font-display text-xs sm:text-sm font-extrabold text-amber-900 hover:bg-amber-100 cursor-pointer whitespace-nowrap"
            >
              Букварь
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          data-testid="map-open-warmup"
          onClick={onStartWarmup}
          className="btn-toy inline-flex min-h-12 items-center gap-2.5 rounded-2xl border-2 border-b-4 border-amber-300 bg-amber-50/90 px-4 py-2.5 text-left hover:border-amber-400 cursor-pointer"
        >
          <span className="text-2xl" aria-hidden>🌞</span>
          <span>
            <span className="block font-display text-sm font-black text-slate-900">Разминка дня</span>
            <span className="block text-[11px] font-semibold text-slate-600">Быстрое задание с Умкой</span>
          </span>
        </button>
        {onOpenAlbum && (
          <button
            type="button"
            data-testid="map-open-album"
            onClick={onOpenAlbum}
            className="btn-toy inline-flex min-h-12 items-center gap-2.5 rounded-2xl border-2 border-b-4 border-sky-300 bg-sky-50/90 px-4 py-2.5 text-left hover:border-sky-400 cursor-pointer"
          >
            <span className="text-2xl" aria-hidden>📚</span>
            <span>
              <span className="block font-display text-sm font-black text-slate-900">Альбом слов</span>
              <span className="block text-[11px] font-semibold text-slate-600">Слова, которые уже читаются</span>
            </span>
          </button>
        )}
        {echoPendingCount > 0 && onOpenAdventure && (
          <button
            type="button"
            data-testid="map-open-echo"
            onClick={() => onOpenAdventure(nextAdventureNumber)}
            className="btn-toy inline-flex min-h-12 items-center gap-2.5 rounded-2xl border-2 border-b-4 border-violet-300 bg-violet-50/90 px-4 py-2.5 text-left hover:border-violet-400 cursor-pointer"
          >
            <span className="text-2xl" aria-hidden>🌿</span>
            <span>
              <span className="block font-display text-sm font-black text-slate-900">Лесное эхо</span>
              <span className="block text-[11px] font-semibold text-slate-600">
                Повторить трудные задания: {echoPendingCount}
              </span>
            </span>
          </button>
        )}
      </div>

      <details
        className="rounded-2xl border border-[#DFC99B] bg-[#FDFBF6]/90"
        data-testid="map-free-play-details"
      >
        <summary className="cursor-pointer list-none px-4 py-3 text-xs sm:text-sm font-extrabold text-slate-700 select-none">
          Свободная игра: старые уровни 0–5
          <span className="ml-2 text-[11px] font-semibold text-slate-500">
            (можно открыть и поиграть отдельно)
          </span>
        </summary>
        <div className="border-t border-[#DFC99B]/70 p-2 sm:p-3">
      <section
        aria-label="Сказочная тропинка уроков"
        className="hc-surface relative flex-1 flex flex-col justify-center overflow-hidden rounded-3xl border-2 border-[#D4B47A] bg-[#F5F9EC] px-3 py-4 sm:px-8 sm:py-5 lg:min-h-[calc(100vh-15.6rem)] shadow-[0_18px_48px_rgba(88,63,28,0.16)]"
      >
        <img
          src={theme.map?.desktop ?? fairytaleMapWorldImg}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_46%,rgba(255,252,240,0.46)_0%,rgba(255,250,235,0.16)_68%,rgba(255,250,235,0.06)_100%)]"
        />

        {themes.length > 1 && (
          <button
            type="button"
            onClick={openPicker}
            data-testid="change-theme-btn"
            aria-label="Сменить мир"
            title="Сменить мир"
            className="absolute right-3 top-3 z-30 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4B47A]/70 bg-[#FFFDF9]/95 text-amber-900 shadow-sm hover:bg-white hover:text-amber-950 cursor-pointer"
          >
            <Palette className="h-4 w-4" />
          </button>
        )}

        <div className="relative mx-auto w-full max-w-sm lg:hidden" data-testid="fairytale-path-mobile">
          <svg
            viewBox="0 0 360 440"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {/* Organic mossy + sandy fairytale footpath */}
            <path
              d="M 90 48 C 150 34 210 62 270 48 C 314 44 318 154 270 162 C 205 174 155 144 90 162 C 42 174 40 264 90 276 C 152 290 210 262 270 276 C 310 290 284 374 180 384"
              fill="none"
              stroke="#A7DC97"
              strokeWidth="36"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.55"
            />
            <path
              d="M 90 48 C 150 34 210 62 270 48 C 314 44 318 154 270 162 C 205 174 155 144 90 162 C 42 174 40 264 90 276 C 152 290 210 262 270 276 C 310 290 284 374 180 384"
              fill="none"
              stroke="#D8BC91"
              strokeWidth="26"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.92"
            />
            <path
              d="M 90 48 C 150 34 210 62 270 48 C 314 44 318 154 270 162 C 205 174 155 144 90 162 C 42 174 40 264 90 276 C 152 290 210 262 270 276 C 310 290 284 374 180 384"
              fill="none"
              stroke="#F5E3C3"
              strokeWidth="18"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.92"
            />

            {/* River stepping stones along the trail */}
            {MOBILE_STEPPING_STONES.map((stone, idx) => (
              <ellipse
                key={idx}
                cx={stone.x}
                cy={stone.y}
                rx={stone.rx}
                ry={stone.ry}
                transform={`rotate(${stone.rot} ${stone.x} ${stone.y})`}
                fill={idx % 2 === 0 ? '#FFF8EB' : '#EAD5B3'}
                stroke="#C5A980"
                strokeWidth="1.2"
                opacity="0.92"
              />
            ))}

            {/* Wildflowers, grass tufts, and a grounded fairytale mushroom */}
            <g>
              <circle cx="184" cy="24" r="4.5" fill="#FFFFFF" />
              <circle cx="184" cy="24" r="2" fill="#FACC15" />
              <circle cx="164" cy="108" r="4.5" fill="#F9A8D4" />
              <circle cx="164" cy="108" r="1.8" fill="#FEF08A" />
              <circle cx="294" cy="218" r="5" fill="#FFFFFF" />
              <circle cx="294" cy="218" r="2" fill="#FACC15" />
              <circle cx="96" cy="356" r="4.5" fill="#F9A8D4" />
              <circle cx="96" cy="356" r="1.8" fill="#FEF08A" />
              <g transform="translate(26, 120)">
                <path d="M 3 21 Q 6 14 9 21 Q 12 13 15 21 Z" fill="#65B75B" />
                <rect x="6.5" y="10" width="5" height="9" rx="2" fill="#FFFDF5" stroke="#D6B98C" strokeWidth="1.2" />
                <path d="M 1 11 C 1 2 17 2 17 11 Z" fill="#EF4444" stroke="#B91C1C" strokeWidth="1" />
                <circle cx="6.5" cy="7" r="1.3" fill="#FFFFFF" />
                <circle cx="11.5" cy="6.5" r="1.2" fill="#FFFFFF" />
              </g>
            </g>
          </svg>

          <div className="relative z-10 grid grid-cols-2 gap-x-6 gap-y-3 py-1">
            {mobileGridOrder.map(({ station, extraClass }) => (
              <div key={station.key} className={`flex justify-center ${extraClass ?? ''}`}>
                {renderStationNode(station, 'mobile')}
              </div>
            ))}
          </div>
        </div>

        <div className="relative mx-auto hidden w-full max-w-6xl lg:flex flex-1 flex-col justify-center" data-testid="fairytale-path-desktop">
          <svg
            viewBox="0 0 1000 390"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_4px_10px_rgba(92,68,36,0.12)]"
          >
            {/* Organic mossy + sandy fairytale footpath */}
            <path
              d="M 125 68 C 210 42 290 92 375 68 C 460 44 540 92 625 68 C 710 44 790 90 875 68 C 942 64 948 254 875 268 C 790 288 710 246 625 268 C 540 290 460 246 375 268"
              fill="none"
              stroke="#A7DC97"
              strokeWidth="44"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.52"
            />
            <path
              d="M 125 68 C 210 42 290 92 375 68 C 460 44 540 92 625 68 C 710 44 790 90 875 68 C 942 64 948 254 875 268 C 790 288 710 246 625 268 C 540 290 460 246 375 268"
              fill="none"
              stroke="#D8BC91"
              strokeWidth="32"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.92"
            />
            <path
              d="M 125 68 C 210 42 290 92 375 68 C 460 44 540 92 625 68 C 710 44 790 90 875 68 C 942 64 948 254 875 268 C 790 288 710 246 625 268 C 540 290 460 246 375 268"
              fill="none"
              stroke="#F5E3C3"
              strokeWidth="22"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.92"
            />

            {/* River stepping stones along the footpath */}
            {DESKTOP_STEPPING_STONES.map((stone, idx) => (
              <ellipse
                key={idx}
                cx={stone.x}
                cy={stone.y}
                rx={stone.rx}
                ry={stone.ry}
                transform={`rotate(${stone.rot} ${stone.x} ${stone.y})`}
                fill={idx % 2 === 0 ? '#FFF8EB' : '#EAD5B3'}
                stroke="#C5A980"
                strokeWidth="1.3"
                opacity="0.92"
              />
            ))}

            {/* Meadow wildflowers, grass tufts & grounded fairytale mushrooms */}
            <g>
              <circle cx="242" cy="134" r="6" fill="#FFFFFF" />
              <circle cx="242" cy="134" r="2.5" fill="#FACC15" />
              <circle cx="268" cy="142" r="5" fill="#F9A8D4" />
              <circle cx="268" cy="142" r="2" fill="#FEF08A" />

              <circle cx="722" cy="132" r="5.5" fill="#FFFFFF" />
              <circle cx="722" cy="132" r="2.3" fill="#FACC15" />
              <circle cx="754" cy="212" r="5" fill="#F9A8D4" />
              <circle cx="754" cy="212" r="2" fill="#FEF08A" />

              <circle cx="152" cy="268" r="5.5" fill="#FFFFFF" />
              <circle cx="152" cy="268" r="2.3" fill="#FACC15" />
              <circle cx="212" cy="296" r="5" fill="#F9A8D4" />
              <circle cx="212" cy="296" r="2" fill="#FEF08A" />

              <g transform="translate(632, 186)">
                <path d="M 2 24 Q 6 16 10 24 Q 14 14 18 24 Q 21 17 24 24 Z" fill="#65B75B" />
                <rect x="8.5" y="12" width="7" height="11" rx="2.5" fill="#FFFDF5" stroke="#D6B98C" strokeWidth="1.3" />
                <path d="M 1 13 C 1 1 23 1 23 13 Z" fill="#EF4444" stroke="#B91C1C" strokeWidth="1.2" />
                <circle cx="8.5" cy="8.5" r="1.7" fill="#FFFFFF" />
                <circle cx="15.5" cy="7.5" r="1.5" fill="#FFFFFF" />
              </g>

              <g transform="translate(186, 196)">
                <path d="M 2 22 Q 6 15 10 22 Q 14 14 18 22 Z" fill="#65B75B" />
                <rect x="7" y="10" width="6" height="10" rx="2.2" fill="#FFFDF5" stroke="#D6B98C" strokeWidth="1.2" />
                <path d="M 1 11 C 1 1 19 1 19 11 Z" fill="#EF4444" stroke="#B91C1C" strokeWidth="1.1" />
                <circle cx="7" cy="7" r="1.5" fill="#FFFFFF" />
                <circle cx="13" cy="6.5" r="1.3" fill="#FFFFFF" />
              </g>
            </g>
          </svg>

          <div className="relative z-10 space-y-16 xl:space-y-20 py-4">
            <div className="grid grid-cols-4 gap-6 items-start">
              {desktopTopRow.map((station) => (
                <div key={station.key} className="flex justify-center">
                  {renderStationNode(station, 'desktop')}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-4 gap-6 items-start">
              <div aria-hidden="true" />
              {desktopBottomRow.map((station) => (
                <div key={station.key} className="flex justify-center">
                  {renderStationNode(station, 'desktop')}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
        </div>
      </details>
    </div>
  );
};
