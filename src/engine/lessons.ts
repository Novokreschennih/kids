import {
  AUDITORY_TASKS,
  AuditoryTask,
  IllustrationKey,
  PHONEMES,
  PhonemeUnit,
  SENTENCES,
  SentenceUnit,
  STORIES,
  StoryUnit,
  SYLLABLES,
  SyllableUnit,
  WORDS,
  WordUnit,
} from './curriculum';

export type LessonNumber = 1 | 2 | 3;

export interface LessonDefinition {
  levelId: number;
  lessonNumber: LessonNumber;
  id: string;
  title: string;
  subtitle: string;
}

export const CHILD_GREETING_TEMPLATE = 'Привет! Давай поиграем со звуками!';

export const CHILD_LEVEL_INTRO_TEMPLATES: Record<number, string> = {
  0: 'привет! Включаем ушки: слушаем звуки, ловим рифмы и хлопаем слоги.',
  1: 'знакомимся с буквами! Найдём букву, обведём её и сыграем в сыщика.',
  2: 'садимся в поезд слогов! Согласный тянется к гласному — получается слог.',
  3: 'читаем слова и ищем картинки. Соберём слово из слогов.',
  4: 'читаем короткие предложения и выбираем подходящую картинку.',
  5: 'читаем маленькие истории и отвечаем на вопросы.',
};

/** Fixed part of a level intro; pre-recorded so only the name needs TTS. */
export function buildLessonIntroTemplate(levelId: number): string {
  return CHILD_LEVEL_INTRO_TEMPLATES[levelId] ?? 'начинаем урок!';
}

/** Warm, child-facing level intro. Never speaks the target letter or word. */
export function buildLessonIntroText(levelId: number): string {
  const template = buildLessonIntroTemplate(levelId);
  return `${template.charAt(0).toUpperCase()}${template.slice(1)}`;
}

export const LEVEL_LESSONS: Record<number, [LessonDefinition, LessonDefinition, LessonDefinition]> = {
  0: [
    {
      levelId: 0,
      lessonNumber: 1,
      id: 'l0_1',
      title: 'Первый и последний звук',
      subtitle: 'Ищем звук в начале и в конце слова',
    },
    {
      levelId: 0,
      lessonNumber: 2,
      id: 'l0_2',
      title: 'Рифмы и лишнее слово',
      subtitle: 'Подбираем рифму и находим лишний звук',
    },
    {
      levelId: 0,
      lessonNumber: 3,
      id: 'l0_3',
      title: 'Слоги и хлопки',
      subtitle: 'Хлопаем в ладоши и считаем части слова',
    },
  ],
  1: [
    {
      levelId: 1,
      lessonNumber: 1,
      id: 'l1_1',
      title: 'Знакомство и обводка',
      subtitle: 'Слушаем чистый звук, обводим букву и ловим на слух',
    },
    {
      levelId: 1,
      lessonNumber: 2,
      id: 'l1_2',
      title: 'Звуковое домино',
      subtitle: 'Угадай по картинкам, в каком слове живёт этот звук',
    },
    {
      levelId: 1,
      lessonNumber: 3,
      id: 'l1_3',
      title: 'Буква-сыщик',
      subtitle: 'Найди спрятавшуюся букву среди похожих',
    },
  ],
  2: [
    {
      levelId: 2,
      lessonNumber: 1,
      id: 'l2_1',
      title: 'Поезд слогослияния',
      subtitle: 'Тянем согласную к гласной и читаем плавно',
    },
    {
      levelId: 2,
      lessonNumber: 2,
      id: 'l2_2',
      title: 'Обратные и закрытые слоги',
      subtitle: 'Читаем слоги АМ, ОМ, АН, МАК, ЛУК',
    },
    {
      levelId: 2,
      lessonNumber: 3,
      id: 'l2_3',
      title: 'Поймай слог на слух',
      subtitle: 'Слушаем слог и выбираем правильную карточку',
    },
  ],
  3: [
    {
      levelId: 3,
      lessonNumber: 1,
      id: 'l3_1',
      title: 'Слово и картинка',
      subtitle: 'Читаем по слогам и находим подходящий рисунок',
    },
    {
      levelId: 3,
      lessonNumber: 2,
      id: 'l3_2',
      title: 'Собери слово из слогов',
      subtitle: 'Складываем целое слово из цветных слогов',
    },
    {
      levelId: 3,
      lessonNumber: 3,
      id: 'l3_3',
      title: 'Вставь пропавший слог',
      subtitle: 'Заполняем пропуск и проверяем смысл слова',
    },
  ],
  4: [
    {
      levelId: 4,
      lessonNumber: 1,
      id: 'l4_1',
      title: 'Картинка к фразе',
      subtitle: 'Читаем предложение и выбираем точную сцену',
    },
    {
      levelId: 4,
      lessonNumber: 2,
      id: 'l4_2',
      title: 'Дополни по смыслу',
      subtitle: 'Выбираем пропущенное слово в предложении',
    },
    {
      levelId: 4,
      lessonNumber: 3,
      id: 'l4_3',
      title: 'Собери фразу из слов',
      subtitle: 'Расставляем перепутанные слова по порядку',
    },
  ],
  5: [
    {
      levelId: 5,
      lessonNumber: 1,
      id: 'l5_1',
      title: 'Чтение с Умкой',
      subtitle: 'Читаем микроисторию вслух и отвечаем на вопрос',
    },
    {
      levelId: 5,
      lessonNumber: 2,
      id: 'l5_2',
      title: 'Перепутанные события',
      subtitle: 'Восстанавливаем историю: сначала, потом и в конце',
    },
    {
      levelId: 5,
      lessonNumber: 3,
      id: 'l5_3',
      title: 'Правда или выдумка',
      subtitle: 'Проверяем, что на самом деле было в рассказе',
    },
  ],
};

