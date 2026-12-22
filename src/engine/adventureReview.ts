import type {
  AdventureChoiceGate,
  AdventureGate,
  AdventureLevelSpec,
  AdventureOption,
  AdventureOptionGate,
} from './adventure';

export interface AdventureEchoEntry {
  key: string;
  sourceLevelNumber: number;
  sourceGateId: string;
  /** Поляна, на которой задание должно вернуться. */
  dueLevelNumber: number;
  /** Сколько раз подряд ребёнок ответил верно с первой попытки. */
  streak: number;
  attempts: number;
}

export interface AdventureDueEcho {
  echoKey: string;
  sourceLevelNumber: number;
  sourceGateId: string;
}

export interface AdventureEchoOutcome {
  echoKey: string;
  correctFirstTry: boolean;
}

export interface AdventureMistakeSignal {
  sourceLevelNumber: number;
  sourceGateId: string;
}

export interface AdventureReviewResult {
  echoOutcomes: readonly AdventureEchoOutcome[];
  mistakes: readonly AdventureMistakeSignal[];
}

/** Поляны повторения, где добавляем ещё два «вспомни из леса». */
const EXPANDED_REVIEW_LEVELS = new Set([15, 23, 29, 36, 39, 40]);
const RECALL_START_LEVEL = 5;

export function echoKeyFor(sourceLevelNumber: number, sourceGateId: string): string {
  return `L${sourceLevelNumber}:${sourceGateId}`;
}

function isOptionGate(gate: AdventureGate | undefined | null): gate is AdventureOptionGate {
  return Boolean(gate) && gate!.kind !== 'merge';
}

/** Копирует готовое задание старой поляны как карточку-повторение (без новых озвучек). */
function buildRecallGate(
  levelNumber: number,
  slotId: string,
  sourceLevelNumber: number,
  sourceGate: AdventureOptionGate,
  echoKey?: string
): AdventureChoiceGate {
  const options: AdventureOption[] = sourceGate.options.map((option, index) => ({
    ...option,
    id: `r${levelNumber}_${slotId}_o${index}`,
  }));
  return {
    id: slotId,
    kind: 'choice',
    topic: sourceGate.topic,
    prompt: sourceGate.prompt,
    promptAudioParts: sourceGate.promptAudioParts,
    optionStyle: sourceGate.optionStyle,
    options,
    requiresReading: sourceGate.requiresReading,
    reviewSourceLevelNumber: sourceLevelNumber,
    reviewSourceGateId: sourceGate.id,
    reviewEchoKey: echoKey,
  };
}

/** Выбирает подходящие ворота-источник для повторения: звук, буква или чтение. */
function pickSourceGate(
  sourceLevel: AdventureLevelSpec,
  kind: number
): AdventureOptionGate | null {
  const optionGates = sourceLevel.gates.filter(isOptionGate);
  if (optionGates.length === 0) return null;
  if (kind === 0) {
    return (
      optionGates.find((gate) => gate.topic === 'sound' && gate.id === 'gate_sound') ??
      optionGates.find((gate) => gate.topic === 'sound') ??
      optionGates[0]
    );
  }
  if (kind === 1) {
    return (
      optionGates.find((gate) => gate.topic === 'letter') ??
      optionGates.find((gate) => gate.id === 'gate_letter') ??
      optionGates[0]
    );
  }
  return (
    optionGates.find((gate) => gate.id === 'gate_final') ??
    optionGates.find((gate) => gate.topic === 'review') ??
    optionGates[optionGates.length - 1]
  );
}

function pickSourceGateFromLevels(
  earlierLetterLevels: readonly AdventureLevelSpec[],
  levelNumber: number,
  kind: number,
  offset: number
): { sourceLevel: AdventureLevelSpec; sourceGate: AdventureOptionGate } | null {
  if (earlierLetterLevels.length === 0) return null;
  const index = Math.max(0, earlierLetterLevels.length - offset);
  const sourceLevel = earlierLetterLevels[index];
  if (!sourceLevel) return null;
  const sourceGate = pickSourceGate(sourceLevel, kind);
  if (!sourceGate) return null;
  return { sourceLevel, sourceGate };
}

/**
 * Добавляет в поляну статическое повторение «Вспомни из леса» и расширяет
 * контрольные поляны двумя дополнительными воротами. Все задания копируются
 * из уже озвученных полян, поэтому новых аудиоклипов не требуется.
 */
export function attachAdventureSpacedReview(
  level: AdventureLevelSpec,
  earlierLetterLevels: readonly AdventureLevelSpec[]
): AdventureLevelSpec {
  if (earlierLetterLevels.length === 0) return level;

  const extraGates: AdventureGate[] = [];
  if (level.letter) {
    if (level.levelNumber >= RECALL_START_LEVEL) {
      const offset = 2 + (level.levelNumber % 3);
      const picked = pickSourceGateFromLevels(
        earlierLetterLevels,
        level.levelNumber,
        level.levelNumber % 3,
        offset
      );
      if (picked) {
        extraGates.push(
          buildRecallGate(
            level.levelNumber,
            'gate_recall',
            picked.sourceLevel.levelNumber,
            picked.sourceGate
          )
        );
      }
    }
  } else if (EXPANDED_REVIEW_LEVELS.has(level.levelNumber)) {
    const recentOffset = 2 + (level.levelNumber % 2);
    const olderOffset = 5 + (level.levelNumber % 3);
    const first = pickSourceGateFromLevels(
      earlierLetterLevels,
      level.levelNumber,
      level.levelNumber % 3,
      recentOffset
    );
    let second = pickSourceGateFromLevels(
      earlierLetterLevels,
      level.levelNumber,
      (level.levelNumber + 1) % 3,
      olderOffset
    );
    if (
      first &&
      second &&
      second.sourceLevel.levelNumber === first.sourceLevel.levelNumber &&
      second.sourceGate.id === first.sourceGate.id
    ) {
      second = pickSourceGateFromLevels(
        earlierLetterLevels,
        level.levelNumber,
        (level.levelNumber + 2) % 3,
        1
      );
    }
    if (first) {
      extraGates.push(
        buildRecallGate(
          level.levelNumber,
          'gate_review_extra_1',
          first.sourceLevel.levelNumber,
          first.sourceGate
        )
      );
    }
    if (second) {
      extraGates.push(
        buildRecallGate(
          level.levelNumber,
          'gate_review_extra_2',
          second.sourceLevel.levelNumber,
          second.sourceGate
        )
      );
    }
  }

  if (extraGates.length === 0) return level;
  return { ...level, gates: [...level.gates, ...extraGates] };
}

