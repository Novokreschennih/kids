import type { IllustrationKey } from './curriculum';
import type {
  AdventureGate,
  AdventureGateRound,
  AdventureLevelSpec,
  AdventureOption,
  AdventureOptionGate,
} from './adventure';

interface WordVisual {
  label: string;
  emoji?: string;
  iconKey?: IllustrationKey;
}

/**
 * Картинки и подписи слов для серийных раундов «Тропы Умки».
 * У новых слов есть эмодзи-фолбэк, а для части — акварельные иллюстрации.
 */
const WORD_VISUALS: Record<string, WordVisual> = {
  аист: { label: 'Аист', emoji: '🕊️', iconKey: 'aist' },
  ананас: { label: 'Ананас', emoji: '🍍' },
  арбуз: { label: 'Арбуз', emoji: '🍉' },
  чай: { label: 'Чай', emoji: '🍵' },
  чайник: { label: 'Чайник', emoji: '🫖', iconKey: 'kettle' },
  чашка: { label: 'Чашка', emoji: '☕' },
  цветок: { label: 'Цветок', emoji: '🌸' },
  дача: { label: 'Дача', emoji: '🏡' },
  деда: { label: 'Деда', emoji: '👴' },
  дом: { label: 'Дом', emoji: '🏠', iconKey: 'house' },
  дуб: { label: 'Дуб', emoji: '🌳', iconKey: 'oak' },
  ёжик: { label: 'Ёжик', emoji: '🦔' },
  ёрш: { label: 'Ёрш', emoji: '🐟', iconKey: 'ruff' },
  ёлка: { label: 'Ёлка', emoji: '🎄' },
  филин: { label: 'Филин', emoji: '🦉', iconKey: 'eagle_owl' },
  флаг: { label: 'Флаг', emoji: '🚩' },
  фонарик: { label: 'Фонарик', emoji: '🔦' },
  глобус: { label: 'Глобус', emoji: '🌍', iconKey: 'globe' },
  груша: { label: 'Груша', emoji: '🍐' },
  жаба: { label: 'Жаба', emoji: '🐸' },
  заяц: { label: 'Заяц', emoji: '🐰' },
  зуб: { label: 'Зуб', emoji: '🦷' },
  игла: { label: 'Игла', emoji: '🪡' },
  изба: { label: 'Изба', emoji: '🏠', iconKey: 'izba' },
  ива: { label: 'Ива', emoji: '🌿', iconKey: 'willow' },
  йод: { label: 'Йод', emoji: '🧪', iconKey: 'iodine' },
  йогурт: { label: 'Йогурт', emoji: '🥛' },
  кит: { label: 'Кит', emoji: '🐋' },
  ком: { label: 'Ком', emoji: '❄️', iconKey: 'snowball' },
  кот: { label: 'Кот', emoji: '🐱', iconKey: 'cat' },
  курица: { label: 'Курица', emoji: '🐔' },
  лес: { label: 'Лес', emoji: '🌲' },
  лиса: { label: 'Лиса', emoji: '🦊', iconKey: 'fox' },
  лимон: { label: 'Лимон', emoji: '🍋', iconKey: 'lemon' },
  луна: { label: 'Луна', emoji: '🌙', iconKey: 'moon' },
  мама: { label: 'Мама', emoji: '👩', iconKey: 'mom' },
  мяч: { label: 'Мяч', emoji: '⚽' },
  молоко: { label: 'Молоко', emoji: '🥛', iconKey: 'milk' },
  мыло: { label: 'Мыло', emoji: '🧼', iconKey: 'soap' },
  нос: { label: 'Нос', emoji: '👃' },
  облако: { label: 'Облако', emoji: '☁️' },
  папа: { label: 'Папа', emoji: '👨', iconKey: 'dad' },
  пирог: { label: 'Пирог', emoji: '🥧' },
  поезд: { label: 'Поезд', emoji: '🚂' },
  рама: { label: 'Рама', emoji: '🖼️', iconKey: 'frame' },
  роза: { label: 'Роза', emoji: '🌹' },
  рыба: { label: 'Рыба', emoji: '🐟', iconKey: 'fish' },
  сок: { label: 'Сок', emoji: '🧃' },
  солнце: { label: 'Солнце', emoji: '☀️', iconKey: 'sun' },
  сын: { label: 'Сын', emoji: '👦' },
  ухо: { label: 'Ухо', emoji: '👂' },
  утка: { label: 'Утка', emoji: '🦆' },
  улитка: { label: 'Улитка', emoji: '🐌' },
  хлеб: { label: 'Хлеб', emoji: '🍞' },
  холм: { label: 'Холм', emoji: '⛰️', iconKey: 'hill' },
  хомяк: { label: 'Хомяк', emoji: '🐹' },
  цирк: { label: 'Цирк', emoji: '🎪' },
  щётка: { label: 'Щётка', emoji: '🪥', iconKey: 'brush' },
  щука: { label: 'Щука', emoji: '🐟' },
  эскимо: { label: 'Эскимо', emoji: '🍦' },
  этаж: { label: 'Этаж', emoji: '🏢' },
  эхо: { label: 'Эхо', emoji: '🏔️' },
  юбка: { label: 'Юбка', emoji: '👗', iconKey: 'skirt' },
  юнга: { label: 'Юнга', emoji: '🧑‍✈️' },
  юла: { label: 'Юла', emoji: '🪀' },
  яблоко: { label: 'Яблоко', emoji: '🍎' },
  ягода: { label: 'Ягода', emoji: '🍓' },
  яхта: { label: 'Яхта', emoji: '⛵' },
  ящик: { label: 'Ящик', emoji: '📦' },
};

