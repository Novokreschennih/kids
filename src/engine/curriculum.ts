export type LetterCategory = 'vowel' | 'sonorant' | 'obstruent' | 'special';

export interface PhonemeUnit {
  id: string;
  letter: string;
  /** Pure phonetic sound, never the letter name (e.g. "ммм", not "эм") */
  soundCue: string;
  /** Explicit warning against letter-name mistake */
  parentTip: string;
  category: LetterCategory;
  orderIndex: number;
  /** Example words starting with or emphasizing this sound */
  sampleWord: string;
  /** Visually confusable letters used for mirror/shape discrimination */
  mirrorPairs?: string[];
  /** SVG stroke guide coordinates in a 0..200 box */
  strokes: Array<Array<[number, number]>>;
}

export interface AuditoryTask {
  id: string;
  kind: 'first_sound' | 'last_sound' | 'rhyme' | 'syllable_count';
  promptAudio: string;
  promptText: string;
  targetSound?: string;
  word: string;
  syllables?: number;
  options: Array<{
    id: string;
    label: string;
    audioText: string;
    iconKey: IllustrationKey;
    isCorrect: boolean;
  }>;
}

export interface SyllableUnit {
  id: string;
  consonant: string;
  vowel: string;
  syllable: string;
  /** Phonetic stretch cue: "м-м-ма" */
  mergeCue: string;
  groupOrder: number;
}

export type IllustrationKey =
  | 'soap'
  | 'moon'
  | 'lemon'
  | 'mom'
  | 'frame'
  | 'milk'
  | 'cat'
  | 'house'
  | 'sun'
  | 'fish'
  | 'ball'
  | 'snowball'
  | 'fox'
  | 'burrow'
  | 'forest'
  | 'umbrella'
  | 'dad'
  | 'peony'
  | 'banana'
  | 'note'
  | 'bow'
  | 'fog'
  | 'python'
  | 'willow'
  | 'cotton'
  | 'screw'
  | 'smoke'
  | 'sofa'
  | 'water'
  | 'mint'
  | 'pit'
  | 'uncle'
  | 'aist'
  | 'oak'
  | 'izba'
  | 'ruff'
  | 'iodine'
  | 'kettle'
  | 'brush'
  | 'skirt'
  | 'eagle_owl'
  | 'hill'
  | 'globe'
  | 'duck'
  | 'goat'
  | 'hen'
  | 'rooster'
  | 'sheep'
  | 'puppy'
  | 'kitten'
  | 'elk'
  | 'squirrel'
  | 'tit'
  | 'pine'
  | 'birch'
  | 'river'
  | 'stream'
  | 'sea'
  | 'mountain'
  | 'field'
  | 'leaf'
  | 'snow'
  | 'rainbow'
  | 'table'
  | 'chair'
  | 'window'
  | 'door'
  | 'bed'
  | 'spoon'
  | 'plate'
  | 'cup'
  | 'porridge'
  | 'soup'
  | 'cucumber'
  | 'bread'
  | 'train'
  | 'carriage'
  | 'car'
  | 'book'
  | 'backpack'
  | 'hat'
  | 'scarf'
  | 'pillow';

export interface WordUnit {
  id: string;
  word: string;
  syllables: string[];
  meaningHint: string;
  illustrationKey: IllustrationKey;
  imageSrc?: string;
  distractorKeys: IllustrationKey[];
  requiredLetters: string[];
}

export interface SentenceUnit {
  id: string;
  text: string;
  words: string[];
  correctScene: IllustrationKey;
  sceneCaption: string;
  distractorScenes: Array<{ key: IllustrationKey; caption: string }>;
}

export interface StoryUnit {
  id: string;
  title: string;
  sentences: string[];
  comprehensionQuestion: string;
  options: Array<{ id: string; text: string; isCorrect: boolean }>;
}

export interface LevelMeta {
  id: number;
  slug: 'hearing' | 'letters' | 'syllables' | 'words' | 'sentences' | 'fluency';
  title: string;
  goal: string;
  transitionCriterion: string;
  masteryThreshold: number;
}

export const LEVELS: LevelMeta[] = [
  {
    id: 0,
    slug: 'hearing',
    title: 'Слух',
    goal: 'Рифмы, первый и последний звук, деление слов на слоги на слух',
    transitionCriterion: '80% точных ответов в играх на слух',
    masteryThreshold: 0.8,
  },
  {
    id: 1,
    slug: 'letters',
    title: 'Буквы и звуки',
    goal: 'Связь «звук ↔ буква», обведение по контуру, поиск звука',
    transitionCriterion: 'Узнаёт 18 базовых звуков быстрее 1,5 сек',
    masteryThreshold: 0.8,
  },
  {
    id: 2,
    slug: 'syllables',
    title: 'Слоги',
    goal: 'Слогослияние: тянем согласный и плавно соединяем с гласным',
    transitionCriterion: 'Читает 20 слогов-слияний без подсказки',
    masteryThreshold: 0.8,
  },
  {
    id: 3,
    slug: 'words',
    title: 'Слова',
    goal: 'Слово из 1–3 слогов и мгновенная связь со смыслом',
    transitionCriterion: 'Понимает прочитанные слова и собирает их по слогам',
    masteryThreshold: 0.8,
  },
  {
    id: 4,
    slug: 'sentences',
    title: 'Предложения',
    goal: 'Короткие предложения и выбор подходящей сцены',
    transitionCriterion: 'Понимание прочитанного не ниже 80%',
    masteryThreshold: 0.8,
  },
  {
    id: 5,
    slug: 'fluency',
    title: 'Текст и беглость',
    goal: 'Микротексты, выразительное чтение вслух и пересказ смысла',
    transitionCriterion: 'Уверенное чтение вслух и точный ответ по смыслу',
    masteryThreshold: 0.85,
  },
];

/**
 * Pedagogical introduction order (non-alphabetical):
 * Vowels first (А, О, У, Ы, И) -> Sonorants (М, Н, Л, Р) -> Common consonants (С, К, Т, П, В, Б, Д, З, Ш)
 */
