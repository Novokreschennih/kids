import type { IllustrationKey } from './curriculum';
import {
  buildPilotLessonContent,
  getLegacyPrimerLetterForLesson,
  getPrimerLesson,
  type PilotPictureOption,
  type PrimerLessonSpec,
} from './primerCourse';
import { attachAdventureSeries } from './adventureSeries';
import { attachAdventureSpacedReview } from './adventureReview';

/**
 * «Приключение: Тропа Умки» — игровой режим-платформер внутри «Слогомира».
 *
 * Глава 1 (поляны 1–8) собирается из пилотных уроков букваря:
 * подготовка, А, М, П, Б, Д, Е, О — семья и первые слова.
 * Глава 2 (поляны 9–15) — У, И, Т, Н, К, С и первые бытовые слова.
 * Глава 3 (поляны 16–22) — В, Ы, Л, Р, Я, Э, Г.
 * Глава 4 (поляны 23–29) — повторение, З, Ш, Ж, Ф, Х.
 * Глава 5 (поляны 30–36) — Ё, Й, Ч, Щ, Ц, Ю и короткие тексты.
 * Глава 6 (поляны 37–40) — Ь, Ъ и итоговые поляны чтения,
 * используя строго уже изученные буквы и готовые локальные озвучки.
 */

export const ADVENTURE_COURSE_VERSION = 2;
export const ADVENTURE_LEVEL_COUNT = 40;
export const ADVENTURE_MAX_ACORNS = 4;

export interface AdventureChapterMeta {
  id: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  subtitle: string;
  storyGoal: string;
  storyRewardTitle: string;
  storyRewardEmoji: string;
  storyParagraph: string;
  storyCompleteText: string;
  levelNumbers: readonly number[];
}

export const ADVENTURE_STORY_INTRO = {
  title: 'Сказка о шести талисманах',
  subtitle: 'Почему лисёнок Тиша и совёнок Умка отправились в путь',
  paragraphs: [
    'Однажды над Слоговым лесом спустился сонный ветер: страницы Большой Книги Сказок закрылись, а шесть волшебных талисманов разлетелись по лесным полянам.',
    'Мудрый совёнок Умка позвал лисёнка Тишу на помощь. Умка летит впереди, показывает дорогу и загадывает у ворот задания про звуки, буквы и слова.',
    'Пройди все шесть глав, собери каждый талисман — и Большая Книга Сказок снова откроется для всего леса!',
  ],
  spokenText:
    'Однажды над Слоговым лесом спустился сонный ветер: страницы Большой Книги Сказок закрылись, а шесть волшебных талисманов разлетелись по лесным полянам. Мудрый совёнок Умка позвал лисёнка Тишу на помощь. Умка летит впереди, показывает дорогу и загадывает у ворот задания про звуки, буквы и слова. Пройди все шесть глав, собери каждый талисман — и Большая Книга Сказок снова откроется для всего леса!',
} as const;

export const ADVENTURE_CHAPTERS: readonly AdventureChapterMeta[] = [
  {
    id: 1,
    title: 'Глава 1 · Первые буквы и слова',
    subtitle: 'Поляны 1–8: подготовка, А, М, П, Б, Д, Е, О — МАМА, ПАПА, БАБА, ДЕДА, ДОМ',
    storyGoal: 'Зажечь фонарики звуков в утреннем лесу',
    storyRewardTitle: 'Фонарик первых звуков',
    storyRewardEmoji: '🏮',
    storyParagraph:
      'В утреннем лесу погасли фонарики, и тропинка спряталась в тумане. Когда Тиша слушает первые звуки, находит буквы и читает слова о маме, папе, бабе и деде, фонарики один за другим загораются тёплым светом!',
    storyCompleteText: 'Фонарик зажёгся! Теперь утренняя тропа светится первыми звуками и словами.',
    levelNumbers: [1, 2, 3, 4, 5, 6, 7, 8],
  },
  {
    id: 2,
    title: 'Глава 2 · Первые слова',
    subtitle: 'Поляны 9–15: буквы У, И, Т, Н, К, С и слова ТУТ, НЕТ, КОТ, СОК',
    storyGoal: 'Починить мосты дружбы через лесной ручей',
    storyRewardTitle: 'Ключик от мостов',
    storyRewardEmoji: '🌉',
    storyParagraph:
      'Весенний ручей размыл тропу к книжной поляне. Новые буквы помогают Тише складывать слова и строить крепкие мостики, чтобы перебраться на другой берег и добыть Ключик от мостов.',
    storyCompleteText: 'Все мосты-слова крепко стоят! Путь к книжной поляне открыт.',
    levelNumbers: [9, 10, 11, 12, 13, 14, 15],
  },
  {
    id: 3,
    title: 'Глава 3 · Слова и слоги',
    subtitle: 'Поляны 16–22: буквы В, Ы, Л, Р, Я, Э, Г и чтение коротких слов',
    storyGoal: 'Собрать потерянные страницы лесной сказки',
    storyRewardTitle: 'Свиток слов',
    storyRewardEmoji: '📜',
    storyParagraph:
      'Озорной ветер рассыпал короткие слова прямо среди елей и цветов. Читаешь их вслух вместе с Умкой — и потерянные страницы возвращаются в волшебный Свиток слов.',
    storyCompleteText: 'Первые страницы снова вместе! Слова оживают прямо на тропе.',
    levelNumbers: [16, 17, 18, 19, 20, 21, 22],
  },
  {
    id: 4,
    title: 'Глава 4 · Предложения и звонкие буквы',
    subtitle: 'Поляны 23–29: повторение, буквы З, Ш, Ж, Ф, Х и любимые слова букваря',
    storyGoal: 'Принести угощения друзьям на лесной пикник',
    storyRewardTitle: 'Корзинка дружбы',
    storyRewardEmoji: '🧺',
    storyParagraph:
      'Лесные друзья готовят большой пикник, но потеряли список угощений. Тиша открывает ворота на полянах звонких букв, собирает вкусные слова и наполняет Корзинку дружбы.',
    storyCompleteText: 'Друзья рады угощениям! Поляна звучит песнями и добрыми историями.',
    levelNumbers: [23, 24, 25, 26, 27, 28, 29],
  },
  {
    id: 5,
    title: 'Глава 5 · Редкие буквы и тексты',
    subtitle: 'Поляны 30–36: буквы Ё, Й, Ч, Щ, Ц, Ю и поляна коротких текстов',
    storyGoal: 'Зажечь звёздный маяк на высоком холме',
    storyRewardTitle: 'Искра маяка',
    storyRewardEmoji: '✨',
    storyParagraph:
      'На высоком холме дремлет звёздный маяк — он просыпается только от редких букв и целых историй. Каждый правильный ответ зажигает огонёк и дарит Искру маяка.',
    storyCompleteText: 'Маяк светит над всем лесом! Тиша уже читает настоящие истории.',
    levelNumbers: [30, 31, 32, 33, 34, 35, 36],
  },
  {
    id: 6,
    title: 'Глава 6 · Знаки и большой финал',
    subtitle: 'Поляны 37–40: знаки Ь, Ъ и итоговое приключение по всему букварю',
    storyGoal: 'Открыть Большую Книгу Сказок для всего леса',
    storyRewardTitle: 'Книга Сказок',
    storyRewardEmoji: '📖',
    storyParagraph:
      'Вот и заветная поляна! Мягкий и твёрдый знаки — последние ключи к замку. Когда все тридцать три буквы собраны, Большая Книга Сказок открывается и будит весь лес!',
    storyCompleteText: 'Большая Книга Сказок открыта! Тиша и Умка разбудили весь Слоговой лес.',
    levelNumbers: [37, 38, 39, 40],
  },
];

export function getChapterForLevel(levelNumber: number): AdventureChapterMeta {
  return (
    ADVENTURE_CHAPTERS.find((chapter) => chapter.levelNumbers.includes(levelNumber)) ??
    ADVENTURE_CHAPTERS[0]
  );
}

export function isChapterFinalLevel(levelNumber: number): boolean {
  const chapter = getChapterForLevel(levelNumber);
  return chapter.levelNumbers[chapter.levelNumbers.length - 1] === levelNumber;
}

export function getAdventureStoryFullText(): string {
  const chapterLines = ADVENTURE_CHAPTERS.map(
    (ch) => `Глава ${ch.id}. ${ch.storyRewardTitle}. ${ch.storyParagraph}`
  );
  return [ADVENTURE_STORY_INTRO.spokenText, ...chapterLines].join(' ');
}

export function getAdventureStoryIntroText(): string {
  return ADVENTURE_STORY_INTRO.spokenText;
}

export function getAdventureChapterStoryText(chapterId: number): string {
  const chapter =
    ADVENTURE_CHAPTERS.find((item) => item.id === chapterId) ?? ADVENTURE_CHAPTERS[0];
  return `${chapter.storyRewardTitle}. ${chapter.storyParagraph}`;
}

