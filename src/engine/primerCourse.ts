import { IllustrationKey, PHONEMES, PhonemeUnit } from './curriculum';
import type { PrimerPromptId } from './primerPrompts';

/**
 * Exact pedagogical introduction order of the 33 Russian letters
 * (vowels first, then sonorants and high-frequency consonants, then rare/special signs).
 */
export const PRIMER_LETTER_SEQUENCE = [
  'А', 'О', 'У', 'И', 'Ы', 'Э',
  'М', 'П', 'Б', 'Н', 'Т', 'В', 'Д', 'Я', 'С',
  'Е', 'К', 'Ф', 'Г', 'Х', 'З', 'Ш', 'Ж', 'Л', 'Р',
  'Ё', 'Й', 'Ч', 'Щ', 'Ц', 'Ю', 'Ь', 'Ъ',
] as const;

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
    title: 'Подготовка',
    description: 'Слушаем звуки в словах, подбираем рифмы и хлопаем слоги',
    accent: 'sky',
  },
  {
    id: 'vowels',
    order: 2,
    title: 'Гласные',
    description: 'А, О, У, И, Ы, Э — поём чистые гласные звуки и учимся узнавать их',
    accent: 'rose',
  },
  {
    id: 'first_consonants',
    order: 3,
    title: 'Первые согласные',
    description: 'М, П, Б, Н, Т, В, Д — первые слоги-слияния и простые слова',
    accent: 'indigo',
  },
  {
    id: 'words_syllables',
    order: 4,
    title: 'Слова и слоги',
    description: 'Я, С, Е, К, Ф, Г, Х — читаем длинные слова без угадывания',
    accent: 'emerald',
  },
  {
    id: 'sentences',
    order: 5,
    title: 'Предложения',
    description: 'З, Ш, Ж, Л, Р — переходим к связным фразам из знакомых слов',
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

const RAW_PRIMER_SEEDS: RawPrimerLessonSeed[] = [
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

function buildPrimerLessons(): PrimerLessonSpec[] {
  const unlocked: string[] = [];
  return RAW_PRIMER_SEEDS.map((seed, index) => {
    if (seed.targetLetter) {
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
      isPilotPlayable: lessonNumber <= 8,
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
    options: Array<{ id: string; text: string; emoji: string; iconKey?: IllustrationKey; isCorrect: boolean }>;
  };
  reviewStep: {
    promptId: PrimerPromptId;
    items: string[];
    challengeQuestion: string;
    choices: string[];
    choiceMedia?: PilotPictureOption[];
    correctChoice: string;
  };
}

export const PILOT_LESSON_COUNT = 8;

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

export function buildPilotLessonContent(lessonNumber: number): PilotLessonStepContent | null {
  const spec = getPrimerLesson(lessonNumber);
  if (!spec || !spec.isPilotPlayable) return null;

  const targetPhoneme = spec.phonemeId
    ? PHONEMES.find((p) => p.id === spec.phonemeId) ?? null
    : null;

  switch (lessonNumber) {
    case 1:
      return {
        lessonNumber,
        spec,
        targetPhoneme: null,
        warmup: {
          promptId: 'listenWords',
          questionText: 'Какое слово начинается со звука «ммм»?',
          options: [
            { id: 'w1_soap', label: 'Мыло', audioText: 'мыло', emoji: '🧼', iconKey: 'soap', isCorrect: true },
            { id: 'w1_moon', label: 'Луна', audioText: 'луна', emoji: '🌙', iconKey: 'moon', isCorrect: false },
            { id: 'w1_cat', label: 'Кот', audioText: 'кот', emoji: '🐱', iconKey: 'cat', isCorrect: false },
          ],
        },
        letterStep: {
          promptId: 'choosePicture',
          findPromptId: 'listenRepeat',
          instructionText: 'Какое слово начинается со звука «ммм»?',
          soundCue: 'ммм',
          soundFocusWord: { label: 'Мама', emoji: '👩', iconKey: 'mom' },
          letterChoices: ['Мама', 'Дом', 'Рыба'],
          letterChoiceMedia: [
            { id: 'l1_mom', label: 'Мама', audioText: 'мама', emoji: '👩', iconKey: 'mom', isCorrect: true },
            { id: 'l1_house', label: 'Дом', audioText: 'дом', emoji: '🏠', iconKey: 'house', isCorrect: false },
            { id: 'l1_fish', label: 'Рыба', audioText: 'рыба', emoji: '🐟', iconKey: 'fish', isCorrect: false },
          ],
          correctChoice: 'Мама',
        },
        syllableStep: {
          promptId: 'listenWords',
          title: 'Хлопаем слоги в слове ЛИ‑МОН',
          cards: [
            { label: 'ЛИ', spokenText: 'ли', mergeCue: '1-й хлопок' },
            { label: 'МОН', spokenText: 'мон', mergeCue: '2-й хлопок' },
          ],
          quizPrompt: 'Сколько слогов в слове ЛИ‑МОН?',
          quizChoices: ['1 слог', '2 слога', '3 слога'],
          correctChoice: '2 слога',
        },
        wordStep: {
          promptId: 'lookAndName',
          title: 'Подбери рифму к слову «ДОМ»',
          displayWords: ['ДОМ'],
          options: [
            { id: 'w1_kom', label: 'Ком', audioText: 'ком', emoji: '❄️', iconKey: 'snowball', isCorrect: true },
            { id: 'w1_cat2', label: 'Кот', audioText: 'кот', emoji: '🐱', iconKey: 'cat', isCorrect: false },
            { id: 'w1_sun', label: 'Солнце', audioText: 'солнце', emoji: '☀️', iconKey: 'sun', isCorrect: false },
          ],
        },
        sentenceStep: {
          promptId: 'listenRepeat',
          title: 'Повтори чистоговорку на слух',
          text: 'М‑М‑МАМА И М‑М‑МЫЛО',
          hint: 'Протяни первый звук «ммм» и назови слова чётко',
        },
        comprehensionStep: {
          promptId: 'answerQuestion',
          question: 'Что на рисунке круглое и сияет ночью на небе?',
          options: [
            { id: 'c1_moon', text: 'Луна', emoji: '🌙', iconKey: 'moon', isCorrect: true },
            { id: 'c1_soap', text: 'Мыло', emoji: '🧼', iconKey: 'soap', isCorrect: false },
            { id: 'c1_house', text: 'Дом', emoji: '🏠', iconKey: 'house', isCorrect: false },
          ],
        },
        reviewStep: {
          promptId: 'answerQuestion',
          items: ['Первый звук', 'Рифма', 'Слоги'],
          challengeQuestion: 'Какое слово оканчивается на звук «т»?',
          choices: ['Зонт', 'Луна', 'Рыба'],
          choiceMedia: [
            { id: 'r1_umbrella', label: 'Зонт', audioText: 'зонт', emoji: '☂️', iconKey: 'umbrella', isCorrect: true },
            { id: 'r1_moon', label: 'Луна', audioText: 'луна', emoji: '🌙', iconKey: 'moon', isCorrect: false },
            { id: 'r1_fish', label: 'Рыба', audioText: 'рыба', emoji: '🐟', iconKey: 'fish', isCorrect: false },
          ],
          correctChoice: 'Зонт',
        },
      };

    case 2: // А
      return {
        lessonNumber,
        spec,
        targetPhoneme,
        warmup: {
          promptId: 'listenWords',
          questionText: 'Какое слово начинается со звука «ааа»?',
          options: [
            { id: 'w2_arbuz', label: 'Арбуз', audioText: 'арбуз', emoji: '🍉', isCorrect: true },
            { id: 'w2_house', label: 'Дом', audioText: 'дом', emoji: '🏠', iconKey: 'house', isCorrect: false },
            { id: 'w2_cat', label: 'Кот', audioText: 'кот', emoji: '🐱', iconKey: 'cat', isCorrect: false },
          ],
        },
        letterStep: {
          promptId: 'traceLetter',
          findPromptId: 'findLetter',
          instructionText: 'Обведи букву А и найди её среди похожих букв',
          soundFocusWord: { label: 'Арбуз', emoji: '🍉' },
          letterChoices: ['Л', 'А', 'О'],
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
            { id: 'w2_mom', label: 'Мама', audioText: 'мама', emoji: '👩', iconKey: 'mom', isCorrect: true },
            { id: 'w2_house2', label: 'Дом', audioText: 'дом', emoji: '🏠', iconKey: 'house', isCorrect: false },
            { id: 'w2_umbrella', label: 'Зонт', audioText: 'зонт', emoji: '☂️', iconKey: 'umbrella', isCorrect: false },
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
            { id: 'c2_arbuz', text: 'Арбуз', emoji: '🍉', isCorrect: true },
            { id: 'c2_lemon', text: 'Лимон', emoji: '🍋', iconKey: 'lemon', isCorrect: false },
            { id: 'c2_fish', text: 'Рыба', emoji: '🐟', iconKey: 'fish', isCorrect: false },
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

    case 3: // О
      return {
        lessonNumber,
        spec,
        targetPhoneme,
        warmup: {
          promptId: 'listenWords',
          questionText: 'В каком слове слышен первый звук «ооо»?',
          options: [
            { id: 'w3_cloud', label: 'Облако', audioText: 'облако', emoji: '☁️', isCorrect: true },
            { id: 'w3_ball', label: 'Мяч', audioText: 'мяч', emoji: '⚽', iconKey: 'ball', isCorrect: false },
            { id: 'w3_forest', label: 'Лес', audioText: 'лес', emoji: '🌲', iconKey: 'forest', isCorrect: false },
          ],
        },
        letterStep: {
          promptId: 'traceLetter',
          findPromptId: 'findLetter',
          instructionText: 'Обведи круглую букву О и найди её',
          soundFocusWord: { label: 'Облако', emoji: '☁️' },
          letterChoices: ['С', 'О', 'А'],
          correctChoice: 'О',
        },
        syllableStep: {
          promptId: 'readLetters',
          title: 'Читаем переклички гласных А и О',
          cards: [
            { label: 'АО', spokenText: 'ао', mergeCue: 'От «ааа» к «ооо»' },
            { label: 'ОА', spokenText: 'оа', mergeCue: 'От «ооо» к «ааа»' },
          ],
          quizPrompt: 'Где написано «ОА»?',
          quizChoices: ['АО', 'ОА', 'АА'],
          correctChoice: 'ОА',
        },
        wordStep: {
          promptId: 'choosePicture',
          title: 'Найди слово со звуком «ооо»',
          displayWords: ['О', 'АО', 'ОА'],
          options: [
            { id: 'w3_house', label: 'Дом', audioText: 'дом', emoji: '🏠', iconKey: 'house', isCorrect: true },
            { id: 'w3_fish', label: 'Рыба', audioText: 'рыба', emoji: '🐟', iconKey: 'fish', isCorrect: false },
            { id: 'w3_fox', label: 'Лиса', audioText: 'лиса', emoji: '🦊', iconKey: 'fox', isCorrect: false },
          ],
        },
        sentenceStep: {
          promptId: 'readAloud',
          title: 'Прочитай звуковую цепочку вслух',
          text: 'А — О — АО — ОА',
          hint: 'Округляй губы колечком, когда читаешь О',
        },
        comprehensionStep: {
          promptId: 'answerQuestion',
          question: 'Что плывёт высоко по небу и начинается на звук «ооо»?',
          options: [
            { id: 'c3_cloud', text: 'Облако', emoji: '☁️', isCorrect: true },
            { id: 'c3_cat', text: 'Кот', emoji: '🐱', iconKey: 'cat', isCorrect: false },
            { id: 'c3_soap', text: 'Мыло', emoji: '🧼', iconKey: 'soap', isCorrect: false },
          ],
        },
        reviewStep: {
          promptId: 'readLetters',
          items: ['А', 'О'],
          challengeQuestion: 'Выбери букву, похожую на колечко',
          choices: ['А', 'О', 'И'],
          correctChoice: 'О',
        },
      };

    case 4: // У
      return {
        lessonNumber,
        spec,
        targetPhoneme,
        warmup: {
          promptId: 'listenWords',
          questionText: 'Какое слово начинается со звука «ууу»?',
          options: [
            { id: 'w4_snail', label: 'Улитка', audioText: 'улитка', emoji: '🐌', isCorrect: true },
            { id: 'w4_cat', label: 'Кот', audioText: 'кот', emoji: '🐱', iconKey: 'cat', isCorrect: false },
            { id: 'w4_house', label: 'Дом', audioText: 'дом', emoji: '🏠', iconKey: 'house', isCorrect: false },
          ],
        },
        letterStep: {
          promptId: 'traceLetter',
          findPromptId: 'findLetter',
          instructionText: 'Обведи букву У и найди её',
          soundFocusWord: { label: 'Улитка', emoji: '🐌' },
          letterChoices: ['У', 'А', 'О'],
          correctChoice: 'У',
        },
        syllableStep: {
          promptId: 'mergeSyllable',
          title: 'Соединяем первые слова АУ и УА',
          cards: [
            { label: 'АУ', spokenText: 'ау', mergeCue: 'Зовут в лесу' },
            { label: 'УА', spokenText: 'уа', mergeCue: 'Плачет малыш' },
            { label: 'ОУ', spokenText: 'оу', mergeCue: 'От «ооо» к «ууу»' },
          ],
          quizPrompt: 'Что кричат, когда потерялись в лесу?',
          quizChoices: ['ОА', 'АУ', 'УО'],
          correctChoice: 'АУ',
        },
        wordStep: {
          promptId: 'readWords',
          title: 'Найди слово, где живёт звук ууу.',
          displayWords: ['АУ', 'УА'],
          options: [
            { id: 'w4_moon', label: 'Луна', audioText: 'луна', emoji: '🌙', iconKey: 'moon', isCorrect: true },
            { id: 'w4_sun', label: 'Солнце', audioText: 'солнце', emoji: '☀️', iconKey: 'sun', isCorrect: false },
            { id: 'w4_milk', label: 'Молоко', audioText: 'молоко', emoji: '🥛', iconKey: 'milk', isCorrect: false },
          ],
        },
        sentenceStep: {
          promptId: 'readSentence',
          title: 'Прочитай первое восклицание',
          text: 'АУ!',
          hint: 'Протяни А и сразу перейди к У',
        },
        comprehensionStep: {
          promptId: 'answerQuestion',
          question: 'Кто носит домик на спине и начинается на «ууу»?',
          options: [
            { id: 'c4_snail', text: 'Улитка', emoji: '🐌', isCorrect: true },
            { id: 'c4_fox', text: 'Лиса', emoji: '🦊', iconKey: 'fox', isCorrect: false },
            { id: 'c4_lemon', text: 'Лимон', emoji: '🍋', iconKey: 'lemon', isCorrect: false },
          ],
        },
        reviewStep: {
          promptId: 'readLetters',
          items: ['А', 'О', 'У'],
          challengeQuestion: 'Прочитай слово-перекличку в лесу',
          choices: ['АУ', 'ОА', 'УО'],
          correctChoice: 'АУ',
        },
      };

    case 5: // И
      return {
        lessonNumber,
        spec,
        targetPhoneme,
        warmup: {
          promptId: 'listenWords',
          questionText: 'Какое слово начинается со звука «иии»?',
          options: [
            { id: 'w5_needle', label: 'Игла', audioText: 'игла', emoji: '🪡', isCorrect: true },
            { id: 'w5_cat', label: 'Кот', audioText: 'кот', emoji: '🐱', iconKey: 'cat', isCorrect: false },
            { id: 'w5_house', label: 'Дом', audioText: 'дом', emoji: '🏠', iconKey: 'house', isCorrect: false },
          ],
        },
        letterStep: {
          promptId: 'traceLetter',
          findPromptId: 'findLetter',
          instructionText: 'Обведи букву И и найди её',
          soundFocusWord: { label: 'Игла', emoji: '🪡' },
          letterChoices: ['Н', 'И', 'П'],
          correctChoice: 'И',
        },
        syllableStep: {
          promptId: 'readLetters',
          title: 'Сочетания с буквой И',
          cards: [
            { label: 'ИА', spokenText: 'иа', mergeCue: 'Голос ослика' },
            { label: 'АИ', spokenText: 'аи', mergeCue: 'Улыбнись в конце' },
            { label: 'УИ', spokenText: 'уи', mergeCue: 'От трубочки к улыбке' },
          ],
          quizPrompt: 'Как кричит ослик в сказке?',
          quizChoices: ['АУ', 'ИА', 'ОУ'],
          correctChoice: 'ИА',
        },
        wordStep: {
          promptId: 'choosePicture',
          title: 'Найди слово со звуком «иии»',
          displayWords: ['АУ', 'ИА'],
          options: [
            { id: 'w5_fox', label: 'Лиса', audioText: 'лиса', emoji: '🦊', iconKey: 'fox', isCorrect: true },
            { id: 'w5_house', label: 'Дом', audioText: 'дом', emoji: '🏠', iconKey: 'house', isCorrect: false },
            { id: 'w5_snowball', label: 'Ком', audioText: 'ком', emoji: '❄️', iconKey: 'snowball', isCorrect: false },
          ],
        },
        sentenceStep: {
          promptId: 'readSentence',
          title: 'Прочитай короткий диалог звуками',
          text: 'АУ! ИА!',
          hint: 'Первое слово — зовём в лесу, второе — отвечает ослик',
        },
        comprehensionStep: {
          promptId: 'answerQuestion',
          question: 'Что помогает пришить пуговицу и начинается на звук «иии»?',
          options: [
            { id: 'c5_needle', text: 'Игла', emoji: '🪡', isCorrect: true },
            { id: 'c5_soap', text: 'Мыло', emoji: '🧼', iconKey: 'soap', isCorrect: false },
            { id: 'c5_ball', text: 'Мяч', emoji: '⚽', iconKey: 'ball', isCorrect: false },
          ],
        },
        reviewStep: {
          promptId: 'readLetters',
          items: ['А', 'О', 'У', 'И'],
          challengeQuestion: 'Найди букву с косой перекладиной',
          choices: ['Н', 'И', 'П'],
          correctChoice: 'И',
        },
      };

    case 6: // Ы
      return {
        lessonNumber,
        spec,
        targetPhoneme,
        warmup: {
          promptId: 'listenWords',
          questionText: 'В каком слове живёт звук «ыыы»?',
          options: [
            { id: 'w6_soap', label: 'Мыло', audioText: 'мыло', emoji: '🧼', iconKey: 'soap', isCorrect: true },
            { id: 'w6_house', label: 'Дом', audioText: 'дом', emoji: '🏠', iconKey: 'house', isCorrect: false },
            { id: 'w6_forest', label: 'Лес', audioText: 'лес', emoji: '🌲', iconKey: 'forest', isCorrect: false },
          ],
        },
        letterStep: {
          promptId: 'traceLetter',
          findPromptId: 'findLetter',
          instructionText: 'Обведи букву Ы и отличи её от И и Ь',
          soundFocusWord: { label: 'Мыло', emoji: '🧼', iconKey: 'soap' },
          letterChoices: ['Ь', 'Ы', 'И'],
          correctChoice: 'Ы',
        },
        syllableStep: {
          promptId: 'readLetters',
          title: 'Слушаем и читаем глубокий звук «Ы»',
          cards: [
            { label: 'АЫ', spokenText: 'аы', mergeCue: 'Широко и глубоко' },
            { label: 'ОЫ', spokenText: 'оы', mergeCue: 'От кружочка к «ыыы»' },
            { label: 'УЫ', spokenText: 'уы', mergeCue: 'Чёткий переход' },
          ],
          quizPrompt: 'Какая буква никогда не стоит в начале обычных русских слов?',
          quizChoices: ['А', 'О', 'Ы'],
          correctChoice: 'Ы',
        },
        wordStep: {
          promptId: 'choosePicture',
          title: 'В каком слове слышно «ыыы»?',
          displayWords: ['АУ', 'ИА'],
          options: [
            { id: 'w6_fish', label: 'Рыба', audioText: 'рыба', emoji: '🐟', iconKey: 'fish', isCorrect: true },
            { id: 'w6_cat', label: 'Кот', audioText: 'кот', emoji: '🐱', iconKey: 'cat', isCorrect: false },
            { id: 'w6_lemon', label: 'Лимон', audioText: 'лимон', emoji: '🍋', iconKey: 'lemon', isCorrect: false },
          ],
        },
        sentenceStep: {
          promptId: 'readAloud',
          title: 'Прочитай ряд всех пяти гласных',
          text: 'А — О — У — И — Ы',
          hint: 'Каждую букву пропой протяжно и чисто',
        },
        comprehensionStep: {
          promptId: 'answerQuestion',
          question: 'Кто плавает в реке и прячет звук «ыыы» в первом слоге?',
          options: [
            { id: 'c6_fish', text: 'Рыба', emoji: '🐟', iconKey: 'fish', isCorrect: true },
            { id: 'c6_moon', text: 'Луна', emoji: '🌙', iconKey: 'moon', isCorrect: false },
            { id: 'c6_umbrella', text: 'Зонт', emoji: '☂️', iconKey: 'umbrella', isCorrect: false },
          ],
        },
        reviewStep: {
          promptId: 'readLetters',
          items: ['А', 'О', 'У', 'И', 'Ы'],
          challengeQuestion: 'Выбери букву Ы',
          choices: ['И', 'Ы', 'Ь'],
          correctChoice: 'Ы',
        },
      };

    case 7: // Э
      return {
        lessonNumber,
        spec,
        targetPhoneme,
        warmup: {
          promptId: 'listenWords',
          questionText: 'Какое слово начинается со звука «эээ»?',
          options: [
            { id: 'w7_echo', label: 'Эхо', audioText: 'эхо', emoji: '🏔️', isCorrect: true },
            { id: 'w7_mom', label: 'Мама', audioText: 'мама', emoji: '👩', iconKey: 'mom', isCorrect: false },
            { id: 'w7_fish', label: 'Рыба', audioText: 'рыба', emoji: '🐟', iconKey: 'fish', isCorrect: false },
          ],
        },
        letterStep: {
          promptId: 'traceLetter',
          findPromptId: 'findLetter',
          instructionText: 'Обведи букву Э и отличи её от О и С',
          soundFocusWord: { label: 'Эхо', emoji: '🏔️' },
          letterChoices: ['Э', 'З', 'С'],
          correctChoice: 'Э',
        },
        syllableStep: {
          promptId: 'readLetters',
          title: 'Сочетания с буквой Э',
          cards: [
            { label: 'ЭА', spokenText: 'эа', mergeCue: 'Звучит как эхо' },
            { label: 'ЭО', spokenText: 'эо', mergeCue: 'От улыбки к колечку' },
            { label: 'ЭУ', spokenText: 'эу', mergeCue: 'К трубочке «ууу»' },
          ],
          quizPrompt: 'Найди букву Э в этом списке',
          quizChoices: ['Е', 'Э', 'З'],
          correctChoice: 'Э',
        },
        wordStep: {
          promptId: 'choosePicture',
          title: 'Какое слово повторяет голос в горах?',
          displayWords: ['АУ', 'ИА'],
          options: [
            { id: 'w7_echo2', label: 'Эхо', audioText: 'эхо', emoji: '🏔️', isCorrect: true },
            { id: 'w7_soap', label: 'Мыло', audioText: 'мыло', emoji: '🧼', iconKey: 'soap', isCorrect: false },
            { id: 'w7_milk', label: 'Молоко', audioText: 'молоко', emoji: '🥛', iconKey: 'milk', isCorrect: false },
          ],
        },
        sentenceStep: {
          promptId: 'readAloud',
          title: 'Прочитай все 6 изученных гласных',
          text: 'А — О — У — И — Ы — Э',
          hint: 'Протяни каждый звук чисто и ровно',
        },
        comprehensionStep: {
          promptId: 'answerQuestion',
          question: 'Что отзывается в лесу или в горах на наше «АУ!»?',
          options: [
            { id: 'c7_echo', text: 'Эхо', emoji: '🏔️', isCorrect: true },
            { id: 'c7_frame', text: 'Рама', emoji: '🖼️', iconKey: 'frame', isCorrect: false },
            { id: 'c7_cat', text: 'Кот', emoji: '🐱', iconKey: 'cat', isCorrect: false },
          ],
        },
        reviewStep: {
          promptId: 'inventWords',
          items: ['А', 'О', 'У', 'И', 'Ы', 'Э'],
          challengeQuestion: 'Выбери букву, которая открывает слово «ЭХО»',
          choices: ['О', 'Э', 'У'],
          correctChoice: 'Э',
        },
      };

    case 8: // М
    default:
      return {
        lessonNumber: 8,
        spec,
        targetPhoneme,
        warmup: {
          promptId: 'listenWords',
          questionText: 'Какое слово начинается с чистого звука «ммм»?',
          options: [
            { id: 'w8_mom', label: 'Мама', audioText: 'мама', emoji: '👩', iconKey: 'mom', isCorrect: true },
            { id: 'w8_moon', label: 'Луна', audioText: 'луна', emoji: '🌙', iconKey: 'moon', isCorrect: false },
            { id: 'w8_fish', label: 'Рыба', audioText: 'рыба', emoji: '🐟', iconKey: 'fish', isCorrect: false },
          ],
        },
        letterStep: {
          promptId: 'traceLetter',
          findPromptId: 'findLetter',
          instructionText: 'Обведи букву М и запомни чистый звук «ммм» (без «эм»)',
          soundFocusWord: { label: 'Мама', emoji: '👩', iconKey: 'mom' },
          letterChoices: ['М', 'Ш', 'Л'],
          correctChoice: 'М',
        },
        syllableStep: {
          promptId: 'mergeSyllable',
          title: 'Первые слоги-слияния с буквой М',
          cards: [
            { label: 'МА', spokenText: 'ма', mergeCue: 'М‑м‑ма' },
            { label: 'МО', spokenText: 'мо', mergeCue: 'М‑м‑мо' },
            { label: 'МУ', spokenText: 'му', mergeCue: 'М‑м‑му' },
            { label: 'МЫ', spokenText: 'мы', mergeCue: 'М‑м‑мы' },
            { label: 'АМ', spokenText: 'ам', mergeCue: 'Обратный слог А‑ам' },
          ],
          quizPrompt: 'Какой слог получается, если соединить «м» и «а»?',
          quizChoices: ['МО', 'МА', 'МУ', 'АМ'],
          correctChoice: 'МА',
        },
        wordStep: {
          promptId: 'readWords',
          title: 'Читаем первые целые слова из знакомых букв!',
          displayWords: ['МАМА', 'МЫ', 'УМ', 'МИМО'],
          options: [
            { id: 'w8_mom2', label: 'Мама', audioText: 'мама', emoji: '👩', iconKey: 'mom', isCorrect: true },
            { id: 'w8_house', label: 'Дом', audioText: 'дом', emoji: '🏠', iconKey: 'house', isCorrect: false },
            { id: 'w8_cat', label: 'Кот', audioText: 'кот', emoji: '🐱', iconKey: 'cat', isCorrect: false },
          ],
        },
        sentenceStep: {
          promptId: 'readSentence',
          title: 'Прочитай первое настоящее предложение!',
          text: 'АУ, МАМА!',
          hint: 'Сначала прочитай «АУ», а потом соедини «МА‑МА»',
        },
        comprehensionStep: {
          promptId: 'answerQuestion',
          question: 'Кого зовут в предложении «АУ, МАМА!»?',
          options: [
            { id: 'c8_mom', text: 'Маму', emoji: '👩', iconKey: 'mom', isCorrect: true },
            { id: 'c8_cat', text: 'Кота', emoji: '🐱', iconKey: 'cat', isCorrect: false },
            { id: 'c8_fox', text: 'Лису', emoji: '🦊', iconKey: 'fox', isCorrect: false },
          ],
        },
        reviewStep: {
          promptId: 'readSyllables',
          items: ['МА', 'МО', 'МУ', 'МЫ', 'МИ', 'АМ', 'ОМ', 'УМ'],
          challengeQuestion: 'Выбери слово, составленное из двух одинаковых слогов МА',
          choices: ['МАМА', 'МИМО', 'АМ'],
          correctChoice: 'МАМА',
        },
      };
  }
}