export const PHONEMES: PhonemeUnit[] = [
  {
    id: 'ph_a',
    letter: 'А',
    soundCue: 'ааа',
    parentTip: 'Пойте открыто: «ааа». Это первый опорный гласный.',
    category: 'vowel',
    orderIndex: 1,
    sampleWord: 'арбуз',
    mirrorPairs: ['Л'],
    strokes: [
      [[100, 30], [50, 170]],
      [[100, 30], [150, 170]],
      [[68, 122], [132, 122]],
    ],
  },
  {
    id: 'ph_o',
    letter: 'О',
    soundCue: 'ооо',
    parentTip: 'Губы округлым колечком: «ооо».',
    category: 'vowel',
    orderIndex: 2,
    sampleWord: 'облако',
    mirrorPairs: ['С'],
    strokes: [
      [[100, 32], [58, 55], [46, 100], [58, 145], [100, 168], [142, 145], [154, 100], [142, 55], [100, 32]],
    ],
  },
  {
    id: 'ph_u',
    letter: 'У',
    soundCue: 'ууу',
    parentTip: 'Вытяните губы трубочкой: «ууу».',
    category: 'vowel',
    orderIndex: 3,
    sampleWord: 'улитка',
    strokes: [
      [[56, 36], [104, 114]],
      [[148, 36], [84, 172]],
    ],
  },
  {
    id: 'ph_y',
    letter: 'Ы',
    soundCue: 'ыыы',
    parentTip: 'Глубокий звук «ыыы», без призвука «и».',
    category: 'vowel',
    orderIndex: 4,
    sampleWord: 'мыло',
    mirrorPairs: ['Б'],
    strokes: [
      [[45, 34], [45, 168]],
      [[45, 105], [88, 105], [104, 136], [88, 168], [45, 168]],
      [[146, 34], [146, 168]],
    ],
  },
  {
    id: 'ph_i',
    letter: 'И',
    soundCue: 'иии',
    parentTip: 'Улыбнитесь и потяните «иии».',
    category: 'vowel',
    orderIndex: 5,
    sampleWord: 'игла',
    mirrorPairs: ['Н', 'П'],
    strokes: [
      [[54, 34], [54, 168]],
      [[54, 168], [146, 34]],
      [[146, 34], [146, 168]],
    ],
  },
  {
    id: 'ph_m',
    letter: 'М',
    soundCue: 'ммм',
    parentTip: 'Важно: называйте чистый звук «м», а не «эм»!',
    category: 'sonorant',
    orderIndex: 6,
    sampleWord: 'мама',
    mirrorPairs: ['Ш', 'Л'],
    strokes: [
      [[44, 168], [44, 34], [100, 114], [156, 34], [156, 168]],
    ],
  },
  {
    id: 'ph_n',
    letter: 'Н',
    soundCue: 'ннн',
    parentTip: 'Называйте тянущийся звук «н», а не «эн».',
    category: 'sonorant',
    orderIndex: 7,
    sampleWord: 'нос',
    mirrorPairs: ['И', 'П'],
    strokes: [
      [[54, 34], [54, 168]],
      [[146, 34], [146, 168]],
      [[54, 100], [146, 100]],
    ],
  },
  {
    id: 'ph_l',
    letter: 'Л',
    soundCue: 'ллл',
    parentTip: 'Называйте мягко и чисто «л», не «эль».',
    category: 'sonorant',
    orderIndex: 8,
    sampleWord: 'луна',
    mirrorPairs: ['А', 'П'],
    strokes: [
      [[48, 168], [100, 34], [152, 168]],
    ],
  },
  {
    id: 'ph_r',
    letter: 'Р',
    soundCue: 'ррр',
    parentTip: 'Называйте «р» без «эр». Если звук пока не рычит, не торопитесь.',
    category: 'sonorant',
    orderIndex: 9,
    sampleWord: 'рама',
    mirrorPairs: ['П', 'Б'],
    strokes: [
      [[60, 34], [60, 168]],
      [[60, 34], [126, 34], [146, 68], [126, 102], [60, 102]],
    ],
  },
  {
    id: 'ph_s',
    letter: 'С',
    soundCue: 'ссс',
    parentTip: 'Тихий ветерок «ссс», без «эс».',
    category: 'obstruent',
    orderIndex: 10,
    sampleWord: 'солнце',
    mirrorPairs: ['О', 'З'],
    strokes: [
      [[142, 54], [104, 34], [60, 58], [48, 100], [60, 144], [104, 168], [142, 146]],
    ],
  },
  {
    id: 'ph_k',
    letter: 'К',
    soundCue: 'к',
    parentTip: 'Короткий отрывистый «к», не «ка».',
    category: 'obstruent',
    orderIndex: 11,
    sampleWord: 'кот',
    strokes: [
      [[56, 34], [56, 168]],
      [[144, 34], [56, 104]],
      [[78, 88], [148, 168]],
    ],
  },
  {
    id: 'ph_t',
    letter: 'Т',
    soundCue: 'т',
    parentTip: 'Короткий «т», без гласного призвука «тэ».',
    category: 'obstruent',
    orderIndex: 12,
    sampleWord: 'туча',
    mirrorPairs: ['П'],
    strokes: [
      [[40, 36], [160, 36]],
      [[100, 36], [100, 168]],
    ],
  },
  {
    id: 'ph_p',
    letter: 'П',
    soundCue: 'п',
    parentTip: 'Короткий губно-губной «п», без призвука «пэ».',
    category: 'obstruent',
    orderIndex: 13,
    sampleWord: 'папа',
    mirrorPairs: ['Т', 'Н', 'Л'],
    strokes: [
      [[52, 168], [52, 36]],
      [[52, 36], [148, 36]],
      [[148, 36], [148, 168]],
    ],
  },
  {
    id: 'ph_v',
    letter: 'В',
    soundCue: 'ввв',
    parentTip: 'Звонкий тянущийся звук «ввв», не «вэ».',
    category: 'obstruent',
    orderIndex: 14,
    sampleWord: 'вода',
    mirrorPairs: ['Б', 'З'],
    strokes: [
      [[58, 34], [58, 168]],
      [[58, 34], [122, 34], [136, 66], [118, 98], [58, 98]],
      [[58, 98], [128, 98], [144, 134], [124, 168], [58, 168]],
    ],
  },
  {
    id: 'ph_b',
    letter: 'Б',
    soundCue: 'б',
    parentTip: 'Отрывистый звонкий «б», не «бэ».',
    category: 'obstruent',
    orderIndex: 15,
    sampleWord: 'белка',
    mirrorPairs: ['В', 'Ы'],
    strokes: [
      [[58, 34], [140, 34]],
      [[58, 34], [58, 168]],
      [[58, 98], [126, 98], [144, 133], [126, 168], [58, 168]],
    ],
  },
  {
    id: 'ph_d',
    letter: 'Д',
    soundCue: 'д',
    parentTip: 'Короткий звонкий «д», без «дэ».',
    category: 'obstruent',
    orderIndex: 16,
    sampleWord: 'дом',
    mirrorPairs: ['Л', 'А'],
    strokes: [
      [[64, 134], [84, 34], [128, 34], [140, 134]],
      [[42, 134], [158, 134]],
      [[42, 134], [42, 168]],
      [[158, 134], [158, 168]],
    ],
  },
  {
    id: 'ph_z',
    letter: 'З',
    soundCue: 'ззз',
    parentTip: 'Как комарик звенит: «ззз», не «зэ».',
    category: 'obstruent',
    orderIndex: 17,
    sampleWord: 'зонт',
    mirrorPairs: ['В', 'С'],
    strokes: [
      [[64, 50], [116, 36], [136, 66], [112, 98], [76, 98]],
      [[112, 98], [142, 132], [114, 166], [60, 152]],
    ],
  },
  {
    id: 'ph_sh',
    letter: 'Ш',
    soundCue: 'шшш',
    parentTip: 'Шуршит как ветер в листьях: «шшш», без «ша».',
    category: 'obstruent',
    orderIndex: 18,
    sampleWord: 'шар',
    mirrorPairs: ['М'],
    strokes: [
      [[48, 36], [48, 166]],
      [[100, 36], [100, 166]],
      [[152, 36], [152, 166]],
      [[48, 166], [152, 166]],
    ],
  },
  {
    id: 'ph_g',
    letter: 'Г',
    soundCue: 'г',
    parentTip: 'Короткий звонкий «г», без призвука «гэ».',
    category: 'obstruent',
    orderIndex: 19,
    sampleWord: 'гриб',
    strokes: [
      [[58, 168], [58, 34]],
      [[58, 34], [152, 34]],
    ],
  },
  {
    id: 'ph_e',
    letter: 'Е',
    soundCue: 'йэ',
    parentTip: 'В начале слова это два звука: «йэ»; после согласной Е её смягчает.',
    category: 'vowel',
    orderIndex: 20,
    sampleWord: 'ель',
    mirrorPairs: ['Ё'],
    strokes: [
      [[58, 168], [58, 34]],
      [[58, 34], [150, 34]],
      [[58, 100], [136, 100]],
      [[58, 168], [150, 168]],
    ],
  },
  {
    id: 'ph_yo',
    letter: 'Ё',
    soundCue: 'йо',
    parentTip: 'В начале слова это два звука: «йо»; после согласной Ё её смягчает. Ё всегда ударная.',
    category: 'vowel',
    orderIndex: 21,
    sampleWord: 'ёлка',
    mirrorPairs: ['Е'],
    strokes: [
      [[58, 168], [58, 34], [150, 34]],
      [[58, 100], [136, 100]],
      [[58, 168], [150, 168]],
      [[78, 12], [84, 18], [78, 24], [72, 18], [78, 12]],
      [[122, 12], [128, 18], [122, 24], [116, 18], [122, 12]],
    ],
  },
  {
    id: 'ph_zh',
    letter: 'Ж',
    soundCue: 'жжж',
    parentTip: 'Тянущийся звук «жжж», как жужжание жука, без «жэ».',
    category: 'obstruent',
    orderIndex: 22,
    sampleWord: 'жук',
    strokes: [
      [[100, 34], [100, 168]],
      [[40, 34], [100, 100], [40, 168]],
      [[160, 34], [100, 100], [160, 168]],
    ],
  },
  {
    id: 'ph_j',
    letter: 'Й',
    soundCue: 'й',
    parentTip: 'Краткий звук «й»: произносите коротко, без названия «и краткое».',
    category: 'sonorant',
    orderIndex: 23,
    sampleWord: 'йогурт',
    mirrorPairs: ['И'],
    strokes: [
      [[54, 46], [54, 168]],
      [[54, 168], [146, 46]],
      [[146, 46], [146, 168]],
      [[76, 18], [90, 28], [110, 28], [124, 18]],
    ],
  },
  {
    id: 'ph_f',
    letter: 'Ф',
    soundCue: 'ффф',
    parentTip: 'Тянущийся глухой «ффф», без «эф».',
    category: 'obstruent',
    orderIndex: 24,
    sampleWord: 'флаг',
    strokes: [
      [[100, 24], [100, 176]],
      [[100, 50], [62, 66], [50, 100], [62, 134], [100, 150], [138, 134], [150, 100], [138, 66], [100, 50]],
    ],
  },
  {
    id: 'ph_h',
    letter: 'Х',
    soundCue: 'ххх',
    parentTip: 'Тянущийся глухой «ххх», как лёгкий выдох, без «ха».',
    category: 'obstruent',
    orderIndex: 25,
    sampleWord: 'хлеб',
    strokes: [
      [[50, 34], [150, 168]],
      [[150, 34], [50, 168]],
    ],
  },
  {
    id: 'ph_ts',
    letter: 'Ц',
    soundCue: 'ц',
    parentTip: 'Аффриката «ц» звучит коротко и слитно, без «цэ».',
    category: 'obstruent',
    orderIndex: 26,
    sampleWord: 'цирк',
    strokes: [
      [[48, 34], [48, 164], [148, 164]],
      [[148, 34], [148, 164]],
      [[148, 164], [166, 188]],
    ],
  },
  {
    id: 'ph_ch',
    letter: 'Ч',
    soundCue: 'ч',
    parentTip: 'Мягкая аффриката «ч» звучит коротко и слитно, без «чэ».',
    category: 'obstruent',
    orderIndex: 27,
    sampleWord: 'чашка',
    strokes: [
      [[52, 34], [52, 100], [148, 100]],
      [[148, 34], [148, 168]],
    ],
  },
  {
    id: 'ph_sch',
    letter: 'Щ',
    soundCue: 'щщщ',
    parentTip: 'Долгий мягкий шипящий «щщщ»: тяните мягко, без «щэ».',
    category: 'obstruent',
    orderIndex: 28,
    sampleWord: 'щука',
    mirrorPairs: ['Ш'],
    strokes: [
      [[48, 36], [48, 166]],
      [[100, 36], [100, 166]],
      [[152, 36], [152, 166]],
      [[48, 166], [152, 166]],
      [[152, 166], [170, 188]],
    ],
  },
  {
    id: 'ph_hard_sign',
    letter: 'Ъ',
    soundCue: 'Твёрдый знак. Сам звука не имеет.',
    parentTip: 'Перед Е, Ё, Ю, Я разделяет согласную и гласную: согласная остаётся твёрдой, слышен «й».',
    category: 'special',
    orderIndex: 29,
    sampleWord: 'подъезд',
    mirrorPairs: ['Ь'],
    strokes: [
      [[34, 34], [62, 34]],
      [[62, 34], [62, 168]],
      [[62, 100], [124, 100], [144, 132], [124, 168], [62, 168]],
    ],
  },
  {
    id: 'ph_soft_sign',
    letter: 'Ь',
    soundCue: 'Мягкий знак. Сам звука не имеет.',
    parentTip: 'Сам звука не имеет: смягчает предыдущую согласную, как Л в слове «соль».',
    category: 'special',
    orderIndex: 30,
    sampleWord: 'соль',
    mirrorPairs: ['Ъ'],
    strokes: [
      [[58, 34], [58, 168]],
      [[58, 100], [124, 100], [144, 132], [124, 168], [58, 168]],
    ],
  },
  {
    id: 'ph_e_reverse',
    letter: 'Э',
    soundCue: 'эээ',
    parentTip: 'Открытый звук «эээ», без начального «й».',
    category: 'vowel',
    orderIndex: 31,
    sampleWord: 'эхо',
    mirrorPairs: ['З'],
    strokes: [
      [[58, 54], [96, 34], [140, 58], [152, 100], [140, 144], [96, 168], [58, 146]],
      [[68, 100], [140, 100]],
    ],
  },
  {
    id: 'ph_yu',
    letter: 'Ю',
    soundCue: 'йу',
    parentTip: 'В начале слова это два звука: «йу»; после согласной Ю её смягчает.',
    category: 'vowel',
    orderIndex: 32,
    sampleWord: 'юла',
    strokes: [
      [[38, 34], [38, 168]],
      [[38, 100], [76, 100]],
      [[120, 34], [84, 52], [72, 100], [84, 148], [120, 168], [156, 148], [168, 100], [156, 52], [120, 34]],
    ],
  },
  {
    id: 'ph_ya',
    letter: 'Я',
    soundCue: 'йа',
    parentTip: 'В начале слова это два звука: «йа»; после согласной Я её смягчает.',
    category: 'vowel',
    orderIndex: 33,
    sampleWord: 'яблоко',
    mirrorPairs: ['Р'],
    strokes: [
      [[142, 34], [142, 168]],
      [[142, 34], [74, 34], [54, 68], [74, 102], [142, 102]],
      [[98, 102], [54, 168]],
    ],
  },
];