export interface PictureSoundRound {
  correct: string;
  distractors: [string, string];
}

/** Дополнительные раунды для заданий «какое слово начинается / где звук». */
const PICTURE_SOUND_SERIES: Record<string, readonly PictureSoundRound[]> = {
  А: [
    { correct: 'аист', distractors: ['кот', 'дом'] },
    { correct: 'ананас', distractors: ['луна', 'лиса'] },
  ],
  М: [
    { correct: 'мыло', distractors: ['кот', 'дом'] },
    { correct: 'молоко', distractors: ['луна', 'рыба'] },
  ],
  П: [
    { correct: 'пирог', distractors: ['кот', 'дом'] },
    { correct: 'поезд', distractors: ['луна', 'лиса'] },
  ],
  Б: [
    { correct: 'рыба', distractors: ['кот', 'дом'] },
    { correct: 'арбуз', distractors: ['луна', 'лиса'] },
  ],
  Д: [
    { correct: 'дача', distractors: ['кот', 'луна'] },
    { correct: 'дуб', distractors: ['рыба', 'лиса'] },
  ],
  Е: [
    { correct: 'лес', distractors: ['кот', 'дом'] },
    { correct: 'хлеб', distractors: ['луна', 'мыло'] },
  ],
  О: [
    { correct: 'кот', distractors: ['луна', 'рыба'] },
    { correct: 'молоко', distractors: ['лиса', 'луна'] },
  ],
  У: [
    { correct: 'утка', distractors: ['кот', 'дом'] },
    { correct: 'ухо', distractors: ['рыба', 'лиса'] },
  ],
  И: [
    { correct: 'ива', distractors: ['кот', 'дом'] },
    { correct: 'изба', distractors: ['луна', 'рыба'] },
  ],
  Н: [
    { correct: 'нос', distractors: ['кот', 'дом'] },
    { correct: 'сын', distractors: ['мыло', 'рыба'] },
  ],
  К: [
    { correct: 'ком', distractors: ['луна', 'рыба'] },
    { correct: 'кит', distractors: ['дом', 'лиса'] },
  ],
  С: [
    { correct: 'сок', distractors: ['кот', 'луна'] },
    { correct: 'сын', distractors: ['рыба', 'дом'] },
  ],
  Ы: [
    { correct: 'сын', distractors: ['кот', 'дом'] },
    { correct: 'рыба', distractors: ['луна', 'лиса'] },
  ],
  Л: [
    { correct: 'лиса', distractors: ['кот', 'дом'] },
    { correct: 'лимон', distractors: ['рыба', 'мыло'] },
  ],
  Р: [
    { correct: 'рама', distractors: ['кот', 'дом'] },
    { correct: 'роза', distractors: ['луна', 'лиса'] },
  ],
  Я: [
    { correct: 'ягода', distractors: ['кот', 'дом'] },
    { correct: 'яхта', distractors: ['луна', 'рыба'] },
  ],
  Э: [
    { correct: 'эскимо', distractors: ['кот', 'дом'] },
    { correct: 'этаж', distractors: ['луна', 'лиса'] },
  ],
  Г: [
    { correct: 'груша', distractors: ['кот', 'дом'] },
    { correct: 'глобус', distractors: ['луна', 'рыба'] },
  ],
  З: [
    { correct: 'заяц', distractors: ['кот', 'дом'] },
    { correct: 'зуб', distractors: ['луна', 'рыба'] },
  ],
  Ж: [
    { correct: 'жаба', distractors: ['кот', 'дом'] },
    { correct: 'ёжик', distractors: ['луна', 'лиса'] },
  ],
  Ф: [
    { correct: 'фонарик', distractors: ['кот', 'дом'] },
    { correct: 'филин', distractors: ['луна', 'рыба'] },
  ],
  Х: [
    { correct: 'хомяк', distractors: ['кот', 'дом'] },
    { correct: 'холм', distractors: ['луна', 'рыба'] },
  ],
  Ё: [
    { correct: 'ёжик', distractors: ['кот', 'дом'] },
    { correct: 'ёрш', distractors: ['луна', 'лиса'] },
  ],
  Й: [
    { correct: 'йод', distractors: ['кот', 'дом'] },
    { correct: 'чай', distractors: ['луна', 'рыба'] },
  ],
  Ч: [
    { correct: 'мяч', distractors: ['кот', 'дом'] },
    { correct: 'чайник', distractors: ['луна', 'рыба'] },
  ],
  Щ: [
    { correct: 'щётка', distractors: ['кот', 'дом'] },
    { correct: 'ящик', distractors: ['луна', 'лиса'] },
  ],
  Ц: [
    { correct: 'цветок', distractors: ['кот', 'дом'] },
    { correct: 'курица', distractors: ['луна', 'рыба'] },
  ],
  Ю: [
    { correct: 'юбка', distractors: ['кот', 'дом'] },
    { correct: 'юнга', distractors: ['луна', 'рыба'] },
  ],
};

