import {
  buildPilotLessonContent,
  PILOT_LESSON_COUNT,
  type PilotPictureOption,
  type PrimerLessonSpec,
} from './primerCourse';

/**
 * «Приключение: Тропа Умки» — игровой режим-платформер внутри «Слогомира».
 *
 * Содержание ворот знания собирается из тех же уроков букваря (1–8), что и
 * «Букварь», поэтому порядок букв и формулировки не расходятся. Всё, что
 * ребёнок должен прочитать в воротах чтения, собрано только из уже изученных
 * букв соответствующего урока.
 */

export const ADVENTURE_COURSE_VERSION = 1;
export const ADVENTURE_LEVEL_COUNT = PILOT_LESSON_COUNT; // 8 полян первой главы

export type AdventureThemeId = 'meadow' | 'forest' | 'glade' | 'stream' | 'hill';
export type AdventureGateTopic = 'sound' | 'letter' | 'syllable' | 'meaning' | 'review' | 'merge';
export type AdventureOptionStyle = 'picture' | 'text';

export interface AdventureOption {
  id: string;
  /** Крупная надпись на карточке: буква, слог, слово или подпись к картинке. */
  label: string;
  /** Картинка-подсказка для picture-вариантов. */
  emoji?: string;
  /** Что произносит голос, если вариант озвучивается. */
  audioText: string;
  correct: boolean;
}

export interface AdventureChoiceGate {
  id: string;
  kind: 'choice';
  topic: Exclude<AdventureGateTopic, 'merge'>;
  prompt: string;
  optionStyle: AdventureOptionStyle;
  options: AdventureOption[];
  /** true, если все надписи-варианты читаются из уже изученных букв урока. */
  requiresReading: boolean;
}

export interface AdventureMergeGate {
  id: string;
  kind: 'merge';
  topic: 'merge';
  prompt: string;
  parts: [string, string];
  result: string;
  requiresReading: boolean;
}

export type AdventureGate = AdventureChoiceGate | AdventureMergeGate;

export interface AdventureLevelSpec {
  levelNumber: number;
  primerLessonNumber: number;
  title: string;
  subtitle: string;
  /** Целевая буква урока или null для подготовительной поляны. */
  letter: string | null;
  theme: AdventureThemeId;
  spec: PrimerLessonSpec;
  gates: AdventureGate[];
}

type LastGateSource = 'comprehension' | 'review' | 'reviewMedia';
type SyllableGateSource = 'quiz' | 'review' | 'merge';

interface AdventureLevelMeta {
  levelNumber: number;
  title: string;
  subtitle: string;
  theme: AdventureThemeId;
  syllableSource?: SyllableGateSource;
  lastGate: LastGateSource;
}

const LEVEL_META: AdventureLevelMeta[] = [
  {
    levelNumber: 1,
    title: 'Поляна первых звуков',
    subtitle: 'Слушаем звуки леса, ловим рифмы и находим последний звук',
    theme: 'meadow',
    lastGate: 'reviewMedia',
  },
  {
    levelNumber: 2,
    title: 'Поляна буквы А',
    subtitle: 'Поём «ааа» и находим букву А среди похожих',
    theme: 'forest',
    syllableSource: 'quiz',
    lastGate: 'comprehension',
  },
  {
    levelNumber: 3,
    title: 'Поляна буквы О',
    subtitle: 'Округляем губы и читаем переклички АО и ОА',
    theme: 'glade',
    syllableSource: 'quiz',
    lastGate: 'comprehension',
  },
  {
    levelNumber: 4,
    title: 'Поляна буквы У',
    subtitle: 'Ау! Зовём в лесу и читаем слово АУ',
    theme: 'stream',
    syllableSource: 'quiz',
    lastGate: 'review',
  },
  {
    levelNumber: 5,
    title: 'Поляна буквы И',
    subtitle: 'Улыбаемся, тянем «иии» и читаем сочетания с И',
    theme: 'forest',
    syllableSource: 'quiz',
    lastGate: 'comprehension',
  },
  {
    levelNumber: 6,
    title: 'Поляна буквы Ы',
    subtitle: 'Глубокий звук «ыыы» и рыба в лесной реке',
    theme: 'stream',
    syllableSource: 'quiz',
    lastGate: 'comprehension',
  },
  {
    levelNumber: 7,
    title: 'Поляна буквы Э',
    subtitle: 'Эхо в горах повторяет «эээ» и открывает букву Э',
    theme: 'hill',
    syllableSource: 'review',
    lastGate: 'comprehension',
  },
  {
    levelNumber: 8,
    title: 'Поляна буквы М',
    subtitle: 'Собираем слог МА и читаем первые слова',
    theme: 'glade',
    syllableSource: 'merge',
    lastGate: 'review',
  },
];

