import { IllustrationKey, PHONEMES, PhonemeUnit } from './curriculum';
import type { PrimerPromptId } from './primerPrompts';
import {
  getLetterRecognitionSeries,
  getPictureSoundSeries,
  getSeriesWordVisual,
} from './adventureSeries';
import { getWordBankVisual, listReadableWordBank } from './wordBank';
import { LOCAL_PHRASE_CLIPS } from '../utils/localSpeechManifest';

/**
 * Новый порядок знакомства с буквами: сначала семья и первые слова,
 * затем остальные буквы по частоте и удобству чтения.
 */
export const PRIMER_COURSE_VERSION = 3;

export const PRIMER_LETTER_SEQUENCE = [
  'А', 'М', 'П', 'Б', 'Д', 'Е', 'О',
  'У', 'И', 'Т', 'Н', 'К', 'С',
  'В', 'Ы', 'Л', 'Р', 'Я', 'Э', 'Г',
  'З', 'Ш', 'Ж', 'Ф', 'Х',
  'Ё', 'Й', 'Ч', 'Щ', 'Ц', 'Ю', 'Ь', 'Ъ',
] as const;

/** Прежний порядок — нужен только для миграции сохранений. */
export const LEGACY_PRIMER_LETTER_SEQUENCE = [
  'А', 'О', 'У', 'И', 'Ы', 'Э',
  'М', 'П', 'Б', 'Н', 'Т', 'В', 'Д', 'Я', 'С',
  'Е', 'К', 'Ф', 'Г', 'Х', 'З', 'Ш', 'Ж', 'Л', 'Р',
  'Ё', 'Й', 'Ч', 'Щ', 'Ц', 'Ю', 'Ь', 'Ъ',
] as const;

const LEGACY_SLOT_LETTERS: Array<string | null> = [
  null,
  ...LEGACY_PRIMER_LETTER_SEQUENCE.slice(0, 13),
  null,
  ...LEGACY_PRIMER_LETTER_SEQUENCE.slice(13, 20),
  null,
  ...LEGACY_PRIMER_LETTER_SEQUENCE.slice(20, 25),
  null,
  ...LEGACY_PRIMER_LETTER_SEQUENCE.slice(25, 31),
  null,
  ...LEGACY_PRIMER_LETTER_SEQUENCE.slice(31, 33),
  null,
  null,
];

const CURRENT_SLOT_LETTERS: Array<string | null> = [
  null,
  ...PRIMER_LETTER_SEQUENCE.slice(0, 13),
  null,
  ...PRIMER_LETTER_SEQUENCE.slice(13, 20),
  null,
  ...PRIMER_LETTER_SEQUENCE.slice(20, 25),
  null,
  ...PRIMER_LETTER_SEQUENCE.slice(25, 31),
  null,
  ...PRIMER_LETTER_SEQUENCE.slice(31, 33),
  null,
  null,
];

const CURRENT_LESSON_BY_LETTER = new Map<string, number>();
CURRENT_SLOT_LETTERS.forEach((letter, index) => {
  if (letter) CURRENT_LESSON_BY_LETTER.set(letter, index + 1);
});

/**
 * Переводит старый номер урока/поляны (до перестройки порядка букв)
 * в новый номер по той же букве. Подготовка и итоговые повторения
 * остаются на своих местах.
 */
export function migrateLegacyLessonNumber(lessonNumber: number): number {
  if (!Number.isInteger(lessonNumber) || lessonNumber < 1 || lessonNumber > 40) {
    return lessonNumber;
  }
  const letter = LEGACY_SLOT_LETTERS[lessonNumber - 1];
  if (!letter) return lessonNumber;
  return CURRENT_LESSON_BY_LETTER.get(letter) ?? lessonNumber;
}

export function getLegacyPrimerLetterForLesson(lessonNumber: number): string | null {
  if (!Number.isInteger(lessonNumber) || lessonNumber < 1 || lessonNumber > 40) return null;
  return LEGACY_SLOT_LETTERS[lessonNumber - 1];
}

export function isLegacyPrimerLessonNumber(lessonNumber: number): boolean {
  if (!Number.isInteger(lessonNumber) || lessonNumber < 1 || lessonNumber > 40) return false;
  return Boolean(LEGACY_SLOT_LETTERS[lessonNumber - 1]);
}

export type PrimerStageId =
  | 'prep'
  | 'vowels'
  | 'first_consonants'
  | 'words_syllables'
  | 'sentences'
  | 'texts'
  | 'consolidation';

export interface PrimerStageMeta {
  id: PrimerStageId;
  order: number;
  title: string;
  description: string;
  accent: 'sky' | 'rose' | 'indigo' | 'emerald' | 'amber' | 'violet';
}

export const PRIMER_STAGES: PrimerStageMeta[] = [
  {
    id: 'prep',
    order: 1,
    title: 'Первые звуки и буква А',
    description: 'Слушаем звук [а], находим и обводим букву А',
    accent: 'sky',
  },
  {
    id: 'vowels',
    order: 2,
    title: 'Первые буквы и слова',
    description: 'А, М, П, Б, Д, Е, О — читаем МАМА, ПАПА, БАБА, ДЕДА, ДОМ, ОБЕД',
    accent: 'rose',
  },
  {
    id: 'first_consonants',
    order: 3,
    title: 'Первые слова',
    description: 'У, И, Т, Н, К, С — читаем ТУТ, НЕТ, КОТ, СОК, САМ',
    accent: 'indigo',
  },
  {
    id: 'words_syllables',
    order: 4,
    title: 'Слова и слоги',
    description: 'В, Ы, Л, Р, Я, Э, Г — читаем ВОДА, СЫН, ЛУНА, РЫБА, ИГРА',
    accent: 'emerald',
  },
  {
    id: 'sentences',
    order: 5,
    title: 'Предложения',
    description: 'З, Ш, Ж, Ф, Х — переходим к связным фразам из знакомых слов',
    accent: 'amber',
  },
  {
    id: 'texts',
    order: 6,
    title: 'Тексты',
    description: 'Ё, Й, Ч, Щ, Ц, Ю — читаем короткие рассказы и отвечаем на вопросы',
    accent: 'violet',
  },
  {
    id: 'consolidation',
    order: 7,
    title: 'Закрепление',
    description: 'Ь, Ъ и итоговое чтение по всему букварю',
    accent: 'emerald',
  },
];

export interface PrimerLessonSpec {
  lessonNumber: number;
  stageId: PrimerStageId;
  title: string;
  targetLetter: string | null;
  phonemeId: string | null;
  goal: string;
  unlockedLetters: string[];
  syllables: string[];
  words: string[];
  sentences: string[];
  verificationCheck: string;
  isPilotPlayable: boolean;
}

const PHONEME_ID_BY_LETTER: Record<string, string> = Object.fromEntries(
  PHONEMES.map((unit) => [unit.letter, unit.id])
);

const RUSSIAN_LETTER_RE = /[А-ЯЁ]/g;

/** Extracts uppercase Cyrillic letters from any Russian text. */
export function extractRussianLetters(text: string): string[] {
  return text.toUpperCase().match(RUSSIAN_LETTER_RE) ?? [];
}

/** Returns unique uppercase letters used in `text` that are not yet in `unlockedLetters`. */
export function findUndecodableLetters(
  text: string,
  unlockedLetters: readonly string[]
): string[] {
  const allowed = new Set(unlockedLetters.map((l) => l.toUpperCase()));
  const missing: string[] = [];
  for (const ch of extractRussianLetters(text)) {
    if (!allowed.has(ch) && !missing.includes(ch)) {
      missing.push(ch);
    }
  }
  return missing;
}

/** Strict cumulative decodability predicate for primer text. */
export function isTextDecodable(
  text: string,
  unlockedLetters: readonly string[]
): boolean {
  return findUndecodableLetters(text, unlockedLetters).length === 0;
}

interface RawPrimerLessonSeed {
  stageId: PrimerStageId;
  title: string;
  targetLetter: string | null;
  goal: string;
  syllables: string[];
  words: string[];
  sentences: string[];
  verificationCheck: string;
}