export const AUDITORY_TASKS: AuditoryTask[] = [
  {
    id: 'aud_1',
    kind: 'first_sound',
    promptAudio: 'Какое слово начинается со звука ммм?',
    promptText: 'Найди слово, которое начинается на «ммм»',
    targetSound: 'м',
    word: 'мыло',
    options: [
      { id: 'opt_soap', label: 'Мыло', audioText: 'мыло', iconKey: 'soap', isCorrect: true },
      { id: 'opt_moon', label: 'Луна', audioText: 'луна', iconKey: 'moon', isCorrect: false },
      { id: 'opt_cat', label: 'Кот', audioText: 'кот', iconKey: 'cat', isCorrect: false },
      { id: 'opt_house', label: 'Дом', audioText: 'дом', iconKey: 'house', isCorrect: false },
    ],
  },
  {
    id: 'aud_2',
    kind: 'first_sound',
    promptAudio: 'Какое слово начинается со звука ллл?',
    promptText: 'Найди слово, которое начинается на «ллл»',
    targetSound: 'л',
    word: 'лимон',
    options: [
      { id: 'opt_house', label: 'Дом', audioText: 'дом', iconKey: 'house', isCorrect: false },
      { id: 'opt_lemon', label: 'Лимон', audioText: 'лимон', iconKey: 'lemon', isCorrect: true },
      { id: 'opt_fish', label: 'Рыба', audioText: 'рыба', iconKey: 'fish', isCorrect: false },
      { id: 'opt_cat', label: 'Кот', audioText: 'кот', iconKey: 'cat', isCorrect: false },
    ],
  },
  {
    id: 'aud_3',
    kind: 'rhyme',
    promptAudio: 'Какое слово рифмуется со словом дом?',
    promptText: 'Подбери рифму к слову «ДОМ»',
    word: 'дом',
    options: [
      { id: 'opt_cat_r', label: 'Кот', audioText: 'кот', iconKey: 'cat', isCorrect: false },
      { id: 'opt_snowball_r', label: 'Ком', audioText: 'ком', iconKey: 'snowball', isCorrect: true },
      { id: 'opt_sun_r', label: 'Солнце', audioText: 'солнце', iconKey: 'sun', isCorrect: false },
      { id: 'opt_fish_r', label: 'Рыба', audioText: 'рыба', iconKey: 'fish', isCorrect: false },
    ],
  },
  {
    id: 'aud_4',
    kind: 'syllable_count',
    promptAudio: 'Сколько слогов в слове ли-мон? Прохлопай!',
    promptText: 'Прохлопай слово «ЛИ\u2011МОН» — сколько слогов?',
    word: 'лимон',
    syllables: 2,
    options: [
      { id: 'syl_1', label: '1 слог', audioText: 'один слог', iconKey: 'lemon', isCorrect: false },
      { id: 'syl_2', label: '2 слога', audioText: 'два слога', iconKey: 'lemon', isCorrect: true },
      { id: 'syl_3', label: '3 слога', audioText: 'три слога', iconKey: 'lemon', isCorrect: false },
    ],
  },
  {
    id: 'aud_5',
    kind: 'last_sound',
    promptAudio: 'Какое слово заканчивается на звук т?',
    promptText: 'Какое слово заканчивается на звук «т»?',
    targetSound: 'т',
    word: 'зонт',
    options: [
      { id: 'opt_fox_l', label: 'Лиса', audioText: 'лиса', iconKey: 'fox', isCorrect: false },
      { id: 'opt_umb_l', label: 'Зонт', audioText: 'зонт', iconKey: 'umbrella', isCorrect: true },
      { id: 'opt_moon_l', label: 'Луна', audioText: 'луна', iconKey: 'moon', isCorrect: false },
      { id: 'opt_house_l', label: 'Дом', audioText: 'дом', iconKey: 'house', isCorrect: false },
    ],
  },
  {
    id: 'aud_6',
    kind: 'syllable_count',
    promptAudio: 'Сколько слогов в слове мо-ло-ко? Прохлопай!',
    promptText: 'Прохлопай слово «МО\u2011ЛО\u2011КО» — сколько слогов?',
    word: 'молоко',
    syllables: 3,
    options: [
      { id: 'syl6_1', label: '1 слог', audioText: 'один слог', iconKey: 'milk', isCorrect: false },
      { id: 'syl6_2', label: '2 слога', audioText: 'два слога', iconKey: 'milk', isCorrect: false },
      { id: 'syl6_3', label: '3 слога', audioText: 'три слога', iconKey: 'milk', isCorrect: true },
    ],
  },
  {
    id: 'aud_7',
    kind: 'first_sound',
    promptAudio: 'Какое слово начинается со звука ссс?',
    promptText: 'Найди слово, которое начинается на «ссс»',
    targetSound: 'с',
    word: 'солнце',
    options: [
      { id: 'opt_sun_7', label: 'Солнце', audioText: 'солнце', iconKey: 'sun', isCorrect: true },
      { id: 'opt_fish_7', label: 'Рыба', audioText: 'рыба', iconKey: 'fish', isCorrect: false },
      { id: 'opt_cat_7', label: 'Кот', audioText: 'кот', iconKey: 'cat', isCorrect: false },
      { id: 'opt_house_7', label: 'Дом', audioText: 'дом', iconKey: 'house', isCorrect: false },
    ],
  },
  {
    id: 'aud_8',
    kind: 'first_sound',
    promptAudio: 'Какое слово начинается со звука ррр?',
    promptText: 'Найди слово, которое начинается на «ррр»',
    targetSound: 'р',
    word: 'рыба',
    options: [
      { id: 'opt_house_8', label: 'Дом', audioText: 'дом', iconKey: 'house', isCorrect: false },
      { id: 'opt_fish_8', label: 'Рыба', audioText: 'рыба', iconKey: 'fish', isCorrect: true },
      { id: 'opt_soap_8', label: 'Мыло', audioText: 'мыло', iconKey: 'soap', isCorrect: false },
      { id: 'opt_cat_8', label: 'Кот', audioText: 'кот', iconKey: 'cat', isCorrect: false },
    ],
  },
  {
    id: 'aud_9',
    kind: 'last_sound',
    promptAudio: 'Какое слово заканчивается на звук ааа?',
    promptText: 'Какое слово заканчивается на звук «ааа»?',
    targetSound: 'а',
    word: 'луна',
    options: [
      { id: 'opt_house_9', label: 'Дом', audioText: 'дом', iconKey: 'house', isCorrect: false },
      { id: 'opt_umb_9', label: 'Зонт', audioText: 'зонт', iconKey: 'umbrella', isCorrect: false },
      { id: 'opt_moon_9', label: 'Луна', audioText: 'луна', iconKey: 'moon', isCorrect: true },
      { id: 'opt_soap_9', label: 'Мыло', audioText: 'мыло', iconKey: 'soap', isCorrect: false },
    ],
  },
  {
    id: 'aud_10',
    kind: 'syllable_count',
    promptAudio: 'Сколько слогов в слове ры-ба? Прохлопай!',
    promptText: 'Прохлопай слово «РЫ\u2011БА» — сколько слогов?',
    word: 'рыба',
    syllables: 2,
    options: [
      { id: 'syl10_1', label: '1 слог', audioText: 'один слог', iconKey: 'fish', isCorrect: false },
      { id: 'syl10_2', label: '2 слога', audioText: 'два слога', iconKey: 'fish', isCorrect: true },
      { id: 'syl10_3', label: '3 слога', audioText: 'три слога', iconKey: 'fish', isCorrect: false },
    ],
  },
  {
    id: 'aud_11',
    kind: 'first_sound',
    promptAudio: 'Какое слово начинается со звука к?',
    promptText: 'Найди слово, которое начинается на «к»',
    targetSound: 'к',
    word: 'кот',
    options: [
      { id: 'opt_cat_11', label: 'Кот', audioText: 'кот', iconKey: 'cat', isCorrect: true },
      { id: 'opt_fox_11', label: 'Лиса', audioText: 'лиса', iconKey: 'fox', isCorrect: false },
      { id: 'opt_soap_11', label: 'Мыло', audioText: 'мыло', iconKey: 'soap', isCorrect: false },
      { id: 'opt_house_11', label: 'Дом', audioText: 'дом', iconKey: 'house', isCorrect: false },
    ],
  },
  {
    id: 'aud_12',
    kind: 'syllable_count',
    promptAudio: 'Сколько слогов в слове кот? Прохлопай!',
    promptText: 'Прохлопай слово «КОТ» — сколько слогов?',
    word: 'кот',
    syllables: 1,
    options: [
      { id: 'syl12_1', label: '1 слог', audioText: 'один слог', iconKey: 'cat', isCorrect: true },
      { id: 'syl12_2', label: '2 слога', audioText: 'два слога', iconKey: 'cat', isCorrect: false },
      { id: 'syl12_3', label: '3 слога', audioText: 'три слога', iconKey: 'cat', isCorrect: false },
    ],
  },
  {
    id: 'aud_13',
    kind: 'rhyme',
    promptAudio: 'Какое слово рифмуется со словом мама?',
    promptText: 'Подбери рифму к слову «МАМА»',
    word: 'мама',
    options: [
      { id: 'opt_frame_13', label: 'Рама', audioText: 'рама', iconKey: 'frame', isCorrect: true },
      { id: 'opt_soap_13', label: 'Мыло', audioText: 'мыло', iconKey: 'soap', isCorrect: false },
      { id: 'opt_cat_13', label: 'Кот', audioText: 'кот', iconKey: 'cat', isCorrect: false },
      { id: 'opt_fish_13', label: 'Рыба', audioText: 'рыба', iconKey: 'fish', isCorrect: false },
    ],
  },
  {
    id: 'aud_14',
    kind: 'syllable_count',
    promptAudio: 'Сколько слогов в слове ли-са? Прохлопай!',
    promptText: 'Прохлопай слово «ЛИ\u2011СА» — сколько слогов?',
    word: 'лиса',
    syllables: 2,
    options: [
      { id: 'syl14_1', label: '1 слог', audioText: 'один слог', iconKey: 'fox', isCorrect: false },
      { id: 'syl14_2', label: '2 слога', audioText: 'два слога', iconKey: 'fox', isCorrect: true },
      { id: 'syl14_3', label: '3 слога', audioText: 'три слога', iconKey: 'fox', isCorrect: false },
    ],
  },
  {
    id: 'aud_15',
    kind: 'syllable_count',
    promptAudio: 'Сколько слогов в слове зонт? Прохлопай!',
    promptText: 'Прохлопай слово «ЗОНТ» — сколько слогов?',
    word: 'зонт',
    syllables: 1,
    options: [
      { id: 'syl15_1', label: '1 слог', audioText: 'один слог', iconKey: 'umbrella', isCorrect: true },
      { id: 'syl15_2', label: '2 слога', audioText: 'два слога', iconKey: 'umbrella', isCorrect: false },
      { id: 'syl15_3', label: '3 слога', audioText: 'три слога', iconKey: 'umbrella', isCorrect: false },
    ],
  },
];

