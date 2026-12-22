import { PHONEMES } from './curriculum';
import { getPrimerLesson } from './primerCourse';

export type LetterMasteryStatus = 'new' | 'learning' | 'practiced' | 'mastered';

export interface LetterMasteryEntry {
  letter: string;
  /** Сколько раз ребёнок встречал букву в заданиях. */
  exposures: number;
  primerLessonCompleted: boolean;
  adventureLevelCompleted: boolean;
  adventureBestStars: number;
  /** Есть ли незакрытое «лесное эхо» по этой букве. */
  echoPending: boolean;
  updatedAt: number;
}

export interface LetterAttemptSnapshot {
  attempts: number;
  lastPracticedAt: number;
}

const ALL_LETTERS = PHONEMES.map((unit) => unit.letter);

function emptyEntry(letter: string, now = 0): LetterMasteryEntry {
  return {
    letter,
    exposures: 0,
    primerLessonCompleted: false,
    adventureLevelCompleted: false,
    adventureBestStars: 0,
    echoPending: false,
    updatedAt: now,
  };
}

export function createInitialLetterMastery(now = 0): Record<string, LetterMasteryEntry> {
  const result: Record<string, LetterMasteryEntry> = {};
  for (const letter of ALL_LETTERS) result[letter] = emptyEntry(letter, now);
  return result;
}

export function getLetterMasteryStatus(entry: LetterMasteryEntry | null | undefined): LetterMasteryStatus {
  if (!entry) return 'new';
  if (entry.exposures <= 0 && !entry.primerLessonCompleted && !entry.adventureLevelCompleted) {
    return 'new';
  }
  if (
    !entry.echoPending &&
    entry.adventureLevelCompleted &&
    entry.adventureBestStars >= 2 &&
    (entry.primerLessonCompleted || entry.exposures >= 3 || entry.adventureBestStars === 3)
  ) {
    return 'mastered';
  }
  if (entry.primerLessonCompleted || entry.adventureLevelCompleted || entry.exposures >= 2) {
    return 'practiced';
  }
  return 'learning';
}

export function getLetterMasteryTotals(
  mastery: Readonly<Record<string, LetterMasteryEntry>> | null | undefined
): Record<LetterMasteryStatus, number> {
  const totals: Record<LetterMasteryStatus, number> = {
    new: 0,
    learning: 0,
    practiced: 0,
    mastered: 0,
  };
  for (const letter of ALL_LETTERS) {
    const entry = mastery?.[letter];
    totals[getLetterMasteryStatus(entry)] += 1;
  }
  return totals;
}

export function markLetterMastery(
  mastery: Readonly<Record<string, LetterMasteryEntry>> | null | undefined,
  letter: string,
  patch: {
    exposureDelta?: number;
    minExposures?: number;
    primerLessonCompleted?: boolean;
    adventureLevelCompleted?: boolean;
    adventureBestStars?: number;
    echoPending?: boolean;
    now?: number;
  }
): Record<string, LetterMasteryEntry> {
  const normalizedLetter = letter.trim().toUpperCase();
  if (!ALL_LETTERS.includes(normalizedLetter)) {
    return { ...(mastery ?? createInitialLetterMastery()) };
  }
  const prev = mastery?.[normalizedLetter] ?? emptyEntry(normalizedLetter);
  const now = patch.now ?? Date.now();
  const nextExposures = Math.max(
    prev.exposures + Math.max(0, patch.exposureDelta ?? 0),
    patch.minExposures ?? 0
  );
  const nextStars =
    patch.adventureBestStars === undefined
      ? prev.adventureBestStars
      : Math.max(prev.adventureBestStars, Math.min(3, patch.adventureBestStars));
  const changed =
    nextExposures !== prev.exposures ||
    (patch.primerLessonCompleted === true && !prev.primerLessonCompleted) ||
    (patch.adventureLevelCompleted === true && !prev.adventureLevelCompleted) ||
    nextStars !== prev.adventureBestStars ||
    (patch.echoPending !== undefined && patch.echoPending !== prev.echoPending);
  if (!changed) return { ...(mastery ?? createInitialLetterMastery()) };
  return {
    ...(mastery ?? createInitialLetterMastery()),
    [normalizedLetter]: {
      ...prev,
      exposures: nextExposures,
      primerLessonCompleted: prev.primerLessonCompleted || patch.primerLessonCompleted === true,
      adventureLevelCompleted:
        prev.adventureLevelCompleted || patch.adventureLevelCompleted === true,
      adventureBestStars: nextStars,
      echoPending: patch.echoPending ?? prev.echoPending,
      updatedAt: now,
    },
  };
}

export function resolvePracticeLetter(itemId: string, label: string): string | null {
  const byId = PHONEMES.find((unit) => unit.id === itemId);
  if (byId) return byId.letter;
  const trimmed = label.trim();
  if (/^[а-яё]$/i.test(trimmed)) return trimmed.toUpperCase();
  return null;
}