export interface OddOneOutTask {
  id: string;
  promptAudio: string;
  promptText: string;
  targetSound: string;
  options: Array<{
    id: string;
    label: string;
    audioText: string;
    iconKey: IllustrationKey;
    isOdd: boolean;
  }>;
}

export const ODD_ONE_OUT_TASKS: OddOneOutTask[] = [
  {
    id: 'odd_1',
    promptAudio: 'Какое слово лишнее? Слушай первый звук ммм.',
    promptText: 'Найди лишнее слово — оно НЕ начинается на «ммм»',
    targetSound: 'м',
    options: [
      { id: 'odd1_soap', label: 'Мыло', audioText: 'мыло', iconKey: 'soap', isOdd: false },
      { id: 'odd1_mom', label: 'Мама', audioText: 'мама', iconKey: 'mom', isOdd: false },
      { id: 'odd1_fish', label: 'Рыба', audioText: 'рыба', iconKey: 'fish', isOdd: true },
    ],
  },
  {
    id: 'odd_2',
    promptAudio: 'Какое слово лишнее? Слушай первый звук ллл.',
    promptText: 'Найди лишнее слово — оно НЕ начинается на «ллл»',
    targetSound: 'л',
    options: [
      { id: 'odd2_moon', label: 'Луна', audioText: 'луна', iconKey: 'moon', isOdd: false },
      { id: 'odd2_house', label: 'Дом', audioText: 'дом', iconKey: 'house', isOdd: true },
      { id: 'odd2_lemon', label: 'Лимон', audioText: 'лимон', iconKey: 'lemon', isOdd: false },
    ],
  },
  {
    id: 'odd_3',
    promptAudio: 'Какое слово лишнее? Слушай первый звук к.',
    promptText: 'Найди лишнее слово — оно НЕ начинается на «к»',
    targetSound: 'к',
    options: [
      { id: 'odd3_cat', label: 'Кот', audioText: 'кот', iconKey: 'cat', isOdd: false },
      { id: 'odd3_sun', label: 'Солнце', audioText: 'солнце', iconKey: 'sun', isOdd: true },
      { id: 'odd3_kom', label: 'Ком', audioText: 'ком', iconKey: 'snowball', isOdd: false },
    ],
  },
  {
    id: 'odd_4',
    promptAudio: 'Какое слово лишнее? Слушай первый звук ррр.',
    promptText: 'Найди лишнее слово — оно НЕ начинается на «ррр»',
    targetSound: 'р',
    options: [
      { id: 'odd4_umb', label: 'Зонт', audioText: 'зонт', iconKey: 'umbrella', isOdd: true },
      { id: 'odd4_fish', label: 'Рыба', audioText: 'рыба', iconKey: 'fish', isOdd: false },
      { id: 'odd4_frame', label: 'Рама', audioText: 'рама', iconKey: 'frame', isOdd: false },
    ],
  },
];