export const SYLLABLES: SyllableUnit[] = [
  { id: 'syl_ma', consonant: 'М', vowel: 'А', syllable: 'МА', mergeCue: 'мммааа — ма', groupOrder: 1 },
  { id: 'syl_mo', consonant: 'М', vowel: 'О', syllable: 'МО', mergeCue: 'мммооо — мо', groupOrder: 1 },
  { id: 'syl_mu', consonant: 'М', vowel: 'У', syllable: 'МУ', mergeCue: 'мммууу — му', groupOrder: 1 },
  { id: 'syl_my', consonant: 'М', vowel: 'Ы', syllable: 'МЫ', mergeCue: 'мммыыы — мы', groupOrder: 1 },
  { id: 'syl_na', consonant: 'Н', vowel: 'А', syllable: 'НА', mergeCue: 'нннааа — на', groupOrder: 2 },
  { id: 'syl_no', consonant: 'Н', vowel: 'О', syllable: 'НО', mergeCue: 'нннооо — но', groupOrder: 2 },
  { id: 'syl_la', consonant: 'Л', vowel: 'А', syllable: 'ЛА', mergeCue: 'лллааа — ла', groupOrder: 3 },
  { id: 'syl_lu', consonant: 'Л', vowel: 'У', syllable: 'ЛУ', mergeCue: 'лллууу — лу', groupOrder: 3 },
  { id: 'syl_li', consonant: 'Л', vowel: 'И', syllable: 'ЛИ', mergeCue: 'лллиии — ли', groupOrder: 3 },
  { id: 'syl_ra', consonant: 'Р', vowel: 'А', syllable: 'РА', mergeCue: 'рррааа — ра', groupOrder: 4 },
  { id: 'syl_ro', consonant: 'Р', vowel: 'О', syllable: 'РО', mergeCue: 'рррооо — ро', groupOrder: 4 },
  { id: 'syl_ry', consonant: 'Р', vowel: 'Ы', syllable: 'РЫ', mergeCue: 'рррыыы — ры', groupOrder: 4 },
  { id: 'syl_sa', consonant: 'С', vowel: 'А', syllable: 'СА', mergeCue: 'сссааа — са', groupOrder: 5 },
  { id: 'syl_ko', consonant: 'К', vowel: 'О', syllable: 'КО', mergeCue: 'кооо — ко', groupOrder: 5 },
  { id: 'syl_pa', consonant: 'П', vowel: 'А', syllable: 'ПА', mergeCue: 'пааа — па', groupOrder: 5 },
  { id: 'syl_po', consonant: 'П', vowel: 'О', syllable: 'ПО', mergeCue: 'пооо — по', groupOrder: 5 },
  { id: 'syl_va', consonant: 'В', vowel: 'А', syllable: 'ВА', mergeCue: 'вввааа — ва', groupOrder: 6 },
  { id: 'syl_ba', consonant: 'Б', vowel: 'А', syllable: 'БА', mergeCue: 'бааа — ба', groupOrder: 6 },
  { id: 'syl_da', consonant: 'Д', vowel: 'А', syllable: 'ДА', mergeCue: 'дааа — да', groupOrder: 6 },
  { id: 'syl_sha', consonant: 'Ш', vowel: 'А', syllable: 'ША', mergeCue: 'шшшааа — ша', groupOrder: 6 },
];