function fromPictureOptions(options: PilotPictureOption[]): AdventureOption[] {
  return options.map((option) => ({
    id: option.id,
    label: option.label,
    emoji: option.emoji,
    audioText: option.audioText || option.label.toLowerCase(),
    correct: option.isCorrect,
  }));
}

function buildChoiceGate(
  id: string,
  topic: AdventureChoiceGate['topic'],
  prompt: string,
  optionStyle: AdventureOptionStyle,
  options: AdventureOption[],
  requiresReading: boolean
): AdventureChoiceGate {
  return { id, kind: 'choice', topic, prompt, optionStyle, options, requiresReading };
}

function buildTextOptions(choices: string[], correctChoice: string, prefix: string): AdventureOption[] {
  return choices.map((choice, index) => ({
    id: `${prefix}_${index}`,
    label: choice,
    audioText: choice.toLowerCase(),
    correct: choice === correctChoice,
  }));
}

function buildAdventureLevelInternal(meta: AdventureLevelMeta): AdventureLevelSpec | null {
  const lessonNumber = meta.levelNumber;
  const pilot = buildPilotLessonContent(lessonNumber);
  if (!pilot) return null;

  const spec = pilot.spec;
  const gates: AdventureGate[] = [];

  // Ворота 1: слушаем звук и выбираем картинку (разминка урока).
  gates.push(
    buildChoiceGate(
      'gate_sound',
      'sound',
      pilot.warmup.questionText,
      'picture',
      fromPictureOptions(pilot.warmup.options),
      false
    )
  );

  if (lessonNumber === 1) {
    // Подготовительная поляна: рифма и последний звук — всё на слух и по картинкам.
    gates.push(
      buildChoiceGate(
        'gate_rhyme',
        'sound',
        pilot.wordStep.title,
        'picture',
        fromPictureOptions(pilot.wordStep.options),
        false
      )
    );
    const media = pilot.reviewStep.choiceMedia ?? [];
    gates.push(
      buildChoiceGate(
        'gate_review',
        'review',
        pilot.reviewStep.challengeQuestion,
        'picture',
        fromPictureOptions(media),
        false
      )
    );
    return {
      levelNumber: lessonNumber,
      primerLessonNumber: lessonNumber,
      title: meta.title,
      subtitle: meta.subtitle,
      letter: null,
      theme: meta.theme,
      spec,
      gates,
    };
  }

  const letter = spec.targetLetter;

  // Ворота 2: находим букву урока среди похожих начертаний.
  gates.push(
    buildChoiceGate(
      'gate_letter',
      'letter',
      `Найди букву ${letter}.`,
      'text',
      buildTextOptions(pilot.letterStep.letterChoices, pilot.letterStep.correctChoice, 'letter'),
      false
    )
  );

  // Ворота 3: слог / слияние / чтение сочетаний.
  if (meta.syllableSource === 'merge') {
    const first = pilot.syllableStep.cards[0]?.label ?? '';
    const letters = first.split('');
    gates.push({
      id: 'gate_merge',
      kind: 'merge',
      topic: 'merge',
      prompt: pilot.syllableStep.quizPrompt,
      parts: [letters[0] ?? 'М', letters[1] ?? 'А'],
      result: pilot.syllableStep.correctChoice,
      requiresReading: true,
    });
  } else if (meta.syllableSource === 'review') {
    gates.push(
      buildChoiceGate(
        'gate_syllable',
        'syllable',
        pilot.reviewStep.challengeQuestion,
        'text',
        buildTextOptions(pilot.reviewStep.choices, pilot.reviewStep.correctChoice, 'syl'),
        true
      )
    );
  } else {
    gates.push(
      buildChoiceGate(
        'gate_syllable',
        'syllable',
        pilot.syllableStep.quizPrompt,
        'text',
        buildTextOptions(pilot.syllableStep.quizChoices, pilot.syllableStep.correctChoice, 'syl'),
        lessonNumber >= 3
      )
    );
  }

  // Ворота 4: смысл по картинке или самостоятельное чтение.
  if (meta.lastGate === 'review') {
    gates.push(
      buildChoiceGate(
        'gate_final',
        'review',
        pilot.reviewStep.challengeQuestion,
        'text',
        buildTextOptions(pilot.reviewStep.choices, pilot.reviewStep.correctChoice, 'final'),
        true
      )
    );
  } else {
    const compOptions: AdventureOption[] = pilot.comprehensionStep.options.map((option) => ({
      id: option.id,
      label: option.text,
      emoji: option.emoji,
      audioText: option.text.toLowerCase(),
      correct: option.isCorrect,
    }));
    gates.push(
      buildChoiceGate(
        'gate_final',
        'meaning',
        pilot.comprehensionStep.question,
        'picture',
        compOptions,
        false
      )
    );
  }

  return {
    levelNumber: lessonNumber,
    primerLessonNumber: lessonNumber,
    title: meta.title,
    subtitle: meta.subtitle,
    letter,
    theme: meta.theme,
    spec,
    gates,
  };
}