export interface SoundDominoRound {
  id: string;
  phonemeId: string;
  letter: string;
  soundCue: string;
  promptAudio: string;
  options: Array<{
    id: string;
    label: string;
    audioText: string;
    iconKey: IllustrationKey;
    isCorrect: boolean;
  }>;
}

export const SOUND_DOMINO_ROUNDS: SoundDominoRound[] = [
  {
    id: 'dom_m',
    phonemeId: 'ph_m',
    letter: 'М',
    soundCue: 'ммм',
    promptAudio: 'Найди слово со звуком ммм',
    options: [
      { id: 'dom_m_1', label: 'Мыло', audioText: 'мыло', iconKey: 'soap', isCorrect: true },
      { id: 'dom_m_2', label: 'Дом', audioText: 'дом', iconKey: 'house', isCorrect: false },
      { id: 'dom_m_3', label: 'Зонт', audioText: 'зонт', iconKey: 'umbrella', isCorrect: false },
    ],
  },
  {
    id: 'dom_l',
    phonemeId: 'ph_l',
    letter: 'Л',
    soundCue: 'ллл',
    promptAudio: 'Найди слово со звуком ллл',
    options: [
      { id: 'dom_l_1', label: 'Кот', audioText: 'кот', iconKey: 'cat', isCorrect: false },
      { id: 'dom_l_2', label: 'Лимон', audioText: 'лимон', iconKey: 'lemon', isCorrect: true },
      { id: 'dom_l_3', label: 'Солнце', audioText: 'солнце', iconKey: 'sun', isCorrect: false },
    ],
  },
  {
    id: 'dom_r',
    phonemeId: 'ph_r',
    letter: 'Р',
    soundCue: 'ррр',
    promptAudio: 'Найди слово со звуком ррр',
    options: [
      { id: 'dom_r_1', label: 'Луна', audioText: 'луна', iconKey: 'moon', isCorrect: false },
      { id: 'dom_r_2', label: 'Рыба', audioText: 'рыба', iconKey: 'fish', isCorrect: true },
      { id: 'dom_r_3', label: 'Мама', audioText: 'мама', iconKey: 'mom', isCorrect: false },
    ],
  },
  {
    id: 'dom_k',
    phonemeId: 'ph_k',
    letter: 'К',
    soundCue: 'к',
    promptAudio: 'Найди слово со звуком к',
    options: [
      { id: 'dom_k_1', label: 'Кот', audioText: 'кот', iconKey: 'cat', isCorrect: true },
      { id: 'dom_k_2', label: 'Лиса', audioText: 'лиса', iconKey: 'fox', isCorrect: false },
      { id: 'dom_k_3', label: 'Рама', audioText: 'рама', iconKey: 'frame', isCorrect: false },
    ],
  },
  {
    id: 'dom_s',
    phonemeId: 'ph_s',
    letter: 'С',
    soundCue: 'ссс',
    promptAudio: 'Найди слово со звуком ссс',
    options: [
      { id: 'dom_s_1', label: 'Мыло', audioText: 'мыло', iconKey: 'soap', isCorrect: false },
      { id: 'dom_s_2', label: 'Рама', audioText: 'рама', iconKey: 'frame', isCorrect: false },
      { id: 'dom_s_3', label: 'Солнце', audioText: 'солнце', iconKey: 'sun', isCorrect: true },
    ],
  },
  {
    id: 'dom_d',
    phonemeId: 'ph_d',
    letter: 'Д',
    soundCue: 'д',
    promptAudio: 'Найди слово со звуком д',
    options: [
      { id: 'dom_d_1', label: 'Дом', audioText: 'дом', iconKey: 'house', isCorrect: true },
      { id: 'dom_d_2', label: 'Мяч', audioText: 'мяч', iconKey: 'ball', isCorrect: false },
      { id: 'dom_d_3', label: 'Лимон', audioText: 'лимон', iconKey: 'lemon', isCorrect: false },
    ],
  },
  {
    id: 'dom_z',
    phonemeId: 'ph_z',
    letter: 'З',
    soundCue: 'ззз',
    promptAudio: 'Найди слово со звуком ззз',
    options: [
      { id: 'dom_z_1', label: 'Рыба', audioText: 'рыба', iconKey: 'fish', isCorrect: false },
      { id: 'dom_z_2', label: 'Зонт', audioText: 'зонт', iconKey: 'umbrella', isCorrect: true },
      { id: 'dom_z_3', label: 'Нора', audioText: 'нора', iconKey: 'burrow', isCorrect: false },
    ],
  },
  {
    id: 'dom_n',
    phonemeId: 'ph_n',
    letter: 'Н',
    soundCue: 'ннн',
    promptAudio: 'Найди слово со звуком ннн',
    options: [
      { id: 'dom_n_1', label: 'Ком', audioText: 'ком', iconKey: 'snowball', isCorrect: false },
      { id: 'dom_n_2', label: 'Мама', audioText: 'мама', iconKey: 'mom', isCorrect: false },
      { id: 'dom_n_3', label: 'Нора', audioText: 'нора', iconKey: 'burrow', isCorrect: true },
    ],
  },
];