const LEGACY_RAW_PRIMER_SEEDS: RawPrimerLessonSeed[] = [
  // 1. Подготовка (1)
  {
    stageId: 'prep',
    title: 'Слушаем звуки и слоги',
    targetLetter: null,
    goal: 'Учимся слышать первый звук, подбирать рифму и делить слова хлопками',
    syllables: [],
    words: [],
    sentences: [],
    verificationCheck: 'Определяет первый звук в 3 словах и отхлопывает 1–3 слога',
  },

  // 2–7. Гласные (6)
  {
    stageId: 'vowels',
    title: 'Буква А и звук «ааа»',
    targetLetter: 'А',
    goal: 'Знакомство со звуком [а] и буквой А, обводка по контуру и поиск среди похожих',
    syllables: ['А', 'АА'],
    words: [],
    sentences: [],
    verificationCheck: 'Обводит букву А и отличает её среди 3 букв',
  },
  {
    stageId: 'vowels',
    title: 'Буква О и звук «ооо»',
    targetLetter: 'О',
    goal: 'Тянем круглый звук [о], обводим букву О и читаем пары А-О',
    syllables: ['АО', 'ОА'],
    words: [],
    sentences: [],
    verificationCheck: 'Читает звуковые пары АО/ОА и находит слово со звуком [о]',
  },
  {
    stageId: 'vowels',
    title: 'Буква У и звук «ууу»',
    targetLetter: 'У',
    goal: 'Учим букву У, складываем первые звуковые переклички АУ и УА',
    syllables: ['АУ', 'УА', 'ОУ'],
    words: ['АУ', 'УА'],
    sentences: ['АУ!'],
    verificationCheck: 'Плавно протягивает АУ и УА без паузы между буквами',
  },
  {
    stageId: 'vowels',
    title: 'Буква И и звук «иии»',
    targetLetter: 'И',
    goal: 'Улыбаемся на звук [и], обводим И и читаем сочетания гласных',
    syllables: ['ИА', 'АИ', 'ОИ', 'УИ'],
    words: ['АУ', 'ИА'],
    sentences: ['АУ!'],
    verificationCheck: 'Различает И и О в словах на слух и находит все буквы И',
  },
  {
    stageId: 'vowels',
    title: 'Буква Ы и звук «ыыы»',
    targetLetter: 'Ы',
    goal: 'Знакомство со звуком [ы], закрепляем 5 изученных гласных',
    syllables: ['АЫ', 'ОЫ', 'УЫ', 'ИЫ'],
    words: ['АУ', 'ИА'],
    sentences: ['УА!'],
    verificationCheck: 'Находит Ы среди похожих букв и не путает [ы] с [и]',
  },
  {
    stageId: 'vowels',
    title: 'Буква Э и звук «эээ»',
    targetLetter: 'Э',
    goal: 'Завершаем блок первых шести гласных звуком [э] и буквой Э',
    syllables: ['ЭА', 'ЭО', 'ЭУ', 'ЭИ'],
    words: ['АУ', 'ИА'],
    sentences: ['АУ!'],
    verificationCheck: 'Безошибочно узнаёт и называет все 6 гласных А, О, У, И, Ы, Э',
  },

  // 8–15. Первые согласные (8)
  {
    stageId: 'first_consonants',
    title: 'Буква М и первые слоги',
    targetLetter: 'М',
    goal: 'Первая согласная М (чистый звук «ммм»): слоги МА, МО, МУ, МЫ и слово МАМА',
    syllables: ['МА', 'МО', 'МУ', 'МЫ', 'МИ', 'АМ', 'ОМ', 'УМ'],
    words: ['МАМА', 'МЫ', 'УМ', 'МИМО'],
    sentences: ['АУ, МАМА!', 'МЫ И МАМА.'],
    verificationCheck: 'Сливает МА, МО, МУ и осознанно читает «МАМА»',
  },
  {
    stageId: 'first_consonants',
    title: 'Буква П и слово ПАПА',
    targetLetter: 'П',
    goal: 'Короткий глухой звук [п], прямые слоги с П и чтение слова ПАПА',
    syllables: ['ПА', 'ПО', 'ПУ', 'ПЫ', 'ПИ', 'АП', 'ОП'],
    words: ['ПАПА', 'МАМА', 'ПАПЫ', 'МАМЫ'],
    sentences: ['ПАПА И МАМА.', 'АУ, ПАПА!'],
    verificationCheck: 'Произносит чистый «п» без «пэ» и читает «ПАПА И МАМА.»',
  },
  {
    stageId: 'first_consonants',
    title: 'Буква Б и первые пары слов',
    targetLetter: 'Б',
    goal: 'Звонкий звук [б], различаем П и Б в слогах и простых словах',
    syllables: ['БА', 'БО', 'БУ', 'БЫ', 'БИ', 'АБ', 'ОБ'],
    words: ['БАБА', 'БОБ', 'БУМ', 'ОБА'],
    sentences: ['БАБА И МАМА.', 'ОБА: ПАПА И МАМА.'],
    verificationCheck: 'Различает БА/ПА на слух и при чтении',
  },
  {
    stageId: 'first_consonants',
    title: 'Буква Н — местоимения и слова',
    targetLetter: 'Н',
    goal: 'Тянем звук «ннн», читаем слоги НА/НО/НУ и слова ОН, ОНА, НИНА',
    syllables: ['НА', 'НО', 'НУ', 'НЫ', 'НИ', 'АН', 'ОН', 'УН'],
    words: ['ОН', 'ОНА', 'ОНИ', 'НИНА', 'ПИОН', 'БАНАН'],
    sentences: ['У НИНЫ ПИОН.', 'НА, БАНАН, МАМА!'],
    verificationCheck: 'Уверенно читает обратные слоги АН/ОН и слово «БАНАН»',
  },
  {
    stageId: 'first_consonants',
    title: 'Буква Т и короткие слова',
    targetLetter: 'Т',
    goal: 'Короткий звук [т], противопоставляем слоги ТА/ТУ и читаем слова с 2 слогами',
    syllables: ['ТА', 'ТО', 'ТУ', 'ТЫ', 'ТИ', 'АТ', 'ОТ', 'УТ'],
    words: ['ТУТ', 'ТАМ', 'ТЫ', 'НОТА', 'БАНТ', 'ТУМАН', 'ПИТОН'],
    sentences: ['ТОМА ТУТ, А НИНА ТАМ.', 'У ТОМЫ БАНТ.'],
    verificationCheck: 'Не путает буквы Т и П и читает слова со стечением согласных БАНТ',
  },
  {
    stageId: 'first_consonants',
    title: 'Буква В — звонкое слияние',
    targetLetter: 'В',
    goal: 'Тянущийся звук «ввв», чтение слогов ВА/ВО/ВУ и новых слов',
    syllables: ['ВА', 'ВО', 'ВУ', 'ВЫ', 'ВИ', 'АВ', 'ОВ'],
    words: ['ВОТ', 'ИВА', 'ВАТА', 'ВОВА', 'ВИНТ', 'ВЫ'],
    sentences: ['ВОТ ВОВА И ИВА.', 'У ВОВЫ ВИНТ.'],
    verificationCheck: 'Читает предложения с предлогом «У» без паузы',
  },
  {
    stageId: 'first_consonants',
    title: 'Буква Д и слово ДОМ',
    targetLetter: 'Д',
    goal: 'Звонкий [д], слоги ДА/ДО/ДУ/ДЫ и трёхбуквенные закрытые слова ДОМ, ДЫМ',
    syllables: ['ДА', 'ДО', 'ДУ', 'ДЫ', 'ДИ', 'АД', 'ОД'],
    words: ['ДОМ', 'ДЫМ', 'ДВА', 'ДИМА', 'ВОДА', 'ДИВАН'],
    sentences: ['ВОТ ДОМ И ВОДА.', 'У ДИМЫ ДВА БАНАНА.'],
    verificationCheck: 'Различает буквы Д и А/Л и читает трёхбуквенные слова',
  },
  {
    stageId: 'first_consonants',
    title: 'Повторение первых слогов и слов',
    targetLetter: null,
    goal: 'Закрепляем все гласные и первые 7 согласных М, П, Б, Н, Т, В, Д',
    syllables: ['МА', 'ПА', 'БА', 'НА', 'ТА', 'ВА', 'ДА', 'ДО'],
    words: ['МАМА', 'ПАПА', 'ДОМ', 'ДЫМ', 'ВОДА', 'ДИВАН', 'БАНТ', 'ТУМАН'],
    sentences: ['ПАПА, МАМА И ДИМА ДОМА.', 'ВОТ ДИВАН, А ТАМ БАНАН.'],
    verificationCheck: 'Читает 8 изученных слов подряд и соотносит с картинками',
  },

  // 16–23. Слова и слоги (8)
  {
    stageId: 'words_syllables',
    title: 'Буква Я и мягкое слияние',
    targetLetter: 'Я',
    goal: 'Гласная Я в начале слова (йа) и как показатель мягкости после согласной',
    syllables: ['МЯ', 'ПЯ', 'НЯ', 'ТЯ', 'ВЯ', 'ДЯ'],
    words: ['Я', 'МЯТА', 'НЯНЯ', 'ЯМА', 'ВАНЯ', 'ТАНЯ', 'ДЯДЯ'],
    sentences: ['ТАНЯ И ВАНЯ ДОМА.', 'Я И НЯНЯ У ДОМА.'],
    verificationCheck: 'Мягко читает слоги НЯ, ТЯ, ДЯ и слово «Я»',
  },
  {
    stageId: 'words_syllables',
    title: 'Буква С — тихий ветерок',
    targetLetter: 'С',
    goal: 'Тянущийся глухой звук «ссс», прямые и обратные слоги с С',
    syllables: ['СА', 'СО', 'СУ', 'СЫ', 'СИ', 'СЯ', 'ОС', 'УС'],
    words: ['СОМ', 'СЫН', 'НОС', 'СОН', 'СУП', 'САД', 'ОСА', 'БУСЫ', 'СОСНА'],
    sentences: ['У САДА СОСНА.', 'У СОНИ БУСЫ.'],
    verificationCheck: 'Отличает букву С от О и читает слова со слогом СА/СО/СУ',
  },
  {
    stageId: 'words_syllables',
    title: 'Буква Е — смягчающая гласная',
    targetLetter: 'Е',
    goal: 'Буква Е смягчает согласные в слогах МЕ, НЕ, ДЕ, СЕ и в словах',
    syllables: ['МЕ', 'ПЕ', 'БЕ', 'НЕ', 'ТЕ', 'ВЕ', 'ДЕ', 'СЕ'],
    words: ['НЕТ', 'НЕБО', 'ДЕТИ', 'ПЕСНЯ', 'МЕСТО', 'СЕНО', 'ВЕСНА', 'ТЕСТО'],
    sentences: ['НА НЕБЕ НЕТ ТУМАНА.', 'ВЕСНА! ДЕТИ В САДУ.'],
    verificationCheck: 'Читает слова ВЕСНА и ДЕТИ с мягким согласным перед Е',
  },
  {
    stageId: 'words_syllables',
    title: 'Буква К и закрытые слоги',
    targetLetter: 'К',
    goal: 'Отрывистый глухой [к], закрытые слоги КА/КО/КУ и слова КОТ, МАК, СОК',
    syllables: ['КА', 'КО', 'КУ', 'КИ', 'АК', 'ОК', 'УК'],
    words: ['КОТ', 'КИТ', 'МАК', 'КОМ', 'СОК', 'ОКНО', 'КУБИК', 'ВЕНИК'],
    sentences: ['КОТ СПИТ У ОКНА.', 'У НИКИТЫ КУБИК И СОК.'],
    verificationCheck: 'Читает КОТ и КИТ без призвука «кэ»',
  },
  {
    stageId: 'words_syllables',
    title: 'Буква Ф — звонкий и глухой дуэт',
    targetLetter: 'Ф',
    goal: 'Глухой звук «ффф», сравнение с В (ФА/ВА), чтение новых слов',
    syllables: ['ФА', 'ФО', 'ФУ', 'ФИ', 'АФ', 'ОФ'],
    words: ['ФОН', 'ФОТО', 'ФИНИК', 'КОФТА', 'КОФЕ', 'БУФЕТ', 'ФЕДЯ'],
    sentences: ['У ФЕДИ ФОТО И КОФЕ.', 'НА СОФЕ КОФТА.'],
    verificationCheck: 'Уверенно различает пары В/Ф на слух и при чтении',
  },
  {
    stageId: 'words_syllables',
    title: 'Буква Г и слово КНИГА',
    targetLetter: 'Г',
    goal: 'Звонкий [г], противопоставление с К (ГА/КА), чтение двух- и трёхсложных слов',
    syllables: ['ГА', 'ГО', 'ГУ', 'ГИ', 'АГ', 'ОГ'],
    words: ['ГУСИ', 'НОГА', 'ДУГА', 'ВАГОН', 'СНЕГ', 'КНИГА', 'ЯГОДА', 'БУМАГА'],
    sentences: ['ГУСИ ИДУТ В САД.', 'У ГЕНЫ КНИГА И БУМАГА.'],
    verificationCheck: 'Различает Г и К и читает предложение из 4–5 слов',
  },
  {
    stageId: 'words_syllables',
    title: 'Буква Х и слова с тремя слогами',
    targetLetter: 'Х',
    goal: 'Тянущийся звук «ххх», обратные слоги АХ/ОХ/УХ и слово ПЕТУХ',
    syllables: ['ХА', 'ХО', 'ХУ', 'ХИ', 'АХ', 'ОХ', 'УХ'],
    words: ['УХО', 'МОХ', 'МУХА', 'ТИХО', 'ХОД', 'СМЕХ', 'ПУХ', 'ПЕТУХ'],
    sentences: ['В САДУ ТИХО.', 'ПЕТУХ У САДА.'],
    verificationCheck: 'Читает слова с Х в начале, середине и конце слова',
  },
  {
    stageId: 'words_syllables',
    title: 'Закрепление слов и слогов',
    targetLetter: null,
    goal: 'Тренируем беглое чтение слогов и многосложных слов без угадывания',
    syllables: ['СЯ', 'КЕ', 'ФИ', 'ГУ', 'ХО', 'ПЯ', 'ДЕ', 'ТУ'],
    words: ['ПЕТУХ', 'КНИГА', 'БУФЕТ', 'ВЕСНА', 'КОФТА', 'АВТОБУС', 'ЯГОДА', 'ТЫКВА'],
    sentences: ['ВЕСНА! КОТ У ОКНА.', 'У ФЕДИ КНИГА И СОК.'],
    verificationCheck: 'Прочитывает 8 слов разной длины с пониманием значения',
  },

  // 24–29. Предложения (6)
  {
    stageId: 'sentences',
    title: 'Буква З — звонкий комарик',
    targetLetter: 'З',
    goal: 'Звонкий звук «ззз», различаем С и З в слогах ЗА/СА и словах',
    syllables: ['ЗА', 'ЗО', 'ЗУ', 'ЗЫ', 'ЗИ', 'ЗЯ', 'ЗЕ'],
    words: ['КОЗА', 'ВАЗА', 'ЗОНТ', 'ЗИМА', 'ЗУБ', 'ЗАМОК', 'ГАЗЕТА'],
    sentences: ['ВОТ ЗОНТ, А ТАМ КОЗА.', 'ЗИМА: В САДУ СНЕГ.'],
    verificationCheck: 'Различает З и С и читает 2 предложения подряд',
  },
  {
    stageId: 'sentences',
    title: 'Буква Ш и правило ШИ',
    targetLetter: 'Ш',
    goal: 'Твёрдый шипящий «шшш», слоги ША/ШО/ШУ/ШИ и чтение предложений',
    syllables: ['ША', 'ШО', 'ШУ', 'ШИ', 'ШЕ', 'АШ', 'ОШ'],
    words: ['ШАПКА', 'КАША', 'МИША', 'МАША', 'ШИНА', 'УШИ', 'МЫШКА', 'КОШКА'],
    sentences: ['КОШКА И МЫШКА ТУТ.', 'МИША И МАША В ШАПКАХ.'],
    verificationCheck: 'Читает ШИ твёрдо и понимает смысл прочитанных фраз',
  },
  {
    stageId: 'sentences',
    title: 'Буква Ж — звонкий жучок',
    targetLetter: 'Ж',
    goal: 'Твёрдый шипящий «жжж», противопоставляем Ж/Ш и читаем слоги ЖИ/ЖЕ',
    syllables: ['ЖА', 'ЖО', 'ЖУ', 'ЖИ', 'ЖЕ'],
    words: ['ЖУК', 'ЖАБА', 'ЕЖИ', 'НОЖ', 'УЖИ', 'ЭТАЖ', 'СНЕЖОК', 'ПИЖАМА'],
    sentences: ['ПОД ДУБОМ ЖУК И ЕЖИ.', 'У ЖЕНИ НОВАЯ ПИЖАМА.'],
    verificationCheck: 'Читает предложения с ЖИ и отвечает на вопрос по смыслу',
  },
  {
    stageId: 'sentences',
    title: 'Буква Л — твёрдые и мягкие слоги',
    targetLetter: 'Л',
    goal: 'Сонорный «ллл», слоги ЛА/ЛО/ЛУ/ЛЫ/ЛИ и любимые слова ЛУНА, ЛИСА, МОЛОКО',
    syllables: ['ЛА', 'ЛО', 'ЛУ', 'ЛЫ', 'ЛИ', 'ЛЯ', 'ЛЕ'],
    words: ['ЛУНА', 'ЛИСА', 'МЫЛО', 'ЛИМОН', 'СТОЛ', 'ЛЕС', 'БЕЛКА', 'МОЛОКО'],
    sentences: ['МАМА МЫЛА ПОЛ.', 'ЛИСА УШЛА В ЛЕС.'],
    verificationCheck: 'Читает предложения с Л и подбирает к ним точную картинку',
  },
  {
    stageId: 'sentences',
    title: 'Буква Р — раскатистый звук',
    targetLetter: 'Р',
    goal: 'Сонорный звук «ррр», слоги РА/РО/РУ/РЫ/РИ и чтение классической фразы',
    syllables: ['РА', 'РО', 'РУ', 'РЫ', 'РИ', 'РЯ', 'РЕ'],
    words: ['РАМА', 'РЫБА', 'АРБУЗ', 'НОРА', 'РАК', 'ШАР', 'СЫР', 'РОЗА', 'МОРЕ'],
    sentences: ['МАМА МЫЛА РАМУ.', 'В РЕКЕ РЫБА.', 'У РОМЫ АРБУЗ И СЫР.'],
    verificationCheck: 'Читает без пауз слоги РА/РО и предложения с буквой Р',
  },
  {
    stageId: 'sentences',
    title: 'Закрепление предложений',
    targetLetter: null,
    goal: 'Тренируем плавное чтение предложений из 4–6 слов и интонацию конца фразы',
    syllables: ['ЗА', 'ША', 'ЖА', 'ЛА', 'РА', 'ЗЕ', 'ЛИ', 'РО'],
    words: ['РАМА', 'ЛУНА', 'КОШКА', 'ЗОНТ', 'АРБУЗ', 'МОЛОКО', 'ЛИМОН', 'РЫБА'],
    sentences: ['У МАМЫ МОЛОКО И СЫР.', 'В ЛЕСУ ЛИСА И ЕЖИ.', 'МАША ВЗЯЛА ЗОНТ И УШЛА В САД.'],
    verificationCheck: 'Прочитывает 3 предложения без скандирования и объясняет смысл',
  },

  // 30–36. Тексты (7)
  {
    stageId: 'texts',
    title: 'Буква Ё — всегда ударная',
    targetLetter: 'Ё',
    goal: 'Понимаем роль Ё (йо в начале, смягчение после согласной) и читаем микроистории',
    syllables: ['МЁ', 'НЁ', 'ЛЁ', 'РЁ', 'СЁ', 'ТЁ'],
    words: ['ЁЖ', 'ЁЛКА', 'ТЁПЛОЕ', 'ПЛЫВЁТ', 'НЕСЁТ', 'ПЁС', 'ОЗЁРА'],
    sentences: ['В РЕКЕ ПЛЫВЁТ РЫБА.', 'У ЁЛКИ ЁЖ И ПЁС.', 'У КОТА ТЁПЛОЕ МОЛОКО.'],
    verificationCheck: 'Ставит верное ударение на Ё в новых словах и предложениях',
  },
  {
    stageId: 'texts',
    title: 'Буква Й — короткий звук',
    targetLetter: 'Й',
    goal: 'Различаем И и краткий согласный Й, читаем прилагательные РЫЖИЙ, ЗЕЛЁНЫЙ',
    syllables: ['АЙ', 'ОЙ', 'УЙ', 'ЕЙ', 'ЫЙ', 'ИЙ'],
    words: ['МАЙ', 'МОЙ', 'ЗМЕЙ', 'ЙОД', 'ЙОГУРТ', 'ЗЕЛЁНЫЙ', 'РЫЖИЙ', 'ДОМОЙ'],
    sentences: ['РЫЖИЙ КОТ СПИТ ДОМА.', 'ЛИСА ПОШЛА ДОМОЙ В ЛЕС.'],
    verificationCheck: 'Чётко отделяет [й] в конце слова от протяжного [и]',
  },
  {
    stageId: 'texts',
    title: 'Буква Ч и сочетание ЧА',
    targetLetter: 'Ч',
    goal: 'Всегда мягкий звук [ч], чтение слов ЧАШКА, ЧАЙ, ТУЧА, РЕЧКА',
    syllables: ['ЧА', 'ЧО', 'ЧУ', 'ЧИ', 'ЧЕ', 'АЧ', 'ОЧ'],
    words: ['ЧАШКА', 'ТУЧА', 'ЧАЙ', 'МЯЧ', 'РУЧКА', 'ДАЧА', 'ЧИЖ', 'РЕЧКА'],
    sentences: ['НАД ДОМОМ ТЁМНАЯ ТУЧА.', 'У ДАЧИ РЕЧКА И МЯЧ.', 'МАМА НАЛИЛА ГОРЯЧИЙ ЧАЙ.'],
    verificationCheck: 'Читает ЧА/ЧУ с мягким [ч] и отвечает на вопросы к фразам',
  },
  {
    stageId: 'texts',
    title: 'Буква Щ и сочетание ЩУ',
    targetLetter: 'Щ',
    goal: 'Долгий мягкий [щ], отличие Ш и Щ в словах ЩУКА, РОЩА, ЩЕНОК',
    syllables: ['ЩА', 'ЩУ', 'ЩИ', 'ЩЕ', 'ЩЁ'],
    words: ['ЩУКА', 'РОЩА', 'ЧАЩА', 'ЩЕНОК', 'ЩЁТКА', 'ВЕЩИ', 'ИЩУ', 'ОВОЩИ'],
    sentences: ['В РЕКЕ ПЛЫВЁТ ЩУКА.', 'ЩЕНОК ИГРАЕТ В РОЩЕ.', 'РОМА ИЩЕТ ЩЁТКУ.'],
    verificationCheck: 'Различает буквы Ш и Щ и без запинки читает короткий текст',
  },
  {
    stageId: 'texts',
    title: 'Буква Ц — быстрый свисток',
    targetLetter: 'Ц',
    goal: 'Всегда твёрдый звук [ц], слова СОЛНЦЕ, ЦИРК, ПТИЦА, ЗАЯЦ',
    syllables: ['ЦА', 'ЦО', 'ЦУ', 'ЦЫ', 'ЦИ', 'ЦЕ'],
    words: ['ЦИРК', 'СОЛНЦЕ', 'ОГУРЕЦ', 'ЛИСИЦА', 'ПТИЦА', 'ЗАЯЦ', 'УЛИЦА', 'ЦВЕТОК'],
    sentences: ['НАД ДОМОМ ЯРКОЕ СОЛНЦЕ.', 'В РОЩЕ ПОЁТ ПТИЦА.', 'ЗАЯЦ ПОШЁЛ ПО УЛИЦЕ.'],
    verificationCheck: 'Читает ЦИ/ЦЕ твёрдо и отвечает на вопрос по мини-тексту',
  },
  {
    stageId: 'texts',
    title: 'Буква Ю и слово УЮТ',
    targetLetter: 'Ю',
    goal: 'Гласная Ю (йу и смягчение согласных), чтение коротких текстов с новыми словами',
    syllables: ['МЮ', 'НЮ', 'ЛЮ', 'РЮ', 'СЮ', 'ТЮ'],
    words: ['ЮЛА', 'КЛЮЧ', 'УТЮГ', 'ЛЮБЛЮ', 'ПОЮТ', 'УЮТ', 'КЛЮКВА', 'РИСУЮ'],
    sentences: ['У ЮЛИ КРАСИВАЯ ЮЛА.', 'УТРОМ В РОЩЕ ПОЮТ ПТИЦЫ.', 'ДОМА ТЕПЛО И УЮТ.'],
    verificationCheck: 'Плавно читает все гласные второго ряда: Я, Е, Ё, Ю',
  },
  {
    stageId: 'texts',
    title: 'Короткие тексты',
    targetLetter: null,
    goal: 'Читаем связный рассказ из трёх предложений и проверяем понимание',
    syllables: ['ЧА', 'ЩУ', 'ЦА', 'ЛЮ', 'ЁЛ', 'МАЙ'],
    words: ['СОЛНЦЕ', 'ЩЕНОК', 'ПТИЦА', 'ЮЛА', 'РУЧКА', 'ЦВЕТОК', 'ЁЛКА', 'КЛЮЧ'],
    sentences: [
      'УТРОМ ЗА ОКНОМ ЗАСИЯЛО СОЛНЦЕ.',
      'ЩЕНОК ПУШОК ВЫБЕЖАЛ НА УЛИЦУ.',
      'В РОЩЕ ПЕЛИ ЗВОНКИЕ ПТИЦЫ.',
    ],
    verificationCheck: 'Пересказывает своими словами, кто и куда вышел утром',
  },

  // 37–40. Закрепление (4)
  {
    stageId: 'consolidation',
    title: 'Мягкий знак Ь — знак-помощник',
    targetLetter: 'Ь',
    goal: 'Узнаём роль Ь: сам звука не даёт, но смягчает согласную на конце и в середине',
    syllables: ['ЛЬ', 'НЬ', 'ТЬ', 'СЬ', 'МЬ', 'ДЬ', 'РЬ'],
    words: ['ЕЛЬ', 'СОЛЬ', 'ЛОСЬ', 'ГУСЬ', 'КОНЬ', 'ДЕНЬ', 'ДОЖДЬ', 'НОЧЬ', 'ПЬЁТ'],
    sentences: ['В ЛЕСУ ВЫСОКАЯ ЕЛЬ.', 'ДОЖДЬ СТУЧИТ ПО РАМЕ.', 'НОЧЬЮ СВЕТИТ ЛУНА.'],
    verificationCheck: 'Смягчает согласные перед Ь (ЕЛ vs ЕЛЬ) и читает без паузы',
  },
  {
    stageId: 'consolidation',
    title: 'Твёрдый знак Ъ — разделитель',
    targetLetter: 'Ъ',
    goal: 'Понимаем разделительную роль Ъ перед Е, Ё, Ю, Я — знаем все 33 буквы!',
    syllables: ['ДЪ', 'СЪ', 'ВЪ', 'ОБЪ', 'ПОДЪ'],
    words: ['ПОДЪЕЗД', 'ОБЪЕЗД', 'СЪЕЗД', 'СЪЕДОБНЫЙ'],
    sentences: ['У ДОМА ЧИСТЫЙ ПОДЪЕЗД.', 'ДЯДЯ ПОЕХАЛ В ОБЪЕЗД.', 'МАМА КУПИЛА СЪЕДОБНЫЙ ГРИБ.'],
    verificationCheck: 'Делает чёткий переход на «й» в словах ПОДЪЕЗД и СЪЕДОБНЫЙ',
  },
  {
    stageId: 'consolidation',
    title: 'Итоговое чтение 1: «Тихий вечер»',
    targetLetter: null,
    goal: 'Самостоятельное чтение рассказа на все изученные правила букваря',
    syllables: ['ВЬ', 'ДЪ', 'ЩА', 'ЧУ', 'ЮТ', 'ЦО'],
    words: ['ВЕЧЕР', 'ОКНО', 'ЛУНА', 'МОЛОКО', 'ТЕПЛО', 'УЮТ'],
    sentences: [
      'НАСТУПИЛ ТИХИЙ ВЕЧЕР.',
      'НАД ЛЕСОМ ВЗОШЛА КРУГЛАЯ ЛУНА.',
      'РЫЖИЙ КОТ ВЫПИЛ ТЁПЛОЕ МОЛОКО И ЛЁГ У ОКНА.',
    ],
    verificationCheck: 'Читает рассказ целыми словами и отвечает на вопрос по смыслу',
  },
  {
    stageId: 'consolidation',
    title: 'Итоговое чтение 2: «Утро с друзьями»',
    targetLetter: null,
    goal: 'Финальный текст букваря и переход к свободному чтению книг',
    syllables: ['ЗЬ', 'СЪ', 'РЮ', 'ПЬ', 'ЁЖ', 'ЧА'],
    words: ['СОЛНЦЕ', 'ДРУЗЬЯ', 'ЧАЙ', 'ЛИМОН', 'ПОДЪЕЗД', 'РАДОСТЬ'],
    sentences: [
      'УТРОМ ЗА ОКНОМ ЗАСИЯЛО ЯРКОЕ СОЛНЦЕ.',
      'МАША И МИША ВЫШЛИ ИЗ ПОДЪЕЗДА В САД.',
      'ДОМА ИХ ЖДАЛИ МАМА, ТЁПЛЫЙ ЧАЙ И СПЕЛЫЙ ЛИМОН.',
    ],
    verificationCheck: 'Читает связный текст уверенно, с пониманием и выражением',
  },
];

