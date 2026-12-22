import { PHONEMES, type IllustrationKey, type LetterCategory } from './curriculum';
import { getPrimerLesson } from './primerCourse';

export type LetterIntroKind = 'prep' | 'letter' | 'review';

export interface LetterIntroContent {
  levelNumber: number;
  kind: LetterIntroKind;
  letter: string | null;
  /** Цветовая/смысловая группа буквы для карточки. */
  letterKind: 'vowel' | 'consonant' | 'sign' | null;
  kindLabel: string;
  title: string;
  subtitle: string;
  soundHint: string;
  fact: string;
  soundCue: string | null;
  exampleWord: string | null;
  exampleWordLabel: string | null;
  exampleEmoji: string | null;
  exampleIconKey?: IllustrationKey;
  words: string[];
  reviewLetters: string[];
  /** Текст, который заранее озвучен локальным клипом. */
  spokenText: string;
}

interface LetterDetail {
  soundHint: string;
  fact: string;
}

const LETTER_DETAILS: Record<string, LetterDetail> = {
  А: {
    soundHint: 'А — гласный звук. Ротик широко открывается, и звук поётся: «ааа»!',
    fact: 'Буква А похожа на арбузную дольку.',
  },
  Б: {
    soundHint: 'Звук [б] звонкий и короткий, будто барабан стучит: «б»!',
    fact: 'Буква Б похожа на бантик.',
  },
  В: {
    soundHint: 'Звук [в] звонкий и тянется: «ввв»!',
    fact: 'Буква В похожа на снеговика из двух кружочков.',
  },
  Г: {
    soundHint: 'Звук [г] звонкий и короткий: «г»!',
    fact: 'Буква Г похожа на гуся, который вытянул шею.',
  },
  Д: {
    soundHint: 'Звук [д] звонкий, как дятел стучит: «д»!',
    fact: 'Буква Д похожа на домик с трубой.',
  },
  Е: {
    soundHint: 'Буква Е — гласная. Она улыбается и делает согласный мягким: де, ме!',
    fact: 'В начале слова Е говорит «йэ», а рядом с согласной помогает ему стать мягким.',
  },
  Ё: {
    soundHint: 'Буква Ё — всегда ударная и поёт «йо»!',
    fact: 'У буквы Ё всегда две точки-ягодки сверху.',
  },
  Ж: {
    soundHint: 'Звук [ж] звонкий, как жук жужжит: «жжж»!',
    fact: 'Буква Ж похожа на жука с лапками.',
  },
  З: {
    soundHint: 'Звук [з] звонкий, как комарик звенит: «ззз»!',
    fact: 'Буква З похожа на цифру три.',
  },
  И: {
    soundHint: 'И — гласный звук. Улыбнись и потяни: «иии»!',
    fact: 'Буква И похожа на калитку.',
  },
  Й: {
    soundHint: 'Звук [й] очень короткий: «й»!',
    fact: 'Буква Й похожа на букву И с шапочкой сверху.',
  },
  К: {
    soundHint: 'Звук [к] короткий и глухой: «к»!',
    fact: 'Буква К похожа на клювик.',
  },
  Л: {
    soundHint: 'Звук [л] тянется: «ллл»!',
    fact: 'Буква Л похожа на лодочку с парусом.',
  },
  М: {
    soundHint: 'Звук [м] тянется: «ммм»!',
    fact: 'Буква М похожа на мостик.',
  },
  Н: {
    soundHint: 'Звук [н] тянется: «ннн»!',
    fact: 'Буква Н похожа на лесенку.',
  },
  О: {
    soundHint: 'О — гласный звук. Губы делают колечко: «ооо»!',
    fact: 'Буква О похожа на круглый бублик.',
  },
  П: {
    soundHint: 'Звук [п] короткий и глухой: «п»!',
    fact: 'Буква П похожа на ворота.',
  },
  Р: {
    soundHint: 'Звук [р] рычит: «ррр»!',
    fact: 'Буква Р похожа на флажок на палочке.',
  },
  С: {
    soundHint: 'Звук [с] тянется, как ветерок: «ссс»!',
    fact: 'Буква С похожа на полумесяц.',
  },
  Т: {
    soundHint: 'Звук [т] короткий, как стук молоточка: «т»!',
    fact: 'Буква Т похожа на молоточек.',
  },
  У: {
    soundHint: 'У — гласный звук. Губы вытягиваются трубочкой: «ууу»!',
    fact: 'Буква У похожа на трубочку.',
  },
  Ф: {
    soundHint: 'Звук [ф] глухой, как фырканье: «ффф»!',
    fact: 'Буква Ф похожа на фонарик с двумя окошками.',
  },
  Х: {
    soundHint: 'Звук [х] тянется, как лёгкий выдох: «ххх»!',
    fact: 'Буква Х похожа на скрещённые тропинки.',
  },
  Ц: {
    soundHint: 'Звук [ц] короткий и твёрдый: «ц»!',
    fact: 'Буква Ц похожа на крючок с хвостиком.',
  },
  Ч: {
    soundHint: 'Звук [ч] мягкий и короткий: «ч»!',
    fact: 'Буква Ч похожа на перевёрнутую четвёрку.',
  },
  Ш: {
    soundHint: 'Звук [ш] тянется, как шуршание листьев: «шшш»!',
    fact: 'Буква Ш похожа на шалаш из трёх палочек.',
  },
  Щ: {
    soundHint: 'Звук [щ] мягкий и долгий: «щщщ»!',
    fact: 'Буква Щ похожа на щётку с хвостиком.',
  },
  Ъ: {
    soundHint: 'Твёрдый знак сам не звучит.',
    fact: 'Он разделяет согласную и гласную: подъезд, объезд.',
  },
  Ы: {
    soundHint: 'Ы — гласный звук. Он глубокий и тянется: «ыыы»!',
    fact: 'Буква Ы похожа на мягкий знак с палочкой рядом.',
  },
  Ь: {
    soundHint: 'Мягкий знак сам не звучит.',
    fact: 'Он делает согласный мягким: соль, конь.',
  },
  Э: {
    soundHint: 'Э — гласный звук, открытый и широкий: «эээ»!',
    fact: 'Буква Э похожа на открытый рот, который говорит «э».',
  },
  Ю: {
    soundHint: 'Буква Ю поёт «йу» и делает согласный мягким!',
    fact: 'Буква Ю похожа на юлу.',
  },
  Я: {
    soundHint: 'Буква Я поёт «йа» и делает согласный мягким!',
    fact: 'Буква Я похожа на яблочко с хвостиком.',
  },
};