const LEVEL_CACHE = new Map<number, AdventureLevelSpec>();

export function buildAdventureLevel(levelNumber: number): AdventureLevelSpec | null {
  if (!Number.isInteger(levelNumber) || levelNumber < 1 || levelNumber > ADVENTURE_LEVEL_COUNT) {
    return null;
  }
  const cached = LEVEL_CACHE.get(levelNumber);
  if (cached) return cached;
  const meta = LEVEL_META.find((item) => item.levelNumber === levelNumber);
  if (!meta) return null;
  const built = buildAdventureLevelInternal(meta);
  if (built) LEVEL_CACHE.set(levelNumber, built);
  return built;
}

export const ADVENTURE_LEVELS: AdventureLevelSpec[] = LEVEL_META.map(
  (meta) => buildAdventureLevelInternal(meta)
).filter((level): level is AdventureLevelSpec => level !== null);

export function getAdventureLevel(levelNumber: number): AdventureLevelSpec | null {
  return buildAdventureLevel(levelNumber);
}

export function getCorrectOption(gate: AdventureChoiceGate): AdventureOption {
  return gate.options.find((option) => option.correct) ?? gate.options[0];
}

/** Последовательная разблокировка полян: следующая открывается после предыдущей. */
export function highestUnlockedAdventureLevel(
  completedLevelNumbers: readonly number[],
  total = ADVENTURE_LEVEL_COUNT
): number {
  const completed = new Set(
    completedLevelNumbers.filter((n) => Number.isInteger(n) && n >= 1 && n <= total)
  );
  let next = 1;
  while (next <= total && completed.has(next)) {
    next += 1;
  }
  return Math.min(total, next);
}

export function isAdventureLevelUnlocked(
  completedLevelNumbers: readonly number[],
  levelNumber: number
): boolean {
  if (!Number.isInteger(levelNumber) || levelNumber < 1 || levelNumber > ADVENTURE_LEVEL_COUNT) {
    return false;
  }
  return levelNumber <= highestUnlockedAdventureLevel(completedLevelNumbers);
}

export interface AdventureStarsInput {
  acorns: number;
  totalAcorns: number;
  mistakes: number;
}

/** 1 звезда — поляна пройдена; +1 — все жёлуди; +1 — без ошибок в воротах. */
export function computeAdventureStars(input: AdventureStarsInput): number {
  let stars = 1;
  if (input.totalAcorns > 0 && input.acorns >= input.totalAcorns) stars += 1;
  if (input.mistakes <= 0) stars += 1;
  return stars;
}

/** Все слова и слоги ворот чтения должны собираться из изученных букв урока. */
export function listAdventureReadingLabels(level: AdventureLevelSpec): string[] {
  const labels: string[] = [];
  for (const gate of level.gates) {
    if (gate.kind === 'merge') {
      labels.push(gate.parts[0], gate.parts[1], gate.result);
    } else if (gate.requiresReading) {
      for (const option of gate.options) labels.push(option.label);
    }
  }
  return labels;
}

export function listAdventureMissingLetters(level: AdventureLevelSpec): string[] {
  const allowed = new Set(level.spec.unlockedLetters.map((letter) => letter.toUpperCase()));
  const missing = new Set<string>();
  for (const label of listAdventureReadingLabels(level)) {
    for (const ch of label.toUpperCase()) {
      if (ch >= 'А' && ch <= 'Я' || ch === 'Ё') {
        if (!allowed.has(ch)) missing.add(ch);
      }
    }
  }
  return Array.from(missing);
}
