import { AUDITORY_TASKS, LEVELS, PHONEMES, SENTENCES, STORIES, SYLLABLES, WORDS } from './curriculum';
import {
  ADVENTURE_COURSE_VERSION,
  ADVENTURE_LEVEL_COUNT,
  ADVENTURE_MAX_ACORNS,
  getAdventureLevel,
  highestUnlockedAdventureLevel,
} from './adventure';
import { getPrimerLesson, migrateLegacyLessonNumber, PRIMER_COURSE_VERSION } from './primerCourse';
import {
  createInitialLetterMastery,
  deriveLetterMastery,
  markLetterMastery,
  markLetterPilotMastered,
  normalizeLetterMastery,
  resolvePracticeLetter,
  syncLetterEchoPending,
  type LetterAttemptSnapshot,
  type LetterMasteryEntry,
} from './letterMastery';
import {
  echoKeyFor,
  normalizeAdventureEcho,
  updateAdventureEcho,
  type AdventureEchoEntry,
  type AdventureReviewResult,
} from './adventureReview';

export type ErrorPatternId =
  | 'letter_name_trap'
  | 'r_articulation'
  | 'mirror_confusion'
  | 'syllable_pause'
  | 'meaning_skip';

export interface ItemMastery {
  id: string;
  label: string;
  level: number;
  attempts: number;
  correct: number;
  /** Mastery score 0.0 to 1.0 */
  score: number;
  avgResponseMs: number;
  lastPracticedAt: number;
  /** Timestamp for next Spaced Repetition flash */
  nextReviewAt: number;
}

export interface ErrorRecord {
  pattern: ErrorPatternId;
  label: string;
  count: number;
  advice: string;
}

export interface LearnerSettings {
  dyslexiaMode: boolean;
  highContrast: boolean;
  /** Speech, praise and phonics audio inside lessons. */
  soundEnabled: boolean;
  /** Short interface chimes on taps, correct answers and celebrations. */
  uiSoundsEnabled: boolean;
  /** Background music on the map and in the album. Off until a parent opts in. */
  musicEnabled: boolean;
  /** 0..1 gain applied to the background music bus. */
  musicVolume: number;
  dailyLimitMinutes: number;
  localVoiceConsent: boolean;
  quietAnimations: boolean;
  showHints: boolean;
  autoPlayLessonIntro: boolean;
  /** Empty means "not chosen yet"; the UI resolves it to the default forest theme. */
  themeId: string;
}

export const DEFAULT_MUSIC_VOLUME = 0.4;

const DEFAULT_SETTINGS: LearnerSettings = {
  dyslexiaMode: false,
  highContrast: false,
  soundEnabled: true,
  uiSoundsEnabled: true,
  musicEnabled: false,
  musicVolume: DEFAULT_MUSIC_VOLUME,
  dailyLimitMinutes: 15,
  localVoiceConsent: false,
  quietAnimations: false,
  showHints: true,
  autoPlayLessonIntro: true,
  themeId: '',
};

export interface LetterPilotProgress {
  letterIndex: number;
  stage: 1 | 2 | 3;
  trials: number;
  completedStages: number[];
  masteredLetters: string[];
}

const DEFAULT_LETTER_PILOT: LetterPilotProgress = {
  letterIndex: 0,
  stage: 1,
  trials: 0,
  completedStages: [],
  masteredLetters: [],
};

export interface DailyActivityEntry {
  attempts: number;
  correct: number;
}

export interface DailyExercisePoint {
  dateKey: string;
  shortDate: string;
  weekday: string;
  total: number;
  correct: number;
  needsPractice: number;
}

export const LEVEL_COMPLETION_XP = 50;
export const STEP_XP = 5;

export interface PrimerCourseProgress {
  courseVersion: number;
  currentLessonNumber: number;
  completedLessonNumbers: number[];
  currentStepIndex: number;
}

const DEFAULT_PRIMER_COURSE: PrimerCourseProgress = {
  courseVersion: PRIMER_COURSE_VERSION,
  currentLessonNumber: 1,
  completedLessonNumbers: [],
  currentStepIndex: 0,
};

export const PRIMER_LESSON_COMPLETION_XP = 15;

export interface AdventureProgress {
  courseVersion: number;
  /** Пройденные поляны «Тропы Умки» (1–8). */
  completedLevelNumbers: number[];
  /** Лучшее число звёзд за поляну (1–3). */
  starsByLevel: Record<number, number>;
  /** Лучшее число собранных жёлудей за поляну. */
  acornsByLevel: Record<number, number>;
  /** Следующая поляна, открытая для игры. */
  currentLevelNumber: number;
  tutorialSeen: boolean;
  /** Карта «лесного эха»: задания, к которым нужно вернуться после ошибок. */
  echo: Record<string, AdventureEchoEntry>;
}

export const ADVENTURE_LEVEL_COMPLETION_XP = 15;

export function createInitialAdventureProgress(): AdventureProgress {
  return {
    courseVersion: ADVENTURE_COURSE_VERSION,
    completedLevelNumbers: [],
    starsByLevel: {},
    acornsByLevel: {},
    currentLevelNumber: 1,
    tutorialSeen: false,
    echo: {},
  };
}