const legacySeedByLetter = new Map<string, RawPrimerLessonSeed>();
for (const seed of LEGACY_RAW_PRIMER_SEEDS) {
  if (seed.targetLetter) legacySeedByLetter.set(seed.targetLetter, seed);
}

function requireLegacySeed(letter: string): RawPrimerLessonSeed {
  const seed = legacySeedByLetter.get(letter);
  if (!seed) throw new Error(`Missing legacy primer seed for ${letter}`);
  return seed;
}

const CUSTOM_PRIMER_SEEDS: Record<string, RawPrimerLessonSeed> = {
  М: {
    stageId: 'vowels',
    title: 'Буква М и первое слово МАМА',
    targetLetter: 'М',
    goal: 'Первая согласная М (чистый звук «ммм»): слоги МА и АМ, первое слово МАМА',
    syllables: ['МА', 'АМ'],
    words: ['МАМА'],
    sentences: ['МАМА!'],
    verificationCheck: 'Сливает слог МА и осознанно читает слово «МАМА»',
  },
  П: {
    stageId: 'vowels',
    title: 'Буква П и слово ПАПА',
    targetLetter: 'П',
    goal: 'Короткий глухой звук [п], слог ПА и чтение слова ПАПА',
    syllables: ['ПА', 'АП'],
    words: ['ПАПА', 'МАМА'],
    sentences: ['ПАПА, МАМА!'],
    verificationCheck: 'Произносит чистый «п» без «пэ» и читает слова «ПАПА» и «МАМА»',
  },
  Б: {
    stageId: 'vowels',
    title: 'Буква Б и слово БАБА',
    targetLetter: 'Б',
    goal: 'Звонкий звук [б], слог БА и слово БАБА',
    syllables: ['БА', 'АБ'],
    words: ['БАБА', 'МАМА', 'ПАПА'],
    sentences: ['ПАПА, МАМА, БАБА!'],
    verificationCheck: 'Различает БА/ПА на слух и читает слово «БАБА»',
  },
  Д: {
    stageId: 'vowels',
    title: 'Буква Д и слова ДА, ДАМ',
    targetLetter: 'Д',
    goal: 'Звонкий [д], слог ДА и короткие слова ДА, ДАМ',
    syllables: ['ДА', 'АД'],
    words: ['ДА', 'ДАМ'],
    sentences: ['МАМА, ДА!', 'ПАПА, ДА!'],
    verificationCheck: 'Читает слог ДА и короткие слова ДА, ДАМ',
  },
  Е: {
    stageId: 'vowels',
    title: 'Буква Е и слова ДЕДА, ЕДА, МЕД',
    targetLetter: 'Е',
    goal: 'Буква Е смягчает согласные в слогах ДЕ, МЕ, БЕ; читаем слова ДЕДА, ЕДА, МЕД, ЕМ',
    syllables: ['ДЕ', 'МЕ', 'БЕ', 'ПЕ'],
    words: ['ДЕДА', 'ЕДА', 'МЕД', 'ЕМ', 'БЕДА'],
    sentences: ['ДЕДА, ЕМ МЕД!'],
    verificationCheck: 'Читает слова ДЕДА, ЕДА, МЕД с мягким согласным перед Е',
  },
  О: {
    stageId: 'vowels',
    title: 'Буква О и слова ДОМ, ДОМА, ОБЕД',
    targetLetter: 'О',
    goal: 'Тянем круглый звук [о], читаем слог ДО и слова ДОМ, ДОМА, ОБЕД',
    syllables: ['О', 'ДО', 'ОД', 'ПО', 'МО'],
    words: ['ДОМ', 'ДОМА', 'ОБЕД', 'ДЕДА', 'МАМА'],
    sentences: ['МАМА ДОМА. ОБЕД!', 'ПАПА ДОМА. ДОМ!'],
    verificationCheck: 'Читает слова ДОМ, ДОМА, ОБЕД и короткие фразы о семье',
  },
  Т: {
    stageId: 'first_consonants',
    title: 'Буква Т и короткие слова',
    targetLetter: 'Т',
    goal: 'Короткий звук [т], слоги ТА/ТО/ТУ и слова ТАМ, ТУТ, ТОТ',
    syllables: ['ТА', 'ТО', 'ТУ', 'ТИ', 'АТ', 'ОТ', 'УТ'],
    words: ['ТАМ', 'ТУТ', 'ТОТ', 'ТОМ', 'ТОП', 'ДОМ'],
    sentences: ['МАМА ТАМ.', 'ПАПА ТУТ.'],
    verificationCheck: 'Читает слова ТАМ, ТУТ, ТОТ и короткие фразы',
  },
  Н: {
    stageId: 'first_consonants',
    title: 'Буква Н — слова ОН, ОНА, НИНА',
    targetLetter: 'Н',
    goal: 'Тянем звук «ннн», читаем слоги НА/НО/НУ и слова ОН, ОНА, НИНА',
    syllables: ['НА', 'НО', 'НУ', 'НИ', 'АН', 'ОН', 'УН'],
    words: ['ОН', 'ОНА', 'ОНИ', 'НИНА', 'ПИОН', 'БАНАН'],
    sentences: ['НИНА, ПИОН ТАМ!', 'НА, БАНАН, МАМА!'],
    verificationCheck: 'Уверенно читает обратные слоги АН/ОН и слово «БАНАН»',
  },
  К: {
    stageId: 'first_consonants',
    title: 'Буква К и слова КОТ, КОМ, МАК',
    targetLetter: 'К',
    goal: 'Отрывистый глухой [к], закрытые слоги КА/КО/КУ и слова КОТ, КОМ, МАК',
    syllables: ['КА', 'КО', 'КУ', 'КИ', 'АК', 'ОК', 'УК'],
    words: ['КОТ', 'КОМ', 'МАК', 'ТОК', 'КИТ', 'БАК', 'БОК', 'КАК'],
    sentences: ['КОТ ТУТ. КТО ТАМ?', 'МАМА, КОТ ДОМА!'],
    verificationCheck: 'Читает КОТ и КИТ без призвука «кэ»',
  },
  С: {
    stageId: 'first_consonants',
    title: 'Буква С — тихий ветерок',
    targetLetter: 'С',
    goal: 'Тянущийся глухой звук «ссс», слоги с С и слова САМ, СОК, СУП, САД',
    syllables: ['СА', 'СО', 'СУ', 'СИ', 'ОС', 'УС'],
    words: ['СОМ', 'САМ', 'САМА', 'НОС', 'СОН', 'СУП', 'САД', 'ОСА', 'СОК', 'СОСНА'],
    sentences: ['У САДА СОСНА.', 'ТАМ СОК И СУП.'],
    verificationCheck: 'Отличает букву С и читает слова САМ, СОК, СУП',
  },
  В: {
    stageId: 'words_syllables',
    title: 'Буква В — звонкое слияние',
    targetLetter: 'В',
    goal: 'Тянущийся звук «ввв», слоги ВА/ВО/ВУ и слова ВОТ, ВОДА, ВАТА',
    syllables: ['ВА', 'ВО', 'ВУ', 'ВИ', 'АВ', 'ОВ'],
    words: ['ВОТ', 'ИВА', 'ВАТА', 'ВОВА', 'ВИНТ', 'ВОДА'],
    sentences: ['ВОТ ВОВА И ИВА.', 'ВОТ ВИНТ И ВАТА.'],
    verificationCheck: 'Читает слова ВОТ, ВОДА, ВАТА и короткие предложения',
  },
  Ы: {
    stageId: 'words_syllables',
    title: 'Буква Ы и звук «ыыы»',
    targetLetter: 'Ы',
    goal: 'Знакомство со звуком [ы], читаем слова МЫ, ТЫ, ВЫ, СЫН, КОТЫ',
    syllables: ['АЫ', 'ОЫ', 'УЫ', 'ИЫ', 'МЫ', 'ТЫ'],
    words: ['МЫ', 'ТЫ', 'ВЫ', 'СЫН', 'КОТЫ', 'НОТЫ'],
    sentences: ['МЫ ТУТ.', 'У МАМЫ СЫН.'],
    verificationCheck: 'Находит Ы среди похожих букв и читает слова МЫ, СЫН, КОТЫ',
  },
  Л: {
    stageId: 'words_syllables',
    title: 'Буква Л — твёрдые и мягкие слоги',
    targetLetter: 'Л',
    goal: 'Сонорный «ллл», слоги ЛА/ЛО/ЛУ/ЛЫ/ЛИ и слова ЛУНА, ЛИСА, МОЛОКО',
    syllables: ['ЛА', 'ЛО', 'ЛУ', 'ЛЫ', 'ЛИ', 'ЛЕ'],
    words: ['ЛУНА', 'ЛИСА', 'МЫЛО', 'ЛИМОН', 'СТОЛ', 'ЛЕС', 'БЕЛКА', 'МОЛОКО'],
    sentences: ['МАМА МЫЛА ПОЛ.', 'ЛИСА В ЛЕСУ.'],
    verificationCheck: 'Читает слова ЛУНА, ЛИСА, МОЛОКО и короткие предложения',
  },
  Р: {
    stageId: 'words_syllables',
    title: 'Буква Р — раскатистый звук',
    targetLetter: 'Р',
    goal: 'Сонорный звук «ррр», слоги РА/РО/РУ/РЫ/РИ и слова РАМА, РЫБА, РУКА',
    syllables: ['РА', 'РО', 'РУ', 'РЫ', 'РИ', 'РЕ'],
    words: ['РАМА', 'РЫБА', 'НОРА', 'РАК', 'СЫР', 'МОРЕ', 'РУКА'],
    sentences: ['МАМА МЫЛА РАМУ.', 'В РЕКЕ РЫБА.'],
    verificationCheck: 'Читает без пауз слоги РА/РО и слова РАМА, РЫБА, РУКА',
  },
  Э: {
    stageId: 'words_syllables',
    title: 'Буква Э и слова ЭТО, ЭТА, ЭТИ',
    targetLetter: 'Э',
    goal: 'Звук [э] и буква Э: читаем слова ЭТО, ЭТА, ЭТИ и короткие фразы',
    syllables: ['ЭА', 'ЭО', 'ЭУ', 'ЭИ'],
    words: ['ЭТО', 'ЭТА', 'ЭТИ', 'АУ'],
    sentences: ['ЭТО ДОМ.', 'ЭТА НИТКА.', 'ЭТО КОТ.'],
    verificationCheck: 'Находит букву Э и читает слова ЭТО, ЭТА, ЭТИ',
  },
  Ш: {
    stageId: 'sentences',
    title: 'Буква Ш и правило ШИ',
    targetLetter: 'Ш',
    goal: 'Твёрдый шипящий «шшш», слоги ША/ШО/ШУ/ШИ и чтение предложений',
    syllables: ['ША', 'ШО', 'ШУ', 'ШИ', 'ШЕ', 'АШ', 'ОШ'],
    words: ['ШАПКА', 'КАША', 'МИША', 'МАША', 'ШИНА', 'УШИ', 'МЫШКА', 'КОШКА'],
    sentences: ['КОШКА И МЫШКА ТУТ.', 'У МИШИ И МАШИ ШАПКА.'],
    verificationCheck: 'Читает ШИ твёрдо и понимает смысл прочитанных фраз',
  },
};

const CUSTOM_REVIEW_SEEDS: Record<number, RawPrimerLessonSeed> = {
  15: {
    stageId: 'first_consonants',
    title: 'Повторение первых слов',
    targetLetter: null,
    goal: 'Закрепляем буквы А, М, П, Б, Д, Е, О, У, И, Т, Н, К, С и читаем первые слова',
    syllables: ['МА', 'ПА', 'БА', 'ДА', 'ТА', 'НА', 'КА', 'СА', 'КО', 'СО'],
    words: ['МАМА', 'ПАПА', 'БАБА', 'ДЕДА', 'ДОМ', 'ОБЕД', 'КОТ', 'СОК', 'НЕТ'],
    sentences: ['МАМА И ПАПА ДОМА.', 'КОТ ТУТ, А СОК ТАМ.'],
    verificationCheck: 'Читает 8 знакомых слов подряд и короткие фразы о семье',
  },
  23: {
    stageId: 'words_syllables',
    title: 'Закрепление слов и слогов',
    targetLetter: null,
    goal: 'Закрепляем буквы В, Ы, Л, Р, Я, Э, Г и читаем длинные слова',
    syllables: ['МЫ', 'ВЫ', 'ЛА', 'РА', 'ГУ', 'ЯМ', 'ЭТ', 'ЛИ'],
    words: ['КНИГА', 'ЯГОДА', 'БУМАГА', 'ГУСИ', 'НОГА', 'ДУГА', 'ВАГОН', 'КАРЕТА'],
    sentences: ['ГУСИ ИДУТ В САД.', 'В САДУ ЯГОДА И ГУСИ.'],
    verificationCheck: 'Прочитывает 8 слов разной длины с пониманием значения',
  },
};

