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
    <div
      className="home-landscape min-h-[100dvh] w-full max-w-lg mx-auto px-4 py-8 flex flex-col justify-center gap-4"
      data-testid="journey-map-view"
    >
      <div className="home-hero text-center space-y-1.5">
        <div className="home-avatar mx-auto h-24 w-24 overflow-hidden rounded-[2rem] border-4 border-amber-200 bg-white shadow-md">
          <img
            src={umkaPortraitImg}
            alt="Умка"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover scale-110"
          />
        </div>
        <h1 className="home-title font-display text-3xl font-black tracking-tight text-slate-900">Слогомир</h1>
      </div>

      <div className="home-actions w-full space-y-4">
      <button
        type="button"
        data-testid="home-play-btn"
        onClick={() => onOpenAdventure?.(nextAdventureNumber)}
        className="home-big-btn btn-toy flex min-h-[6.75rem] w-full items-center gap-4 rounded-[2rem] border-4 border-b-8 border-emerald-700 bg-emerald-500 px-5 py-4 text-left text-white shadow-[0_16px_34px_rgba(16,120,80,0.28)] transition-transform active:translate-y-0.5 cursor-pointer"
      >
        <span className="home-big-icon text-5xl sm:text-6xl" aria-hidden>🦊</span>
        <span className="flex-1 min-w-0">
          <span className="home-big-label block font-display text-3xl font-black leading-none">Играть</span>
          <span className="mt-1 block text-sm font-extrabold text-emerald-50/90">
            Поляна {nextAdventureNumber}
          </span>
        </span>
        <span className="text-3xl text-white/80" aria-hidden>▶</span>
      </button>

      <button
        type="button"
        data-testid="home-primer-btn"
        onClick={() => onOpenPrimerCourse?.()}
        className="home-big-btn btn-toy flex min-h-[6.75rem] w-full items-center gap-4 rounded-[2rem] border-4 border-b-8 border-sky-700 bg-sky-500 px-5 py-4 text-left text-white shadow-[0_16px_34px_rgba(2,132,199,0.25)] transition-transform active:translate-y-0.5 cursor-pointer"
      >
        <span className="home-big-icon text-5xl sm:text-6xl" aria-hidden>📖</span>
        <span className="flex-1 min-w-0">
          <span className="home-big-label block font-display text-3xl font-black leading-none">Букварь</span>
          <span className="mt-1 block text-sm font-extrabold text-sky-50/90">
            Урок {nextPrimerLessonNumber}
          </span>
        </span>
        <span className="text-3xl text-white/80" aria-hidden>▶</span>
      </button>

      <div className="home-extra-row flex items-center justify-center gap-4 pt-1">
        <button
          type="button"
          data-testid="map-open-warmup"
          aria-label="Разминка дня"
          title="Разминка дня"
          onClick={onStartWarmup}
          className="btn-toy inline-flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-b-4 border-amber-300 bg-amber-50 text-2xl shadow-sm hover:border-amber-400 cursor-pointer"
        >
          🌞
        </button>
        {onOpenAlbum && (
          <button
            type="button"
            data-testid="map-open-album"
            aria-label="Альбом слов"
            title="Альбом слов"
            onClick={onOpenAlbum}
            className="btn-toy inline-flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-b-4 border-sky-300 bg-sky-50 text-2xl shadow-sm hover:border-sky-400 cursor-pointer"
          >
            📚
          </button>
        )}
        {echoPendingCount > 0 && onOpenAdventure && (
          <button
            type="button"
            data-testid="map-open-echo"
            aria-label="Лесное эхо — повторить трудные задания"
            title="Лесное эхо"
            onClick={() => onOpenAdventure(nextAdventureNumber)}
            className="btn-toy inline-flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-b-4 border-violet-300 bg-violet-50 text-2xl shadow-sm hover:border-violet-400 cursor-pointer"
          >
            🌿
          </button>
        )}
      </div>
      </div>
    </div>
  );
};