export interface LearnerState {
  childName: string;
  currentLevel: number;
  experience: number;
  completedLevelIds: number[];
  items: Record<string, ItemMastery>;
  unlockedWords: string[];
  completedStoryIds: string[];
  errors: Record<ErrorPatternId, number>;
  dailyActivity: Record<string, DailyActivityEntry>;
  minutesPracticedToday: number;
  lastPracticeDate: string;
  totalSessionsCompleted: number;
  firstWordReadAt: number | null;
  startedAt: number;
  settings: LearnerSettings;
  letterPilot: LetterPilotProgress;
  primerCourse: PrimerCourseProgress;
  adventure: AdventureProgress;
  /** Единая карта освоения 33 букв для Карты, Букваря и Приключения. */
  letterMastery: Record<string, LetterMasteryEntry>;
}

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function getTodayDateKey(now = Date.now()): string {
  const d = new Date(now);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function buildAllDefaultItems(): Record<string, ItemMastery> {
  const items: Record<string, ItemMastery> = {};

  for (const aud of AUDITORY_TASKS) {
    items[aud.id] = {
      id: aud.id,
      label: aud.word,
      level: 0,
      attempts: 0,
      correct: 0,
      score: 0,
      avgResponseMs: 0,
      lastPracticedAt: 0,
      nextReviewAt: 0,
    };
  }

  for (const ph of PHONEMES) {
    items[ph.id] = {
      id: ph.id,
      label: ph.letter,
      level: 1,
      attempts: 0,
      correct: 0,
      score: 0,
      avgResponseMs: 0,
      lastPracticedAt: 0,
      nextReviewAt: 0,
    };
  }

  for (const syl of SYLLABLES) {
    items[syl.id] = {
      id: syl.id,
      label: syl.syllable,
      level: 2,
      attempts: 0,
      correct: 0,
      score: 0,
      avgResponseMs: 0,
      lastPracticedAt: 0,
      nextReviewAt: 0,
    };
  }

  for (const w of WORDS) {
    items[w.id] = {
      id: w.id,
      label: w.word,
      level: 3,
      attempts: 0,
      correct: 0,
      score: 0,
      avgResponseMs: 0,
      lastPracticedAt: 0,
      nextReviewAt: 0,
    };
  }

  for (const sent of SENTENCES) {
    items[sent.id] = {
      id: sent.id,
      label: sent.text,
      level: 4,
      attempts: 0,
      correct: 0,
      score: 0,
      avgResponseMs: 0,
      lastPracticedAt: 0,
      nextReviewAt: 0,
    };
  }

  for (const st of STORIES) {
    items[st.id] = {
      id: st.id,
      label: st.title,
      level: 5,
      attempts: 0,
      correct: 0,
      score: 0,
      avgResponseMs: 0,
      lastPracticedAt: 0,
      nextReviewAt: 0,
    };
  }

  return items;
}

function buildFallbackDailyActivityFromItems(
  items: Record<string, ItemMastery>
): Record<string, DailyActivityEntry> {
  const activity: Record<string, DailyActivityEntry> = {};
  for (const item of Object.values(items)) {
    if (item.attempts > 0 && item.lastPracticedAt > 0) {
      const key = getTodayDateKey(item.lastPracticedAt);
      const prev = activity[key] ?? { attempts: 0, correct: 0 };
      activity[key] = {
        attempts: prev.attempts + item.attempts,
        correct: prev.correct + item.correct,
      };
    }
  }
  return activity;
}

export function createInitialLearnerState(now = Date.now()): LearnerState {
  return {
    childName: 'Малыш',
    currentLevel: 0,
    experience: 0,
    completedLevelIds: [],
    items: buildAllDefaultItems(),
    unlockedWords: [],
    completedStoryIds: [],
    errors: {
      letter_name_trap: 0,
      r_articulation: 0,
      mirror_confusion: 0,
      syllable_pause: 0,
      meaning_skip: 0,
    },
    dailyActivity: {},
    minutesPracticedToday: 0,
    lastPracticeDate: getTodayDateKey(now),
    totalSessionsCompleted: 0,
    firstWordReadAt: null,
    startedAt: now - 3 * ONE_DAY_MS,
    settings: { ...DEFAULT_SETTINGS },
    letterPilot: {
      ...DEFAULT_LETTER_PILOT,
      completedStages: [],
      masteredLetters: [],
    },
    primerCourse: {
      ...DEFAULT_PRIMER_COURSE,
      completedLessonNumbers: [],
    },
    adventure: createInitialAdventureProgress(),
    letterMastery: createInitialLetterMastery(now),
  };
}

/**
 * Безопасно нормализует прогресс «Приключения». Старые сохранения без поля
 * `adventure` получают пустую первую поляну, прогресс остальных режимов не трогаем.
 */
export function normalizeAdventureProgress(
  raw: Partial<AdventureProgress> | null | undefined
): AdventureProgress {
  const source = raw && typeof raw === 'object' ? raw : {};
  const rawVersion =
    typeof source.courseVersion === 'number' && source.courseVersion >= 1
      ? source.courseVersion
      : 1;
  const rawCompleted = Array.isArray(source.completedLevelNumbers)
    ? Array.from(
        new Set(
          source.completedLevelNumbers.filter(
            (n): n is number =>
              typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= ADVENTURE_LEVEL_COUNT
          )
        )
      ).sort((a, b) => a - b)
    : [];
  const rawStars = source.starsByLevel && typeof source.starsByLevel === 'object' ? source.starsByLevel : {};
  const rawAcorns = source.acornsByLevel && typeof source.acornsByLevel === 'object' ? source.acornsByLevel : {};
  const starsByLevel: Record<number, number> = {};
  const acornsByLevel: Record<number, number> = {};
  let completed = rawCompleted;

  if (rawVersion < ADVENTURE_COURSE_VERSION) {
    const mappedStars = new Map<number, number>();
    const mappedAcorns = new Map<number, number>();
    const mappedCompleted = new Set<number>();
    for (const oldLevel of rawCompleted) {
      const newLevel = migrateLegacyLessonNumber(oldLevel);
      mappedCompleted.add(newLevel);
      const rawStar = Number((rawStars as Record<string, unknown>)[String(oldLevel)]);
      if (Number.isFinite(rawStar)) {
        mappedStars.set(
          newLevel,
          Math.max(mappedStars.get(newLevel) ?? 0, Math.min(3, Math.max(1, Math.round(rawStar))))
        );
      }
      const rawAcorn = Number((rawAcorns as Record<string, unknown>)[String(oldLevel)]);
      if (Number.isFinite(rawAcorn)) {
        mappedAcorns.set(
          newLevel,
          Math.max(
            mappedAcorns.get(newLevel) ?? 0,
            Math.min(ADVENTURE_MAX_ACORNS, Math.max(0, Math.round(rawAcorn)))
          )
        );
      }
    }
    // Оставляем только непрерывный прогресс с первой поляны, чтобы не открыть
    // поляны вразнобой после перестановки букв.
    const contiguous: number[] = [];
    for (let level = 1; level <= ADVENTURE_LEVEL_COUNT; level++) {
      if (mappedCompleted.has(level)) contiguous.push(level);
      else break;
    }
    completed = contiguous;
    for (const levelNumber of completed) {
      starsByLevel[levelNumber] = mappedStars.get(levelNumber) ?? 1;
      acornsByLevel[levelNumber] = mappedAcorns.get(levelNumber) ?? 0;
    }
  } else {
    for (const levelNumber of completed) {
      const rawStar = Number((rawStars as Record<string, unknown>)[String(levelNumber)]);
      starsByLevel[levelNumber] = Number.isFinite(rawStar)
        ? Math.min(3, Math.max(1, Math.round(rawStar)))
        : 1;
      const rawAcorn = Number((rawAcorns as Record<string, unknown>)[String(levelNumber)]);
      acornsByLevel[levelNumber] = Number.isFinite(rawAcorn)
        ? Math.min(ADVENTURE_MAX_ACORNS, Math.max(0, Math.round(rawAcorn)))
        : 0;
    }
  }
  return {
    courseVersion: ADVENTURE_COURSE_VERSION,
    completedLevelNumbers: completed,
    starsByLevel,
    acornsByLevel,
    currentLevelNumber: highestUnlockedAdventureLevel(completed),
    tutorialSeen: source.tutorialSeen === true,
    echo: normalizeAdventureEcho((source as Partial<AdventureProgress>).echo),
  };
}

export interface AdventureTotals {
  completed: number;
  totalLevels: number;
  stars: number;
  maxStars: number;
}

export function getAdventureTotals(progress: Partial<AdventureProgress> | null | undefined): AdventureTotals {
  const normalized = normalizeAdventureProgress(progress);
  const stars = normalized.completedLevelNumbers.reduce(
    (sum, levelNumber) => sum + (normalized.starsByLevel[levelNumber] ?? 1),
    0
  );
  return {
    completed: normalized.completedLevelNumbers.length,
    totalLevels: ADVENTURE_LEVEL_COUNT,
    stars,
    maxStars: ADVENTURE_LEVEL_COUNT * 3,
  };
}

/**
 * Идемпотентно завершает поляну «Приключения»: сохраняет лучшие звёзды и жёлуди,
 * открывает следующую поляну и один раз начисляет огоньки опыта.
 */
export function completeAdventureLevel(
  state: LearnerState,
  levelNumber: number,
  result: { stars: number; acorns: number; review?: AdventureReviewResult },
  bonusXp = ADVENTURE_LEVEL_COMPLETION_XP,
  now = Date.now()
): LearnerState {
  if (!Number.isInteger(levelNumber) || levelNumber < 1 || levelNumber > ADVENTURE_LEVEL_COUNT) {
    return state;
  }
  const prev = normalizeAdventureProgress(state.adventure);
  const alreadyCompleted = prev.completedLevelNumbers.includes(levelNumber);
  const stars = Math.min(3, Math.max(1, Math.round(Number.isFinite(result.stars) ? result.stars : 1)));
  const acorns = Math.min(ADVENTURE_MAX_ACORNS, Math.max(0, Math.round(Number.isFinite(result.acorns) ? result.acorns : 0)));
  const completedLevelNumbers = alreadyCompleted
    ? prev.completedLevelNumbers
    : [...prev.completedLevelNumbers, levelNumber].sort((a, b) => a - b);
  const safeBonus = !alreadyCompleted && Number.isFinite(bonusXp) && bonusXp > 0 ? Math.floor(bonusXp) : 0;
  const nextEcho = updateAdventureEcho(prev.echo, levelNumber, result.review);
  let nextLetterMastery = state.letterMastery ?? createInitialLetterMastery(now);
  const targetLetter = getPrimerLesson(levelNumber)?.targetLetter;
  if (targetLetter) {
    nextLetterMastery = markLetterMastery(nextLetterMastery, targetLetter, {
      exposureDelta: 1,
      adventureLevelCompleted: true,
      adventureBestStars: stars,
      now,
    });
  }
  nextLetterMastery = syncLetterEchoPending(
    nextLetterMastery,
    Object.values(nextEcho),
    now
  );
  return {
    ...state,
    letterMastery: nextLetterMastery,
    experience: (Number.isFinite(state.experience) ? Math.max(0, state.experience) : 0) + safeBonus,
    totalSessionsCompleted: state.totalSessionsCompleted + (alreadyCompleted ? 0 : 1),
    lastPracticeDate: getTodayDateKey(now),
    adventure: {
      courseVersion: ADVENTURE_COURSE_VERSION,
      completedLevelNumbers,
      starsByLevel: {
        ...prev.starsByLevel,
        [levelNumber]: Math.max(prev.starsByLevel[levelNumber] ?? 0, stars),
      },
      acornsByLevel: {
        ...prev.acornsByLevel,
        [levelNumber]: Math.max(prev.acornsByLevel[levelNumber] ?? 0, acorns),
      },
      currentLevelNumber: highestUnlockedAdventureLevel(completedLevelNumbers),
      tutorialSeen: prev.tutorialSeen,
      echo: nextEcho,
    },
  };
}

/**
 * Normalizes persisted state across calendar days and backfills newly added curriculum items
 * and daily activity history without resetting existing mastery.
 */
export function normalizeLearnerStateForToday(state: LearnerState, now = Date.now()): LearnerState {
  const todayKey = getTodayDateKey(now);
  const defaults = buildAllDefaultItems();
  const mergedItems: Record<string, ItemMastery> = { ...defaults, ...state.items };
  const dailyActivity =
    state.dailyActivity && typeof state.dailyActivity === 'object'
      ? state.dailyActivity
      : buildFallbackDailyActivityFromItems(mergedItems);

  const pilot = state.letterPilot;
  const rawPrimer = (state as Partial<LearnerState>).primerCourse;
  const normalizedAdventure = normalizeAdventureProgress(
    (state as Partial<LearnerState>).adventure
  );
  const rawSettings = (state.settings ?? {}) as Partial<LearnerSettings>;
  const mergedSettings = { ...DEFAULT_SETTINGS, ...rawSettings };
  const normalizedUiSoundsEnabled =
    typeof rawSettings.uiSoundsEnabled === 'boolean'
      ? rawSettings.uiSoundsEnabled
      : rawSettings.soundEnabled !== false;
  const rawMusicVolume = Number(mergedSettings.musicVolume);
  const normalizedMusicVolume = Number.isFinite(rawMusicVolume)
    ? Math.min(1, Math.max(0, rawMusicVolume))
    : DEFAULT_MUSIC_VOLUME;
  const rawPrimerVersion =
    typeof rawPrimer?.courseVersion === 'number' && rawPrimer.courseVersion >= 1
      ? rawPrimer.courseVersion
      : 1;
  const rawCompletedLessonNumbers = Array.isArray(rawPrimer?.completedLessonNumbers)
    ? Array.from(
        new Set(
          rawPrimer.completedLessonNumbers.filter(
            (n) => Number.isInteger(n) && n >= 1 && n <= 40
          )
        )
      ).sort((a, b) => a - b)
    : [];
  let completedLessonNumbers = rawCompletedLessonNumbers;
  let currentLessonNumber =
    typeof rawPrimer?.currentLessonNumber === 'number' &&
    Number.isInteger(rawPrimer.currentLessonNumber) &&
    rawPrimer.currentLessonNumber >= 1 &&
    rawPrimer.currentLessonNumber <= 40
      ? rawPrimer.currentLessonNumber
      : 1;
  let currentStepIndex =
    typeof rawPrimer?.currentStepIndex === 'number' &&
    Number.isInteger(rawPrimer.currentStepIndex) &&
    rawPrimer.currentStepIndex >= 0
      ? rawPrimer.currentStepIndex
      : 0;
  if (rawPrimerVersion < PRIMER_COURSE_VERSION) {
    const mapped = new Set(
      rawPrimerVersion < 2
        ? rawCompletedLessonNumbers.map(migrateLegacyLessonNumber)
        : rawCompletedLessonNumbers
    );
    // В версии 3 старый подготовительный урок 1 стал первым уроком буквы А.
    // Если ребёнок прошёл только подготовку, открываем ему новый урок А заново;
    // если уже прошёл старый урок «А» (номер 2), новые уроки 1–2 не тормозят прогресс.
    if (rawPrimerVersion === 2 && mapped.has(1) && !mapped.has(2)) {
      mapped.delete(1);
    }
    const contiguous: number[] = [];
    for (let lesson = 1; lesson <= 40; lesson++) {
      if (mapped.has(lesson)) contiguous.push(lesson);
      else break;
    }
    completedLessonNumbers = contiguous;
    currentLessonNumber = Math.min(40, contiguous.length + 1);
    currentStepIndex = 0;
  }

  const normalizedBase = {
    ...state,
    items: mergedItems,
    dailyActivity,
    settings: {
      ...mergedSettings,
      uiSoundsEnabled: normalizedUiSoundsEnabled,
      musicEnabled: mergedSettings.musicEnabled === true,
      musicVolume: normalizedMusicVolume,
      themeId: typeof mergedSettings.themeId === 'string' ? mergedSettings.themeId.trim() : '',
    },
    letterPilot: {
      ...DEFAULT_LETTER_PILOT,
      ...(pilot && typeof pilot === 'object' ? pilot : {}),
      completedStages: Array.isArray(pilot?.completedStages)
        ? pilot.completedStages.filter((stage) => [1, 2, 3].includes(stage))
        : [],
      masteredLetters: Array.isArray(pilot?.masteredLetters) ? pilot.masteredLetters : [],
    },
    primerCourse: {
      courseVersion: PRIMER_COURSE_VERSION,
      currentLessonNumber,
      completedLessonNumbers,
      currentStepIndex,
    },
    adventure: normalizedAdventure,
  };
  const storedCompletedLevels = Array.isArray(state.completedLevelIds)
    ? Array.from(
        new Set(
          state.completedLevelIds.filter(
            (levelId) => Number.isInteger(levelId) && LEVELS.some((level) => level.id === levelId)
          )
        )
      )
    : LEVELS.filter((level) => isCurriculumLevelComplete(normalizedBase, level.id)).map(
        (level) => level.id
      );
  const earnedExperience = storedCompletedLevels.length * LEVEL_COMPLETION_XP;
  const storedExperience = Number.isFinite(state.experience) ? Math.max(0, state.experience) : 0;

  const isSameDay = state.lastPracticeDate === todayKey;
  const letterAttempts: Record<string, LetterAttemptSnapshot> = {};
  for (const unit of PHONEMES) {
    const item = mergedItems[unit.id];
    if (item && item.attempts > 0) {
      letterAttempts[unit.letter] = {
        attempts: item.attempts,
        lastPracticedAt: item.lastPracticedAt,
      };
    }
  }
  const derivedMastery = deriveLetterMastery({
    completedPrimerLessons: completedLessonNumbers,
    completedAdventureLevels: normalizedAdventure.completedLevelNumbers,
    adventureStarsByLevel: normalizedAdventure.starsByLevel,
    masteredPilotLetters: normalizedBase.letterPilot.masteredLetters,
    echoSourceLevels: Object.values(normalizedAdventure.echo).map((entry) => entry.sourceLevelNumber),
    letterAttempts,
    now,
  });
  const normalizedLetterMastery = normalizeLetterMastery(
    (state as Partial<LearnerState>).letterMastery,
    derivedMastery
  );
  return {
    ...normalizedBase,
    letterMastery: normalizedLetterMastery,
    experience: Math.max(storedExperience, earnedExperience),
    completedLevelIds: storedCompletedLevels,
    lastPracticeDate: todayKey,
    minutesPracticedToday: isSameDay ? state.minutesPracticedToday : 0,
  };
}

/**
 * Deterministic demo progress seed so parents and first-time visitors see meaningful
 * SRS mastery analytics while still keeping interactive growth live.
 */
export function createSeededLearnerState(now = Date.now()): LearnerState {
  const state = createInitialLearnerState(now);
  // Seeded demo data keeps the familiar test profile name.
  state.childName = 'Миша';
  const boost = (
    id: string,
    attempts: number,
    correct: number,
    score: number,
    avgMs: number,
    daysAhead: number,
    daysAgoPracticed = 0
  ) => {
    if (!state.items[id]) return;
    const anchor = new Date(now);
    anchor.setHours(12, 0, 0, 0);
    const practicedAt = anchor.getTime() - daysAgoPracticed * ONE_DAY_MS;
    state.items[id] = {
      ...state.items[id],
      attempts,
      correct,
      score,
      avgResponseMs: avgMs,
      lastPracticedAt: practicedAt,
      nextReviewAt: now + daysAhead * ONE_DAY_MS,
    };
  };

  boost('aud_1', 3, 3, 0.92, 1800, 3, 6);
  boost('aud_2', 3, 3, 0.9, 1700, 3, 6);
  boost('aud_3', 2, 2, 0.85, 2000, 2, 5);

  boost('ph_a', 6, 6, 0.95, 820, 4, 5);
  boost('ph_o', 5, 5, 0.92, 910, 3, 4);
  boost('ph_u', 4, 4, 0.88, 1050, 2, 4);
  boost('ph_m', 6, 6, 0.94, 890, 4, 3);
  boost('ph_n', 4, 3, 0.78, 1280, 1, 3);
  boost('ph_l', 5, 4, 0.82, 1190, 2, 2);
  boost('ph_r', 4, 2, 0.45, 2100, 0, 0);

  boost('syl_ma', 5, 5, 0.92, 1100, 3, 2);
  boost('syl_mo', 4, 4, 0.86, 1250, 2, 1);
  boost('syl_lu', 3, 3, 0.84, 1300, 2, 1);
  boost('syl_ra', 4, 2, 0.42, 2400, 0, 0);

  boost('w_mama', 3, 3, 0.95, 1600, 3, 1);
  boost('w_mylo', 2, 2, 0.85, 1950, 2, 0);

  state.dailyActivity = buildFallbackDailyActivityFromItems(state.items);
  state.currentLevel = 2;
  state.experience = 2 * LEVEL_COMPLETION_XP;
  state.completedLevelIds = [0, 1];
  state.unlockedWords = ['МАМА', 'МЫЛО'];
  state.errors.r_articulation = 3;
  state.errors.syllable_pause = 2;
  state.firstWordReadAt = now - ONE_DAY_MS;
  state.minutesPracticedToday = 6;
  state.totalSessionsCompleted = 5;

  const letterAttempts: Record<string, LetterAttemptSnapshot> = {};
  for (const unit of PHONEMES) {
    const item = state.items[unit.id];
    if (item && item.attempts > 0) {
      letterAttempts[unit.letter] = {
        attempts: item.attempts,
        lastPracticedAt: item.lastPracticedAt,
      };
    }
  }
  state.letterMastery = deriveLetterMastery({
    completedPrimerLessons: state.primerCourse.completedLessonNumbers,
    completedAdventureLevels: state.adventure.completedLevelNumbers,
    adventureStarsByLevel: state.adventure.starsByLevel,
    masteredPilotLetters: state.letterPilot.masteredLetters,
    echoSourceLevels: Object.values(state.adventure.echo).map((entry) => entry.sourceLevelNumber),
    letterAttempts,
    now,
  });

  return state;
}

/**
 * Updates item mastery using a gentle, non-punitive exponential moving average
 * and schedules next Spaced Repetition review interval.
 */
export function recordPracticeAttempt(
  state: LearnerState,
  params: {
    itemId: string;
    label: string;
    level: number;
    isCorrect: boolean;
    responseMs: number;
    errorPattern?: ErrorPatternId;
    unlockedWord?: string;
    now?: number;
  }
): LearnerState {
  const now = params.now ?? Date.now();
  const prev = state.items[params.itemId] ?? {
    id: params.itemId,
    label: params.label,
    level: params.level,
    attempts: 0,
    correct: 0,
    score: 0,
    avgResponseMs: params.responseMs,
    lastPracticedAt: 0,
    nextReviewAt: 0,
  };

  const attempts = prev.attempts + 1;
  const correct = prev.correct + (params.isCorrect ? 1 : 0);
  // Gentle weight: never sharply drops mastery on a single slip
  const delta = params.isCorrect ? 0.28 : -0.08;
  const nextScore = Math.max(0.1, Math.min(1, prev.score === 0 && params.isCorrect ? 0.65 : prev.score + delta));

  // SRS interval: 1 day -> 3 days -> 7 days on mastery, or immediate (0) on miss
  let daysInterval = 0;
  if (params.isCorrect) {
    if (nextScore >= 0.9) daysInterval = 7;
    else if (nextScore >= 0.75) daysInterval = 3;
    else daysInterval = 1;
  }

  const avgResponseMs =
    prev.attempts === 0
      ? params.responseMs
      : Math.round((prev.avgResponseMs * prev.attempts + params.responseMs) / attempts);

  const nextItems: Record<string, ItemMastery> = {
    ...state.items,
    [params.itemId]: {
      ...prev,
      attempts,
      correct,
      score: Number(nextScore.toFixed(2)),
      avgResponseMs,
      lastPracticedAt: now,
      nextReviewAt: now + daysInterval * ONE_DAY_MS,
    },
  };

  const nextErrors = { ...state.errors };
  if (!params.isCorrect && params.errorPattern) {
    nextErrors[params.errorPattern] = (nextErrors[params.errorPattern] ?? 0) + 1;
  }

  let unlockedWords = state.unlockedWords;
  let firstWordReadAt = state.firstWordReadAt;
  if (params.isCorrect && params.unlockedWord && !unlockedWords.includes(params.unlockedWord)) {
    unlockedWords = [...unlockedWords, params.unlockedWord];
    if (!firstWordReadAt) {
      firstWordReadAt = now;
    }
  }

  const dateKey = getTodayDateKey(now);
  const prevDaily = state.dailyActivity ?? {};
  const existingDay = prevDaily[dateKey] ?? { attempts: 0, correct: 0 };
  const nextDailyActivity: Record<string, DailyActivityEntry> = {
    ...prevDaily,
    [dateKey]: {
      attempts: existingDay.attempts + 1,
      correct: existingDay.correct + (params.isCorrect ? 1 : 0),
    },
  };

  let nextLetterMastery = state.letterMastery ?? createInitialLetterMastery(now);
  let nextAdventure = normalizeAdventureProgress(state.adventure);
  const registerEcho = (lessonNumber: number, gateId: string) => {
    const key = echoKeyFor(lessonNumber, gateId);
    const existing = nextAdventure.echo[key];
    const dueLevelNumber = Math.min(44, nextAdventure.currentLevelNumber + 2);
    nextAdventure = {
      ...nextAdventure,
      echo: {
        ...nextAdventure.echo,
        [key]: {
          key,
          sourceLevelNumber: lessonNumber,
          sourceGateId: gateId,
          dueLevelNumber,
          streak: 0,
          attempts: existing?.attempts ?? 0,
        },
      },
    };
    nextLetterMastery = syncLetterEchoPending(
      nextLetterMastery,
      Object.values(nextAdventure.echo),
      now
    );
  };

  const practicedLetter = resolvePracticeLetter(params.itemId, params.label);
  const primerItemMatch = params.itemId.match(/^primer_l(\d+)_(.*)$/);
  if (practicedLetter) {
    nextLetterMastery = markLetterMastery(nextLetterMastery, practicedLetter, {
      exposureDelta: 1,
      now,
    });
    if (!params.isCorrect) {
      let lessonNumber: number | null = null;
      for (let n = 2; n <= 40; n++) {
        if (getPrimerLesson(n)?.targetLetter === practicedLetter) {
          lessonNumber = n;
          break;
        }
      }
      const sourceLevel = lessonNumber ? getAdventureLevel(lessonNumber) : null;
      const sourceGate =
        sourceLevel?.gates.find((gate) => gate.topic === 'letter') ??
        sourceLevel?.gates.find((gate) => gate.id === 'gate_sound');
      if (lessonNumber && sourceGate && sourceGate.kind !== 'merge') {
        registerEcho(lessonNumber, sourceGate.id);
      }
    }
  } else if (primerItemMatch) {
    const lessonNumber = Number(primerItemMatch[1]);
    const subKey = primerItemMatch[2] ?? '';
    const targetLetter = getPrimerLesson(lessonNumber)?.targetLetter;
    if (targetLetter) {
      nextLetterMastery = markLetterMastery(nextLetterMastery, targetLetter, {
        exposureDelta: 1,
        now,
      });
    }
    if (!params.isCorrect) {
      const sourceLevel = getAdventureLevel(lessonNumber);
      const optionGates = sourceLevel?.gates.filter((gate) => gate.kind !== 'merge') ?? [];
      const preferred = subKey.startsWith('warmup')
        ? optionGates.find((gate) => gate.topic === 'sound')
        : optionGates.find((gate) => gate.id === 'gate_final');
      const sourceGate =
        preferred ??
        optionGates.find((gate) => gate.topic === 'review') ??
        optionGates[0];
      if (sourceGate) registerEcho(lessonNumber, sourceGate.id);
    }
  }

  return {
    ...state,
    items: nextItems,
    errors: nextErrors,
    dailyActivity: nextDailyActivity,
    unlockedWords,
    firstWordReadAt,
    adventure: nextAdventure,
    letterMastery: nextLetterMastery,
  };
}

function getCurriculumItemIds(levelId: number): string[] {
  switch (levelId) {
    case 0:
      return AUDITORY_TASKS.map((item) => item.id);
    case 1:
      return PHONEMES.map((item) => item.id);
    case 2:
      return SYLLABLES.map((item) => item.id);
    case 3:
      return WORDS.map((item) => item.id);
    case 4:
      return SENTENCES.map((item) => item.id);
    default:
      return [];
  }
}

/** Checks actual curriculum coverage instead of relying on a final-position callback or mastery average. */
export function isCurriculumLevelComplete(state: LearnerState, levelId: number): boolean {
  if (levelId === 5) {
    return (
      STORIES.length > 0 &&
      STORIES.every(
        (story) =>
          state.completedStoryIds.includes(story.id) || (state.items[story.id]?.correct ?? 0) > 0
      )
    );
  }

  const itemIds = getCurriculumItemIds(levelId);
  return itemIds.length > 0 && itemIds.every((id) => (state.items[id]?.correct ?? 0) > 0);
}

/** Awards experience once for each fully completed curriculum level. */
export function completeLearnerLevel(state: LearnerState, levelId: number): LearnerState {
  if (
    state.completedLevelIds.includes(levelId) ||
    !isCurriculumLevelComplete(state, levelId)
  ) {
    return state;
  }

  return {
    ...state,
    experience: state.experience + LEVEL_COMPLETION_XP,
    completedLevelIds: [...state.completedLevelIds, levelId].sort((a, b) => a - b),
  };
}

/**
 * Remembers the step the child stopped on inside the current primer lesson so
 * the lesson can resume where it left off. Replays of other lessons do not move
 * the resume pointer.
 */
export function updatePrimerStep(
  state: LearnerState,
  lessonNumber: number,
  stepIndex: number
): LearnerState {
  if (!Number.isInteger(lessonNumber) || lessonNumber < 1 || lessonNumber > 40) {
    return state;
  }
  if (!Number.isInteger(stepIndex) || stepIndex < 0 || stepIndex > 6) {
    return state;
  }
  const prevPrimer = state.primerCourse ?? DEFAULT_PRIMER_COURSE;
  if (prevPrimer.currentLessonNumber !== lessonNumber) return state;
  if (prevPrimer.currentStepIndex === stepIndex) return state;
  return {
    ...state,
    primerCourse: {
      ...prevPrimer,
      currentStepIndex: stepIndex,
    },
  };
}

/**
 * Marks a primer lesson complete idempotently, advances the current lesson pointer
 * up to lesson 40, and awards firefly XP once per completed lesson.
 */
export function completePrimerLesson(
  state: LearnerState,
  lessonNumber: number,
  bonusXp = PRIMER_LESSON_COMPLETION_XP,
  now = Date.now()
): LearnerState {
  if (!Number.isInteger(lessonNumber) || lessonNumber < 1 || lessonNumber > 40) {
    return state;
  }
  const prevPrimer = state.primerCourse ?? DEFAULT_PRIMER_COURSE;
  const alreadyCompleted = prevPrimer.completedLessonNumbers.includes(lessonNumber);
  const nextCompleted = alreadyCompleted
    ? prevPrimer.completedLessonNumbers
    : [...prevPrimer.completedLessonNumbers, lessonNumber].sort((a, b) => a - b);

  const nextLessonNumber = Math.min(40, Math.max(prevPrimer.currentLessonNumber, lessonNumber + 1));
  const safeBonus = !alreadyCompleted && Number.isFinite(bonusXp) && bonusXp > 0 ? Math.floor(bonusXp) : 0;

  const targetLetter = getPrimerLesson(lessonNumber)?.targetLetter;
  const nextLetterMastery = targetLetter
    ? markLetterMastery(state.letterMastery ?? createInitialLetterMastery(now), targetLetter, {
        exposureDelta: 1,
        primerLessonCompleted: true,
        now,
      })
    : state.letterMastery ?? createInitialLetterMastery(now);
  return {
    ...state,
    experience: (Number.isFinite(state.experience) ? Math.max(0, state.experience) : 0) + safeBonus,
    totalSessionsCompleted: state.totalSessionsCompleted + (alreadyCompleted ? 0 : 1),
    lastPracticeDate: getTodayDateKey(now),
    primerCourse: {
      ...prevPrimer,
      currentLessonNumber: nextLessonNumber,
      completedLessonNumbers: nextCompleted,
      currentStepIndex: 0,
    },
    letterMastery: nextLetterMastery,
  };
}

/**
 * Evaluates ASR confidence with strict non-punitive children's rule:
 * Low confidence must NEVER penalize the child; prompt gentle retry or parent confirmation.
 */
export function evaluateAsrAttempt(
  expectedText: string,
  transcript: string,
  confidence: number
): { status: 'accepted' | 'low_confidence' | 'retry_gentle'; feedback: string } {
  const cleanExpected = expectedText.toLowerCase().replace(/[^а-яё\s]/gi, '').trim();
  const cleanTranscript = transcript.toLowerCase().replace(/[^а-яё\s]/gi, '').trim();

  if (!cleanTranscript || confidence < 0.55) {
    return {
      status: 'low_confidence',
      feedback: 'Было тихо или неразборчиво. Давай послушаем ещё раз или попросим взрослого подтвердить.',
    };
  }

  const expectedWords = cleanExpected.split(/\s+/).filter(Boolean);
  const matched = expectedWords.filter((w) => cleanTranscript.includes(w));
  const overlapRatio = expectedWords.length > 0 ? matched.length / expectedWords.length : 0;

  if (overlapRatio >= 0.65) {
    return {
      status: 'accepted',
      feedback: 'Отлично прочитано! Смысл и звучание точные.',
    };
  }

  return {
    status: 'retry_gentle',
    feedback: 'Почти получилось! Давай прочитаем по слогам вместе без спешки.',
  };
}

/**
 * Returns daily completed exercise counts for the past `days` calendar days (ending today),
 * reading from `state.dailyActivity` with automatic fallback to `state.items` timestamps.
 */
export function getDailyExerciseSeries(
  state: LearnerState,
  days = 7,
  now = Date.now()
): DailyExercisePoint[] {
  const safeDays = Math.max(1, days);
  const weekdays = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  const source =
    state.dailyActivity && typeof state.dailyActivity === 'object'
      ? state.dailyActivity
      : buildFallbackDailyActivityFromItems(state.items);

  const todayAnchor = new Date(now);
  todayAnchor.setHours(12, 0, 0, 0);

  const series: DailyExercisePoint[] = [];
  for (let offset = safeDays - 1; offset >= 0; offset--) {
    const d = new Date(todayAnchor.getTime() - offset * ONE_DAY_MS);
    const dateKey = getTodayDateKey(d.getTime());
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const weekday = offset === 0 ? 'Сегодня' : weekdays[d.getDay()];
    const entry = source[dateKey] ?? { attempts: 0, correct: 0 };
    const total = Math.max(0, entry.attempts);
    const correct = Math.max(0, Math.min(total, entry.correct));

    series.push({
      dateKey,
      shortDate: `${dd}.${mm}`,
      weekday,
      total,
      correct,
      needsPractice: Math.max(0, total - correct),
    });
  }

  return series;
}

/**
 * Returns items due for Spaced Repetition review ("редкие повторные вспышки").
 */
export function getDueSrsItems(state: LearnerState, now = Date.now()): ItemMastery[] {
  return Object.values(state.items)
    .filter((item) => item.attempts > 0 && (item.nextReviewAt <= now || item.score < 0.7))
    .sort((a, b) => a.score - b.score)
    .slice(0, 6);
}

/**
 * Orders a lesson's curriculum items so due / struggling SRS items appear first,
 * followed by unpracticed items in pedagogical order, and well-mastered items last.
 */
export function orderItemsBySrs<T extends { id: string }>(
  items: T[],
  state: LearnerState,
  now = Date.now()
): T[] {
  const due: T[] = [];
  const unpracticed: T[] = [];
  const mastered: T[] = [];

  for (const item of items) {
    const m = state.items[item.id];
    if (!m || m.attempts === 0) {
      unpracticed.push(item);
    } else if (m.nextReviewAt <= now || m.score < 0.7) {
      due.push(item);
    } else {
      mastered.push(item);
    }
  }

  due.sort((a, b) => (state.items[a.id]?.score ?? 0) - (state.items[b.id]?.score ?? 0));
  return [...due, ...unpracticed, ...mastered];
}

type TracePoint = [number, number];

export interface StrokeTraceEvaluation {
  complete: boolean;
  /** Overall share of guide samples covered by the painted path, 0..1. */
  coverage: number;
  /** Coverage of the weakest separate stroke, 0..1. */
  minStrokeCoverage: number;
  /** Painted path length relative to the guide path length. */
  inkRatio: number;
}

function pointDistanceSq(a: TracePoint, b: TracePoint): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  return dx * dx + dy * dy;
}