export interface ClosedSyllableUnit {
  id: string;
  syllable: string;
  spokenText: string;
  parts: string[];
  kind: 'reverse' | 'closed';
  hint: string;
  distractors: string[];
}

export const CLOSED_SYLLABLES: ClosedSyllableUnit[] = [
  {
    id: 'csyl_am',
    syllable: 'АМ',
    spokenText: 'ам',
    parts: ['А', 'М'],
    kind: 'reverse',
    hint: 'Пой «ааа» и плавно сомкни губы на «м»',
    distractors: ['ОМ', 'АН'],
  },
  {
    id: 'csyl_om',
    syllable: 'ОМ',
    spokenText: 'ом',
    parts: ['О', 'М'],
    kind: 'reverse',
    hint: 'Округли губы на «ооо» и добавь «м»',
    distractors: ['АМ', 'УМ'],
  },
  {
    id: 'csyl_um',
    syllable: 'УМ',
    spokenText: 'ум',
    parts: ['У', 'М'],
    kind: 'reverse',
    hint: 'Потяни «ууу» прямо к звуку «м»',
    distractors: ['ОМ', 'УС'],
  },
  {
    id: 'csyl_an',
    syllable: 'АН',
    spokenText: 'ан',
    parts: ['А', 'Н'],
    kind: 'reverse',
    hint: 'Начни с «ааа» и коснись язычком за зубками на «н»',
    distractors: ['АМ', 'ОС'],
  },
  {
    id: 'csyl_os',
    syllable: 'ОС',
    spokenText: 'ос',
    parts: ['О', 'С'],
    kind: 'reverse',
    hint: 'Тяни «ооо» и выпусти тихий ветерок «ссс»',
    distractors: ['УС', 'ОМ'],
  },
  {
    id: 'csyl_us',
    syllable: 'УС',
    spokenText: 'ус',
    parts: ['У', 'С'],
    kind: 'reverse',
    hint: 'Тяни «ууу» и сразу «ссс»',
    distractors: ['ОС', 'УМ'],
  },
  {
    id: 'csyl_mak',
    syllable: 'МАК',
    spokenText: 'мак',
    parts: ['МА', 'К'],
    kind: 'closed',
    hint: 'Прочитай «МА» и коротко добавь «к»',
    distractors: ['ЛУК', 'ДОМ'],
  },
  {
    id: 'csyl_luk',
    syllable: 'ЛУК',
    spokenText: 'лук',
    parts: ['ЛУ', 'К'],
    kind: 'closed',
    hint: 'Сначала «ЛУ», а в конце коротко «к»',
    distractors: ['МАК', 'КОТ'],
  },
];