export function getAdventureChapterCompleteText(chapterId: number): string {
  const chapter =
    ADVENTURE_CHAPTERS.find((item) => item.id === chapterId) ?? ADVENTURE_CHAPTERS[0];
  return chapter.storyCompleteText;
}

export interface AdventurePromptAudioPart {
  text: string;
  kind: 'phoneme' | 'syllable' | 'word' | 'sentence';
}

export type AdventureThemeId = 'meadow' | 'forest' | 'glade' | 'stream' | 'hill';
export type AdventureGateTopic = 'sound' | 'letter' | 'syllable' | 'meaning' | 'review' | 'merge';
export type AdventureOptionStyle = 'picture' | 'text';

export interface AdventureOption {
  id: string;
  /** Крупная надпись на карточке: буква, слог, слово или подпись к картинке. */
  label: string;
  /** Картинка-подсказка для picture-вариантов. */
  emoji?: string;
  /** Ключ акварельной иллюстрации «Слогомира», если она есть. */
  iconKey?: IllustrationKey;
  /** Что произносит голос, если вариант озвучивается. */
  audioText: string;
  correct: boolean;
}

export interface AdventureGateRound {
  /** Если не задан — используется prompt базового раунда ворот. */
  prompt?: string;
  promptAudioParts?: readonly AdventurePromptAudioPart[];
  optionStyle?: AdventureOptionStyle;
  options: AdventureOption[];
  requiresReading?: boolean;
}

export interface AdventureOptionBase {
  id: string;
  topic: Exclude<AdventureGateTopic, 'merge'>;
  prompt: string;
  /** Опциональная последовательность локальных клипов для составных заданий. */
  promptAudioParts?: readonly AdventurePromptAudioPart[];
  optionStyle: AdventureOptionStyle;
  options: AdventureOption[];
  /** true, если все надписи-варианты читаются из уже изученных букв урока. */
  requiresReading: boolean;
  /** Дополнительные раунды серии: тот же навык, но с новыми вариантами ответа. */
  extraRounds?: readonly AdventureGateRound[];
  /** Для ворот-повторений: откуда взят исходный материал. */
  reviewSourceLevelNumber?: number;
  reviewSourceGateId?: string;
  /** Если задан — это задание «лесного эха» для конкретной записи повторения. */
  reviewEchoKey?: string;
}

export interface ResolvedAdventureGateRound {
  roundIndex: number;
  roundCount: number;
  prompt: string;
  promptAudioParts?: readonly AdventurePromptAudioPart[];
  optionStyle: AdventureOptionStyle;
  options: AdventureOption[];
  requiresReading: boolean;
}

export interface AdventureChoiceGate extends AdventureOptionBase {
  kind: 'choice';
}

/**
 * Ворота-действие в мире пилота: «bubble» — фонарик-ответ, в который нужно
 * прыгнуть; «dweller» — домик жителя, у которого нужно остановиться и прыгнуть.
 */
export interface AdventureWorldPickGate extends AdventureOptionBase {
  kind: 'bubble' | 'dweller';
}

export type AdventureOptionGate = AdventureChoiceGate | AdventureWorldPickGate;

export interface AdventureMergeGate {
  id: string;
  kind: 'merge';
  topic: 'merge';
  prompt: string;
  parts: [string, string];
  result: string;
  requiresReading: boolean;
}

export type AdventureGate = AdventureOptionGate | AdventureMergeGate;

export function isAdventureWorldPickGate(
  gate: AdventureGate | null | undefined
): gate is AdventureWorldPickGate {
  return gate?.kind === 'bubble' || gate?.kind === 'dweller';
}