function distanceSqToSegment(
  point: TracePoint,
  start: TracePoint,
  end: TracePoint
): number {
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) return pointDistanceSq(point, start);

  const t = Math.max(
    0,
    Math.min(1, ((point[0] - start[0]) * dx + (point[1] - start[1]) * dy) / lengthSq)
  );
  return pointDistanceSq(point, [start[0] + t * dx, start[1] + t * dy]);
}

function sampleStroke(stroke: TracePoint[], spacing = 8): TracePoint[] {
  if (stroke.length === 0) return [];
  if (stroke.length === 1) return [stroke[0]];

  const samples: TracePoint[] = [];
  for (let i = 1; i < stroke.length; i++) {
    const start = stroke[i - 1];
    const end = stroke[i];
    const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    const steps = Math.max(1, Math.ceil(length / spacing));
    for (let step = 0; step < steps; step++) {
      const t = step / steps;
      samples.push([
        start[0] + (end[0] - start[0]) * t,
        start[1] + (end[1] - start[1]) * t,
      ]);
    }
  }
  samples.push(stroke[stroke.length - 1]);
  return samples;
}

function polylineLength(points: TracePoint[]): number {
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  }
  return length;
}

/**
 * Checks that the child covered every separate guide stroke, not just part of
 * the letter. Painted points are compared with the full segments between them,
 * so a fast finger movement with sparse events is not penalized.
 */