export interface ClozeSentenceItem {
  id: string;
  before: string;
  after: string;
  missingWord: string;
  fullText: string;
  illustrationKey: IllustrationKey;
  options: [string, string, string];
}

export const CLOZE_SENTENCES: ClozeSentenceItem[] = [
  {
    id: 'cloze_1',
    before: 'Мама мыла чистую',
    after: '.',
    missingWord: 'раму',
    fullText: 'Мама мыла чистую раму.',
    illustrationKey: 'frame',
    options: ['раму', 'луну', 'рыбу'],
  },
  {
    id: 'cloze_2',
    before: 'Кот любит тёплое',
    after: '.',
    missingWord: 'молоко',
    fullText: 'Кот любит тёплое молоко.',
    illustrationKey: 'milk',
    options: ['молоко', 'мыло', 'солнце'],
  },
  {
    id: 'cloze_3',
    before: 'Ночью на небе светит',
    after: '.',
    missingWord: 'луна',
    fullText: 'Ночью на небе светит луна.',
    illustrationKey: 'moon',
    options: ['луна', 'нора', 'рама'],
  },
  {
    id: 'cloze_4',
    before: 'Рыжая лиса ушла в',
    after: '.',
    missingWord: 'лес',
    fullText: 'Рыжая лиса ушла в лес.',
    illustrationKey: 'forest',
    options: ['лес', 'дом', 'ком'],
  },
  {
    id: 'cloze_5',
    before: 'В дождь нам нужен яркий',
    after: '.',
    missingWord: 'зонт',
    fullText: 'В дождь нам нужен яркий зонт.',
    illustrationKey: 'umbrella',
    options: ['зонт', 'лимон', 'мяч'],
  },
  {
    id: 'cloze_6',
    before: 'В чистой реке плывёт',
    after: '.',
    missingWord: 'рыба',
    fullText: 'В чистой реке плывёт рыба.',
    illustrationKey: 'fish',
    options: ['рыба', 'лиса', 'мама'],
  },
];

export interface StoryTruthClaim {
  id: string;
  storyId: string;
  storyTitle: string;
  statement: string;
  isTrue: boolean;
  explanation: string;
}

export const STORY_CLAIMS: StoryTruthClaim[] = [
  {
    id: 'claim_1',
    storyId: 'story_1',
    storyTitle: 'Кот и луна',
    statement: 'Кот выпил молоко и лёг у окна.',
    isTrue: true,
    explanation: 'Правда! Так написано в рассказе «Кот и луна».',
  },
  {
    id: 'claim_2',
    storyId: 'story_1',
    storyTitle: 'Кот и луна',
    statement: 'Вечером кот пошёл искать лимон в лесу.',
    isTrue: false,
    explanation: 'Выдумка! Кот никуда не ходил, он лёг спать у окна.',
  },
  {
    id: 'claim_3',
    storyId: 'story_2',
    storyTitle: 'Лимон для мамы',
    statement: 'Рома принёс маме жёлтый лимон.',
    isTrue: true,
    explanation: 'Правда! Мама улыбнулась и налила чай.',
  },
  {
    id: 'claim_4',
    storyId: 'story_3',
    storyTitle: 'Умная лиса и зонт',
    statement: 'В летний дождь лиса взяла яркий зонт.',
    isTrue: true,
    explanation: 'Правда! Под зонтом лиса дошла до тёплого домика.',
  },
  {
    id: 'claim_5',
    storyId: 'story_4',
    storyTitle: 'Солнечное утро',
    statement: 'Солнечным утром мама налила коту холодное мыло.',
    isTrue: false,
    explanation: 'Выдумка! Мама налила коту тёплое молоко.',
  },
  {
    id: 'claim_6',
    storyId: 'story_5',
    storyTitle: 'Лесная нора',
    statement: 'Рыжая лиса вечером вернулась в уютную нору.',
    isTrue: true,
    explanation: 'Правда! В лесу взошла луна, и лиса прибежала домой.',
  },
];