export const WORDS: WordUnit[] = [
  {
    id: 'w_mama',
    word: 'МАМА',
    syllables: ['МА', 'МА'],
    meaningHint: 'Самый близкий человек',
    illustrationKey: 'mom',
    distractorKeys: ['soap', 'moon'],
    requiredLetters: ['М', 'А'],
  },
  {
    id: 'w_mylo',
    word: 'МЫЛО',
    syllables: ['МЫ', 'ЛО'],
    meaningHint: 'Душистое, с пузырьками',
    illustrationKey: 'soap',
    imageSrc: '/src/assets/images/word_card_soap_1796011484120.jpg',
    distractorKeys: ['lemon', 'cat'],
    requiredLetters: ['М', 'Ы', 'Л', 'О'],
  },
  {
    id: 'w_luna',
    word: 'ЛУНА',
    syllables: ['ЛУ', 'НА'],
    meaningHint: 'Светит ночью в небе',
    illustrationKey: 'moon',
    imageSrc: '/src/assets/images/word_card_moon_1796011484423.jpg',
    distractorKeys: ['sun', 'soap'],
    requiredLetters: ['Л', 'У', 'Н', 'А'],
  },
  {
    id: 'w_limon',
    word: 'ЛИМОН',
    syllables: ['ЛИ', 'МОН'],
    meaningHint: 'Жёлтый и кислый',
    illustrationKey: 'lemon',
    imageSrc: '/src/assets/images/word_card_lemon_1796011484508.jpg',
    distractorKeys: ['moon', 'house'],
    requiredLetters: ['Л', 'И', 'М', 'О', 'Н'],
  },
  {
    id: 'w_rama',
    word: 'РАМА',
    syllables: ['РА', 'МА'],
    meaningHint: 'Деревянная рамка у окна',
    illustrationKey: 'frame',
    distractorKeys: ['ball', 'fox'],
    requiredLetters: ['Р', 'А', 'М'],
  },
  {
    id: 'w_moloko',
    word: 'МОЛОКО',
    syllables: ['МО', 'ЛО', 'КО'],
    meaningHint: 'Белое, полезное в кружке',
    illustrationKey: 'milk',
    distractorKeys: ['lemon', 'sun'],
    requiredLetters: ['М', 'О', 'Л', 'К'],
  },
  {
    id: 'w_dom',
    word: 'ДОМ',
    syllables: ['ДО', 'М'],
    meaningHint: 'Уютное место, где живёт семья',
    illustrationKey: 'house',
    imageSrc: '/src/assets/images/word_card_house_1796013521594.jpg',
    distractorKeys: ['moon', 'fish'],
    requiredLetters: ['Д', 'О', 'М'],
  },
  {
    id: 'w_kot',
    word: 'КОТ',
    syllables: ['КО', 'Т'],
    meaningHint: 'Пушистый друг, который мурлычет',
    illustrationKey: 'cat',
    imageSrc: '/src/assets/images/word_card_cat_1796013522018.jpg',
    distractorKeys: ['fox', 'house'],
    requiredLetters: ['К', 'О', 'Т'],
  },
  {
    id: 'w_ryba',
    word: 'РЫБА',
    syllables: ['РЫ', 'БА'],
    meaningHint: 'Живёт и плавает в воде',
    illustrationKey: 'fish',
    imageSrc: '/src/assets/images/word_card_fish_1796013521905.jpg',
    distractorKeys: ['cat', 'lemon'],
    requiredLetters: ['Р', 'Ы', 'Б', 'А'],
  },
  {
    id: 'w_lisa',
    word: 'ЛИСА',
    syllables: ['ЛИ', 'СА'],
    meaningHint: 'Рыжая хитрая гостья из леса',
    illustrationKey: 'fox',
    imageSrc: '/src/assets/images/word_card_fox_1796013520772.jpg',
    distractorKeys: ['cat', 'forest'],
    requiredLetters: ['Л', 'И', 'С', 'А'],
  },
  {
    id: 'w_nora',
    word: 'НОРА',
    syllables: ['НО', 'РА'],
    meaningHint: 'Уютный домик лисички в земле',
    illustrationKey: 'burrow',
    distractorKeys: ['forest', 'house'],
    requiredLetters: ['Н', 'О', 'Р', 'А'],
  },
  {
    id: 'w_kom',
    word: 'КОМ',
    syllables: ['КО', 'М'],
    meaningHint: 'Круглый снежный шарик зимой',
    illustrationKey: 'snowball',
    distractorKeys: ['ball', 'sun'],
    requiredLetters: ['К', 'О', 'М'],
  },
];