export function evaluateStrokeTraceFromStrokes(
  guideStrokes: Array<Array<[number, number]>>,
  paintedStrokes: Array<Array<[number, number]>>,
  hitRadius = 14
): StrokeTraceEvaluation {
  const paintedPointCount = paintedStrokes.reduce((count, stroke) => count + stroke.length, 0);
  if (paintedPointCount < 6) {
    return { complete: false, coverage: 0, minStrokeCoverage: 0, inkRatio: 0 };
  }

  const perStrokeCoverage: number[] = [];
  let covered = 0;
  let total = 0;
  let guideLength = 0;
  const rSq = hitRadius * hitRadius;

  for (const stroke of guideStrokes) {
    const samples = sampleStroke(stroke);
    if (samples.length === 0) continue;
    guideLength += polylineLength(stroke);

    let strokeCovered = 0;
    for (const sample of samples) {
      let hit = false;
      for (const paintedStroke of paintedStrokes) {
        if (paintedStroke.length === 1) {
          hit = distanceSqToSegment(sample, paintedStroke[0], paintedStroke[0]) <= rSq;
        } else {
          for (let i = 1; i < paintedStroke.length; i++) {
            if (distanceSqToSegment(sample, paintedStroke[i - 1], paintedStroke[i]) <= rSq) {
              hit = true;
              break;
            }
          }
        }
        if (hit) break;
      }
      if (hit) strokeCovered += 1;
    }

    perStrokeCoverage.push(strokeCovered / samples.length);
    covered += strokeCovered;
    total += samples.length;
  }

  const coverage = total > 0 ? covered / total : 0;
  const minStrokeCoverage =
    perStrokeCoverage.length > 0 ? Math.min(...perStrokeCoverage) : 0;
  const paintedLength = paintedStrokes.reduce(
    (length, stroke) => length + polylineLength(stroke),
    0
  );
  const inkRatio = guideLength > 0 ? paintedLength / guideLength : 1;

  return {
    complete:
      inkRatio >= 0.5 &&
      coverage >= 0.78 &&
      minStrokeCoverage >= 0.65,
    coverage,
    minStrokeCoverage,
    inkRatio,
  };
}