export interface LetterDetectiveTile {
  id: string;
  letter: string;
  isTarget: boolean;
}

export interface LetterDetectiveRound {
  phoneme: PhonemeUnit;
  targetCount: number;
  tiles: LetterDetectiveTile[];
}

export function getLevel0TasksForLesson(
  lessonNumber: LessonNumber,
  orderedTasks: AuditoryTask[] = AUDITORY_TASKS
): {
  auditoryTasks: AuditoryTask[];
  oddOneOutTasks: OddOneOutTask[];
} {
  if (lessonNumber === 1) {
    return {
      auditoryTasks: orderedTasks.filter(
        (t) => t.kind === 'first_sound' || t.kind === 'last_sound'
      ),
      oddOneOutTasks: [],
    };
  }
  if (lessonNumber === 2) {
    return {
      auditoryTasks: orderedTasks.filter((t) => t.kind === 'rhyme'),
      oddOneOutTasks: ODD_ONE_OUT_TASKS,
    };
  }
  return {
    auditoryTasks: orderedTasks.filter((t) => t.kind === 'syllable_count'),
    oddOneOutTasks: [],
  };
}

export function getLetterDetectivePhonemes(): PhonemeUnit[] {
  return PHONEMES.filter((p) => (p.mirrorPairs?.length ?? 0) > 0).slice(0, 8);
}

export function buildLetterDetectiveRound(
  phoneme: PhonemeUnit,
  seedOffset = 0
): LetterDetectiveRound {
  const mirrorPool = (phoneme.mirrorPairs ?? [])
    .map((letter) => PHONEMES.find((p) => p.letter === letter))
    .filter((p): p is PhonemeUnit => Boolean(p && p.id !== phoneme.id));

  const fallbackPool = PHONEMES.filter(
    (p) => p.id !== phoneme.id && !mirrorPool.some((m) => m.id === p.id)
  );

  const distractorPool = [...mirrorPool, ...fallbackPool];
  const distractors: PhonemeUnit[] = [];
  for (let i = 0; i < 4; i++) {
    distractors.push(distractorPool[i % distractorPool.length]);
  }

  // Place 2 targets and 4 distractors in a deterministic 6-slot layout
  const rawLetters = [
    { letter: phoneme.letter, isTarget: true },
    { letter: distractors[0].letter, isTarget: false },
    { letter: distractors[1].letter, isTarget: false },
    { letter: phoneme.letter, isTarget: true },
    { letter: distractors[2].letter, isTarget: false },
    { letter: distractors[3].letter, isTarget: false },
  ];

  const shift = (phoneme.orderIndex + seedOffset) % rawLetters.length;
  const rotated = rawLetters.map((_, idx) => rawLetters[(idx + shift) % rawLetters.length]);

  return {
    phoneme,
    targetCount: 2,
    tiles: rotated.map((item, idx) => ({
      id: `${phoneme.id}_tile_${idx}`,
      letter: item.letter,
      isTarget: item.isTarget,
    })),
  };
}