/** Буквы, у которых звуковое задание — выбор буквы среди похожих (текстовые кнопки). */
const LETTER_SOUND_SERIES: Record<string, readonly [string, string][]> = {
  Т: [
    ['Д', 'Г'],
    ['Ц', 'Ч'],
  ],
  В: [
    ['Ф', 'П'],
    ['Б', 'М'],
  ],
  Ш: [
    ['Ж', 'Щ'],
    ['С', 'Т'],
  ],
};

/** Второй раунд узнавания буквы: две буквы-обманки для каждого урока. */
const LETTER_RECOGNITION_SERIES: Record<string, readonly [string, string]> = {
  А: ['Л', 'Я'],
  М: ['Н', 'Т'],
  П: ['Б', 'Н'],
  Б: ['Д', 'В'],
  Д: ['Л', 'А'],
  Е: ['Э', 'О'],
  О: ['А', 'Ю'],
  У: ['И', 'Ы'],
  И: ['Й', 'Ы'],
  Т: ['Г', 'Н'],
  Н: ['И', 'М'],
  К: ['Ж', 'Х'],
  С: ['Е', 'О'],
  В: ['Р', 'Ф'],
  Ы: ['Ь', 'И'],
  Л: ['Д', 'М'],
  Р: ['В', 'Ф'],
  Я: ['А', 'Р'],
  Э: ['Е', 'З'],
  Г: ['П', 'Т'],
  З: ['Ж', 'В'],
  Ш: ['Щ', 'Ц'],
  Ж: ['Ш', 'Х'],
  Ф: ['Б', 'Р'],
  Х: ['Ж', 'К'],
  Ё: ['Е', 'Ю'],
  Й: ['И', 'Ц'],
  Ч: ['Н', 'Щ'],
  Щ: ['Ш', 'Ж'],
  Ц: ['Ч', 'Ш'],
  Ю: ['Я', 'Ё'],
  Ь: ['Ъ', 'Ы'],
  Ъ: ['Ь', 'Б'],
};

function placeCorrectInTriple(
  levelNumber: number,
  roundIndex: number,
  correct: AdventureOption,
  firstWrong: AdventureOption,
  secondWrong: AdventureOption
): AdventureOption[] {
  const slot = (levelNumber + roundIndex * 2) % 3;
  const wrongs = [firstWrong, secondWrong];
  const result: AdventureOption[] = [];
  let wrongIdx = 0;
  for (let i = 0; i < 3; i++) {
    if (i === slot) result.push(correct);
    else result.push(wrongs[wrongIdx++]);
  }
  return result;
}

function makeWordOption(
  id: string,
  word: string,
  correct: boolean
): AdventureOption {
  const visual = WORD_VISUALS[word];
  if (!visual) throw new Error(`Missing word visual for series word: ${word}`);
  return {
    id,
    label: visual.label,
    emoji: visual.emoji,
    iconKey: visual.iconKey,
    audioText: word,
    correct,
  };
}

function makeLetterOption(
  id: string,
  letter: string,
  correct: boolean
): AdventureOption {
  return {
    id,
    label: letter,
    audioText: letter.toLowerCase(),
    correct,
  };
}