/** Flat-point wrapper for legacy lesson screens and tests. */
export function evaluateStrokeTrace(
  strokes: Array<Array<[number, number]>>,
  paintedPoints: Array<[number, number]>,
  hitRadius = 14
): StrokeTraceEvaluation {
  return evaluateStrokeTraceFromStrokes(
    strokes,
    paintedPoints.length > 0 ? [paintedPoints] : [],
    hitRadius
  );
}

/** Boolean wrapper kept for existing lesson screens. */
export function evaluateStrokeTraceCoverage(
  strokes: Array<Array<[number, number]>>,
  paintedPoints: Array<[number, number]>,
  hitRadius = 14
): boolean {
  return evaluateStrokeTrace(strokes, paintedPoints, hitRadius).complete;
}

/**
 * Computes transparent parent guidance based on real mastery data.
 */
export function getParentRecommendations(state: LearnerState): string[] {
  const recs: string[] = [];

  const rItem = state.items['ph_r'];
  const raItem = state.items['syl_ra'];
  if ((rItem && rItem.attempts > 0 && rItem.score < 0.7) || (raItem && raItem.attempts > 0 && raItem.score < 0.7)) {
    recs.push('Не переходите к сложным словам на уровне 3, пока слоги с «Р» (РА, РО) даются тяжело.');
  }

  if (state.errors.letter_name_trap > 0) {
    recs.push('Следите, чтобы дома согласные произносились как чистые звуки («м», а не «эм») — иначе ребёнку трудно сливать слоги.');
  }

  if (state.errors.mirror_confusion > 0) {
    recs.push('Ребёнок иногда путает похожие по начертанию буквы (П/Т, И/Н, Б/В) — полезно обводить их пальцем на экране и рисовать на бумаге.');
  }

  if (state.minutesPracticedToday >= state.settings.dailyLimitMinutes) {
    recs.push('Дневной лимит экранного времени достигнут. Предложите ребёнку перерыв и игру в слова на слух без экрана.');
  }

  if (recs.length === 0) {
    recs.push('Темп ровный и без перегрузки: продолжайте короткие занятия по 5–8 минут и читайте вывески на прогулке.');
  }

  return recs;
}