export function getLevel2AudioCatchChoices(
  target: SyllableUnit,
  pool: SyllableUnit[] = SYLLABLES
): SyllableUnit[] {
  const idx = pool.findIndex((s) => s.id === target.id);
  const candidates = pool.filter((s) => s.id !== target.id);
  // Prefer same-consonant or same-vowel distractors first so child reads carefully
  const tricky = candidates.filter(
    (s) => s.consonant === target.consonant || s.vowel === target.vowel
  );
  const rest = candidates.filter(
    (s) => s.consonant !== target.consonant && s.vowel !== target.vowel
  );
  const orderedCandidates = [...tricky, ...rest];
  const picks: SyllableUnit[] = [];
  for (let i = 0; i < 3 && orderedCandidates.length > 0; i++) {
    picks.push(orderedCandidates[(Math.max(0, idx) + i) % orderedCandidates.length]);
  }
  return [target, ...picks].sort((a, b) => a.syllable.localeCompare(b.syllable, 'ru'));
}

export interface MissingSyllablePuzzle {
  word: WordUnit;
  missingIndex: number;
  missingPart: string;
  displayParts: Array<string | null>;
  choices: string[];
}

export function buildMissingSyllablePuzzle(
  word: WordUnit,
  allWords: WordUnit[] = WORDS,
  wordIndex = 0
): MissingSyllablePuzzle {
  const parts = word.syllables;
  const missingIndex = parts.length <= 1 ? 0 : (wordIndex + parts.length - 1) % parts.length;
  const missingPart = parts[missingIndex] ?? word.word;
  const displayParts = parts.map((p, idx) => (idx === missingIndex ? null : p));

  const candidatePool = Array.from(
    new Set(
      allWords
        .flatMap((w) => w.syllables)
        .filter((s) => s !== missingPart && s.length === missingPart.length)
    )
  );
  const fallbackPool = Array.from(
    new Set(allWords.flatMap((w) => w.syllables).filter((s) => s !== missingPart))
  );
  const pool = candidatePool.length >= 2 ? candidatePool : fallbackPool;
  const distractors = pool.slice(0, 2);

  return {
    word,
    missingIndex,
    missingPart,
    displayParts,
    choices: [missingPart, ...distractors].sort((a, b) => a.localeCompare(b, 'ru')),
  };
}

export interface ScrambledWordToken {
  id: string;
  word: string;
}

export function getScrambledSentenceWords(sentence: SentenceUnit): ScrambledWordToken[] {
  const tokens = sentence.words.map((word, idx) => ({
    id: `${sentence.id}_w_${idx}`,
    word,
  }));
  if (tokens.length <= 1) return tokens;

  // Deterministic scramble guaranteed not to equal original order
  const reversed = [...tokens].reverse();
  if (tokens.length >= 3) {
    const rotated = [...tokens.slice(1), tokens[0]];
    const sameAsOriginal = rotated.every((t, idx) => t.word === tokens[idx].word);
    if (!sameAsOriginal) {
      return rotated.length >= 4
        ? [rotated[1], rotated[0], ...rotated.slice(2)]
        : rotated;
    }
  }
  return reversed;
}

export function isSentenceWordOrderCorrect(
  sentence: SentenceUnit,
  selectedTokens: ScrambledWordToken[]
): boolean {
  if (selectedTokens.length !== sentence.words.length) return false;
  return sentence.words.every(
    (expected, idx) => selectedTokens[idx]?.word.toLowerCase() === expected.toLowerCase()
  );
}

export interface StorySequenceLine {
  id: string;
  correctIndex: number;
  text: string;
}

export function buildStorySequencePuzzle(story: StoryUnit): StorySequenceLine[] {
  const lines: StorySequenceLine[] = story.sentences.map((text, idx) => ({
    id: `${story.id}_seq_${idx}`,
    correctIndex: idx,
    text,
  }));
  if (lines.length === 3) {
    // 1 -> 2, 2 -> 0, 0 -> 1 or [1, 2, 0] guarantees no item stays at index 0
    return [lines[1], lines[2], lines[0]];
  }
  return [...lines].reverse();
}

export function isStorySequenceCorrect(
  story: StoryUnit,
  orderedLines: StorySequenceLine[]
): boolean {
  if (orderedLines.length !== story.sentences.length) return false;
  return orderedLines.every((line, idx) => line.correctIndex === idx);
}

export function getStoriesForLesson2(): StoryUnit[] {
  return STORIES;
}