function stageForLessonNumber(lessonNumber: number): PrimerStageId {
  if (lessonNumber === 1) return 'prep';
  if (lessonNumber <= 8) return 'vowels';
  if (lessonNumber <= 15) return 'first_consonants';
  if (lessonNumber <= 23) return 'words_syllables';
  if (lessonNumber <= 29) return 'sentences';
  if (lessonNumber <= 36) return 'texts';
  return 'consolidation';
}

const A_INTRO_SEED: RawPrimerLessonSeed = {
  stageId: 'prep',
  title: 'Буква А и звук «ааа»',
  targetLetter: 'А',
  goal: 'Слушаем и узнаём звук [а], находим и обводим букву А',
  syllables: ['А', 'АА'],
  words: [],
  sentences: [],
  verificationCheck: 'Слышит звук [а] в словах, находит и обводит букву А',
};

const A_PRACTICE_SEED: RawPrimerLessonSeed = {
  stageId: 'vowels',
  title: 'Буква А: слушаем и находим',
  targetLetter: 'А',
  goal: 'Закрепляем звук [а], ищем букву А среди похожих и поём её',
  syllables: ['А', 'АА'],
  words: [],
  sentences: [],
  verificationCheck: 'Уверенно находит букву А и слышит звук [а] в словах',
};

function buildNewPrimerSeeds(): RawPrimerLessonSeed[] {
  const legacyReviewByLesson = new Map<number, RawPrimerLessonSeed>([
    [1, LEGACY_RAW_PRIMER_SEEDS[0]],
    [29, LEGACY_RAW_PRIMER_SEEDS[28]],
    [36, LEGACY_RAW_PRIMER_SEEDS[35]],
    [39, LEGACY_RAW_PRIMER_SEEDS[38]],
    [40, LEGACY_RAW_PRIMER_SEEDS[39]],
  ]);

  return CURRENT_SLOT_LETTERS.map((letter, index) => {
    const lessonNumber = index + 1;
    const stageId = stageForLessonNumber(lessonNumber);
    if (lessonNumber === 1) {
      return { ...A_INTRO_SEED, stageId };
    }
    if (lessonNumber === 2) {
      return { ...A_PRACTICE_SEED, stageId };
    }
    if (letter) {
      const seed =
        CUSTOM_PRIMER_SEEDS[letter] ??
        (() => {
          if (letter === 'А') return requireLegacySeed('А');
          if (letter === 'У') return requireLegacySeed('У');
          if (letter === 'И') return requireLegacySeed('И');
          const legacy = requireLegacySeed(letter);
          return legacy;
        })();
      return { ...seed, stageId };
    }
    const review = CUSTOM_REVIEW_SEEDS[lessonNumber] ?? legacyReviewByLesson.get(lessonNumber);
    if (!review) throw new Error(`Missing review seed for lesson ${lessonNumber}`);
    return { ...review, stageId };
  });
}

const RAW_PRIMER_SEEDS: RawPrimerLessonSeed[] = buildNewPrimerSeeds();

function buildPrimerLessons(): PrimerLessonSpec[] {
  const unlocked: string[] = [];
  return RAW_PRIMER_SEEDS.map((seed, index) => {
    if (seed.targetLetter && !unlocked.includes(seed.targetLetter)) {
      unlocked.push(seed.targetLetter);
    }
    const lessonNumber = index + 1;
    const phonemeId = seed.targetLetter ? (PHONEME_ID_BY_LETTER[seed.targetLetter] ?? null) : null;
    return {
      lessonNumber,
      stageId: seed.stageId,
      title: seed.title,
      targetLetter: seed.targetLetter,
      phonemeId,
      goal: seed.goal,
      unlockedLetters: [...unlocked],
      syllables: [...seed.syllables],
      words: [...seed.words],
      sentences: [...seed.sentences],
      verificationCheck: seed.verificationCheck,
      isPilotPlayable: true,
    };
  });
}

export const PRIMER_LESSONS: PrimerLessonSpec[] = buildPrimerLessons();

export function getPrimerLesson(lessonNumber: number): PrimerLessonSpec | null {
  return PRIMER_LESSONS.find((item) => item.lessonNumber === lessonNumber) ?? null;
}

export function getPrimerStageMeta(stageId: PrimerStageId): PrimerStageMeta {
  return PRIMER_STAGES.find((stage) => stage.id === stageId) ?? PRIMER_STAGES[0];
}

// ---------------------------------------------------------------------------
// Interactive 7-step structure for Pilot Lessons 1..8
// ---------------------------------------------------------------------------

export interface PilotPictureOption {
  id: string;
  label: string;
  audioText: string;
  emoji: string;
  iconKey?: IllustrationKey;
  isCorrect: boolean;
  /** Показывать подпись под картинкой всегда (для уроков 9–40 с чтением слов). */
  showLabel?: boolean;
}

export type PrimerAccent = 'sky' | 'rose' | 'indigo' | 'emerald' | 'amber' | 'violet' | 'teal';

export interface PrimerPictureRound {
  kind: 'picture-choice';
  id: string;
  variant: 'sound' | 'comprehension' | 'review';
  promptId: PrimerPromptId;
  promptText: string;
  spokenText?: string;
  accent: PrimerAccent;
  options: PilotPictureOption[];
  targetBadge?: string;
  context?: string;
}

export interface PrimerTextChoiceRound {
  kind: 'text-choice';
  id: string;
  variant: 'sound' | 'review';
  promptId: PrimerPromptId;
  promptText: string;
  spokenText?: string;
  accent: PrimerAccent;
  choices: string[];
  correctChoice: string;
}

export interface PrimerLetterFindRound {
  kind: 'letter-find';
  id: string;
  promptId: PrimerPromptId;
  promptText: string;
  spokenText?: string;
  accent: PrimerAccent;
  choices: string[];
  correctChoice: string;
}

export interface PrimerLetterTraceRound {
  kind: 'letter-trace';
  id: string;
  promptId: PrimerPromptId;
  promptText: string;
  spokenText?: string;
  accent: PrimerAccent;
  phoneme: PhonemeUnit;
  focusWord: { label: string; emoji: string; iconKey?: IllustrationKey };
}

export interface PrimerSyllableRound {
  kind: 'syllable';
  id: string;
  /** merge — сложить слог из букв; read — прочитать готовые слоги вслух. */
  variant: 'merge' | 'read';
  promptId: PrimerPromptId;
  promptText: string;
  spokenText?: string;
  accent: PrimerAccent;
  title: string;
  question: string;
  /** Точный текст для кнопки прослушивания вопроса (если есть локальный клип). */
  questionAudio?: string;
  cards: Array<{ label: string; spokenText: string; mergeCue?: string }>;
  /** Части слияния для варианта merge: [буква 1, буква 2]. */
  parts?: [string, string];
  choices: string[];
  correctChoice: string;
}

export interface PrimerWordRound {
  kind: 'word-picture';
  id: string;
  promptId: PrimerPromptId;
  promptText: string;
  spokenText?: string;
  accent: PrimerAccent;
  word: string;
  options: PilotPictureOption[];
}

export interface PrimerSentenceRound {
  kind: 'sentence-read';
  id: string;
  promptId: PrimerPromptId;
  promptText: string;
  spokenText?: string;
  accent: PrimerAccent;
  title: string;
  text: string;
  hint: string;
}

export type PrimerTaskRound =
  | PrimerPictureRound
  | PrimerTextChoiceRound
  | PrimerLetterFindRound
  | PrimerLetterTraceRound
  | PrimerSyllableRound
  | PrimerWordRound
  | PrimerSentenceRound;

export interface PrimerLessonStep {
  id: 'sound' | 'letter' | 'syllables' | 'words' | 'reading' | 'meaning' | 'review';
  testId: string;
  label: string;
  accent: PrimerAccent;
  rounds: PrimerTaskRound[];
}

export interface PilotLessonStepContent {
  lessonNumber: number;
  spec: PrimerLessonSpec;
  targetPhoneme: PhonemeUnit | null;
  warmup: {
    promptId: PrimerPromptId;
    questionText: string;
    options: PilotPictureOption[];
  };
  letterStep: {
    promptId: PrimerPromptId;
    findPromptId: PrimerPromptId;
    instructionText: string;
    /** Auditory focus for prep lessons that do not introduce a letter yet. */
    soundCue?: string;
    soundFocusWord: { label: string; emoji: string; iconKey?: IllustrationKey };
    letterChoices: string[];
    letterChoiceMedia?: PilotPictureOption[];
    correctChoice: string;
  };
  syllableStep: {
    promptId: PrimerPromptId;
    title: string;
    cards: Array<{ label: string; spokenText: string; mergeCue?: string }>;
    quizPrompt: string;
    quizChoices: string[];
    correctChoice: string;
  };
  wordStep: {
    promptId: PrimerPromptId;
    title: string;
    displayWords: string[];
    options: PilotPictureOption[];
  };
  sentenceStep: {
    promptId: PrimerPromptId;
    title: string;
    text: string;
    hint: string;
  };
  comprehensionStep: {
    promptId: PrimerPromptId;
    question: string;
    options: Array<{
      id: string;
      text: string;
      emoji: string;
      iconKey?: IllustrationKey;
      isCorrect: boolean;
      showLabel?: boolean;
    }>;
  };
  reviewStep: {
    promptId: PrimerPromptId;
    items: string[];
    challengeQuestion: string;
    choices: string[];
    choiceMedia?: PilotPictureOption[];
    correctChoice: string;
  };
  /** Готовый сценарий урока: шаги и несколько раундов разного типа в каждом. */
  steps: PrimerLessonStep[];
}

type PilotLessonBaseContent = Omit<PilotLessonStepContent, 'steps'>;

export const PILOT_LESSON_COUNT = 40;

export function canAdvancePrimerStep(stepDone: boolean): boolean {
  return stepDone;
}

export function canSelectPrimerStepTab(targetIdx: number, maxUnlockedIdx: number): boolean {
  return Number.isInteger(targetIdx) && targetIdx >= 0 && targetIdx <= maxUnlockedIdx;
}

/**
 * The letter step is only complete when the child both traces the target letter
 * and recognises it among similar letters. Lesson 1 has no target letter yet and
 * only needs the recognition quiz.
 */
export function isLetterStepComplete(params: {
  hasTargetLetter: boolean;
  traced: boolean;
  found: boolean;
}): boolean {
  return params.hasTargetLetter
    ? params.traced && params.found
    : params.found;
}

/**
 * Linear pilot progression: a lesson opens only after every previous pilot
 * lesson is complete. Completed lessons stay open for replay.
 */
export function highestUnlockedPilotLesson(
  completedLessonNumbers: readonly number[],
  total = PILOT_LESSON_COUNT
): number {
  const completed = new Set(
    completedLessonNumbers.filter((n) => Number.isInteger(n) && n >= 1 && n <= total)
  );
  let next = 1;
  while (next <= total && completed.has(next)) {
    next += 1;
  }
  return Math.min(total, next);
}

const FALLBACK_WORD_EMOJI: Record<string, string> = {
  мама: '👩', папа: '👨', дом: '🏠', дома: '🏠', кот: '🐱', кота: '🐱', коты: '🐱',
  луна: '🌙', рыба: '🐟', лиса: '🦊', мыло: '🧼', лес: '🌲', лесу: '🌲', вода: '💧',
  сок: '🧃', суп: '🍲', нос: '👃', сын: '👦', сыр: '🧀', сом: '🐟', сон: '😴', стол: '🪑',
  рука: '✋', нога: '🦵', дуга: '🌈', гуси: '🪿', книга: '📕', бумага: '📄', вагон: '🚃',
  карета: '🚃', зима: '❄️', замок: '🏰', газета: '📰', шапка: '🧢', каша: '🥣', шина: '🛞',
  уши: '👂', мышка: '🐭', кошка: '🐱', ёжик: '🦔', ёжики: '🦔', нож: '🔪', ужи: '🐍',
  снежок: '❄️', пижама: '🩳', мох: '🌿', муха: '🪰', смех: '😄', мяч: '⚽', зонт: '☂️',
  юла: '🪀', ёлка: '🎄', игла: '🪡', облако: '☁️', флаг: '🚩', гриб: '🍄', жук: '🐞',
  хлеб: '🍞', рама: '🖼️', роза: '🌹', ухо: '👂', утка: '🦆', холм: '⛰️', чашка: '☕',
  цирк: '🎪', ящик: '📦', ягода: '🍓', яхта: '⛵', чай: '🍵', чайник: '🫖', зуб: '🦷',
  заяц: '🐰', жаба: '🐸', кит: '🐋', курица: '🐔', пирог: '🥧', поезд: '🚂', цветок: '🌸',
  филин: '🦉', хомяк: '🐹', эскимо: '🍦', этаж: '🏢', эхо: '🏔️', юбка: '👗', ёрш: '🐟',
  аист: '🕊️', ананас: '🍍', арбуз: '🍉', баба: '👵', деда: '👴', йогурт: '🥛', лимон: '🍋',
  молоко: '🥛', утюг: '🧷', утро: '🌅', птица: '🐦', щенок: '🐶',
  щука: '🐟', юг: '🧭', поле: '🌾', пол: '🧹', луг: '🌿', дым: '💨', пар: '💨', шар: '🎈',
  торт: '🎂', ваза: '🏺', коза: '🐐', оса: '🐝', пчела: '🐝', рак: '🦞',
  мак: '🌺', дуб: '🌳', лось: '🫎', конь: '🐴', пёс: '🐕', ёж: '🦔', ёршик: '🐟',
  ау: '📣', ваня: '👦', вечер: '🌆', вот: '👉', ель: '🌲', иа: '🗣️', мы: '👨‍👩‍👧',
  нина: '👧', плывёт: '🏊', подъезд: '🚪', рыжий: '🦊', сосна: '🌲', там: '👈', тихо: '🤫',
  туча: '☁️', уа: '🗣️', фон: '🖼️', фото: '📷', ход: '🚶', это: '👆', яма: '🕳️',
  низ: '⬇️', верх: '⬆️', круг: '⭕', час: '🕐', год: '📅', брат: '👦', сестра: '👧',
};

const SERIES_DISTRACTOR_POOL = [
  'дом', 'кот', 'луна', 'рыба', 'лиса', 'мыло', 'лес', 'мяч', 'зонт', 'чашка',
  'цирк', 'юла', 'ёлка', 'игла', 'облако', 'флаг', 'гриб', 'жук', 'хлеб', 'рама',
  'роза', 'сок', 'сын', 'ухо', 'утка', 'холм', 'юбка', 'ящик', 'ягода', 'яхта',
];