export function getLevelReadiness(state: LearnerState, levelId: number): {
  levelMeta: (typeof LEVELS)[number];
  progressPct: number;
  isReadyForNext: boolean;
} {
  const levelMeta = LEVELS.find((l) => l.id === levelId) ?? LEVELS[0];
  const levelItems = Object.values(state.items).filter((i) => i.level === levelId);

  if (levelId === 5) {
    const completedStories = state.completedStoryIds.length;
    const practiced = levelItems.filter((i) => i.attempts > 0);
    if (completedStories === 0 && practiced.length === 0) {
      return { levelMeta, progressPct: 0, isReadyForNext: false };
    }
    const storyPct = Math.min(100, Math.round((completedStories / Math.max(STORIES.length, 1)) * 100));
    const itemAvg = practiced.length
      ? Math.round((practiced.reduce((acc, i) => acc + i.score, 0) / practiced.length) * 100)
      : 0;
    const progressPct = Math.max(storyPct, itemAvg);
    return {
      levelMeta,
      progressPct,
      isReadyForNext: progressPct >= Math.round(levelMeta.masteryThreshold * 100),
    };
  }

  if (levelItems.length === 0) {
    return { levelMeta, progressPct: 0, isReadyForNext: false };
  }

  const practiced = levelItems.filter((i) => i.attempts > 0);
  if (practiced.length === 0) {
    return { levelMeta, progressPct: 0, isReadyForNext: false };
  }

  const minDenominator = levelId === 0 ? Math.min(3, levelItems.length) : 3;
  const avgScore = practiced.reduce((acc, i) => acc + i.score, 0) / Math.max(practiced.length, minDenominator);
  const progressPct = Math.min(100, Math.round(avgScore * 100));
  return {
    levelMeta,
    progressPct,
    isReadyForNext: progressPct >= Math.round(levelMeta.masteryThreshold * 100),
  };
}