export const SENTENCES: SentenceUnit[] = [
  {
    id: 'sent_1',
    text: 'Мама мыла раму.',
    words: ['Мама', 'мыла', 'раму'],
    correctScene: 'frame',
    sceneCaption: 'Чистая рама и пузырьки',
    distractorScenes: [
      { key: 'moon', caption: 'Ночное небо и луна' },
      { key: 'lemon', caption: 'Жёлтый лимон на столе' },
    ],
  },
  {
    id: 'sent_2',
    text: 'У Лины на столе лимон.',
    words: ['У', 'Лины', 'на', 'столе', 'лимон'],
    correctScene: 'lemon',
    sceneCaption: 'Жёлтый лимон с листочками',
    distractorScenes: [
      { key: 'soap', caption: 'Мыло на деревянной подставке' },
      { key: 'cat', caption: 'Рыжий кот спит' },
    ],
  },
  {
    id: 'sent_3',
    text: 'Ночью светит луна.',
    words: ['Ночью', 'светит', 'луна'],
    correctScene: 'moon',
    sceneCaption: 'Золотая луна над холмами',
    distractorScenes: [
      { key: 'milk', caption: 'Тёплое молоко в кружке' },
      { key: 'house', caption: 'Уютный домик днём' },
    ],
  },
  {
    id: 'sent_4',
    text: 'Рыжий кот спит дома.',
    words: ['Рыжий', 'кот', 'спит', 'дома'],
    correctScene: 'cat',
    sceneCaption: 'Кот свернулся клубочком дома',
    distractorScenes: [
      { key: 'fish', caption: 'Рыбка в синей воде' },
      { key: 'fox', caption: 'Лисичка в зелёных листьях' },
    ],
  },
  {
    id: 'sent_5',
    text: 'Лиса сидит в лесу.',
    words: ['Лиса', 'сидит', 'в', 'лесу'],
    correctScene: 'fox',
    sceneCaption: 'Лиса среди лесных листьев',
    distractorScenes: [
      { key: 'house', caption: 'Домик с тёплым окошком' },
      { key: 'umbrella', caption: 'Яркий зонтик от дождя' },
    ],
  },
  {
    id: 'sent_6',
    text: 'Над домом яркое солнце.',
    words: ['Над', 'домом', 'яркое', 'солнце'],
    correctScene: 'sun',
    sceneCaption: 'Тёплое солнце над лугом',
    distractorScenes: [
      { key: 'moon', caption: 'Ночная луна над холмами' },
      { key: 'umbrella', caption: 'Яркий зонт под дождём' },
    ],
  },
  {
    id: 'sent_7',
    text: 'У мамы тёплое молоко.',
    words: ['У', 'мамы', 'тёплое', 'молоко'],
    correctScene: 'milk',
    sceneCaption: 'Кружка тёплого молока',
    distractorScenes: [
      { key: 'lemon', caption: 'Жёлтый лимон с листочком' },
      { key: 'soap', caption: 'Душистое мыло' },
    ],
  },
  {
    id: 'sent_8',
    text: 'В синей реке плывёт рыба.',
    words: ['В', 'синей', 'реке', 'плывёт', 'рыба'],
    correctScene: 'fish',
    sceneCaption: 'Рыбка в чистой воде',
    distractorScenes: [
      { key: 'fox', caption: 'Рыжая лисичка в лесу' },
      { key: 'cat', caption: 'Рыжий кот спит дома' },
    ],
  },
];