function capitalizeRuWord(word: string): string {
  const lower = word.trim().toLowerCase();
  if (!lower) return '';
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function visualForWord(word: string): { label: string; emoji: string; iconKey?: IllustrationKey } {
  const key = word.trim().toLowerCase();
  const bankVisual = getWordBankVisual(key);
  if (bankVisual) return bankVisual;
  const seriesVisual = getSeriesWordVisual(key);
  if (seriesVisual) {
    return {
      label: seriesVisual.label,
      emoji: seriesVisual.emoji ?? FALLBACK_WORD_EMOJI[key] ?? '📘',
      iconKey: seriesVisual.iconKey,
    };
  }
  return {
    label: capitalizeRuWord(word),
    emoji: FALLBACK_WORD_EMOJI[key] ?? EXTRA_WORD_EMOJI[key] ?? '📘',
  };
}

function buildPictureOption(
  id: string,
  word: string,
  isCorrect: boolean,
  showLabel = true
): PilotPictureOption {
  const visual = visualForWord(word);
  return {
    id,
    label: visual.label,
    audioText: word.toLowerCase(),
    emoji: visual.emoji,
    iconKey: visual.iconKey,
    isCorrect,
    showLabel,
  };
}

function pickWordDistractors(
  correct: string,
  count: number,
  targetLetter: string | null,
  exclude: readonly string[] = [],
  preferredPool: readonly string[] = []
): string[] {
  const used = new Set([correct.toLowerCase(), ...exclude.map((w) => w.toLowerCase())]);
  const result: string[] = [];
  const upperTarget = targetLetter?.toUpperCase() ?? null;
  const addIf = (word: string, requireNoTarget: boolean) => {
    const key = word.toLowerCase();
    if (result.length >= count || used.has(key)) return;
    if (requireNoTarget && upperTarget && key.toUpperCase().includes(upperTarget)) return;
    used.add(key);
    result.push(word);
  };
  const candidates = [...preferredPool, ...SERIES_DISTRACTOR_POOL];
  for (const word of candidates) addIf(word, true);
  for (const word of candidates) addIf(word, false);
  const fallback = ['дом', 'кот', 'луна', 'рыба', 'лиса', 'лес', 'мяч', 'зонт'];
  for (const word of fallback) addIf(word, false);
  return result;
}

function rotateForLesson<T>(items: T[], lessonNumber: number, salt = 0): T[] {
  if (items.length <= 1) return items;
  const shift = Math.abs(lessonNumber + salt) % items.length;
  return [...items.slice(shift), ...items.slice(0, shift)];
}

function buildGeneratedLessonContent(
  spec: PrimerLessonSpec,
  targetPhoneme: PhonemeUnit | null
): PilotLessonBaseContent {
  const lessonNumber = spec.lessonNumber;
  const targetLetter = spec.targetLetter;
  const targetUpper = targetLetter?.toUpperCase() ?? null;
  const rawWords = spec.words.filter((w) => /^[А-ЯЁа-яё-]+$/u.test(w));
  const words = rawWords.length > 0 ? rawWords : spec.unlockedLetters.slice(-3);
  const readableBankWords = listReadableWordBank(spec.unlockedLetters)
    .map((entry) => entry.word)
    .filter((word) => /^[А-ЯЁа-яё-]+$/u.test(word));
  // Детерминированно перемешиваем доступные слова банка для каждого задания,
  // чтобы в разных уроках мелькали разные картинки и слова, а не только первые в списке.
  const bankPool = (salt: number) => {
    const score = (word: string) => {
      let hash = lessonNumber * 31 + salt * 17 + 7;
      for (const char of word) hash = (hash * 33 + char.charCodeAt(0)) % 1_000_003;
      return hash;
    };
    return [...readableBankWords].sort((a, b) => score(a) - score(b) || a.localeCompare(b));
  };
  const startsCandidates = targetUpper
    ? words.filter((w) => w.toUpperCase().startsWith(targetUpper))
    : [];
  const containsCandidates = targetUpper
    ? words.filter((w) => w.toUpperCase().includes(targetUpper))
    : [];
  const startsWord =
    startsCandidates.find((w) => w.length >= 3) ?? startsCandidates[0];
  const containsWord =
    containsCandidates.find((w) => w.length >= 3) ?? containsCandidates[0];
  const readingWord = startsWord ?? containsWord ?? words[0] ?? targetLetter ?? 'дом';
  const meaningfulPictureWord =
    [startsWord, containsWord].find((w) => Boolean(w) && w!.length >= 3) ??
    (words.find((w) => w.length >= 3) ?? readingWord);
  const pictureFocusWord =
    targetPhoneme && meaningfulPictureWord.length <= 2
      ? targetPhoneme.sampleWord
      : meaningfulPictureWord;
  const readingVisual = visualForWord(readingWord);
  const focusVisual = visualForWord(pictureFocusWord);
  const isSign = targetLetter === 'Ь' || targetLetter === 'Ъ';

  // ── Разминка: одно слово-фокус и две картинки-обманки ──
  const warmupQuestion = targetPhoneme
    ? isSign
      ? `В каком слове есть буква ${targetLetter}?`
      : pictureFocusWord.toUpperCase().startsWith(targetUpper ?? '')
        ? `Какое слово начинается со звука «${targetPhoneme.soundCue}»?`
        : `В каком слове слышно звук «${targetPhoneme.soundCue}»?`
    : `Найди слово «${capitalizeRuWord(pictureFocusWord)}»`;
  const warmupDistractors = pickWordDistractors(
    pictureFocusWord,
    2,
    targetUpper,
    [],
    bankPool(1)
  );
  const warmupOptions = rotateForLesson(
    [
      buildPictureOption(`w${lessonNumber}_correct`, pictureFocusWord, true),
      buildPictureOption(`w${lessonNumber}_w1`, warmupDistractors[0] ?? 'дом', false),
      buildPictureOption(`w${lessonNumber}_w2`, warmupDistractors[1] ?? 'кот', false),
    ],
    lessonNumber
  );

  // ── Буква и звук ──
  const unlocked = [...spec.unlockedLetters];
  let letterStep: PilotLessonStepContent['letterStep'];
  if (targetPhoneme && targetLetter) {
    const distractors = unlocked.filter((l) => l !== targetLetter).slice(-2);
    while (distractors.length < 2) distractors.push(distractors.length === 0 ? 'О' : 'А');
    const uniqueDistractors = Array.from(new Set(distractors)).filter((l) => l !== targetLetter);
    const fallbackLetters = ['А', 'О', 'М', 'П', 'К', 'Т', 'Н', 'С', 'Л', 'Р'];
    for (const letter of fallbackLetters) {
      if (uniqueDistractors.length >= 2) break;
      if (letter !== targetLetter && !uniqueDistractors.includes(letter)) uniqueDistractors.push(letter);
    }
    const choices = rotateForLesson(
      [targetLetter, uniqueDistractors[0], uniqueDistractors[1]],
      lessonNumber,
      1
    );
    letterStep = {
      promptId: 'traceLetter',
      findPromptId: 'findLetter',
      instructionText: `Обведи букву ${targetLetter} и найди её среди похожих букв`,
      soundCue: targetPhoneme.soundCue,
      soundFocusWord: {
        label: focusVisual.label,
        emoji: focusVisual.emoji,
        iconKey: focusVisual.iconKey,
      },
      letterChoices: choices,
      correctChoice: targetLetter,
    };
  } else {
    const letterPool = unlocked.length > 0 ? unlocked : ['А', 'О', 'М'];
    const firstReadingLetter = extractRussianLetters(readingWord)[0];
    const correctLetter =
      firstReadingLetter && letterPool.includes(firstReadingLetter)
        ? firstReadingLetter
        : letterPool[letterPool.length - 1] ?? 'А';
    const softPool = letterPool.filter(
      (l) => l !== correctLetter && l !== 'Ь' && l !== 'Ъ'
    );
    const otherLetters = (softPool.length >= 2 ? softPool : letterPool.filter((l) => l !== correctLetter)).slice(-2);
    const distractors = otherLetters.length >= 2 ? otherLetters : ['О', 'М'];
    letterStep = {
      promptId: 'findLetter',
      findPromptId: 'findLetter',
      instructionText: `Найди букву ${correctLetter}`,
      soundFocusWord: {
        label: focusVisual.label,
        emoji: focusVisual.emoji,
        iconKey: focusVisual.iconKey,
      },
      letterChoices: [correctLetter, distractors[0], distractors[1]],
      correctChoice: correctLetter,
    };
  }

  // ── Слоги ──
  const syllablePool = Array.from(
    new Set(
      spec.syllables
        .map((s) => s.trim().toUpperCase())
        .filter((s) => s.length > 0)
    )
  );
  const correctSyllable = syllablePool[0] ?? (targetLetter ? targetLetter.toUpperCase() : 'МА');
  const extraSyllables = syllablePool.filter((s) => s !== correctSyllable);
  for (const fallback of ['МА', 'ПА', 'НО', 'ЛИ', 'СО', 'ТУ']) {
    if (extraSyllables.length >= 2) break;
    if (fallback !== correctSyllable && !extraSyllables.includes(fallback)) extraSyllables.push(fallback);
  }
  const syllableCards = syllablePool.slice(0, 2);
  if (syllableCards.length === 0) syllableCards.push(correctSyllable);
  const syllableStep: PilotLessonStepContent['syllableStep'] = {
    promptId: 'readSyllables',
    title:
      syllableCards.length > 0
        ? `Читаем слоги: ${syllableCards.join(' · ')}`
        : `Знакомимся со слогом ${correctSyllable}`,
    cards: syllableCards.map((card, index) => ({
      label: card,
      spokenText: card.toLowerCase(),
      mergeCue: index === 0 ? 'Прочитай плавно' : 'Потяни звук',
    })),
    quizPrompt: `Найди слог «${correctSyllable}»`,
    quizChoices: rotateForLesson(
      [correctSyllable, extraSyllables[0], extraSyllables[1]],
      lessonNumber,
      2
    ),
    correctChoice: correctSyllable,
  };

  // ── Слова ──
  const correctWordUppercase = readingWord.toUpperCase();
  const wordDistractors = pickWordDistractors(
    readingWord,
    2,
    targetUpper,
    [],
    bankPool(2)
  );
  const wordStep: PilotLessonStepContent['wordStep'] = {
    promptId: 'readWholeWord',
    title: `Прочитай слово «${correctWordUppercase}» и найди его`,
    displayWords: [correctWordUppercase],
    options: rotateForLesson(
      [
        buildPictureOption(`word${lessonNumber}_correct`, readingWord, true, true),
        buildPictureOption(`word${lessonNumber}_w1`, wordDistractors[0] ?? 'дом', false, true),
        buildPictureOption(`word${lessonNumber}_w2`, wordDistractors[1] ?? 'кот', false, true),
      ],
      lessonNumber,
      3
    ),
  };

  // ── Предложение для чтения вслух ──
  const sentenceText =
    spec.sentences[0] ?? (spec.words.length > 0 ? spec.words.slice(0, 3).join(' ') : readingWord);
  const sentenceStep: PilotLessonStepContent['sentenceStep'] = {
    promptId: 'readSentence',
    title: 'Прочитай предложение',
    text: sentenceText,
    hint: 'Читай по слогам, не спеша и с выражением',
  };

  // ── Понимание прочитанного ──
  const sentenceTokens = sentenceText
    .replace(/[.,!?;:—–-]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2);
  const sentenceSpecMatches = words.filter((w) =>
    sentenceTokens.includes(w.toUpperCase())
  );
  const targetSentenceWord = targetUpper
    ? sentenceSpecMatches.find((w) => w.toUpperCase().includes(targetUpper))
    : undefined;
  const comprehensionCorrect =
    targetSentenceWord ??
    sentenceSpecMatches[0] ??
    sentenceTokens[0] ??
    words[0] ??
    readingWord;
  const comprehensionHasTarget = Boolean(
    targetUpper && comprehensionCorrect.toUpperCase().includes(targetUpper)
  );
  const comprehensionDistractors = pickWordDistractors(
    comprehensionCorrect,
    2,
    comprehensionHasTarget ? targetUpper : null,
    sentenceTokens,
    bankPool(3)
  );
  const comprehensionOptions = rotateForLesson(
    [
      buildPictureOption(`comp${lessonNumber}_correct`, comprehensionCorrect, true, true),
      buildPictureOption(
        `comp${lessonNumber}_w1`,
        comprehensionDistractors[0] ?? 'дом',
        false,
        true
      ),
      buildPictureOption(
        `comp${lessonNumber}_w2`,
        comprehensionDistractors[1] ?? 'кот',
        false,
        true
      ),
    ],
    lessonNumber,
    4
  ).map((opt) => ({
    id: opt.id,
    text: opt.label,
    emoji: opt.emoji,
    iconKey: opt.iconKey,
    isCorrect: opt.isCorrect,
    showLabel: true,
  }));
  const comprehensionStep: PilotLessonStepContent['comprehensionStep'] = {
    promptId: 'answerQuestion',
    question: 'Какое слово встретилось в предложении?',
    options: comprehensionOptions,
  };

  // ── Повторение ──
  const reviewWord = readingWord.toUpperCase();
  const reviewDistractors = pickWordDistractors(
    readingWord,
    2,
    targetUpper,
    [],
    bankPool(4)
  );
  const reviewChoices = rotateForLesson(
    [reviewWord, reviewDistractors[0].toUpperCase(), reviewDistractors[1].toUpperCase()],
    lessonNumber,
    5
  );
  const reviewItems = Array.from(
    new Set([
      ...(targetLetter ? [targetLetter] : []),
      ...sentenceTokens.slice(0, 3).map((w) => w.toUpperCase()),
      ...syllablePool.slice(0, 2),
    ])
  ).slice(0, 4);
  if (reviewItems.length === 0) reviewItems.push(reviewWord);
  const reviewStep: PilotLessonStepContent['reviewStep'] = {
    promptId: 'nameWords',
    items: reviewItems,
    challengeQuestion: `Выбери слово «${reviewWord}»`,
    choices: reviewChoices,
    correctChoice: reviewWord,
  };

  return {
    lessonNumber,
    spec,
    targetPhoneme,
    warmup: {
      promptId: 'listenWords',
      questionText: warmupQuestion,
      options: warmupOptions,
    },
    letterStep,
    syllableStep,
    wordStep,
    sentenceStep,
    comprehensionStep,
    reviewStep,
  };
}

function buildALessonBaseContent(
  lessonNumber: number,
  spec: PrimerLessonSpec,
  targetPhoneme: PhonemeUnit | null
): PilotLessonBaseContent {
  return {
    lessonNumber,
    spec,
    targetPhoneme,
    warmup: {
      promptId: 'listenWords',
      questionText: 'Какое слово начинается со звука «ааа»?',
      options: [
        { id: 'w_a_arbuz', label: 'Арбуз', audioText: 'арбуз', emoji: '🍉', isCorrect: true },
        { id: 'w_a_house', label: 'Дом', audioText: 'дом', emoji: '🏠', iconKey: 'house', isCorrect: false },
        { id: 'w_a_cat', label: 'Кот', audioText: 'кот', emoji: '🐱', iconKey: 'cat', isCorrect: false },
      ],
    },
    letterStep: {
      promptId: 'traceLetter',
      findPromptId: 'findLetter',
      instructionText: 'Обведи букву А и найди её среди похожих букв',
      soundFocusWord: { label: 'Арбуз', emoji: '🍉' },
      letterChoices: lessonNumber === 1 ? ['Л', 'А', 'О'] : ['О', 'А', 'У'],
      correctChoice: 'А',
    },
    syllableStep: {
      promptId: 'readLetters',
      title: 'Поём гласный звук «А»',
      cards: [
        { label: 'А', spokenText: 'ааа', mergeCue: 'Рот широко открыт' },
        { label: 'А‑А', spokenText: 'ааа', mergeCue: 'Потяни долго' },
      ],
      quizPrompt: 'Какую букву мы поём «ааа»?',
      quizChoices: ['О', 'А', 'У'],
      correctChoice: 'А',
    },
    wordStep: {
      promptId: 'choosePicture',
      title: 'Выбери картинку со звуком «ааа»',
      displayWords: ['А'],
      options: [
        { id: 'w_a_mom', label: 'Мама', audioText: 'мама', emoji: '👩', iconKey: 'mom', isCorrect: true },
        { id: 'w_a_house2', label: 'Дом', audioText: 'дом', emoji: '🏠', iconKey: 'house', isCorrect: false },
        { id: 'w_a_umbrella', label: 'Зонт', audioText: 'зонт', emoji: '☂️', iconKey: 'umbrella', isCorrect: false },
      ],
    },
    sentenceStep: {
      promptId: 'readAloud',
      title: 'Пропой плавно дорожку из букв',
      text: 'А — А — А',
      hint: 'Спой звук «ааа» ровно и красиво',
    },
    comprehensionStep: {
      promptId: 'answerQuestion',
      question: 'Что начинается с буквы А и растёт полосатым и сладким?',
      options: [
        { id: 'c_a_arbuz', text: 'Арбуз', emoji: '🍉', isCorrect: true, showLabel: true },
        { id: 'c_a_lemon', text: 'Лимон', emoji: '🍋', iconKey: 'lemon', isCorrect: false, showLabel: true },
        { id: 'c_a_fish', text: 'Рыба', emoji: '🐟', iconKey: 'fish', isCorrect: false, showLabel: true },
      ],
    },
    reviewStep: {
      promptId: 'nameWords',
      items: ['А'],
      challengeQuestion: 'Найди букву А',
      choices: ['А', 'Л', 'П'],
      correctChoice: 'А',
    },
  };
}

function buildPilotLessonContentBase(lessonNumber: number): PilotLessonBaseContent | null {
  const spec = getPrimerLesson(lessonNumber);
  if (!spec || !spec.isPilotPlayable) return null;

  const targetPhoneme = spec.phonemeId
    ? PHONEMES.find((p) => p.id === spec.phonemeId) ?? null
    : null;

  switch (lessonNumber) {
    case 1: // А — первое знакомство
    case 2: // А — закрепление
      return buildALessonBaseContent(lessonNumber, spec, targetPhoneme);

    case 3: // М
      return {
        lessonNumber,
        spec,
        targetPhoneme,
        warmup: {
          promptId: 'listenWords',
          questionText: 'Какое слово начинается со звука «ммм»?',
          options: [
            { id: 'w3_mom', label: 'Мама', audioText: 'мама', emoji: '👩', iconKey: 'mom', isCorrect: true },
            { id: 'w3_dad', label: 'Папа', audioText: 'папа', emoji: '👨', iconKey: 'dad', isCorrect: false },
            { id: 'w3_house', label: 'Дом', audioText: 'дом', emoji: '🏠', iconKey: 'house', isCorrect: false },
          ],
        },
        letterStep: {
          promptId: 'traceLetter',
          findPromptId: 'findLetter',
          instructionText: 'Обведи букву М и найди её среди похожих букв',
          soundCue: 'ммм',
          soundFocusWord: { label: 'Мама', emoji: '👩', iconKey: 'mom' },
          letterChoices: ['М', 'А', 'П'],
          correctChoice: 'М',
        },
        syllableStep: {
          promptId: 'mergeSyllable',
          title: 'Первые слоги-слияния с буквой М',
          cards: [
            { label: 'МА', spokenText: 'ма', mergeCue: 'М‑м‑ма' },
            { label: 'АМ', spokenText: 'ам', mergeCue: 'Обратный слог А‑ам' },
          ],
          quizPrompt: 'Какой слог получается, если соединить «м» и «а»?',
          quizChoices: ['АМ', 'МА', 'МАМА'],
          correctChoice: 'МА',
        },
        wordStep: {
          promptId: 'readWords',
          title: 'Читаем первое слово МАМА',
          displayWords: ['МАМА'],
          options: [
            { id: 'w3_mom2', label: 'Мама', audioText: 'мама', emoji: '👩', iconKey: 'mom', isCorrect: true },
            { id: 'w3_dad2', label: 'Папа', audioText: 'папа', emoji: '👨', iconKey: 'dad', isCorrect: false },
            { id: 'w3_house2', label: 'Дом', audioText: 'дом', emoji: '🏠', iconKey: 'house', isCorrect: false },
          ],
        },
        sentenceStep: {
          promptId: 'readSentence',
          title: 'Прочитай первое слово целиком',
          text: 'МАМА!',
          hint: 'Слог МА повторяется два раза: МА‑МА',
        },
        comprehensionStep: {
          promptId: 'choosePicture',
          question: 'Кого мы читаем в слове «МАМА»?',
          options: [
            { id: 'c3_mom', text: 'Мама', emoji: '👩', iconKey: 'mom', isCorrect: true },
            { id: 'c3_dad', text: 'Папа', emoji: '👨', iconKey: 'dad', isCorrect: false },
            { id: 'c3_house', text: 'Дом', emoji: '🏠', iconKey: 'house', isCorrect: false },
          ],
        },
        reviewStep: {
          promptId: 'readWords',
          items: ['МА', 'АМ', 'МАМА'],
          challengeQuestion: 'Выбери слово, составленное из двух одинаковых слогов МА',
          choices: ['МАМА', 'АМ', 'МА'],
          correctChoice: 'МАМА',
        },
      };

    case 4: // П
      return {
        lessonNumber,
        spec,
        targetPhoneme,
        warmup: {
          promptId: 'listenWords',
          questionText: 'Какое слово начинается со звука «п»?',
          options: [
            { id: 'w4_dad', label: 'Папа', audioText: 'папа', emoji: '👨', iconKey: 'dad', isCorrect: true },
            { id: 'w4_mom', label: 'Мама', audioText: 'мама', emoji: '👩', iconKey: 'mom', isCorrect: false },
            { id: 'w4_house', label: 'Дом', audioText: 'дом', emoji: '🏠', iconKey: 'house', isCorrect: false },
          ],
        },
        letterStep: {
          promptId: 'traceLetter',
          findPromptId: 'findLetter',
          instructionText: 'Обведи букву П и найди её среди похожих букв',
          soundFocusWord: { label: 'Папа', emoji: '👨', iconKey: 'dad' },
          letterChoices: ['П', 'М', 'А'],
          correctChoice: 'П',
        },
        syllableStep: {
          promptId: 'mergeSyllable',
          title: 'Слог ПА и слово ПАПА',
          cards: [
            { label: 'ПА', spokenText: 'па', mergeCue: 'П‑п‑па' },
            { label: 'АП', spokenText: 'ап', mergeCue: 'Обратный слог А‑ап' },
          ],
          quizPrompt: 'Какой слог получается, если соединить «п» и «а»?',
          quizChoices: ['АП', 'ПА', 'МА'],
          correctChoice: 'ПА',
        },
        wordStep: {
          promptId: 'readWords',
          title: 'Читаем слова ПАПА и МАМА',
          displayWords: ['ПАПА', 'МАМА'],
          options: [
            { id: 'w4_dad2', label: 'Папа', audioText: 'папа', emoji: '👨', iconKey: 'dad', isCorrect: true },
            { id: 'w4_mom2', label: 'Мама', audioText: 'мама', emoji: '👩', iconKey: 'mom', isCorrect: false },
            { id: 'w4_house2', label: 'Дом', audioText: 'дом', emoji: '🏠', iconKey: 'house', isCorrect: false },
          ],
        },
        sentenceStep: {
          promptId: 'readSentence',
          title: 'Прочитай слова о папе и маме',
          text: 'ПАПА, МАМА!',
          hint: 'Прочитай по слогам: ПА‑ПА, МА‑МА',
        },
        comprehensionStep: {
          promptId: 'choosePicture',
          question: 'Кого называют словом «ПАПА»?',
          options: [
            { id: 'c4_dad', text: 'Папа', emoji: '👨', iconKey: 'dad', isCorrect: true },
            { id: 'c4_mom', text: 'Мама', emoji: '👩', iconKey: 'mom', isCorrect: false },
            { id: 'c4_house', text: 'Дом', emoji: '🏠', iconKey: 'house', isCorrect: false },
          ],
        },
        reviewStep: {
          promptId: 'readWords',
          items: ['А', 'М', 'П'],
          challengeQuestion: 'Выбери слово, которое начинается на П',
          choices: ['ПАПА', 'МАМА', 'АМ'],
          correctChoice: 'ПАПА',
        },
      };

    case 5: // Б
      return {
        lessonNumber,
        spec,
        targetPhoneme,
        warmup: {
          promptId: 'listenWords',
          questionText: 'В каком слове есть звук «б»?',
          options: [
            { id: 'w5_baba', label: 'Баба', audioText: 'баба', emoji: '👵', isCorrect: true },
            { id: 'w5_mom', label: 'Мама', audioText: 'мама', emoji: '👩', iconKey: 'mom', isCorrect: false },
            { id: 'w5_dad', label: 'Папа', audioText: 'папа', emoji: '👨', iconKey: 'dad', isCorrect: false },
          ],
        },
        letterStep: {
          promptId: 'traceLetter',
          findPromptId: 'findLetter',
          instructionText: 'Обведи букву Б и найди её среди похожих букв',
          soundFocusWord: { label: 'Баба', emoji: '👵' },
          letterChoices: ['Б', 'П', 'М'],
          correctChoice: 'Б',
        },
        syllableStep: {
          promptId: 'mergeSyllable',
          title: 'Слог БА и слово БАБА',
          cards: [
            { label: 'БА', spokenText: 'ба', mergeCue: 'Б‑б‑ба' },
            { label: 'АБ', spokenText: 'аб', mergeCue: 'Обратный слог А‑аб' },
          ],
          quizPrompt: 'Какой слог получается, если соединить «б» и «а»?',
          quizChoices: ['АБ', 'БА', 'ПА'],
          correctChoice: 'БА',
        },
        wordStep: {
          promptId: 'readWords',
          title: 'Читаем слова БАБА, МАМА, ПАПА',
          displayWords: ['БАБА', 'МАМА', 'ПАПА'],
          options: [
            { id: 'w5_baba2', label: 'Баба', audioText: 'баба', emoji: '👵', isCorrect: true },
            { id: 'w5_mom2', label: 'Мама', audioText: 'мама', emoji: '👩', iconKey: 'mom', isCorrect: false },
            { id: 'w5_dad2', label: 'Папа', audioText: 'папа', emoji: '👨', iconKey: 'dad', isCorrect: false },
          ],
        },
        sentenceStep: {
          promptId: 'readSentence',
          title: 'Прочитай слова о семье',
          text: 'ПАПА, МАМА, БАБА!',
          hint: 'Читай по слогам: БА‑БА, МА‑МА, ПА‑ПА',
        },
        comprehensionStep: {
          promptId: 'choosePicture',
          question: 'Кого называют словом «БАБА»?',
          options: [
            { id: 'c5_baba', text: 'Баба', emoji: '👵', isCorrect: true },
            { id: 'c5_mom', text: 'Мама', emoji: '👩', iconKey: 'mom', isCorrect: false },
            { id: 'c5_dad', text: 'Папа', emoji: '👨', iconKey: 'dad', isCorrect: false },
          ],
        },
        reviewStep: {
          promptId: 'readWords',
          items: ['Б', 'А', 'М', 'П'],
          challengeQuestion: 'Выбери слово с буквой Б',
          choices: ['БАБА', 'МАМА', 'ПАПА'],
          correctChoice: 'БАБА',
        },
      };

    case 6: // Д
      return {
        lessonNumber,
        spec,
        targetPhoneme,
        warmup: {
          promptId: 'listenWords',
          questionText: 'Какое слово начинается со звука «д»?',
          options: [
            { id: 'w6_house', label: 'Дом', audioText: 'дом', emoji: '🏠', iconKey: 'house', isCorrect: true },
            { id: 'w6_mom', label: 'Мама', audioText: 'мама', emoji: '👩', iconKey: 'mom', isCorrect: false },
            { id: 'w6_dad', label: 'Папа', audioText: 'папа', emoji: '👨', iconKey: 'dad', isCorrect: false },
          ],
        },
        letterStep: {
          promptId: 'traceLetter',
          findPromptId: 'findLetter',
          instructionText: 'Обведи букву Д и найди её среди похожих букв',
          soundFocusWord: { label: 'Дом', emoji: '🏠', iconKey: 'house' },
          letterChoices: ['Д', 'А', 'Б'],
          correctChoice: 'Д',
        },
        syllableStep: {
          promptId: 'mergeSyllable',
          title: 'Слог ДА и короткие слова',
          cards: [
            { label: 'ДА', spokenText: 'да', mergeCue: 'Д‑д‑да' },
            { label: 'АД', spokenText: 'ад', mergeCue: 'Обратный слог А‑ад' },
          ],
          quizPrompt: 'Какой слог получается, если соединить «д» и «а»?',
          quizChoices: ['АД', 'ДА', 'БА'],
          correctChoice: 'ДА',
        },
        wordStep: {
          promptId: 'readWords',
          title: 'Читаем слова ДА и ДАМ',
          displayWords: ['ДА', 'ДАМ'],
          options: [
            { id: 'w6_house2', label: 'Дом', audioText: 'дом', emoji: '🏠', iconKey: 'house', isCorrect: true },
            { id: 'w6_mom2', label: 'Мама', audioText: 'мама', emoji: '👩', iconKey: 'mom', isCorrect: false },
            { id: 'w6_dad2', label: 'Папа', audioText: 'папа', emoji: '👨', iconKey: 'dad', isCorrect: false },
          ],
        },
        sentenceStep: {
          promptId: 'readSentence',
          title: 'Прочитай слова согласия',
          text: 'ДА, МАМА! ДА, ПАПА!',
          hint: 'Слово ДА короткое и читается целиком',
        },
        comprehensionStep: {
          promptId: 'choosePicture',
          question: 'Что говорят, когда согласны?',
          options: [
            { id: 'c6_yes', text: 'Да', emoji: '✅', isCorrect: true },
            { id: 'c6_no', text: 'Нет', emoji: '❌', isCorrect: false },
            { id: 'c6_dom', text: 'Дом', emoji: '🏠', iconKey: 'house', isCorrect: false },
          ],
        },
        reviewStep: {
          promptId: 'readWords',
          items: ['Д', 'А', 'М'],
          challengeQuestion: 'Выбери слово, которое начинается с Д',
          choices: ['ДА', 'МАМА', 'ПАПА'],
          correctChoice: 'ДА',
        },
      };

    case 7: // Е
      return {
        lessonNumber,
        spec,
        targetPhoneme,
        warmup: {
          promptId: 'listenWords',
          questionText: 'В каком слове есть звук «э»?',
          options: [
            { id: 'w7_deda', label: 'Деда', audioText: 'деда', emoji: '👴', isCorrect: true },
            { id: 'w7_mom', label: 'Мама', audioText: 'мама', emoji: '👩', iconKey: 'mom', isCorrect: false },
            { id: 'w7_dad', label: 'Папа', audioText: 'папа', emoji: '👨', iconKey: 'dad', isCorrect: false },
          ],
        },
        letterStep: {
          promptId: 'traceLetter',
          findPromptId: 'findLetter',
          instructionText: 'Обведи букву Е и найди её среди похожих букв',
          soundFocusWord: { label: 'Деда', emoji: '👴' },
          letterChoices: ['Е', 'Ё', 'Э'],
          correctChoice: 'Е',
        },
        syllableStep: {
          promptId: 'mergeSyllable',
          title: 'Слоги с буквой Е',
          cards: [
            { label: 'ДЕ', spokenText: 'де', mergeCue: 'Дь‑э' },
            { label: 'МЕ', spokenText: 'ме', mergeCue: 'Мь‑э' },
            { label: 'БЕ', spokenText: 'бе', mergeCue: 'Бь‑э' },
            { label: 'ПЕ', spokenText: 'пе', mergeCue: 'Пь‑э' },
          ],
          quizPrompt: 'Какой слог получается, если соединить «д» и «е»?',
          quizChoices: ['ДЕ', 'ЕД', 'МЕ'],
          correctChoice: 'ДЕ',
        },
        wordStep: {
          promptId: 'readWords',
          title: 'Читаем слова ДЕДА, ЕДА, МЕД, ЕМ',
          displayWords: ['ДЕДА', 'ЕДА', 'МЕД', 'ЕМ'],
          options: [
            { id: 'w7_deda2', label: 'Деда', audioText: 'деда', emoji: '👴', isCorrect: true },
            { id: 'w7_mom2', label: 'Мама', audioText: 'мама', emoji: '👩', iconKey: 'mom', isCorrect: false },
            { id: 'w7_dad2', label: 'Папа', audioText: 'папа', emoji: '👨', iconKey: 'dad', isCorrect: false },
          ],
        },
        sentenceStep: {
          promptId: 'readSentence',
          title: 'Прочитай предложение про дедушку',
          text: 'ДЕДА, ЕМ МЕД!',
          hint: 'Прочитай по слогам: ДЕ‑ДА, ЕМ, МЕД',
        },
        comprehensionStep: {
          promptId: 'choosePicture',
          question: 'Кто старший в семье и любит мёд?',
          options: [
            { id: 'c7_deda', text: 'Деда', emoji: '👴', isCorrect: true },
            { id: 'c7_mom', text: 'Мама', emoji: '👩', iconKey: 'mom', isCorrect: false },
            { id: 'c7_dad', text: 'Папа', emoji: '👨', iconKey: 'dad', isCorrect: false },
          ],
        },
        reviewStep: {
          promptId: 'readWords',
          items: ['А', 'М', 'П', 'Б', 'Д', 'Е'],
          challengeQuestion: 'Выбери слово, в котором есть буква Е',
          choices: ['ДЕДА', 'МАМА', 'ПАПА'],
          correctChoice: 'ДЕДА',
        },
      };

    case 8: // О
      return {
        lessonNumber: 8,
        spec,
        targetPhoneme,
        warmup: {
          promptId: 'listenWords',
          questionText: 'В каком слове слышен звук «ооо»?',
          options: [
            { id: 'w8_house', label: 'Дом', audioText: 'дом', emoji: '🏠', iconKey: 'house', isCorrect: true },
            { id: 'w8_mom', label: 'Мама', audioText: 'мама', emoji: '👩', iconKey: 'mom', isCorrect: false },
            { id: 'w8_dad', label: 'Папа', audioText: 'папа', emoji: '👨', iconKey: 'dad', isCorrect: false },
          ],
        },
        letterStep: {
          promptId: 'traceLetter',
          findPromptId: 'findLetter',
          instructionText: 'Обведи круглую букву О и найди её среди похожих букв',
          soundFocusWord: { label: 'Дом', emoji: '🏠', iconKey: 'house' },
          letterChoices: ['О', 'А', 'С'],
          correctChoice: 'О',
        },
        syllableStep: {
          promptId: 'mergeSyllable',
          title: 'Слоги с буквой О',
          cards: [
            { label: 'ДО', spokenText: 'до', mergeCue: 'Д‑д‑до' },
            { label: 'ОД', spokenText: 'од', mergeCue: 'Обратный слог О‑од' },
            { label: 'ПО', spokenText: 'по', mergeCue: 'П‑п‑по' },
            { label: 'МО', spokenText: 'мо', mergeCue: 'М‑м‑мо' },
          ],
          quizPrompt: 'Какой слог получается, если соединить «д» и «о»?',
          quizChoices: ['ДО', 'ОД', 'ДА'],
          correctChoice: 'ДО',
        },
        wordStep: {
          promptId: 'readWords',
          title: 'Читаем слова ДОМ, ДОМА, ОБЕД',
          displayWords: ['ДОМ', 'ДОМА', 'ОБЕД'],
          options: [
            { id: 'w8_house2', label: 'Дом', audioText: 'дом', emoji: '🏠', iconKey: 'house', isCorrect: true },
            { id: 'w8_deda', label: 'Деда', audioText: 'деда', emoji: '👴', isCorrect: false },
            { id: 'w8_mom2', label: 'Мама', audioText: 'мама', emoji: '👩', iconKey: 'mom', isCorrect: false },
          ],
        },
        sentenceStep: {
          promptId: 'readSentence',
          title: 'Прочитай фразы про дом и обед',
          text: 'МАМА ДОМА. ОБЕД!',
          hint: 'Прочитай слова: МА‑МА, ДО‑МА, О‑БЕД',
        },
        comprehensionStep: {
          promptId: 'choosePicture',
          question: 'Что мама готовит дома?',
          options: [
            { id: 'c8_obed', text: 'Обед', emoji: '🍲', isCorrect: true },
            { id: 'c8_mom', text: 'Мама', emoji: '👩', iconKey: 'mom', isCorrect: false },
            { id: 'c8_house', text: 'Дом', emoji: '🏠', iconKey: 'house', isCorrect: false },
          ],
        },
        reviewStep: {
          promptId: 'readWords',
          items: ['О', 'Д', 'М'],
          challengeQuestion: 'Выбери слово, где есть буква О',
          choices: ['ДОМ', 'МАМА', 'ПАПА'],
          correctChoice: 'ДОМ',
        },
      };
  }
  return buildGeneratedLessonContent(spec, targetPhoneme);
}

// ---------------------------------------------------------------------------
// Lesson task scenarios: several rounds per skill, varied visual task types
// ---------------------------------------------------------------------------

const EXTRA_PICTURE_SOUND_ROUNDS: Record<
  string,
  readonly { correct: string; distractors: [string, string] }[]
> = {
  Т: [
    { correct: 'тарелка', distractors: ['кот', 'дом'] },
    { correct: 'туча', distractors: ['луна', 'рыба'] },
  ],
  В: [
    { correct: 'вагон', distractors: ['кот', 'дом'] },
    { correct: 'вода', distractors: ['луна', 'рыба'] },
  ],
  Ш: [
    { correct: 'шапка', distractors: ['кот', 'дом'] },
    { correct: 'шарф', distractors: ['луна', 'рыба'] },
  ],
  Ь: [
    { correct: 'лось', distractors: ['кот', 'дом'] },
    { correct: 'дверь', distractors: ['луна', 'рыба'] },
  ],
  Ъ: [{ correct: 'подъезд', distractors: ['кот', 'дом'] }],
};

const EXTRA_WORD_EMOJI: Record<string, string> = {
  да: '✅',
  дам: '🙌',
  еда: '🍽️',
  мед: '🍯',
  мёд: '🍯',
  ем: '😋',
  беда: '😟',
  объезд: '🚗',
  съезд: '🚗',
  съедобный: '🍄',
  подъезд: '🚪',
  обед: '🍲',
  дома: '🏠',
  ау: '📣',
  иа: '🗣️',
  уа: '🗣️',
  мы: '👨‍👩‍👧',
  ты: '👉',
  вы: '👈',
  он: '👦',
  она: '👧',
  они: '🧑‍🤝‍🧑',
  сами: '👐',
  сам: '🙋',
  сама: '🙋‍♀️',
  это: '👉',
  эта: '👉',
  эти: '👉',
};

function hasBundledClip(text: string): boolean {
  return Boolean(LOCAL_PHRASE_CLIPS[text.trim().toLowerCase()]);
}

const SAFE_WORD_DISTRACTORS = [
  'дом', 'кот', 'луна', 'рыба', 'лиса', 'мыло', 'лес', 'мяч', 'зонт', 'юла',
  'сок', 'сын', 'утка', 'сосна', 'окно', 'суп', 'книга', 'чашка', 'хлеб', 'гриб',
  'жук', 'рама', 'роза', 'ухо', 'мама', 'папа', 'деда', 'баба', 'поезд', 'вагон',
];

function pickSafeWordDistractors(
  correct: string,
  count: number,
  targetLetter: string | null,
  exclude: readonly string[],
  preferredPool: readonly string[],
  salt: number
): string[] {
  const raw = pickWordDistractors(correct, count, targetLetter, exclude, preferredPool);
  const result = raw.filter((word) => hasBundledClip(word));
  const pool = roundRotate(
    [
      ...preferredPool.filter((word) => hasBundledClip(word)),
      ...SAFE_WORD_DISTRACTORS,
    ],
    salt
  );
  for (const word of pool) {
    if (result.length >= count) break;
    const lower = word.toLowerCase();
    if (lower === correct.toLowerCase()) continue;
    if (result.some((item) => item.toLowerCase() === lower)) continue;
    if (exclude.some((item) => item.toLowerCase() === lower)) continue;
    result.push(word);
  }
  while (result.length < count) {
    const fallback = correct.toLowerCase() === 'дом' ? 'кот' : 'дом';
    if (!result.includes(fallback) && fallback !== correct.toLowerCase()) result.push(fallback);
    else result.push('кот');
  }
  return result;
}

function roundRotate<T>(items: readonly T[], salt: number): T[] {
  if (items.length <= 1) return [...items];
  const shift = Math.abs(Math.trunc(salt)) % items.length;
  return [...items.slice(shift), ...items.slice(0, shift)];
}

function uniqueStrings(items: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const key = item.trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

function makeRoundPictureOptions(
  idBase: string,
  target: string,
  distractors: readonly string[],
  showLabel: boolean,
  salt: number
): PilotPictureOption[] {
  return roundRotate(
    [
      buildPictureOption(`${idBase}_correct`, target, true, showLabel),
      ...distractors.slice(0, 2).map((word, index) =>
        buildPictureOption(`${idBase}_w${index + 1}`, word, false, showLabel)
      ),
    ],
    salt
  );
}

function buildSoundStep(base: PilotLessonBaseContent): PrimerLessonStep {
  const n = base.lessonNumber;
  const question = base.warmup.questionText;
  const promptId = base.warmup.promptId;
  const accent: PrimerAccent = 'sky';
  const rounds: PrimerTaskRound[] = [];

  rounds.push({
    kind: 'picture-choice',
    id: `l${n}_sound_0`,
    variant: 'sound',
    promptId,
    promptText: question,
    spokenText: question,
    accent,
    targetBadge: base.targetPhoneme?.soundCue,
    options: roundRotate(base.warmup.options, n),
  });

  const targetLetter = base.spec.targetLetter;
  if (targetLetter) {
    const seriesFromAdventure = getPictureSoundSeries(targetLetter);
    const series =
      seriesFromAdventure.length > 0
        ? seriesFromAdventure
        : (EXTRA_PICTURE_SOUND_ROUNDS[targetLetter] ?? []);
    series.slice(0, 2).forEach((round, index) => {
      const options = makeRoundPictureOptions(
        `l${n}_sound_${index + 1}`,
        round.correct,
        round.distractors,
        false,
        n + index * 2
      );
      rounds.push({
        kind: 'picture-choice',
        id: `l${n}_sound_${index + 1}`,
        variant: 'sound',
        promptId,
        promptText: question,
        spokenText: question,
        accent,
        targetBadge: base.targetPhoneme?.soundCue,
        options,
      });
    });
  }

  return {
    id: 'sound',
    testId: 'primer-step-warmup',
    label: 'Звук',
    accent,
    rounds,
  };
}

function buildLetterStep(base: PilotLessonBaseContent): PrimerLessonStep {
  const n = base.lessonNumber;
  const letter = base.spec.targetLetter ?? base.letterStep.correctChoice;
  const phoneme =
    base.targetPhoneme ?? PHONEMES.find((unit) => unit.letter === letter) ?? null;
  const hasTrace = Boolean(base.spec.targetLetter && phoneme);

  const fallbackLetters = ['О', 'И', 'П', 'Н', 'С', 'А', 'Е', 'Т', 'Л', 'В', 'К', 'Р', 'У', 'Ы', 'Э', 'Я', 'Д', 'М', 'Б', 'Г', 'З', 'Ж', 'Х'];
  const buildFindChoices = (raw: string[], salt: number): string[] => {
    const choices = uniqueStrings([letter, ...raw]);
    for (const extra of roundRotate(fallbackLetters, salt)) {
      if (choices.length >= 3) break;
      if (!choices.includes(extra)) choices.push(extra);
    }
    return roundRotate(choices.slice(0, 3), salt);
  };

  const recognitionPairRaw = getLetterRecognitionSeries(letter);
  const recognitionPair: [string, string] = recognitionPairRaw
    ? [recognitionPairRaw[0], recognitionPairRaw[1]]
    : letter === 'А'
      ? ['Л', 'О']
      : letter === 'О'
        ? ['А', 'С']
        : ['О', 'П'];
  const secondChoices = buildFindChoices(
    [letter, recognitionPair[0], recognitionPair[1]],
    n + 2
  );

  const mirrorPair = phoneme?.mirrorPairs ?? [];
  const usedSecond = new Set(secondChoices);
  const extraPool = roundRotate(
    uniqueStrings([
      ...mirrorPair,
      ...fallbackLetters,
      ...base.letterStep.letterChoices,
    ]),
    n + 7
  );
  const thirdExtras: string[] = [];
  for (const ch of extraPool) {
    if (thirdExtras.length >= 2) break;
    if (ch === letter || usedSecond.has(ch)) continue;
    if (!thirdExtras.includes(ch)) thirdExtras.push(ch);
  }
  for (const ch of extraPool) {
    if (thirdExtras.length >= 2) break;
    if (ch === letter || thirdExtras.includes(ch)) continue;
    thirdExtras.push(ch);
  }
  const thirdChoices = buildFindChoices([letter, ...thirdExtras], n + 5);

  const choiceSets = [
    buildFindChoices(base.letterStep.letterChoices, n),
    secondChoices,
    thirdChoices,
  ];

  const makeFindRound = (index: number, choices: string[]): PrimerLetterFindRound => ({
    kind: 'letter-find',
    id: `l${n}_letter_find_${index}`,
    promptId: 'findLetter',
    promptText: `Найди букву ${letter}`,
    accent: 'rose',
    choices,
    correctChoice: letter,
  });

  const makeTraceRound = (index: number): PrimerLetterTraceRound => ({
    kind: 'letter-trace',
    id: `l${n}_letter_trace_${index}`,
    promptId: 'traceLetter',
    promptText: `Обведи букву ${letter}`,
    accent: 'rose',
    phoneme: phoneme!,
    focusWord: base.letterStep.soundFocusWord,
  });

  const rounds: PrimerTaskRound[] = [];
  if (hasTrace) {
    // Три пары «поиск → обводка»: одинаковое число повторов, каждый раз новая карточка.
    for (let index = 0; index < 3; index++) {
      rounds.push(makeFindRound(index + 1, choiceSets[index] ?? choiceSets[0]));
      rounds.push(makeTraceRound(index + 1));
    }
  } else {
    for (let index = 0; index < 3; index++) {
      rounds.push(makeFindRound(index + 1, choiceSets[index] ?? choiceSets[0]));
    }
  }

  return {
    id: 'letter',
    testId: 'primer-step-letter',
    label: 'Буква',
    accent: 'rose',
    rounds,
  };
}

function normalizeSyllableLabel(label: string): string {
  return label.toUpperCase().match(/[А-ЯЁ]/g)?.join('') ?? '';
}

function splitSyllableParts(label: string): [string, string] | null {
  const letters = Array.from(normalizeSyllableLabel(label));
  if (letters.length < 2) return null;
  return [letters[0], letters.slice(1).join('')];
}

function buildSyllableChoiceSet(
  target: string,
  legacyChoices: readonly string[],
  extraSyllables: readonly string[],
  salt: number
): string[] {
  const pool = uniqueStrings([
    target,
    ...legacyChoices.map(normalizeSyllableLabel),
    ...extraSyllables.map(normalizeSyllableLabel),
  ]).filter((item) => item.length >= 1);
  const distractors = roundRotate(
    pool.filter((item) => item !== target),
    salt
  ).slice(0, 2);
  const choices = [target, ...distractors];
  for (const fallback of ['МА', 'ПА', 'АМ', 'О', 'У', 'И']) {
    if (choices.length >= 3) break;
    if (!choices.includes(fallback)) choices.push(fallback);
  }
  return roundRotate(choices.slice(0, 3), salt + 1);
}

function buildLegacySyllableQuizRound(
  base: PilotLessonBaseContent,
  idSuffix: string,
  salt: number,
  variant: 'merge' | 'read' = 'merge',
  withParts = false
): PrimerSyllableRound {
  const n = base.lessonNumber;
  const correct = normalizeSyllableLabel(base.syllableStep.correctChoice);
  const cards = base.syllableStep.cards;
  const parts = withParts ? splitSyllableParts(correct) ?? undefined : undefined;
  const choices = roundRotate(
    uniqueStrings(base.syllableStep.quizChoices),
    n + salt
  );
  return {
    kind: 'syllable',
    id: `l${n}_syllable_${idSuffix}`,
    variant,
    promptId: base.syllableStep.promptId,
    promptText: base.syllableStep.title,
    spokenText: `${base.syllableStep.title}. ${base.syllableStep.quizPrompt}`,
    accent: 'indigo',
    title: base.syllableStep.title,
    question: base.syllableStep.quizPrompt,
    questionAudio: base.syllableStep.quizPrompt,
    cards: roundRotate(cards, n + salt),
    parts,
    choices,
    correctChoice: correct,
  };
}

function buildReadSyllablesRound(
  base: PilotLessonBaseContent,
  cards: Array<{ label: string; spokenText: string; mergeCue?: string }>,
  idSuffix: string
): PrimerSyllableRound {
  const n = base.lessonNumber;
  const seen = new Set<string>();
  const readCards: Array<{ label: string; spokenText: string; mergeCue?: string }> = [];
  for (const card of cards) {
    const label = normalizeSyllableLabel(card.label);
    if (!card.spokenText || seen.has(label)) continue;
    seen.add(label);
    readCards.push({ ...card, label: card.label });
    if (readCards.length >= 3) break;
  }
  const labels = readCards.map((card) => card.label);
  return {
    kind: 'syllable',
    id: `l${n}_syllable_${idSuffix}`,
    variant: 'read',
    promptId: 'readSyllables',
    promptText: `Прочитай слоги: ${labels.join(' · ')}`,
    accent: 'indigo',
    title: 'Прочитай слоги',
    question: '',
    cards: readCards,
    choices: [],
    correctChoice: '',
  };
}

function buildMergeSyllableRound(
  base: PilotLessonBaseContent,
  idSuffix: string,
  target: string,
  parts: [string, string],
  choices: string[],
  firstRound: boolean
): PrimerSyllableRound {
  const n = base.lessonNumber;
  if (firstRound) {
    return {
      kind: 'syllable',
      id: `l${n}_syllable_${idSuffix}`,
      variant: 'merge',
      promptId: base.syllableStep.promptId,
      promptText: base.syllableStep.title,
      spokenText: `${base.syllableStep.title}. ${base.syllableStep.quizPrompt}`,
      accent: 'indigo',
      title: base.syllableStep.title,
      question: base.syllableStep.quizPrompt,
      questionAudio: base.syllableStep.quizPrompt,
      cards: [],
      parts,
      choices,
      correctChoice: target,
    };
  }
  return {
    kind: 'syllable',
    id: `l${n}_syllable_${idSuffix}`,
    variant: 'merge',
    promptId: 'mergeSyllable',
    promptText: `Сложи слог: ${parts[0]} + ${parts[1]}`,
    accent: 'indigo',
    title: 'Новое слияние',
    question: 'Какой слог получится?',
    cards: [],
    parts,
    choices,
    correctChoice: target,
  };
}

function buildSyllablesStep(
  base: PilotLessonBaseContent,
  maxRounds = 3
): PrimerLessonStep {
  const n = base.lessonNumber;
  const cards = base.syllableStep.cards;

  if (n <= 2 || cards.length === 0) {
    const rounds: PrimerTaskRound[] = [
      buildLegacySyllableQuizRound(base, '0', 0, 'merge', false),
    ];
    if (maxRounds >= 2) {
      rounds.push(buildReadSyllablesRound(base, cards, '1'));
    }
    return {
      id: 'syllables',
      testId: 'primer-step-syllables',
      label: 'Поём',
      accent: 'indigo',
      rounds,
    };
  }

  const labels = cards.map((card) => normalizeSyllableLabel(card.label));
  const firstTarget = normalizeSyllableLabel(base.syllableStep.correctChoice);
  const firstCard =
    cards.find((card) => normalizeSyllableLabel(card.label) === firstTarget) ?? cards[0];
  const firstLabel = normalizeSyllableLabel(firstCard.label) || firstTarget;
  const firstParts = splitSyllableParts(firstLabel) ?? [firstLabel.slice(0, 1), firstLabel.slice(1)];

  const reverseFirst = Array.from(firstLabel).reverse().join('');
  const distinctTargets = uniqueStrings(labels).filter(
    (label) => label && label !== firstLabel && splitSyllableParts(label)
  );
  const secondTarget =
    distinctTargets.find((label) => label === reverseFirst) ??
    roundRotate(distinctTargets, n + 1)[0] ??
    '';
  const secondCard = cards.find(
    (card) => normalizeSyllableLabel(card.label) === secondTarget
  );
  const secondLabel = secondTarget || firstLabel;
  const secondParts = splitSyllableParts(secondLabel) ?? firstParts;
  const legacyChoices = base.syllableStep.quizChoices;
  const extraSyllables = [
    ...labels,
    ...base.spec.syllables,
  ];

  const rounds: PrimerTaskRound[] = [];
  rounds.push(
    buildMergeSyllableRound(
      base,
      '0',
      firstLabel,
      firstParts,
      buildSyllableChoiceSet(firstLabel, legacyChoices, extraSyllables, n),
      true
    )
  );
  if (maxRounds >= 2) {
    rounds.push(
      buildMergeSyllableRound(
        base,
        '1',
        secondLabel,
        secondParts,
        buildSyllableChoiceSet(secondLabel, legacyChoices, extraSyllables, n + 2),
        false
      )
    );
  }
  if (maxRounds >= 3) {
    const readSource = [firstCard, secondCard, ...cards].filter(
      (card): card is { label: string; spokenText: string; mergeCue?: string } =>
        Boolean(card)
    );
    rounds.push(buildReadSyllablesRound(base, readSource, 'read'));
  }

  return {
    id: 'syllables',
    testId: 'primer-step-syllables',
    label: 'Слоги',
    accent: 'indigo',
    rounds,
  };
}

const ABSTRACT_WORD_TARGETS = new Set([
  'ау', 'уа', 'иа', 'аы', 'оы', 'эа', 'эо', 'эи', 'ай', 'ой', 'уй', 'ей', 'ый', 'ий',
  'мы', 'ты', 'вы', 'он', 'она', 'они', 'это', 'эта', 'эти', 'как', 'там', 'тут',
  'тот', 'том', 'топ', 'ток', 'бак', 'бок', 'сам', 'сама', 'сами', 'нет',
]);

const CORE_PICTURE_WORDS = [
  'мама', 'папа', 'баба', 'деда', 'дом', 'дома', 'обед', 'да', 'дам',
];

function collectReadableWordCandidates(base: PilotLessonBaseContent): string[] {
  const unlocked = base.spec.unlockedLetters;
  const candidates: string[] = [];
  const add = (raw: string, allowAbstract = false) => {
    const word = raw.trim().toLowerCase();
    if (!word || !/^[а-яё-]+$/i.test(word)) return;
    if (!isTextDecodable(word, unlocked)) return;
    if (!hasBundledClip(word)) return;
    if (!allowAbstract && ABSTRACT_WORD_TARGETS.has(word)) return;
    if (!candidates.includes(word)) candidates.push(word);
  };

  for (const word of base.wordStep.displayWords) add(word);
  const bankWords = roundRotate(
    listReadableWordBank(unlocked).map((entry) => entry.word),
    base.lessonNumber * 3
  );
  for (const word of bankWords) add(word);
  for (const word of roundRotate(CORE_PICTURE_WORDS, base.lessonNumber)) add(word);

  if (candidates.length === 0) {
    add(base.wordStep.displayWords[0] ?? '', true);
    add(base.spec.words[0] ?? '', true);
    add(base.sentenceStep.text.split(/\s+/)[0] ?? '', true);
  }
  if (candidates.length === 0) candidates.push('мама');
  return candidates;
}

function buildWordsStep(base: PilotLessonBaseContent): PrimerLessonStep {
  const n = base.lessonNumber;
  const candidates = collectReadableWordCandidates(base);
  const bankPool = listReadableWordBank(base.spec.unlockedLetters).map((entry) => entry.word);
  const targetLetter = base.spec.targetLetter;
  const rounds: PrimerTaskRound[] = [];

  for (let index = 0; index < 3; index++) {
    const target = candidates[index % candidates.length];
    const distractors = pickSafeWordDistractors(
      target,
      2,
      targetLetter,
      [],
      roundRotate(bankPool, n + index),
      n + index
    );
    const options = makeRoundPictureOptions(
      `word_l${n}_r${index}`,
      target,
      distractors,
      true,
      n + index * 2
    );
    const upper = target.toUpperCase();
    rounds.push({
      kind: 'word-picture',
      id: `l${n}_word_${index}`,
      promptId: 'readWholeWord',
      promptText: `Прочитай слово «${upper}» и найди картинку`,
      accent: 'emerald',
      word: upper,
      options,
    });
  }

  return {
    id: 'words',
    testId: 'primer-step-words',
    label: 'Слова',
    accent: 'emerald',
    rounds,
  };
}

function buildReadingStep(base: PilotLessonBaseContent): PrimerLessonStep | null {
  const n = base.lessonNumber;
  const sentences = uniqueStrings([
    base.sentenceStep.text,
    ...base.spec.sentences,
  ]).filter(
    (text) =>
      text.length > 0 &&
      isTextDecodable(text, base.spec.unlockedLetters) &&
      hasBundledClip(text)
  );
  if (sentences.length === 0) return null;

  const rounds: PrimerTaskRound[] = sentences.slice(0, 1).map((text) => ({
    kind: 'sentence-read',
    id: `l${n}_reading_0`,
    promptId: base.sentenceStep.promptId,
    promptText: base.sentenceStep.title,
    spokenText: `${base.sentenceStep.title}. ${base.sentenceStep.hint}`,
    accent: 'amber',
    title: base.sentenceStep.title,
    text,
    hint: base.sentenceStep.hint,
  }));

  // Дополнительные раунды чтения: слова из урока, которые уже озвучены локально.
  const wordCandidates = roundRotate(
    collectReadableWordCandidates(base).filter(
      (word) =>
        hasBundledClip(word) &&
        word.length >= 2 &&
        isTextDecodable(word, base.spec.unlockedLetters)
    ),
    n * 5 + 1
  );
  const sentenceTokens = new Set(
    sentences[0]
      .replace(/[.,!?;:—–-]/g, ' ')
      .split(/\s+/)
      .map((token) => token.toLowerCase())
      .filter(Boolean)
  );
  const preferredWords = uniqueStrings([
    ...wordCandidates.filter((word) => sentenceTokens.has(word)),
    ...wordCandidates,
  ]);
  for (let index = 0; index < 2 && preferredWords.length > 0; index++) {
    const word = preferredWords[index % preferredWords.length];
    const upper = word.toUpperCase();
    rounds.push({
      kind: 'sentence-read',
      id: `l${n}_reading_word_${index}`,
      promptId: 'readWholeWord',
      promptText: `Прочитай слово «${upper}»`,
      accent: 'amber',
      title: 'Прочитай слово',
      text: upper,
      hint: 'Прочитай слово целиком и нажми «Прочитано вслух!»',
    });
  }

  return {
    id: 'reading',
    testId: 'primer-step-sentence',
    label: 'Чтение',
    accent: 'amber',
    rounds,
  };
}

function buildMeaningStep(base: PilotLessonBaseContent): PrimerLessonStep {
  const n = base.lessonNumber;
  const rounds: PrimerTaskRound[] = [];

  const legacyOptions = roundRotate(
    base.comprehensionStep.options.map((opt) => ({
      id: opt.id,
      label: opt.text,
      audioText: opt.text.toLowerCase(),
      emoji: opt.emoji,
      iconKey: opt.iconKey,
      isCorrect: opt.isCorrect,
      showLabel: opt.showLabel ?? true,
    })),
    n
  );
  rounds.push({
    kind: 'picture-choice',
    id: `l${n}_meaning_0`,
    variant: 'comprehension',
    promptId: base.comprehensionStep.promptId,
    promptText: base.comprehensionStep.question,
    spokenText: base.comprehensionStep.question,
    accent: 'violet',
    options: legacyOptions,
  });

  const sentences = uniqueStrings([
    base.sentenceStep.text,
    ...base.spec.sentences,
  ]).filter(
    (text) =>
      isTextDecodable(text, base.spec.unlockedLetters) &&
      hasBundledClip(text)
  );
  const specWordsLower = new Set(base.spec.words.map((word) => word.toLowerCase()));
  const extractMeaningTokens = (sentence: string) =>
    uniqueStrings(
      sentence
        .replace(/[.,!?;:—–-]/g, ' ')
        .split(/\s+/)
        .map((token) => token.toLowerCase())
        .filter(
          (token) =>
            token.length >= 2 &&
            /^[а-яё]+$/i.test(token) &&
            hasBundledClip(token) &&
            (specWordsLower.has(token) ||
              Boolean(getWordBankVisual(token)) ||
              Boolean(getSeriesWordVisual(token)) ||
              Boolean(FALLBACK_WORD_EMOJI[token]) ||
              Boolean(EXTRA_WORD_EMOJI[token]))
        )
    );
  let contextSentence = sentences[0] ?? base.sentenceStep.text;
  let tokens = extractMeaningTokens(contextSentence);
  if (tokens.length === 0) {
    const orderedContexts =
      sentences.length > 1 ? [...sentences.slice(1), sentences[0]] : sentences;
    for (const sentence of orderedContexts) {
      const candidateTokens = extractMeaningTokens(sentence);
      if (candidateTokens.length > 0) {
        contextSentence = sentence;
        tokens = candidateTokens;
        break;
      }
    }
  }
  const legacyCorrect = base.comprehensionStep.options
    .find((option) => option.isCorrect)
    ?.text.toLowerCase();
  const correctToken =
    tokens.find((token) => token !== legacyCorrect && token.length >= 3) ??
    tokens.find((token) => token.length >= 3) ??
    tokens[0];
  if (correctToken) {
    const bankPool = listReadableWordBank(base.spec.unlockedLetters).map(
      (entry) => entry.word
    );
    const distractors = pickSafeWordDistractors(
      correctToken,
      2,
      base.spec.targetLetter,
      tokens,
      roundRotate(bankPool, n),
      n + 3
    );
    const options = makeRoundPictureOptions(
      `l${n}_meaning_1`,
      correctToken,
      distractors,
      true,
      n + 4
    );
    rounds.push({
      kind: 'picture-choice',
      id: `l${n}_meaning_1`,
      variant: 'comprehension',
      promptId: 'answerQuestion',
      promptText: 'Какое слово встретилось в предложении?',
      spokenText: 'Какое слово встретилось в предложении?',
      accent: 'violet',
      context: contextSentence,
      options,
    });
  }

  return {
    id: 'meaning',
    testId: 'primer-step-comprehension',
    label: 'Смысл',
    accent: 'violet',
    rounds,
  };
}

function buildReviewStep(base: PilotLessonBaseContent): PrimerLessonStep {
  const n = base.lessonNumber;
  const legacy = base.reviewStep;
  const rounds: PrimerTaskRound[] = [];

  if (legacy.choiceMedia && legacy.choiceMedia.length > 0) {
    rounds.push({
      kind: 'picture-choice',
      id: `l${n}_review_0`,
      variant: 'review',
      promptId: legacy.promptId,
      promptText: legacy.challengeQuestion,
      spokenText: legacy.challengeQuestion,
      accent: 'amber',
      options: roundRotate(legacy.choiceMedia, n),
    });
  } else {
    const choices = roundRotate(legacy.choices, n);
    rounds.push({
      kind: 'text-choice',
      id: `l${n}_review_0`,
      variant: 'review',
      promptId: legacy.promptId,
      promptText: legacy.challengeQuestion,
      spokenText: legacy.challengeQuestion,
      accent: 'amber',
      choices,
      correctChoice: legacy.correctChoice,
    });
  }

  const letter = base.spec.targetLetter ?? base.letterStep.correctChoice;
  const pairRaw = getLetterRecognitionSeries(letter);
  const pair: [string, string] = pairRaw ? [pairRaw[0], pairRaw[1]] : ['О', 'П'];
  const letterChoicesRaw = [letter, pair[0], pair[1]];
  for (const extra of ['М', 'А', 'П', 'Л', 'С']) {
    if (letterChoicesRaw.length >= 3) break;
    if (!letterChoicesRaw.includes(extra)) letterChoicesRaw.push(extra);
  }
  const letterChoices = roundRotate(uniqueStrings(letterChoicesRaw), n + 5);
  rounds.push({
    kind: 'letter-find',
    id: `l${n}_review_1`,
    promptId: 'findLetter',
    promptText: `Найди букву ${letter}`,
    accent: 'rose',
    choices: letterChoices,
    correctChoice: letter,
  });

  rounds.push(buildLegacySyllableQuizRound(base, 'review', 7));

  return {
    id: 'review',
    testId: 'primer-step-review',
    label: 'Повторение',
    accent: 'teal',
    rounds,
  };
}

function buildALessonSteps(base: PilotLessonBaseContent): PrimerLessonStep[] {
  const n = base.lessonNumber;
  const soundRounds: PrimerTaskRound[] = [buildSoundStep(base).rounds[0]];
  const seriesA = getPictureSoundSeries('А');
  const orderedSeries = n === 2 ? [...seriesA].reverse() : seriesA;
  orderedSeries.slice(0, 2).forEach((round, index) => {
    const options = makeRoundPictureOptions(
      `l${n}_sound_${index + 1}`,
      round.correct,
      round.distractors,
      false,
      n + index * 2 + 1
    );
    soundRounds.push({
      kind: 'picture-choice',
      id: `l${n}_sound_${index + 1}`,
      variant: 'sound',
      promptId: base.warmup.promptId,
      promptText: base.warmup.questionText,
      spokenText: base.warmup.questionText,
      accent: 'sky',
      targetBadge: 'ааа',
      options,
    });
  });

  const letterStep = buildLetterStep(base);
  const syllablesStep = buildSyllablesStep(base, 2);

  const reviewRounds: PrimerTaskRound[] = [];
  const legacyReviewChoices = roundRotate(base.reviewStep.choices, n + 1);
  reviewRounds.push({
    kind: 'letter-find',
    id: `l${n}_review_0`,
    promptId: base.reviewStep.promptId,
    promptText: base.reviewStep.challengeQuestion,
    spokenText: base.reviewStep.challengeQuestion,
    accent: 'amber',
    choices: legacyReviewChoices,
    correctChoice: base.reviewStep.correctChoice,
  });
  reviewRounds.push({
    kind: 'picture-choice',
    id: `l${n}_review_1`,
    variant: 'comprehension',
    promptId: base.comprehensionStep.promptId,
    promptText: base.comprehensionStep.question,
    spokenText: base.comprehensionStep.question,
    accent: 'violet',
    options: roundRotate(
      base.comprehensionStep.options.map((opt) => ({
        id: opt.id,
        label: opt.text,
        audioText: opt.text.toLowerCase(),
        emoji: opt.emoji,
        iconKey: opt.iconKey,
        isCorrect: opt.isCorrect,
        showLabel: true,
      })),
      n + 2
    ),
  });
  const finalCorrectWord =
    n === 1 ? seriesA[1]?.correct ?? 'ананас' : seriesA[0]?.correct ?? 'аист';
  reviewRounds.push({
    kind: 'picture-choice',
    id: `l${n}_review_2`,
    variant: 'sound',
    promptId: base.warmup.promptId,
    promptText: base.warmup.questionText,
    spokenText: base.warmup.questionText,
    accent: 'sky',
    targetBadge: 'ааа',
    options: makeRoundPictureOptions(
      `l${n}_review_2`,
      finalCorrectWord,
      n === 1 ? ['дом', 'кот'] : ['луна', 'мыло'],
      false,
      n + 3
    ),
  });

  return [
    { id: 'sound', testId: 'primer-step-warmup', label: 'Звук', accent: 'sky', rounds: soundRounds },
    { ...letterStep, testId: 'primer-step-letter' },
    { ...syllablesStep, label: 'Поём', testId: 'primer-step-syllables' },
    { id: 'review', testId: 'primer-step-review', label: 'Повторение', accent: 'teal', rounds: reviewRounds },
  ];
}

export function buildPrimerLessonSteps(base: PilotLessonBaseContent): PrimerLessonStep[] {
  if (base.lessonNumber <= 2) return buildALessonSteps(base);
  const steps: PrimerLessonStep[] = [
    buildSoundStep(base),
    buildLetterStep(base),
    buildSyllablesStep(base),
    buildWordsStep(base),
  ];
  const reading = buildReadingStep(base);
  if (reading) steps.push(reading);
  steps.push(buildMeaningStep(base));
  steps.push(buildReviewStep(base));
  return steps;
}

export function buildPilotLessonContent(lessonNumber: number): PilotLessonStepContent | null {
  const base = buildPilotLessonContentBase(lessonNumber);
  if (!base) return null;
  return {
    ...base,
    steps: buildPrimerLessonSteps(base),
  };
}