export function getErrorSummaries(state: LearnerState): ErrorRecord[] {
  const catalog: Array<{ pattern: ErrorPatternId; label: string; advice: string }> = [
    {
      pattern: 'r_articulation',
      label: 'Трудности со звуком и слогами с «Р»',
      advice: 'Повторяйте слоги РА, РО без давления; переходите к словам позже.',
    },
    {
      pattern: 'syllable_pause',
      label: 'Пауза между согласным и гласным',
      advice: 'Используйте тренажёр слияния: тяните первый звук, пока он не встретит гласный.',
    },
    {
      pattern: 'letter_name_trap',
      label: 'Называние буквы вместо звука («эм»)',
      advice: 'Взрослому важно говорить только «м», «н», «л».',
    },
    {
      pattern: 'mirror_confusion',
      label: 'Путаница похожих начертаний',
      advice: 'Помогает обведение пальцем по контуру на экране и на бумаге.',
    },
    {
      pattern: 'meaning_skip',
      label: 'Механическое озвучивание без понимания смысла',
      advice: 'После каждого слова спрашивайте: «Что это? Покажи на картинке».',
    },
  ];

  return catalog
    .map((entry) => ({
      ...entry,
      count: state.errors[entry.pattern] ?? 0,
    }))
    .filter((e) => e.count > 0);
}

export interface LearnerAiContext {
  currentLevel: number;
  masteredLetters: string[];
  masteredSyllables: string[];
  strugglingItems: string[];
  unlockedWords: string[];
  recent7DaysExercises: number;
  recent7DaysCorrect: number;
  errorPatterns: Array<{ label: string; count: number }>;
}