const WORD_VISUALS: Record<string, { emoji: string; iconKey?: IllustrationKey }> = {
  арбуз: { emoji: '🍉' },
  облако: { emoji: '☁️' },
  улитка: { emoji: '🐌' },
  мыло: { emoji: '🧼', iconKey: 'soap' },
  игла: { emoji: '🪡' },
  мама: { emoji: '👩', iconKey: 'mom' },
  нос: { emoji: '👃' },
  луна: { emoji: '🌙', iconKey: 'moon' },
  рама: { emoji: '🖼️', iconKey: 'frame' },
  солнце: { emoji: '☀️', iconKey: 'sun' },
  кот: { emoji: '🐱', iconKey: 'cat' },
  туча: { emoji: '☁️' },
  папа: { emoji: '👨', iconKey: 'dad' },
  вода: { emoji: '💧', iconKey: 'water' },
  белка: { emoji: '🐿️' },
  дом: { emoji: '🏠', iconKey: 'house' },
  зонт: { emoji: '☂️', iconKey: 'umbrella' },
  шар: { emoji: '⚽', iconKey: 'ball' },
  гриб: { emoji: '🍄' },
  ель: { emoji: '🌲' },
  ёлка: { emoji: '🎄' },
  жук: { emoji: '🐞' },
  йогурт: { emoji: '🥛', iconKey: 'milk' },
  флаг: { emoji: '🚩' },
  хлеб: { emoji: '🍞' },
  цирк: { emoji: '🎪' },
  чашка: { emoji: '☕' },
  щука: { emoji: '🐟', iconKey: 'fish' },
  подъезд: { emoji: '🏠', iconKey: 'house' },
  соль: { emoji: '🧂' },
  эхо: { emoji: '🏔️' },
  юла: { emoji: '🪀' },
  яблоко: { emoji: '🍎' },
};