export interface AdventureLevelSpec {
  levelNumber: number;
  primerLessonNumber: number;
  chapter: 1 | 2 | 3 | 4 | 5 | 6;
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

const LEGACY_LEVEL_META: AdventureLevelMeta[] = [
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
  {
    levelNumber: 9,
    title: 'Поляна буквы П',
    subtitle: 'Короткий звук «п», мост ПА и слово ПАПА',
    theme: 'meadow',
    lastGate: 'review',
  },
  {
    levelNumber: 10,
    title: 'Поляна буквы Б',
    subtitle: 'Звонкий звук «б», мост БА и отличие от П',
    theme: 'forest',
    lastGate: 'review',
  },
  {
    levelNumber: 11,
    title: 'Поляна буквы Н',
    subtitle: 'Тянем «ннн», строим мост НА и ищем НО',
    theme: 'stream',
    lastGate: 'review',
  },
  {
    levelNumber: 12,
    title: 'Поляна буквы Т',
    subtitle: 'Звук «т», мост ТА и хлопаем слоги',
    theme: 'hill',
    lastGate: 'review',
  },
  {
    levelNumber: 13,
    title: 'Поляна буквы В',
    subtitle: 'Тянем «ввв», мост ВА и первые слоги',
    theme: 'glade',
    lastGate: 'review',
  },
  {
    levelNumber: 14,
    title: 'Поляна буквы Д',
    subtitle: 'Звук «д», мост ДА и слово ДОМ',
    theme: 'forest',
    lastGate: 'review',
  },
  {
    levelNumber: 15,
    title: 'Большая поляна повторения',
    subtitle: 'Повторяем М, П, Б, Н, Т, В, Д и читаем первые слова',
    theme: 'meadow',
    lastGate: 'review',
  },
  {
    levelNumber: 16,
    title: 'Поляна буквы Я',
    subtitle: 'Звук «йа», яблоко и мост НА',
    theme: 'glade',
    lastGate: 'review',
  },
  {
    levelNumber: 17,
    title: 'Поляна буквы С',
    subtitle: 'Тихий звук «ссс», мост СА и слово НОС',
    theme: 'stream',
    lastGate: 'review',
  },
  {
    levelNumber: 18,
    title: 'Поляна буквы Е',
    subtitle: 'Звук «йэ», лесная ель и слово ДОМА',
    theme: 'forest',
    lastGate: 'review',
  },
  {
    levelNumber: 19,
    title: 'Поляна буквы К',
    subtitle: 'Короткий звук «к», мост КО и слова КОТ, МАК',
    theme: 'hill',
    lastGate: 'review',
  },
  {
    levelNumber: 20,
    title: 'Поляна буквы Ф',
    subtitle: 'Звук «ффф», флаг и мост ВА',
    theme: 'meadow',
    lastGate: 'review',
  },
  {
    levelNumber: 21,
    title: 'Поляна буквы Г',
    subtitle: 'Звонкий звук «г», гриб и мост ПО',
    theme: 'forest',
    lastGate: 'review',
  },
  {
    levelNumber: 22,
    title: 'Поляна буквы Х',
    subtitle: 'Звук «ххх», тёплый хлеб и слова НОС, КОМ, МАК',
    theme: 'glade',
    lastGate: 'review',
  },
  {
    levelNumber: 23,
    title: 'Поляна слов и слогов',
    subtitle: 'Повторяем Я, С, Е, К, Ф, Г, Х и закрепляем слоги',
    theme: 'hill',
    lastGate: 'review',
  },
  {
    levelNumber: 24,
    title: 'Поляна буквы З',
    subtitle: 'Звонкий звук «ззз», слово ЗОНТ и пара З–С',
    theme: 'meadow',
    lastGate: 'review',
  },
  {
    levelNumber: 25,
    title: 'Поляна буквы Ш',
    subtitle: 'Тихий шипящий «шшш» и мост ША',
    theme: 'stream',
    lastGate: 'review',
  },
  {
    levelNumber: 26,
    title: 'Поляна буквы Ж',
    subtitle: 'Звонкий жучок «жжж» и слово ЖУК',
    theme: 'glade',
    lastGate: 'review',
  },
  {
    levelNumber: 27,
    title: 'Поляна буквы Л',
    subtitle: 'Звук «ллл», мост ЛА и слова ЛУНА, ЛИСА, МОЛОКО',
    theme: 'forest',
    lastGate: 'review',
  },
  {
    levelNumber: 28,
    title: 'Поляна буквы Р',
    subtitle: 'Звук «ррр», мост РА и слова РАМА, РЫБА, АРБУЗ',
    theme: 'hill',
    lastGate: 'review',
  },
  {
    levelNumber: 29,
    title: 'Большая поляна предложений',
    subtitle: 'Закрепляем З, Ш, Ж, Л, Р и читаем длинные слова',
    theme: 'meadow',
    lastGate: 'review',
  },
  {
    levelNumber: 30,
    title: 'Поляна буквы Ё',
    subtitle: 'Ударная «ё», лесная ёлка и слово ТЁПЛОЕ',
    theme: 'forest',
    lastGate: 'review',
  },
  {
    levelNumber: 31,
    title: 'Поляна буквы Й',
    subtitle: 'Короткий «й», йогурт и слово РЫЖИЙ',
    theme: 'stream',
    lastGate: 'review',
  },
  {
    levelNumber: 32,
    title: 'Поляна буквы Ч',
    subtitle: 'Мягкий «ч», чашка, туча и слово МЯЧ',
    theme: 'meadow',
    lastGate: 'review',
  },
  {
    levelNumber: 33,
    title: 'Поляна буквы Щ',
    subtitle: 'Долгий мягкий «щ» и речная ЩУКА',
    theme: 'stream',
    lastGate: 'review',
  },
  {
    levelNumber: 34,
    title: 'Поляна буквы Ц',
    subtitle: 'Твёрдый «ц», весёлый цирк и слово СОЛНЦЕ',
    theme: 'hill',
    lastGate: 'review',
  },
  {
    levelNumber: 35,
    title: 'Поляна буквы Ю',
    subtitle: 'Звук «йу» и крутящаяся ЮЛА',
    theme: 'glade',
    lastGate: 'review',
  },
  {
    levelNumber: 36,
    title: 'Поляна коротких текстов',
    subtitle: 'Повторяем Ё, Й, Ч, Щ, Ц, Ю и яркие слова',
    theme: 'meadow',
    lastGate: 'review',
  },
  {
    levelNumber: 37,
    title: 'Поляна мягкого\u00A0знака\u00A0Ь',
    subtitle: 'Знак-помощник смягчает слова СОЛЬ и ЕЛЬ',
    theme: 'forest',
    lastGate: 'review',
  },
  {
    levelNumber: 38,
    title: 'Поляна твёрдого\u00A0знака\u00A0Ъ',
    subtitle: 'Знак-разделитель — все 33 буквы открыты!',
    theme: 'hill',
    lastGate: 'review',
  },
  {
    levelNumber: 39,
    title: 'Финал 1: «Тихий вечер»',
    subtitle: 'Читаем любимые слова всего букваря у реки',
    theme: 'stream',
    lastGate: 'review',
  },
  {
    levelNumber: 40,
    title: 'Финал 2: «Утро с друзьями»',
    subtitle: 'Большое итоговое приключение — ты читаешь сам!',
    theme: 'meadow',
    lastGate: 'review',
  },
];

const LEGACY_LEVEL_META_BY_LEVEL = new Map<number, AdventureLevelMeta>(
  LEGACY_LEVEL_META.map((meta) => [meta.levelNumber, meta])
);

const LEGACY_LESSON_BY_LETTER = new Map<string, number>();
for (let lesson = 1; lesson <= 40; lesson++) {
  const letter = getLegacyPrimerLetterForLesson(lesson);
  if (letter) LEGACY_LESSON_BY_LETTER.set(letter, lesson);
}

/** Карта: новая буква → ключ старого набора ворот (плюс новые наборы для У, И, Ы, Э). */
const reviewConfigKey = (lessonNumber: number): number => (lessonNumber === 15 ? 115 : lessonNumber);

const CHAPTER_TWO_CONFIG_KEY_BY_LETTER: Record<string, number> = {
  У: 109,
  И: 110,
  Ы: 117,
  Э: 121,
};
for (const [letter, oldLesson] of LEGACY_LESSON_BY_LETTER.entries()) {
  if (oldLesson >= 9 && !CHAPTER_TWO_CONFIG_KEY_BY_LETTER[letter]) {
    CHAPTER_TWO_CONFIG_KEY_BY_LETTER[letter] = oldLesson;
  }
}

const NEW_FIRST_CHAPTER_META: Record<number, AdventureLevelMeta> = {
  2: {
    levelNumber: 2,
    title: 'Поляна буквы А',
    subtitle: 'Поём «ааа» и находим букву А среди похожих',
    theme: 'forest',
    syllableSource: 'quiz',
    lastGate: 'comprehension',
  },
  3: {
    levelNumber: 3,
    title: 'Поляна буквы М',
    subtitle: 'Собираем слог МА и читаем первое слово МАМА',
    theme: 'glade',
    syllableSource: 'merge',
    lastGate: 'review',
  },
  4: {
    levelNumber: 4,
    title: 'Поляна буквы П',
    subtitle: 'Короткий звук «п», слог ПА и слово ПАПА',
    theme: 'meadow',
    syllableSource: 'merge',
    lastGate: 'review',
  },
  5: {
    levelNumber: 5,
    title: 'Поляна буквы Б',
    subtitle: 'Звонкий звук «б», слог БА и слово БАБА',
    theme: 'forest',
    syllableSource: 'merge',
    lastGate: 'review',
  },
  6: {
    levelNumber: 6,
    title: 'Поляна буквы Д',
    subtitle: 'Звук «д», слог ДА и короткие слова ДА, ДАМ',
    theme: 'hill',
    syllableSource: 'merge',
    lastGate: 'review',
  },
  7: {
    levelNumber: 7,
    title: 'Поляна буквы Е',
    subtitle: 'Буква Е смягчает согласные: ДЕДА, ЕДА, МЕД, ЕМ',
    theme: 'glade',
    syllableSource: 'quiz',
    lastGate: 'review',
  },
  8: {
    levelNumber: 8,
    title: 'Поляна буквы О',
    subtitle: 'Звук «ооо», слог ДО и слова ДОМ, ДОМА, ОБЕД',
    theme: 'meadow',
    syllableSource: 'quiz',
    lastGate: 'review',
  },
};

const NEW_REVIEW_META: Record<number, AdventureLevelMeta> = {
  15: {
    levelNumber: 15,
    title: 'Большая поляна повторения',
    subtitle: 'Повторяем А, М, П, Б, Д, Е, О, У, И, Т, Н, К, С и читаем первые слова',
    theme: 'meadow',
    lastGate: 'review',
  },
  23: {
    levelNumber: 23,
    title: 'Поляна слов и слогов',
    subtitle: 'Повторяем В, Ы, Л, Р, Я, Э, Г и закрепляем слоги',
    theme: 'hill',
    lastGate: 'review',
  },
  29: {
    levelNumber: 29,
    title: 'Большая поляна предложений',
    subtitle: 'Закрепляем З, Ш, Ж, Ф, Х и читаем длинные слова',
    theme: 'meadow',
    lastGate: 'review',
  },
};

function buildOrderedLevelMeta(): AdventureLevelMeta[] {
  const legacyByLetter = new Map<string, AdventureLevelMeta>();
  for (const [letter, oldLesson] of LEGACY_LESSON_BY_LETTER.entries()) {
    const oldMeta = LEGACY_LEVEL_META_BY_LEVEL.get(oldLesson);
    if (oldMeta) legacyByLetter.set(letter, oldMeta);
  }
  const ordered: AdventureLevelMeta[] = [];
  for (let levelNumber = 1; levelNumber <= 40; levelNumber++) {
    if (levelNumber === 1) {
      ordered.push({ ...LEGACY_LEVEL_META_BY_LEVEL.get(1)!, levelNumber });
      continue;
    }
    if (NEW_FIRST_CHAPTER_META[levelNumber]) {
      ordered.push(NEW_FIRST_CHAPTER_META[levelNumber]);
      continue;
    }
    if (NEW_REVIEW_META[levelNumber]) {
      ordered.push(NEW_REVIEW_META[levelNumber]);
      continue;
    }
    const letter = getPrimerLesson(levelNumber)?.targetLetter ?? null;
    if (letter) {
      const oldMeta = legacyByLetter.get(letter);
      if (oldMeta) {
        ordered.push({
          ...oldMeta,
          levelNumber,
          subtitle:
            letter === 'Р'
              ? 'Звук «ррр», мост РА и слова РАМА, РЫБА, РУКА'
              : oldMeta.subtitle,
        });
        continue;
      }
    }
    const legacy = LEGACY_LEVEL_META_BY_LEVEL.get(levelNumber);
    if (!legacy) throw new Error(`Missing adventure metadata for level ${levelNumber}`);
    ordered.push({ ...legacy, levelNumber });
  }
  return ordered;
}

const LEVEL_META: AdventureLevelMeta[] = buildOrderedLevelMeta();

function fromPictureOptions(options: PilotPictureOption[]): AdventureOption[] {
  return options.map((option) => ({
    id: option.id,
    label: option.label,
    emoji: option.emoji,
    iconKey: option.iconKey,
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
  requiresReading: boolean,
  promptAudioParts?: readonly AdventurePromptAudioPart[]
): AdventureChoiceGate {
  return { id, kind: 'choice', topic, prompt, promptAudioParts, optionStyle, options, requiresReading };
}

/**
 * Пилот мировых заданий на полянах 1–3: варианты ответа вынесены в мир.
 * Чередуем фонарики («bubble») и домики жителей («dweller»).
 */
const PILOT_WORLD_GATE_KINDS: Record<number, readonly ('bubble' | 'dweller')[]> = {
  1: ['bubble', 'dweller', 'bubble'],
  2: ['bubble', 'dweller', 'bubble', 'dweller'],
  3: ['bubble', 'dweller', 'bubble', 'dweller'],
};

function toWorldPickGate(
  gate: AdventureChoiceGate,
  kind: 'bubble' | 'dweller'
): AdventureWorldPickGate {
  return {
    id: gate.id,
    kind,
    topic: gate.topic,
    prompt: gate.prompt,
    promptAudioParts: gate.promptAudioParts,
    optionStyle: gate.optionStyle,
    options: gate.options,
    requiresReading: gate.requiresReading,
    extraRounds: gate.extraRounds,
  };
}

function applyPilotWorldGates(levelNumber: number, gates: AdventureGate[]): AdventureGate[] {
  const kinds = PILOT_WORLD_GATE_KINDS[levelNumber];
  if (!kinds) return gates;
  return gates.map((gate, index) => {
    const kind = kinds[index];
    return kind && gate.kind === 'choice' ? toWorldPickGate(gate, kind) : gate;
  });
}

function buildTextOptions(choices: string[], correctChoice: string, prefix: string): AdventureOption[] {
  return choices.map((choice, index) => ({
    id: `${prefix}_${index}`,
    label: choice,
    audioText: choice.toLowerCase(),
    correct: choice === correctChoice,
  }));
}

function buildChapterTwoLevel(meta: AdventureLevelMeta): AdventureLevelSpec | null {
  const lessonNumber = meta.levelNumber;
  const spec = getPrimerLesson(lessonNumber);
  if (!spec) return null;
  const letter = spec.targetLetter ?? null;
  const mergePrompt = 'Протяни звук и прочитай слог.';

  const configs: Record<number, AdventureGate[]> = {
    115: [
      buildChoiceGate('gate_sound', 'sound', 'Какое слово начинается со звука «к»?', 'picture', [
        { id: 's115_cat', label: 'Кот', emoji: '🐱', iconKey: 'cat', audioText: 'кот', correct: true },
        { id: 's115_mom', label: 'Мама', emoji: '👩', iconKey: 'mom', audioText: 'мама', correct: false },
        { id: 's115_house', label: 'Дом', emoji: '🏠', iconKey: 'house', audioText: 'дом', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву К.', 'text', buildTextOptions(['К', 'С', 'О'], 'К', 'l115'), false),
      buildChoiceGate(
        'gate_syllable',
        'syllable',
        'Найди слово «КОТ»',
        'text',
        buildTextOptions(['КОТ', 'СОК', 'ДОМ'], 'КОТ', 'sy115'),
        true
      ),
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «МАМА»',
        'text',
        buildTextOptions(['МАМА', 'ПАПА', 'БАБА'], 'МАМА', 'f115'),
        true
      ),
    ],
    109: [
      buildChoiceGate('gate_sound', 'sound', 'Какое слово начинается со звука «ууу»?', 'picture', [
        { id: 's109_snail', label: 'Улитка', emoji: '🐌', audioText: 'улитка', correct: true },
        { id: 's109_cat', label: 'Кот', emoji: '🐱', iconKey: 'cat', audioText: 'кот', correct: false },
        { id: 's109_house', label: 'Дом', emoji: '🏠', iconKey: 'house', audioText: 'дом', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву У.', 'text', buildTextOptions(['У', 'А', 'О'], 'У', 'l109'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['М', 'У'], result: 'МУ', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «УМ»',
        'text',
        buildTextOptions(['УМ', 'АУ', 'МА'], 'УМ', 'f109'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'ум', kind: 'word' },
        ]
      ),
    ],
    110: [
      buildChoiceGate('gate_sound', 'sound', 'Какое слово начинается со звука «иии»?', 'picture', [
        { id: 's110_needle', label: 'Игла', emoji: '🪡', audioText: 'игла', correct: true },
        { id: 's110_cat', label: 'Кот', emoji: '🐱', iconKey: 'cat', audioText: 'кот', correct: false },
        { id: 's110_house', label: 'Дом', emoji: '🏠', iconKey: 'house', audioText: 'дом', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву И.', 'text', buildTextOptions(['И', 'У', 'М'], 'И', 'l110'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['М', 'И'], result: 'МИ', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «МИ»',
        'text',
        buildTextOptions(['МИ', 'МА', 'МУ'], 'МИ', 'f110'),
        true,
        [
          { text: 'Прочитай слоги.', kind: 'sentence' },
          { text: 'ми', kind: 'syllable' },
        ]
      ),
    ],
    117: [
      buildChoiceGate('gate_sound', 'sound', 'В каком слове слышно «ыыы»?', 'picture', [
        { id: 's117_soap', label: 'Мыло', emoji: '🧼', iconKey: 'soap', audioText: 'мыло', correct: true },
        { id: 's117_house', label: 'Дом', emoji: '🏠', iconKey: 'house', audioText: 'дом', correct: false },
        { id: 's117_cat', label: 'Кот', emoji: '🐱', iconKey: 'cat', audioText: 'кот', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Ы.', 'text', buildTextOptions(['Ы', 'И', 'У'], 'Ы', 'l117'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['М', 'Ы'], result: 'МЫ', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «СЫН»',
        'text',
        buildTextOptions(['СЫН', 'СОН', 'КОТ'], 'СЫН', 'f117'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'сын', kind: 'word' },
        ]
      ),
    ],
    121: [
      buildChoiceGate('gate_sound', 'sound', 'Какое слово начинается со звука «эээ»?', 'picture', [
        { id: 's121_echo', label: 'Эхо', emoji: '🏔️', audioText: 'эхо', correct: true },
        { id: 's121_mom', label: 'Мама', emoji: '👩', iconKey: 'mom', audioText: 'мама', correct: false },
        { id: 's121_fish', label: 'Рыба', emoji: '🐟', iconKey: 'fish', audioText: 'рыба', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Э.', 'text', buildTextOptions(['Э', 'О', 'Е'], 'Э', 'l121'), false),
      buildChoiceGate(
        'gate_syllable',
        'syllable',
        'Найди слово «ЭТО»',
        'text',
        buildTextOptions(['ЭТО', 'ЭТА', 'ЭТИ'], 'ЭТО', 'sy121'),
        true,
        [
          { text: 'Прочитай слово.', kind: 'sentence' },
          { text: 'это', kind: 'word' },
        ]
      ),
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «ЭТИ»',
        'text',
        buildTextOptions(['ЭТИ', 'ЭТО', 'ЭТА'], 'ЭТИ', 'f121'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'эти', kind: 'word' },
        ]
      ),
    ],
    9: [
      buildChoiceGate('gate_sound', 'sound', 'Найди звук п', 'text', buildTextOptions(['П', 'Б', 'Т'], 'П', 's9'), false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву П.', 'text', buildTextOptions(['Н', 'П', 'Г'], 'П', 'l9'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['П', 'А'], result: 'ПА', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «ПАПА»',
        'text',
        buildTextOptions(['ПАПА', 'МАМА', 'АУ'], 'ПАПА', 'f9'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'папа', kind: 'word' },
        ]
      ),
    ],
    10: [
      buildChoiceGate('gate_sound', 'sound', 'Найди звук б', 'text', buildTextOptions(['П', 'Б', 'В'], 'Б', 's10'), false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Б.', 'text', buildTextOptions(['Б', 'В', 'Р'], 'Б', 'l10'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['Б', 'А'], result: 'БА', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'syllable',
        'Найди слог «БА»',
        'text',
        buildTextOptions(['ПА', 'БА', 'МА'], 'БА', 'f10'),
        true,
        [
          { text: 'Прочитай слоги.', kind: 'sentence' },
          { text: 'ба', kind: 'syllable' },
        ]
      ),
    ],
    11: [
      buildChoiceGate('gate_sound', 'sound', 'Найди слово со звуком ннн', 'picture', [
        { id: 's11_moon', label: 'Луна', emoji: '🌙', iconKey: 'moon', audioText: 'луна', correct: true },
        { id: 's11_cat', label: 'Кот', emoji: '🐱', iconKey: 'cat', audioText: 'кот', correct: false },
        { id: 's11_house', label: 'Дом', emoji: '🏠', iconKey: 'house', audioText: 'дом', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Н.', 'text', buildTextOptions(['И', 'Н', 'П'], 'Н', 'l11'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['Н', 'А'], result: 'НА', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'syllable',
        'Найди слог «НО»',
        'text',
        buildTextOptions(['НА', 'НО', 'МО'], 'НО', 'f11'),
        true,
        [
          { text: 'Прочитай слоги.', kind: 'sentence' },
          { text: 'но', kind: 'syllable' },
        ]
      ),
    ],
    12: [
      buildChoiceGate('gate_sound', 'sound', 'Найди звук т', 'text', buildTextOptions(['П', 'Н', 'Т'], 'Т', 's12'), false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Т.', 'text', buildTextOptions(['Т', 'П', 'Г'], 'Т', 'l12'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['Т', 'А'], result: 'ТА', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'meaning',
        'Сколько слогов в слове КОТ? Прохлопай!',
        'text',
        buildTextOptions(['Один слог', 'Два слога', 'Три слога'], 'Один слог', 'f12'),
        false
      ),
    ],
    13: [
      buildChoiceGate('gate_sound', 'sound', 'Найди звук ввв', 'text', buildTextOptions(['Б', 'В', 'М'], 'В', 's13'), false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву В.', 'text', buildTextOptions(['В', 'Б', 'Р'], 'В', 'l13'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['В', 'А'], result: 'ВА', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'syllable',
        'Найди слог «ВА»',
        'text',
        buildTextOptions(['БА', 'ВА', 'ПА'], 'ВА', 'f13'),
        true,
        [
          { text: 'Прочитай слоги.', kind: 'sentence' },
          { text: 'ва', kind: 'syllable' },
        ]
      ),
    ],
    14: [
      buildChoiceGate('gate_sound', 'sound', 'Найди слово со звуком д', 'picture', [
        { id: 's14_house', label: 'Дом', emoji: '🏠', iconKey: 'house', audioText: 'дом', correct: true },
        { id: 's14_soap', label: 'Мыло', emoji: '🧼', iconKey: 'soap', audioText: 'мыло', correct: false },
        { id: 's14_fox', label: 'Лиса', emoji: '🦊', iconKey: 'fox', audioText: 'лиса', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Д.', 'text', buildTextOptions(['А', 'Д', 'Л'], 'Д', 'l14'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['Д', 'А'], result: 'ДА', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «ДОМ»',
        'text',
        buildTextOptions(['ДОМ', 'ДА', 'ВОДА'], 'ДОМ', 'f14'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'дом', kind: 'word' },
        ]
      ),
    ],
    15: [
      buildChoiceGate('gate_sound', 'sound', 'Найди слово со звуком ммм', 'picture', [
        { id: 's15_mom', label: 'Мама', emoji: '👩', iconKey: 'mom', audioText: 'мама', correct: true },
        { id: 's15_water', label: 'Вода', emoji: '💧', iconKey: 'water', audioText: 'вода', correct: false },
        { id: 's15_cat', label: 'Кот', emoji: '🐱', iconKey: 'cat', audioText: 'кот', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву В.', 'text', buildTextOptions(['В', 'Б', 'П'], 'В', 'l15'), false),
      buildChoiceGate(
        'gate_syllable',
        'syllable',
        'Найди слог «ДА»',
        'text',
        buildTextOptions(['ДА', 'БА', 'ПА'], 'ДА', 'sy15'),
        true,
        [
          { text: 'Прочитай слоги.', kind: 'sentence' },
          { text: 'да', kind: 'syllable' },
        ]
      ),
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «ВОДА»',
        'text',
        buildTextOptions(['ВОДА', 'ДОМ', 'ПАПА'], 'ВОДА', 'f15'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'вода', kind: 'word' },
        ]
      ),
    ],
    16: [
      buildChoiceGate('gate_sound', 'sound', 'Найди звук йа', 'picture', [
        { id: 's16_apple', label: 'Яблоко', emoji: '🍎', audioText: 'яблоко', correct: true },
        { id: 's16_house', label: 'Дом', emoji: '🏠', iconKey: 'house', audioText: 'дом', correct: false },
        { id: 's16_moon', label: 'Луна', emoji: '🌙', iconKey: 'moon', audioText: 'луна', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Я.', 'text', buildTextOptions(['Я', 'А', 'П'], 'Я', 'l16'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['Н', 'А'], result: 'НА', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «ПАПА»',
        'text',
        buildTextOptions(['ПАПА', 'ВОДА', 'ДОМ'], 'ПАПА', 'f16'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'папа', kind: 'word' },
        ]
      ),
    ],
    17: [
      buildChoiceGate('gate_sound', 'sound', 'Какое слово начинается со звука ссс?', 'picture', [
        { id: 's17_sun', label: 'Солнце', emoji: '☀️', iconKey: 'sun', audioText: 'солнце', correct: true },
        { id: 's17_moon', label: 'Луна', emoji: '🌙', iconKey: 'moon', audioText: 'луна', correct: false },
        { id: 's17_fish', label: 'Рыба', emoji: '🐟', iconKey: 'fish', audioText: 'рыба', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву С.', 'text', buildTextOptions(['С', 'О', 'Э'], 'С', 'l17'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['С', 'А'], result: 'СА', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «НОС»',
        'text',
        buildTextOptions(['НОС', 'ДОМ', 'СОК'], 'НОС', 'f17'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'нос', kind: 'word' },
        ]
      ),
    ],
    18: [
      buildChoiceGate('gate_sound', 'sound', 'Найди звук йэ', 'picture', [
        { id: 's18_spruce', label: 'Ель', emoji: '🌲', audioText: 'ель', correct: true },
        { id: 's18_house', label: 'Дом', emoji: '🏠', iconKey: 'house', audioText: 'дом', correct: false },
        { id: 's18_cat', label: 'Кот', emoji: '🐱', iconKey: 'cat', audioText: 'кот', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Е.', 'text', buildTextOptions(['Е', 'Э', 'Б'], 'Е', 'l18'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['Д', 'О'], result: 'ДО', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «ДОМА»',
        'text',
        buildTextOptions(['ДОМА', 'ВОДА', 'НОС'], 'ДОМА', 'f18'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'дома', kind: 'word' },
        ]
      ),
    ],
    19: [
      buildChoiceGate('gate_sound', 'sound', 'Какое слово начинается со звука к?', 'picture', [
        { id: 's19_cat', label: 'Кот', emoji: '🐱', iconKey: 'cat', audioText: 'кот', correct: true },
        { id: 's19_fox', label: 'Лиса', emoji: '🦊', iconKey: 'fox', audioText: 'лиса', correct: false },
        { id: 's19_soap', label: 'Мыло', emoji: '🧼', iconKey: 'soap', audioText: 'мыло', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву К.', 'text', buildTextOptions(['К', 'П', 'Н'], 'К', 'l19'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['К', 'О'], result: 'КО', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «МАК»',
        'text',
        buildTextOptions(['МАК', 'КОТ', 'КОМ'], 'МАК', 'f19'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'мак', kind: 'word' },
        ]
      ),
    ],
    20: [
      buildChoiceGate('gate_sound', 'sound', 'Найди звук ффф', 'picture', [
        { id: 's20_flag', label: 'Флаг', emoji: '🚩', audioText: 'флаг', correct: true },
        { id: 's20_house', label: 'Дом', emoji: '🏠', iconKey: 'house', audioText: 'дом', correct: false },
        { id: 's20_cat', label: 'Кот', emoji: '🐱', iconKey: 'cat', audioText: 'кот', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Ф.', 'text', buildTextOptions(['Ф', 'О', 'Т'], 'Ф', 'l20'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['В', 'А'], result: 'ВА', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «КОМ»',
        'text',
        buildTextOptions(['КОМ', 'НОС', 'МАК'], 'КОМ', 'f20'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'ком', kind: 'word' },
        ]
      ),
    ],
    21: [
      buildChoiceGate('gate_sound', 'sound', 'Найди звук г', 'picture', [
        { id: 's21_mushroom', label: 'Гриб', emoji: '🍄', audioText: 'гриб', correct: true },
        { id: 's21_sun', label: 'Солнце', emoji: '☀️', iconKey: 'sun', audioText: 'солнце', correct: false },
        { id: 's21_house', label: 'Дом', emoji: '🏠', iconKey: 'house', audioText: 'дом', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Г.', 'text', buildTextOptions(['Г', 'П', 'Т'], 'Г', 'l21'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['П', 'О'], result: 'ПО', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «КОТ»',
        'text',
        buildTextOptions(['КОТ', 'ДОМ', 'МАК'], 'КОТ', 'f21'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'кот', kind: 'word' },
        ]
      ),
    ],
    22: [
      buildChoiceGate('gate_sound', 'sound', 'Найди звук ххх', 'picture', [
        { id: 's22_bread', label: 'Хлеб', emoji: '🍞', audioText: 'хлеб', correct: true },
        { id: 's22_cat', label: 'Кот', emoji: '🐱', iconKey: 'cat', audioText: 'кот', correct: false },
        { id: 's22_water', label: 'Вода', emoji: '💧', iconKey: 'water', audioText: 'вода', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Х.', 'text', buildTextOptions(['Х', 'К', 'Т'], 'Х', 'l22'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['Б', 'А'], result: 'БА', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «НОС»',
        'text',
        buildTextOptions(['НОС', 'КОМ', 'МАК'], 'НОС', 'f22'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'нос', kind: 'word' },
        ]
      ),
    ],
    23: [
      buildChoiceGate('gate_sound', 'sound', 'Какое слово начинается со звука к?', 'picture', [
        { id: 's23_cat', label: 'Кот', emoji: '🐱', iconKey: 'cat', audioText: 'кот', correct: true },
        { id: 's23_house', label: 'Дом', emoji: '🏠', iconKey: 'house', audioText: 'дом', correct: false },
        { id: 's23_water', label: 'Вода', emoji: '💧', iconKey: 'water', audioText: 'вода', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Ф.', 'text', buildTextOptions(['Ф', 'В', 'О'], 'Ф', 'l23'), false),
      buildChoiceGate(
        'gate_syllable',
        'syllable',
        'Найди слог «КО»',
        'text',
        buildTextOptions(['КО', 'СА', 'БА'], 'КО', 'sy23'),
        true,
        [
          { text: 'Прочитай слоги.', kind: 'sentence' },
          { text: 'ко', kind: 'syllable' },
        ]
      ),
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «КОТ»',
        'text',
        buildTextOptions(['КОТ', 'МАК', 'НОС'], 'КОТ', 'f23'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'кот', kind: 'word' },
        ]
      ),
    ],
    24: [
      buildChoiceGate('gate_sound', 'sound', 'Найди слово со звуком ззз', 'picture', [
        { id: 's24_umbrella', label: 'Зонт', emoji: '☂️', audioText: 'зонт', correct: true },
        { id: 's24_cat', label: 'Кот', emoji: '🐱', iconKey: 'cat', audioText: 'кот', correct: false },
        { id: 's24_house', label: 'Дом', emoji: '🏠', iconKey: 'house', audioText: 'дом', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву З.', 'text', buildTextOptions(['З', 'Э', 'В'], 'З', 'l24'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['С', 'А'], result: 'СА', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «ЗОНТ»',
        'text',
        buildTextOptions(['ЗОНТ', 'КОТ', 'НОС'], 'ЗОНТ', 'f24'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'зонт', kind: 'word' },
        ]
      ),
    ],
    25: [
      buildChoiceGate('gate_sound', 'sound', 'Найди звук шшш', 'text', buildTextOptions(['Ш', 'С', 'З'], 'Ш', 's25'), false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Ш.', 'text', buildTextOptions(['Ш', 'Т', 'П'], 'Ш', 'l25'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['Ш', 'А'], result: 'ША', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «ЗОНТ»',
        'text',
        buildTextOptions(['ЗОНТ', 'КОМ', 'ДОМА'], 'ЗОНТ', 'f25'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'зонт', kind: 'word' },
        ]
      ),
    ],
    26: [
      buildChoiceGate('gate_sound', 'sound', 'Найди звук жжж', 'picture', [
        { id: 's26_bug', label: 'Жук', emoji: '🐞', audioText: 'жук', correct: true },
        { id: 's26_umbrella', label: 'Зонт', emoji: '☂️', audioText: 'зонт', correct: false },
        { id: 's26_cat', label: 'Кот', emoji: '🐱', iconKey: 'cat', audioText: 'кот', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Ж.', 'text', buildTextOptions(['Ж', 'Х', 'К'], 'Ж', 'l26'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['Ш', 'А'], result: 'ША', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «ЖУК»',
        'text',
        buildTextOptions(['ЖУК', 'ЗОНТ', 'МАК'], 'ЖУК', 'f26'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'жук', kind: 'word' },
        ]
      ),
    ],
    27: [
      buildChoiceGate('gate_sound', 'sound', 'Какое слово начинается со звука ллл?', 'picture', [
        { id: 's27_moon', label: 'Луна', emoji: '🌙', iconKey: 'moon', audioText: 'луна', correct: true },
        { id: 's27_cat', label: 'Кот', emoji: '🐱', iconKey: 'cat', audioText: 'кот', correct: false },
        { id: 's27_umbrella', label: 'Зонт', emoji: '☂️', audioText: 'зонт', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Л.', 'text', buildTextOptions(['Л', 'П', 'Д'], 'Л', 'l27'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['Л', 'А'], result: 'ЛА', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «МОЛОКО»',
        'text',
        buildTextOptions(['МОЛОКО', 'ЛУНА', 'ЛИСА'], 'МОЛОКО', 'f27'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'молоко', kind: 'word' },
        ]
      ),
    ],
    28: [
      buildChoiceGate('gate_sound', 'sound', 'Какое слово начинается со звука ррр?', 'picture', [
        { id: 's28_fish', label: 'Рыба', emoji: '🐟', iconKey: 'fish', audioText: 'рыба', correct: true },
        { id: 's28_fox', label: 'Лиса', emoji: '🦊', iconKey: 'fox', audioText: 'лиса', correct: false },
        { id: 's28_moon', label: 'Луна', emoji: '🌙', iconKey: 'moon', audioText: 'луна', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Р.', 'text', buildTextOptions(['Р', 'П', 'В'], 'Р', 'l28'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['Р', 'А'], result: 'РА', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «РАМА»',
        'text',
        buildTextOptions(['РАМА', 'РЫБА', 'НОРА'], 'РАМА', 'f28'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'рама', kind: 'word' },
        ]
      ),
    ],
    29: [
      buildChoiceGate('gate_sound', 'sound', 'Найди слово со звуком ррр', 'picture', [
        { id: 's29_frame', label: 'Рама', emoji: '🖼️', iconKey: 'frame', audioText: 'рама', correct: true },
        { id: 's29_soap', label: 'Мыло', emoji: '🧼', iconKey: 'soap', audioText: 'мыло', correct: false },
        { id: 's29_cat', label: 'Кот', emoji: '🐱', iconKey: 'cat', audioText: 'кот', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Л.', 'text', buildTextOptions(['Л', 'Д', 'А'], 'Л', 'l29'), false),
      buildChoiceGate(
        'gate_syllable',
        'syllable',
        'Найди слог «РЫ»',
        'text',
        buildTextOptions(['РЫ', 'РА', 'ЛА'], 'РЫ', 'sy29'),
        true,
        [
          { text: 'Прочитай слоги.', kind: 'sentence' },
          { text: 'ры', kind: 'syllable' },
        ]
      ),
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «ЛИМОН»',
        'text',
        buildTextOptions(['ЛИМОН', 'МЫЛО', 'НОРА'], 'ЛИМОН', 'f29'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'лимон', kind: 'word' },
        ]
      ),
    ],
    30: [
      buildChoiceGate('gate_sound', 'sound', 'Найди звук йо', 'picture', [
        { id: 's30_tree', label: 'Ёлка', emoji: '🎄', audioText: 'ёлка', correct: true },
        { id: 's30_cat', label: 'Кот', emoji: '🐱', iconKey: 'cat', audioText: 'кот', correct: false },
        { id: 's30_house', label: 'Дом', emoji: '🏠', iconKey: 'house', audioText: 'дом', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Ё.', 'text', buildTextOptions(['Ё', 'Е', 'Э'], 'Ё', 'l30'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['Л', 'О'], result: 'ЛО', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «ЁЛКА»',
        'text',
        buildTextOptions(['ЁЛКА', 'ТЁПЛОЕ', 'ЛУНА'], 'ЁЛКА', 'f30'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'ёлка', kind: 'word' },
        ]
      ),
    ],
    31: [
      buildChoiceGate('gate_sound', 'sound', 'Найди звук й', 'picture', [
        { id: 's31_yogurt', label: 'Йогурт', emoji: '🥛', audioText: 'йогурт', correct: true },
        { id: 's31_moon', label: 'Луна', emoji: '🌙', iconKey: 'moon', audioText: 'луна', correct: false },
        { id: 's31_fish', label: 'Рыба', emoji: '🐟', iconKey: 'fish', audioText: 'рыба', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Й.', 'text', buildTextOptions(['Й', 'И', 'Н'], 'Й', 'l31'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['Л', 'И'], result: 'ЛИ', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «РЫЖИЙ»',
        'text',
        buildTextOptions(['РЫЖИЙ', 'ЙОГУРТ', 'ЛИМОН'], 'РЫЖИЙ', 'f31'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'рыжий', kind: 'word' },
        ]
      ),
    ],
    32: [
      buildChoiceGate('gate_sound', 'sound', 'Найди звук ч', 'picture', [
        { id: 's32_cup', label: 'Чашка', emoji: '☕', audioText: 'чашка', correct: true },
        { id: 's32_moon', label: 'Луна', emoji: '🌙', iconKey: 'moon', audioText: 'луна', correct: false },
        { id: 's32_fish', label: 'Рыба', emoji: '🐟', iconKey: 'fish', audioText: 'рыба', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Ч.', 'text', buildTextOptions(['Ч', 'Т', 'Г'], 'Ч', 'l32'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['Л', 'У'], result: 'ЛУ', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «МЯЧ»',
        'text',
        buildTextOptions(['МЯЧ', 'ТУЧА', 'ЧАШКА'], 'МЯЧ', 'f32'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'мяч', kind: 'word' },
        ]
      ),
    ],
    33: [
      buildChoiceGate('gate_sound', 'sound', 'Найди звук щщщ', 'picture', [
        { id: 's33_pike', label: 'Щука', emoji: '🐟', audioText: 'щука', correct: true },
        { id: 's33_cat', label: 'Кот', emoji: '🐱', iconKey: 'cat', audioText: 'кот', correct: false },
        { id: 's33_fox', label: 'Лиса', emoji: '🦊', iconKey: 'fox', audioText: 'лиса', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Щ.', 'text', buildTextOptions(['Щ', 'Ш', 'Ц'], 'Щ', 'l33'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['Ш', 'А'], result: 'ША', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «ЩУКА»',
        'text',
        buildTextOptions(['ЩУКА', 'ТУЧА', 'РЫБА'], 'ЩУКА', 'f33'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'щука', kind: 'word' },
        ]
      ),
    ],
    34: [
      buildChoiceGate('gate_sound', 'sound', 'Найди звук ц', 'picture', [
        { id: 's34_circus', label: 'Цирк', emoji: '🎪', audioText: 'цирк', correct: true },
        { id: 's34_house', label: 'Дом', emoji: '🏠', iconKey: 'house', audioText: 'дом', correct: false },
        { id: 's34_moon', label: 'Луна', emoji: '🌙', iconKey: 'moon', audioText: 'луна', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Ц.', 'text', buildTextOptions(['Ц', 'Щ', 'И'], 'Ц', 'l34'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['Р', 'О'], result: 'РО', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «СОЛНЦЕ»',
        'text',
        buildTextOptions(['СОЛНЦЕ', 'ЦИРК', 'ЧАШКА'], 'СОЛНЦЕ', 'f34'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'солнце', kind: 'word' },
        ]
      ),
    ],
    35: [
      buildChoiceGate('gate_sound', 'sound', 'Найди звук йу', 'picture', [
        { id: 's35_top', label: 'Юла', emoji: '🪀', audioText: 'юла', correct: true },
        { id: 's35_fox', label: 'Лиса', emoji: '🦊', iconKey: 'fox', audioText: 'лиса', correct: false },
        { id: 's35_soap', label: 'Мыло', emoji: '🧼', iconKey: 'soap', audioText: 'мыло', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Ю.', 'text', buildTextOptions(['Ю', 'О', 'Я'], 'Ю', 'l35'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['Л', 'У'], result: 'ЛУ', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «ЮЛА»',
        'text',
        buildTextOptions(['ЮЛА', 'СОЛНЦЕ', 'ЩУКА'], 'ЮЛА', 'f35'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'юла', kind: 'word' },
        ]
      ),
    ],
    36: [
      buildChoiceGate('gate_sound', 'sound', 'Найди слово со звуком ссс', 'picture', [
        { id: 's36_sun', label: 'Солнце', emoji: '☀️', iconKey: 'sun', audioText: 'солнце', correct: true },
        { id: 's36_fish', label: 'Рыба', emoji: '🐟', iconKey: 'fish', audioText: 'рыба', correct: false },
        { id: 's36_house', label: 'Дом', emoji: '🏠', iconKey: 'house', audioText: 'дом', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Ч.', 'text', buildTextOptions(['Ч', 'Ц', 'Щ'], 'Ч', 'l36'), false),
      buildChoiceGate(
        'gate_syllable',
        'syllable',
        'Найди слог «ЛУ»',
        'text',
        buildTextOptions(['ЛУ', 'ЛА', 'ЛИ'], 'ЛУ', 'sy36'),
        true,
        [
          { text: 'Прочитай слоги.', kind: 'sentence' },
          { text: 'лу', kind: 'syllable' },
        ]
      ),
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «ЯРКОЕ»',
        'text',
        buildTextOptions(['ЯРКОЕ', 'ТЁПЛОЕ', 'БЕЛКА'], 'ЯРКОЕ', 'f36'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'яркое', kind: 'word' },
        ]
      ),
    ],
    37: [
      buildChoiceGate(
        'gate_sound',
        'meaning',
        'Какая буква никогда не стоит в начале обычных русских слов?',
        'text',
        buildTextOptions(['Ь', 'А', 'М'], 'Ь', 's37'),
        false
      ),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Ь.', 'text', buildTextOptions(['Ь', 'Б', 'Р'], 'Ь', 'l37'), false),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['Л', 'И'], result: 'ЛИ', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «СОЛЬ»',
        'text',
        buildTextOptions(['СОЛЬ', 'ЕЛЬ', 'ЛЕС'], 'СОЛЬ', 'f37'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'соль', kind: 'word' },
        ]
      ),
    ],
    38: [
      buildChoiceGate('gate_sound', 'letter', 'Найди букву Ъ.', 'text', buildTextOptions(['Ъ', 'Ь', 'Г'], 'Ъ', 's38'), false),
      buildChoiceGate(
        'gate_letter',
        'review',
        'Найди слово «ПОДЪЕЗД»',
        'text',
        buildTextOptions(['ПОДЪЕЗД', 'ДОМ', 'НОЧЬЮ'], 'ПОДЪЕЗД', 'l38'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'подъезд', kind: 'word' },
        ]
      ),
      { id: 'gate_merge', kind: 'merge', topic: 'merge', prompt: mergePrompt, parts: ['Д', 'А'], result: 'ДА', requiresReading: true },
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «НОЧЬЮ»',
        'text',
        buildTextOptions(['НОЧЬЮ', 'СОЛЬ', 'ПОДЪЕЗД'], 'НОЧЬЮ', 'f38'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'ночью', kind: 'word' },
        ]
      ),
    ],
    39: [
      buildChoiceGate('gate_sound', 'sound', 'Найди слово со звуком ллл', 'picture', [
        { id: 's39_moon', label: 'Луна', emoji: '🌙', iconKey: 'moon', audioText: 'луна', correct: true },
        { id: 's39_fish', label: 'Рыба', emoji: '🐟', iconKey: 'fish', audioText: 'рыба', correct: false },
        { id: 's39_cat', label: 'Кот', emoji: '🐱', iconKey: 'cat', audioText: 'кот', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Ё.', 'text', buildTextOptions(['Ё', 'Ю', 'Я'], 'Ё', 'l39'), false),
      buildChoiceGate(
        'gate_syllable',
        'syllable',
        'Найди слог «МО»',
        'text',
        buildTextOptions(['МО', 'ЛО', 'НО'], 'МО', 'sy39'),
        true,
        [
          { text: 'Прочитай слоги.', kind: 'sentence' },
          { text: 'мо', kind: 'syllable' },
        ]
      ),
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «МОЛОКО»',
        'text',
        buildTextOptions(['МОЛОКО', 'ТЁПЛОЕ', 'РЫЖИЙ'], 'МОЛОКО', 'f39'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'молоко', kind: 'word' },
        ]
      ),
    ],
    40: [
      buildChoiceGate('gate_sound', 'sound', 'Найди слово со звуком ссс', 'picture', [
        { id: 's40_sun', label: 'Солнце', emoji: '☀️', iconKey: 'sun', audioText: 'солнце', correct: true },
        { id: 's40_cloud', label: 'Облако', emoji: '☁️', audioText: 'облако', correct: false },
        { id: 's40_milk', label: 'Молоко', emoji: '🥛', iconKey: 'milk', audioText: 'молоко', correct: false },
      ], false),
      buildChoiceGate('gate_letter', 'letter', 'Найди букву Ъ.', 'text', buildTextOptions(['Ъ', 'Ь', 'В'], 'Ъ', 'l40'), false),
      buildChoiceGate(
        'gate_syllable',
        'syllable',
        'Найди слог «РА»',
        'text',
        buildTextOptions(['РА', 'ЛА', 'ША'], 'РА', 'sy40'),
        true,
        [
          { text: 'Прочитай слоги.', kind: 'sentence' },
          { text: 'ра', kind: 'syllable' },
        ]
      ),
      buildChoiceGate(
        'gate_final',
        'review',
        'Найди слово «ПОДЪЕЗД»',
        'text',
        buildTextOptions(['ПОДЪЕЗД', 'СОЛНЦЕ', 'ЛИМОН'], 'ПОДЪЕЗД', 'f40'),
        true,
        [
          { text: 'Прочитай слово целиком.', kind: 'sentence' },
          { text: 'подъезд', kind: 'word' },
        ]
      ),
    ],
  };

  const configKey = letter
    ? (CHAPTER_TWO_CONFIG_KEY_BY_LETTER[letter] ?? lessonNumber)
    : reviewConfigKey(lessonNumber);
  const gates = configs[configKey];
  if (!gates) return null;

  return {
    levelNumber: lessonNumber,
    primerLessonNumber: lessonNumber,
    chapter:
      lessonNumber <= 15
        ? 2
        : lessonNumber <= 22
          ? 3
          : lessonNumber <= 29
            ? 4
            : lessonNumber <= 36
              ? 5
              : 6,
    title: meta.title,
    subtitle: meta.subtitle,
    letter,
    theme: meta.theme,
    spec,
    gates,
  };
}

function buildAdventureLevelInternal(meta: AdventureLevelMeta): AdventureLevelSpec | null {
  if (meta.levelNumber >= 9) return buildChapterTwoLevel(meta);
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
      chapter: 1,
      title: meta.title,
      subtitle: meta.subtitle,
      letter: null,
      theme: meta.theme,
      spec,
      gates: applyPilotWorldGates(lessonNumber, gates),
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
      iconKey: option.iconKey,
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
    chapter: 1,
    title: meta.title,
    subtitle: meta.subtitle,
    letter,
    theme: meta.theme,
    spec,
    gates: applyPilotWorldGates(lessonNumber, gates),
  };
}

const LEVEL_CACHE = new Map<number, AdventureLevelSpec>();
const RAW_LEVEL_CACHE = new Map<number, AdventureLevelSpec>();

/** Базовая поляна с серийными раундами, но ещё без межполянных повторений. */
function buildRawAdventureLevel(levelNumber: number): AdventureLevelSpec | null {
  if (!Number.isInteger(levelNumber) || levelNumber < 1 || levelNumber > ADVENTURE_LEVEL_COUNT) {
    return null;
  }
  const cached = RAW_LEVEL_CACHE.get(levelNumber);
  if (cached) return cached;
  const meta = LEVEL_META.find((item) => item.levelNumber === levelNumber);
  if (!meta) return null;
  const builtRaw = buildAdventureLevelInternal(meta);
  const built = builtRaw ? attachAdventureSeries(builtRaw) : null;
  if (built) RAW_LEVEL_CACHE.set(levelNumber, built);
  return built;
}

export function buildAdventureLevel(levelNumber: number): AdventureLevelSpec | null {
  if (!Number.isInteger(levelNumber) || levelNumber < 1 || levelNumber > ADVENTURE_LEVEL_COUNT) {
    return null;
  }
  const cached = LEVEL_CACHE.get(levelNumber);
  if (cached) return cached;
  const raw = buildRawAdventureLevel(levelNumber);
  if (!raw) return null;
  const earlierLetterLevels: AdventureLevelSpec[] = [];
  for (let n = 2; n < levelNumber; n++) {
    const earlier = buildRawAdventureLevel(n);
    if (earlier?.letter) earlierLetterLevels.push(earlier);
  }
  const enhanced = attachAdventureSpacedReview(raw, earlierLetterLevels);
  LEVEL_CACHE.set(levelNumber, enhanced);
  return enhanced;
}

export const ADVENTURE_LEVELS: AdventureLevelSpec[] = Array.from(
  { length: ADVENTURE_LEVEL_COUNT },
  (_, index) => buildAdventureLevel(index + 1)
).filter((level): level is AdventureLevelSpec => level !== null);

export function getAdventureLevel(levelNumber: number): AdventureLevelSpec | null {
  return buildAdventureLevel(levelNumber);
}

export function getCorrectOption(gate: AdventureOptionGate): AdventureOption {
  return gate.options.find((option) => option.correct) ?? gate.options[0];
}

export function getAdventureGateRoundCount(gate: AdventureGate): number {
  if (gate.kind === 'merge') return 1;
  return 1 + (gate.extraRounds?.length ?? 0);
}

export function getAdventureGateRound(
  gate: AdventureOptionGate,
  roundIndex = 0
): ResolvedAdventureGateRound {
  const extra = gate.extraRounds ?? [];
  const roundCount = extra.length + 1;
  const clamped = Math.max(0, Math.min(roundCount - 1, Math.trunc(roundIndex)));
  const extraRound = clamped > 0 ? extra[clamped - 1] : null;
  return {
    roundIndex: clamped,
    roundCount,
    prompt: extraRound?.prompt ?? gate.prompt,
    promptAudioParts: extraRound?.promptAudioParts ?? gate.promptAudioParts,
    optionStyle: extraRound?.optionStyle ?? gate.optionStyle,
    options: extraRound?.options ?? gate.options,
    requiresReading: extraRound?.requiresReading ?? gate.requiresReading,
  };
}

export function getAdventureGateRoundCorrectOption(
  gate: AdventureOptionGate,
  roundIndex = 0
): AdventureOption {
  const round = getAdventureGateRound(gate, roundIndex);
  return round.options.find((option) => option.correct) ?? round.options[0];
}

export function getAllAdventureGateOptions(gate: AdventureOptionGate): AdventureOption[] {
  if (!gate.extraRounds || gate.extraRounds.length === 0) return gate.options;
  return [gate.options, ...gate.extraRounds.map((round) => round.options)].flat();
}

export function findAdventureGateOption(
  gate: AdventureOptionGate,
  optionId: string
): AdventureOption | null {
  return getAllAdventureGateOptions(gate).find((option) => option.id === optionId) ?? null;
}

/**
 * Единый список пройденных полян для разблокировки: засчитываются и поляны
 * «Тропы Умки», и соответствующие уроки Букваря (урок → поляна 1:1).
 */
export function getEffectiveAdventureCompletedLevels(
  adventureCompleted: readonly number[],
  primerCompletedLessons: readonly number[]
): number[] {
  const result = new Set<number>();
  for (const n of adventureCompleted) {
    if (Number.isInteger(n) && n >= 1 && n <= ADVENTURE_LEVEL_COUNT) result.add(n);
  }
  for (const n of primerCompletedLessons) {
    if (Number.isInteger(n) && n >= 1 && n <= ADVENTURE_LEVEL_COUNT) result.add(n);
  }
  return [...result].sort((a, b) => a - b);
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

export type AdventureBadgeId = 'first_glade' | 'forest_explorer' | 'acorn_collector' | 'trail_hero';

export interface AdventureBadgeSpec {
  id: AdventureBadgeId;
  title: string;
  description: string;
  target: number;
}

export interface AdventureBadgeStatus extends AdventureBadgeSpec {
  current: number;
  unlocked: boolean;
}

function pluralizeGlades(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'поляну';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'поляны';
  return 'полян';
}

export const ADVENTURE_BADGES: readonly AdventureBadgeSpec[] = [
  {
    id: 'first_glade',
    title: 'Первый шаг',
    description: 'Пройди первую поляну с Тишей',
    target: 1,
  },
  {
    id: 'forest_explorer',
    title: 'Исследователь леса',
    description: 'Открой 4 поляны на Тропе Умки',
    target: 4,
  },
  {
    id: 'acorn_collector',
    title: 'Кладовая желудей',
    description: 'Собери 10 золотых желудей',
    target: 10,
  },
  {
    id: 'trail_hero',
    title: 'Герой Тропы Умки',
    description: `Пройди все ${ADVENTURE_LEVEL_COUNT} ${pluralizeGlades(ADVENTURE_LEVEL_COUNT)} приключения`,
    target: ADVENTURE_LEVEL_COUNT,
  },
];

export interface AdventureBadgeProgressInput {
  completedLevelNumbers: readonly number[];
  acornsByLevel: Readonly<Record<number, number>>;
}

export function getAdventureBadges(progress: AdventureBadgeProgressInput): AdventureBadgeStatus[] {
  const completedCount = new Set(
    progress.completedLevelNumbers.filter((n) => Number.isInteger(n) && n >= 1 && n <= ADVENTURE_LEVEL_COUNT)
  ).size;
  let totalAcorns = 0;
  for (let level = 1; level <= ADVENTURE_LEVEL_COUNT; level++) {
    const val = progress.acornsByLevel[level];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      totalAcorns += Math.floor(val);
    }
  }
  return ADVENTURE_BADGES.map((badge) => {
    const rawCurrent = badge.id === 'acorn_collector' ? totalAcorns : completedCount;
    const current = Math.min(badge.target, rawCurrent);
    return {
      ...badge,
      current,
      unlocked: rawCurrent >= badge.target,
    };
  });
}

export type AdventureSpeechRole = 'prompt' | 'option';

/**
 * Resolves any Adventure prompt or option text into one or more bundled local clip paths,
 * enabling 100% local voice playback across glades 1–8 without falling back to browser TTS.
 */
export function resolveAdventureSpeechSequence(
  text: string,
  role: AdventureSpeechRole,
  getClip: (value: string, kind: 'phoneme' | 'syllable' | 'word' | 'sentence') => string | null
): string[] | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  if (role === 'prompt') {
    const direct = getClip(trimmed, 'sentence');
    if (direct) return [direct];

    // Prompts of the form «Найди букву А.» reuse the bundled «Найди букву.» + phoneme clip.
    const match = trimmed.match(/^найди букву\s+([а-яё])\.?$/i);
    if (match) {
      const lead = getClip('Найди букву.', 'sentence');
      const letterClip = getClip(match[1], 'phoneme');
      if (lead && letterClip) return [lead, letterClip];
    }
    return null;
  }

  // Single Russian letter option (e.g. А, Л, М, Ь) always uses its phoneme clip.
  if (/^[а-яё]$/i.test(trimmed)) {
    const phoneme = getClip(trimmed, 'phoneme');
    return phoneme ? [phoneme] : null;
  }

  const wordClip = getClip(trimmed, 'word');
  if (wordClip) return [wordClip];

  const syllableClip = getClip(trimmed, 'syllable');
  if (syllableClip) return [syllableClip];

  const sentenceClip = getClip(trimmed, 'sentence');
  if (sentenceClip) return [sentenceClip];

  // Short vowel blends / letter pairs without a standalone clip (e.g. «аа», «уо»).
  if (/^[а-яё]{2}$/i.test(trimmed)) {
    const first = getClip(trimmed[0], 'phoneme');
    const second = getClip(trimmed[1], 'phoneme');
    if (first && second) return [first, second];
  }

  return null;
}