export function buildAiContextFromState(state: LearnerState, now = Date.now()): LearnerAiContext {
  const items = Object.values(state.items);
  const masteredLetters = items
    .filter((i) => i.level === 1 && i.attempts > 0 && i.score >= 0.7)
    .map((i) => i.label);
  const masteredSyllables = items
    .filter((i) => i.level === 2 && i.attempts > 0 && i.score >= 0.7)
    .map((i) => i.label);
  const strugglingItems = items
    .filter((i) => i.attempts > 0 && i.score < 0.7)
    .sort((a, b) => a.score - b.score)
    .slice(0, 6)
    .map((i) => i.label);

  const series = getDailyExerciseSeries(state, 7, now);
  const recent7DaysExercises = series.reduce((acc, p) => acc + p.total, 0);
  const recent7DaysCorrect = series.reduce((acc, p) => acc + p.correct, 0);

  const errorPatterns = getErrorSummaries(state).map((e) => ({
    label: e.label,
    count: e.count,
  }));

  return {
    currentLevel: state.currentLevel,
    masteredLetters,
    masteredSyllables,
    strugglingItems,
    unlockedWords: [...state.unlockedWords],
    recent7DaysExercises,
    recent7DaysCorrect,
    errorPatterns,
  };
}

/**
 * Picks the next phoneme index for Level 1:
 * 1) SRS struggling letter (< 0.7), 2) next unpracticed letter in pedagogical order, 3) vowel А (index 0).
 */
export function getRecommendedPhonemeIndex(state: LearnerState, now = Date.now()): number {
  const ordered = orderItemsBySrs(PHONEMES, state, now);
  const dueFirst = ordered[0];
  if (dueFirst) {
    const dueMastery = state.items[dueFirst.id];
    if (dueMastery && dueMastery.attempts > 0 && dueMastery.score < 0.7) {
      const idx = PHONEMES.findIndex((p) => p.id === dueFirst.id);
      if (idx >= 0) return idx;
    }
  }

  const nextUnpracticed = PHONEMES.findIndex((p) => (state.items[p.id]?.attempts ?? 0) === 0);
  return nextUnpracticed >= 0 ? nextUnpracticed : 0;
}

/**
 * Extracts visual dot count (1..3) for Level 0 syllable-count cards so non-readers never need text labels.
 */
export function getSyllableDotCount(label: string, audioText = ''): number {
  const digitMatch = label.match(/\d+/);
  if (digitMatch) {
    const parsed = Number(digitMatch[0]);
    if (parsed >= 1 && parsed <= 5) return parsed;
  }
  const combined = `${label} ${audioText}`.toLowerCase();
  if (combined.includes('три')) return 3;
  if (combined.includes('два')) return 2;
  return 1;
}

export function awardStepXp(state: LearnerState, amount = STEP_XP): LearnerState {
  if (!Number.isFinite(amount) || amount <= 0) return state;
  const currentXp = Number.isFinite(state.experience) ? Math.max(0, state.experience) : 0;
  return {
    ...state,
    experience: currentXp + Math.floor(amount),
  };
}

export interface WarmupExercise {
  id: string;
  kind: 'auditory' | 'phoneme' | 'syllable' | 'word';
  level: 0 | 1 | 2 | 3;
  reason: 'due' | 'struggling' | 'fresh';
}

/**
 * Builds a balanced 5-exercise daily warmup mix prioritizing due SRS items and weak spots
 * across Hearing (0), Phonemes (1), Syllables (2), and Words (3).
 */
export function buildDailyWarmupQueue(
  state: LearnerState,
  now = Date.now(),
  count = 5
): WarmupExercise[] {
  const maxItems = Math.max(1, count);
  const picked = new Map<string, WarmupExercise>();

  const toExercise = (id: string, reason: WarmupExercise['reason']): WarmupExercise | null => {
    if (AUDITORY_TASKS.some((a) => a.id === id)) {
      return { id, kind: 'auditory', level: 0, reason };
    }
    if (PHONEMES.some((p) => p.id === id)) {
      return { id, kind: 'phoneme', level: 1, reason };
    }
    if (SYLLABLES.some((s) => s.id === id)) {
      return { id, kind: 'syllable', level: 2, reason };
    }
    if (WORDS.some((w) => w.id === id)) {
      return { id, kind: 'word', level: 3, reason };
    }
    return null;
  };

  // 1. Due SRS items first (max 2)
  const dueItems = getDueSrsItems(state, now);
  for (const item of dueItems) {
    if (picked.size >= Math.min(2, maxItems)) break;
    const ex = toExercise(item.id, 'due');
    if (ex && !picked.has(ex.id)) {
      picked.set(ex.id, ex);
    }
  }

  // 2. Weakest practiced items (< 0.75) across Levels 0-3
  const struggling = Object.values(state.items)
    .filter((item) => item.level <= 3 && item.attempts > 0 && item.score < 0.75 && !picked.has(item.id))
    .sort((a, b) => a.score - b.score);
  for (const item of struggling) {
    if (picked.size >= maxItems - 1) break;
    const ex = toExercise(item.id, 'struggling');
    if (ex && !picked.has(ex.id)) {
      picked.set(ex.id, ex);
    }
  }

  // 3. Fill remaining slots with fresh/varied exercises across Levels 0-3
  const candidatePools: Array<() => WarmupExercise | null> = [
    () => {
      const nextAud =
        AUDITORY_TASKS.find((a) => (state.items[a.id]?.attempts ?? 0) === 0 && !picked.has(a.id)) ??
        AUDITORY_TASKS.find((a) => !picked.has(a.id));
      return nextAud ? { id: nextAud.id, kind: 'auditory', level: 0, reason: 'fresh' } : null;
    },
    () => {
      const recIdx = getRecommendedPhonemeIndex(state, now);
      const ph =
        (!picked.has(PHONEMES[recIdx]?.id) ? PHONEMES[recIdx] : undefined) ??
        PHONEMES.find((p) => !picked.has(p.id));
      return ph ? { id: ph.id, kind: 'phoneme', level: 1, reason: 'fresh' } : null;
    },
    () => {
      const nextSyl =
        SYLLABLES.find((s) => (state.items[s.id]?.attempts ?? 0) === 0 && !picked.has(s.id)) ??
        SYLLABLES.find((s) => !picked.has(s.id));
      return nextSyl ? { id: nextSyl.id, kind: 'syllable', level: 2, reason: 'fresh' } : null;
    },
    () => {
      const nextWord =
        WORDS.find((w) => (state.items[w.id]?.attempts ?? 0) === 0 && !picked.has(w.id)) ??
        WORDS.find((w) => !picked.has(w.id));
      return nextWord ? { id: nextWord.id, kind: 'word', level: 3, reason: 'fresh' } : null;
    },
  ];

  // Start pool order near learner's current level for natural pacing
  const startPoolIdx = Math.min(3, Math.max(0, state.currentLevel));
  let guard = 0;
  while (picked.size < maxItems && guard < 24) {
    const pool = candidatePools[(startPoolIdx + guard) % candidatePools.length];
    const ex = pool();
    if (ex && !picked.has(ex.id)) {
      picked.set(ex.id, ex);
    }
    guard++;
  }

  return Array.from(picked.values()).slice(0, maxItems);
}