const LETTER_SPOKEN_NAMES: Record<string, string> = {
  А: 'а',
  Б: 'бэ',
  В: 'вэ',
  Г: 'гэ',
  Д: 'дэ',
  Е: 'е',
  Ё: 'ё',
  Ж: 'жэ',
  З: 'зэ',
  И: 'и',
  Й: 'и краткое',
  К: 'ка',
  Л: 'эл',
  М: 'эм',
  Н: 'эн',
  О: 'о',
  П: 'пэ',
  Р: 'эр',
  С: 'эс',
  Т: 'тэ',
  У: 'у',
  Ф: 'эф',
  Х: 'ха',
  Ц: 'цэ',
  Ч: 'че',
  Ш: 'ша',
  Щ: 'ща',
  Ъ: 'твёрдый знак',
  Ы: 'ы',
  Ь: 'мягкий знак',
  Э: 'э',
  Ю: 'ю',
  Я: 'я',
};

const PREP_INTRO: LetterIntroContent = {
  levelNumber: 1,
  kind: 'prep',
  letter: null,
  letterKind: null,
  kindLabel: 'Подготовка',
  title: 'Поляна первых звуков',
  subtitle: 'Слушаем звуки леса, ловим рифмы и хлопаем слоги',
  soundHint: 'Звуки можно услышать в словах: первый, последний и даже спрятанный в середине.',
  fact: 'Умка полетит впереди и будет загадывать тебе лесные загадки.',
  soundCue: null,
  exampleWord: null,
  exampleWordLabel: null,
  exampleEmoji: null,
  words: [],
  reviewLetters: [],
  spokenText:
    'Привет! Сегодня мы отправляемся в лес слушать первые звуки, подбирать рифмы и хлопать слоги. Нажми «Начать поляну», и полетели!',
};

const REVIEW_INTROS: Record<number, { title: string; fact: string; letters: string[] }> = {
  15: {
    title: 'Повторяем первые слова',
    fact: 'Вспомним буквы, которые уже выучили, и прочитаем знакомые слова.',
    letters: ['А', 'М', 'П', 'Б', 'Д', 'Е', 'О', 'У', 'И', 'Т', 'Н', 'К', 'С'],
  },
  23: {
    title: 'Повторяем слова и слоги',
    fact: 'Сегодня слова будут длиннее, а буквы — всё знакомее.',
    letters: ['В', 'Ы', 'Л', 'Р', 'Я', 'Э', 'Г'],
  },
  29: {
    title: 'Повторяем предложения',
    fact: 'Соединим знакомые слова в целые предложения.',
    letters: ['З', 'Ш', 'Ж', 'Ф', 'Х'],
  },
  36: {
    title: 'Повторяем короткие тексты',
    fact: 'Попробуем прочитать маленькие истории и ответить на вопросы.',
    letters: ['Ё', 'Й', 'Ч', 'Щ', 'Ц', 'Ю'],
  },
  39: {
    title: 'Финал: «Тихий вечер»',
    fact: 'Ты уже знаешь все 33 буквы и читаешь целые истории!',
    letters: ['А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ё', 'Ж', 'З', 'И', 'Й', 'К', 'Л', 'М', 'Н', 'О', 'П', 'Р', 'С', 'Т', 'У', 'Ф', 'Х', 'Ц', 'Ч', 'Ш', 'Щ', 'Ъ', 'Ы', 'Ь', 'Э', 'Ю', 'Я'],
  },
  40: {
    title: 'Финал: «Утро с друзьями»',
    fact: 'Последняя поляна приключения — впереди большая книга и новые истории!',
    letters: ['А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ё', 'Ж', 'З', 'И', 'Й', 'К', 'Л', 'М', 'Н', 'О', 'П', 'Р', 'С', 'Т', 'У', 'Ф', 'Х', 'Ц', 'Ч', 'Ш', 'Щ', 'Ъ', 'Ы', 'Ь', 'Э', 'Ю', 'Я'],
  },
};