/**
 * Заменяет статические слоты повторения на «лесное эхо» — задания,
 * в которых ребёнок раньше ошибся. Возвращает новый spec поляны.
 */
export function buildAdventureLevelWithEcho(
  level: AdventureLevelSpec,
  due: readonly (AdventureDueEcho & { sourceGate: AdventureOptionGate })[]
): AdventureLevelSpec {
  if (due.length === 0) return level;
  let cursor = 0;
  const gates = level.gates.map((gate) => {
    if (cursor >= due.length) return gate;
    if (gate.kind === 'merge' || gate.reviewSourceLevelNumber == null) return gate;
    const item = due[cursor++];
    return buildRecallGate(
      level.levelNumber,
      gate.id,
      item.sourceLevelNumber,
      item.sourceGate,
      item.echoKey
    );
  });
  return { ...level, gates };
}

/** Возвращает записи повторения, срок которых наступил к этой поляне. */
export function getDueAdventureEcho(
  echo: Readonly<Record<string, AdventureEchoEntry>> | null | undefined,
  levelNumber: number
): AdventureDueEcho[] {
  if (!echo || typeof echo !== 'object') return [];
  return Object.values(echo)
    .filter((entry) => entry && entry.dueLevelNumber <= levelNumber)
    .sort(
      (a, b) =>
        a.dueLevelNumber - b.dueLevelNumber ||
        a.sourceLevelNumber - b.sourceLevelNumber ||
        a.key.localeCompare(b.key)
    )
    .map((entry) => ({
      echoKey: entry.key,
      sourceLevelNumber: entry.sourceLevelNumber,
      sourceGateId: entry.sourceGateId,
    }));
}

/** Безопасно читает карту «лесного эха» из старого или нового сохранения. */
export function normalizeAdventureEcho(
  raw: unknown
): Record<string, AdventureEchoEntry> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, AdventureEchoEntry> = {};
  for (const [rawKey, rawValue] of Object.entries(raw as Record<string, unknown>)) {
    if (!rawValue || typeof rawValue !== 'object') continue;
    const value = rawValue as Partial<AdventureEchoEntry>;
    const sourceLevelNumber = Number(value.sourceLevelNumber);
    const sourceGateId = typeof value.sourceGateId === 'string' ? value.sourceGateId.trim() : '';
    const dueLevelNumber = Number(value.dueLevelNumber);
    if (
      !Number.isInteger(sourceLevelNumber) ||
      sourceLevelNumber < 1 ||
      sourceLevelNumber > 40 ||
      !sourceGateId ||
      !Number.isInteger(dueLevelNumber) ||
      dueLevelNumber < 1 ||
      dueLevelNumber > 44
    ) {
      continue;
    }
    const key = typeof value.key === 'string' && value.key.trim() ? value.key.trim() : rawKey;
    if (!key) continue;
    result[key] = {
      key,
      sourceLevelNumber,
      sourceGateId,
      dueLevelNumber,
      streak: Math.max(0, Math.min(1, Math.round(Number(value.streak) || 0))),
      attempts: Math.max(0, Math.round(Number(value.attempts) || 0)),
    };
  }
  return result;
}

/** Применяет результаты «лесного эха» после прохождения поляны. */
export function updateAdventureEcho(
  echo: Readonly<Record<string, AdventureEchoEntry>> | null | undefined,
  levelNumber: number,
  review: AdventureReviewResult | undefined
): Record<string, AdventureEchoEntry> {
  const next: Record<string, AdventureEchoEntry> = { ...(echo ?? {}) };
  if (!review) return next;

  for (const outcome of review.echoOutcomes) {
    const existing = next[outcome.echoKey];
    if (!existing) continue;
    next[outcome.echoKey] = {
      ...existing,
      attempts: existing.attempts + 1,
      streak: outcome.correctFirstTry ? existing.streak + 1 : 0,
      dueLevelNumber: levelNumber + 2,
    };
    if (next[outcome.echoKey].streak >= 2) {
      delete next[outcome.echoKey];
    }
  }

  for (const mistake of review.mistakes) {
    if (
      !Number.isInteger(mistake.sourceLevelNumber) ||
      mistake.sourceLevelNumber < 1 ||
      mistake.sourceLevelNumber > 40 ||
      !mistake.sourceGateId
    ) {
      continue;
    }
    const key = echoKeyFor(mistake.sourceLevelNumber, mistake.sourceGateId);
    const existing = next[key];
    next[key] = {
      key,
      sourceLevelNumber: mistake.sourceLevelNumber,
      sourceGateId: mistake.sourceGateId,
      dueLevelNumber: levelNumber + 2,
      streak: 0,
      attempts: existing?.attempts ?? 0,
    };
  }

  return next;
}