export function markLetterPilotMastered(
  mastery: Readonly<Record<string, LetterMasteryEntry>> | null | undefined,
  letters: readonly string[],
  now = Date.now()
): Record<string, LetterMasteryEntry> {
  let next = { ...(mastery ?? createInitialLetterMastery()) };
  for (const raw of letters) {
    const letter = raw.trim().toUpperCase();
    if (!ALL_LETTERS.includes(letter)) continue;
    next = markLetterMastery(next, letter, { minExposures: 2, now });
  }
  return next;
}

export function syncLetterEchoPending(
  mastery: Readonly<Record<string, LetterMasteryEntry>> | null | undefined,
  echoEntries: readonly { sourceLevelNumber: number }[],
  now = Date.now()
): Record<string, LetterMasteryEntry> {
  const pendingLetters = new Set<string>();
  for (const entry of echoEntries) {
    const letter = getPrimerLesson(entry.sourceLevelNumber)?.targetLetter;
    if (letter) pendingLetters.add(letter.toUpperCase());
  }
  let next = { ...(mastery ?? createInitialLetterMastery()) };
  for (const letter of ALL_LETTERS) {
    next = markLetterMastery(next, letter, {
      echoPending: pendingLetters.has(letter),
      now,
    });
  }
  return next;
}

export interface DerivedLetterMasteryInput {
  completedPrimerLessons: readonly number[];
  completedAdventureLevels: readonly number[];
  adventureStarsByLevel: Readonly<Record<number, number>>;
  masteredPilotLetters: readonly string[];
  echoSourceLevels: readonly number[];
  letterAttempts?: Readonly<Record<string, LetterAttemptSnapshot>>;
  now?: number;
}

/** Восстанавливает общую карту букв для старых сохранений без отдельного поля. */
export function deriveLetterMastery(
  input: DerivedLetterMasteryInput
): Record<string, LetterMasteryEntry> {
  const now = input.now ?? Date.now();
  let mastery = createInitialLetterMastery(now);

  for (const lessonNumber of input.completedPrimerLessons) {
    const letter = getPrimerLesson(lessonNumber)?.targetLetter;
    if (!letter) continue;
    mastery = markLetterMastery(mastery, letter, {
      exposureDelta: 1,
      primerLessonCompleted: true,
      now,
    });
  }
  for (const levelNumber of input.completedAdventureLevels) {
    const letter = getPrimerLesson(levelNumber)?.targetLetter;
    if (!letter) continue;
    mastery = markLetterMastery(mastery, letter, {
      exposureDelta: 1,
      adventureLevelCompleted: true,
      adventureBestStars: input.adventureStarsByLevel[levelNumber] ?? 1,
      now,
    });
  }
  mastery = markLetterPilotMastered(mastery, input.masteredPilotLetters, now);

  if (input.letterAttempts) {
    for (const unit of PHONEMES) {
      const attempts = input.letterAttempts[unit.letter];
      if (!attempts || attempts.attempts <= 0) continue;
      // Каждая попытка — встреча с буквой, но не раздуваем счётчик при миграции.
      mastery = markLetterMastery(mastery, unit.letter, {
        exposureDelta: Math.min(attempts.attempts, 5),
        now: attempts.lastPracticedAt || now,
      });
    }
  }

  if (input.echoSourceLevels.length > 0) {
    mastery = syncLetterEchoPending(
      mastery,
      input.echoSourceLevels.map((sourceLevelNumber) => ({ sourceLevelNumber })),
      now
    );
  }
  return mastery;
}

function sanitizeEntry(letter: string, raw: Partial<LetterMasteryEntry>, fallback: LetterMasteryEntry): LetterMasteryEntry {
  const exposures = Number(raw.exposures);
  const stars = Number(raw.adventureBestStars);
  const updatedAt = Number(raw.updatedAt);
  return {
    letter,
    exposures: Number.isFinite(exposures) && exposures > 0 ? Math.min(999, Math.round(exposures)) : fallback.exposures,
    primerLessonCompleted:
      raw.primerLessonCompleted === true ? true : fallback.primerLessonCompleted,
    adventureLevelCompleted:
      raw.adventureLevelCompleted === true ? true : fallback.adventureLevelCompleted,
    adventureBestStars:
      Number.isFinite(stars) && stars > 0
        ? Math.max(fallback.adventureBestStars, Math.min(3, Math.round(stars)))
        : fallback.adventureBestStars,
    echoPending:
      typeof raw.echoPending === 'boolean' ? raw.echoPending : fallback.echoPending,
    updatedAt:
      Number.isFinite(updatedAt) && updatedAt > 0
        ? Math.max(fallback.updatedAt, updatedAt)
        : fallback.updatedAt,
  };
}

export function normalizeLetterMastery(
  raw: unknown,
  derived: Readonly<Record<string, LetterMasteryEntry>>
): Record<string, LetterMasteryEntry> {
  const rawMap =
    raw && typeof raw === 'object' ? (raw as Record<string, Partial<LetterMasteryEntry>>) : {};
  const result: Record<string, LetterMasteryEntry> = {};
  for (const letter of ALL_LETTERS) {
    const fallback = derived[letter] ?? emptyEntry(letter);
    const candidate = rawMap[letter];
    result[letter] =
      candidate && typeof candidate === 'object'
        ? sanitizeEntry(letter, candidate, fallback)
        : fallback;
  }
  return result;
}