function capitalizeWord(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function letterKindFromCategory(category: LetterCategory): 'vowel' | 'consonant' | 'sign' {
  if (category === 'vowel') return 'vowel';
  if (category === 'special') return 'sign';
  return 'consonant';
}

function kindLabelFromLetterKind(kind: 'vowel' | 'consonant' | 'sign'): string {
  if (kind === 'vowel') return 'Гласная';
  if (kind === 'consonant') return 'Согласная';
  return 'Знак';
}

export function getLetterIntro(levelNumber: number): LetterIntroContent {
  if (levelNumber === 1) return { ...PREP_INTRO };
  const lesson = getPrimerLesson(levelNumber);
  if (!lesson) {
    return { ...PREP_INTRO, levelNumber };
  }
  const letter = lesson.targetLetter;
  if (letter) {
    const phoneme = PHONEMES.find((unit) => unit.letter === letter) ?? null;
    const details = LETTER_DETAILS[letter] ?? {
      soundHint: phoneme?.parentTip ?? 'Давай познакомимся с новой буквой!',
      fact: 'У каждой буквы свой характер и своя история.',
    };
    const exampleWord = phoneme?.sampleWord ?? lesson.words[0]?.toLowerCase() ?? null;
    const visual = exampleWord ? WORD_VISUALS[exampleWord.toLowerCase()] : undefined;
    const letterKind = phoneme ? letterKindFromCategory(phoneme.category) : 'consonant';
    const kindLabel = kindLabelFromLetterKind(letterKind);
    const spokenName = LETTER_SPOKEN_NAMES[letter] ?? letter.toLowerCase();
    const isSign = letterKind === 'sign';
    const spokenText = isSign
      ? `Привет! Сегодня мы знакомимся с ${letter === 'Ь' ? 'мягким знаком' : 'твёрдым знаком'}. ${details.soundHint} ${details.fact}`
      : `Привет! Сегодня мы знакомимся с буквой «${spokenName}». ${details.soundHint} ${details.fact}${
          exampleWord ? ` Например, «${exampleWord}».` : ''
        }`;
    return {
      levelNumber,
      kind: 'letter',
      letter,
      letterKind,
      kindLabel,
      title: `Буква ${letter}`,
      subtitle: lesson.title,
      soundHint: details.soundHint,
      fact: details.fact,
      soundCue: isSign ? null : (phoneme?.soundCue ?? null),
      exampleWord,
      exampleWordLabel: exampleWord ? capitalizeWord(exampleWord) : null,
      exampleEmoji: visual?.emoji ?? (exampleWord ? '✨' : null),
      exampleIconKey: visual?.iconKey,
      words: lesson.words.slice(0, 4).map(capitalizeWord),
      reviewLetters: [],
      spokenText,
    };
  }
  const review = REVIEW_INTROS[levelNumber] ?? {
    title: lesson.title,
    fact: lesson.goal,
    letters: [],
  };
  return {
    levelNumber,
    kind: 'review',
    letter: null,
    letterKind: null,
    kindLabel: 'Повторение',
    title: review.title,
    subtitle: lesson.title,
    soundHint: 'Сегодня мы повторяем знакомые буквы и читаем слова.',
    fact: review.fact,
    soundCue: null,
    exampleWord: null,
    exampleWordLabel: null,
    exampleEmoji: null,
    words: [],
    reviewLetters: review.letters,
    spokenText: `Привет! ${review.title}. ${review.fact} Нажми «Начать поляну», и продолжим!`,
  };
}

const LETTER_INTRO_SEEN_KEY = 'slogomir_adventure_letter_intro_seen_v1';

function readSeenLevels(): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LETTER_INTRO_SEEN_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is number => Number.isInteger(value) && value >= 1 && value <= 40);
  } catch {
    return [];
  }
}

export function hasSeenAdventureLetterIntro(levelNumber: number): boolean {
  return readSeenLevels().includes(levelNumber);
}

export function markAdventureLetterIntroSeen(levelNumber: number): void {
  if (typeof window === 'undefined') return;
  try {
    const seen = new Set(readSeenLevels());
    seen.add(levelNumber);
    window.localStorage.setItem(LETTER_INTRO_SEEN_KEY, JSON.stringify([...seen].sort((a, b) => a - b)));
  } catch {
    // localStorage may be unavailable — просто покажем карточку ещё раз позже.
  }
}