function buildPictureSoundRounds(
  levelNumber: number,
  gateId: string,
  targetLetter: string
): AdventureGateRound[] {
  const rounds = PICTURE_SOUND_SERIES[targetLetter];
  if (!rounds) return [];
  return rounds.map((round, index) => {
    const roundNumber = index + 2;
    const correct = makeWordOption(
      `${levelNumber}_${gateId}_r${roundNumber}_correct`,
      round.correct,
      true
    );
    const wrong1 = makeWordOption(
      `${levelNumber}_${gateId}_r${roundNumber}_w1`,
      round.distractors[0],
      false
    );
    const wrong2 = makeWordOption(
      `${levelNumber}_${gateId}_r${roundNumber}_w2`,
      round.distractors[1],
      false
    );
    return {
      options: placeCorrectInTriple(
        levelNumber,
        roundNumber,
        correct,
        wrong1,
        wrong2
      ),
    };
  });
}

function buildLetterSoundRounds(
  levelNumber: number,
  gateId: string,
  targetLetter: string
): AdventureGateRound[] {
  const distractors = LETTER_SOUND_SERIES[targetLetter];
  if (!distractors) return [];
  return distractors.map((pair, index) => {
    const roundNumber = index + 2;
    const correct = makeLetterOption(
      `${levelNumber}_${gateId}_r${roundNumber}_correct`,
      targetLetter,
      true
    );
    const wrong1 = makeLetterOption(
      `${levelNumber}_${gateId}_r${roundNumber}_w1`,
      pair[0],
      false
    );
    const wrong2 = makeLetterOption(
      `${levelNumber}_${gateId}_r${roundNumber}_w2`,
      pair[1],
      false
    );
    return {
      options: placeCorrectInTriple(
        levelNumber,
        roundNumber,
        correct,
        wrong1,
        wrong2
      ),
    };
  });
}

function buildLetterRecognitionRound(
  levelNumber: number,
  gateId: string,
  targetLetter: string
): AdventureGateRound[] {
  const distractors = LETTER_RECOGNITION_SERIES[targetLetter];
  if (!distractors) return [];
  const roundNumber = 2;
  const correct = makeLetterOption(
    `${levelNumber}_${gateId}_r${roundNumber}_correct`,
    targetLetter,
    true
  );
  const wrong1 = makeLetterOption(
    `${levelNumber}_${gateId}_r${roundNumber}_w1`,
    distractors[0],
    false
  );
  const wrong2 = makeLetterOption(
    `${levelNumber}_${gateId}_r${roundNumber}_w2`,
    distractors[1],
    false
  );
  return [
    {
      options: placeCorrectInTriple(
        levelNumber,
        roundNumber,
        correct,
        wrong1,
        wrong2
      ),
    },
  ];
}

function attachSeriesToGate(
  levelNumber: number,
  targetLetter: string,
  gate: AdventureGate
): AdventureGate {
  if (gate.kind === 'merge') return gate;
  if (gate.id === 'gate_sound' && gate.topic === 'sound') {
    const rounds =
      gate.optionStyle === 'picture'
        ? buildPictureSoundRounds(levelNumber, gate.id, targetLetter)
        : buildLetterSoundRounds(levelNumber, gate.id, targetLetter);
    if (rounds.length === 0) return gate;
    return { ...gate, extraRounds: rounds };
  }
  if (gate.topic === 'letter') {
    const rounds = buildLetterRecognitionRound(levelNumber, gate.id, targetLetter);
    if (rounds.length === 0) return gate;
    return { ...gate, extraRounds: rounds };
  }
  return gate;
}

/** Добавляет серийные раунды в звуковые ворота и ворота узнавания буквы. */
export function attachAdventureSeries(level: AdventureLevelSpec): AdventureLevelSpec {
  if (!level.letter) return level;
  const gates = level.gates.map((gate) =>
    attachSeriesToGate(level.levelNumber, level.letter!, gate)
  );
  return { ...level, gates };
}

export function listAdventureSeriesWords(): string[] {
  const words = new Set<string>();
  Object.values(PICTURE_SOUND_SERIES).forEach((rounds) => {
    rounds.forEach((round) => {
      words.add(round.correct);
      round.distractors.forEach((word) => words.add(word));
    });
  });
  return [...words].sort();
}

export function getPictureSoundSeries(letter: string): readonly PictureSoundRound[] {
  return PICTURE_SOUND_SERIES[letter.toUpperCase()] ?? [];
}

export function getLetterSoundSeries(letter: string): readonly [string, string][] {
  return LETTER_SOUND_SERIES[letter.toUpperCase()] ?? [];
}

export function getLetterRecognitionSeries(letter: string): readonly [string, string] | null {
  return LETTER_RECOGNITION_SERIES[letter.toUpperCase()] ?? null;
}

export function getSeriesWordVisual(word: string): WordVisual | null {
  return WORD_VISUALS[word] ?? null;
}

/** Проверка, что серия реально добавлена к воротам (для тестов). */
export function hasAdventureSeries(gate: AdventureGate): gate is AdventureOptionGate {
  return gate.kind !== 'merge' && Boolean(gate.extraRounds && gate.extraRounds.length > 0);
}