export const STORIES: StoryUnit[] = [
  {
    id: 'story_1',
    title: 'Кот и луна',
    sentences: [
      'Наступил тихий вечер.',
      'На небе взошла луна.',
      'Кот выпил молоко и лёг у окна.',
    ],
    comprehensionQuestion: 'Что сделал кот перед сном?',
    options: [
      { id: 'st1_a', text: 'Выпил молоко и лёг у окна', isCorrect: true },
      { id: 'st1_b', text: 'Пошёл искать лимон в лесу', isCorrect: false },
      { id: 'st1_c', text: 'Стал мыть раму мылом', isCorrect: false },
    ],
  },
  {
    id: 'story_2',
    title: 'Лимон для мамы',
    sentences: [
      'Утро началось солнечно.',
      'Рома принёс маме жёлтый лимон.',
      'Мама улыбнулась и налила чай.',
    ],
    comprehensionQuestion: 'Что Рома принёс маме?',
    options: [
      { id: 'st2_a', text: 'Мыло', isCorrect: false },
      { id: 'st2_b', text: 'Жёлтый лимон', isCorrect: true },
      { id: 'st2_c', text: 'Мяч', isCorrect: false },
    ],
  },
  {
    id: 'story_3',
    title: 'Умная лиса и зонт',
    sentences: [
      'В тихом лесу пошёл летний дождь.',
      'Лиса взяла яркий зонт и пошла домой.',
      'У тёплого домика её ждал пушистый кот.',
    ],
    comprehensionQuestion: 'Что взяла лиса в дождь?',
    options: [
      { id: 'st3_a', text: 'Яркий зонт', isCorrect: true },
      { id: 'st3_b', text: 'Кружку молока', isCorrect: false },
      { id: 'st3_c', text: 'Золотую рыбку', isCorrect: false },
    ],
  },
  {
    id: 'story_4',
    title: 'Солнечное утро',
    sentences: [
      'Утром за окном засияло солнце.',
      'Рыжий кот проснулся на мягком коврике.',
      'Мама налила ему тёплое молоко.',
    ],
    comprehensionQuestion: 'Кто проснулся солнечным утром?',
    options: [
      { id: 'st4_a', text: 'Рыжий кот', isCorrect: true },
      { id: 'st4_b', text: 'Хитрая лиса', isCorrect: false },
      { id: 'st4_c', text: 'Золотая рыбка', isCorrect: false },
    ],
  },
  {
    id: 'story_5',
    title: 'Лесная нора',
    sentences: [
      'Вечером в лесу стало тихо.',
      'Над деревьями взошла круглая луна.',
      'Рыжая лиса вернулась в уютную нору.',
    ],
    comprehensionQuestion: 'Куда вернулась лиса вечером?',
    options: [
      { id: 'st5_a', text: 'В уютную нору', isCorrect: true },
      { id: 'st5_b', text: 'К кружке молока', isCorrect: false },
      { id: 'st5_c', text: 'К чистой раме', isCorrect: false },
    ],
  },
];

export const OFFLINE_ACTIVITIES = [
  {
    id: 'off_1',
    title: 'Сыщик звуков по дороге в сад',
    age: '3–5 лет',
    description: 'Найдите вокруг 5 предметов, которые начинаются на звук «ммм» (машина, магазин, мост) — называйте только звук, не букву «эм».',
  },
  {
    id: 'off_2',
    title: 'Хлопаем слова в ладоши',
    age: '3–6 лет',
    description: 'Загадайте слово («мо-ло-ко», «лу-на») и прохлопайте его по слогам. Ребёнок угадывает количество хлопков.',
  },
  {
    id: 'off_3',
    title: 'Магнитная дорожка слияния',
    age: '4–6 лет',
    description: 'Поставьте согласную и гласную на расстоянии ладони. Пока пальчик ведёт согласную к гласной — тянем звук: «ммм...ааа»!',
  },
];
