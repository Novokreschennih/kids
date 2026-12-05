import { IllustrationKey, PHONEMES, PhonemeUnit } from './curriculum';

export const PILOT_LETTER_IDS = ['ph_a', 'ph_o', 'ph_u', 'ph_y', 'ph_i'] as const;

export const PILOT_STAGE_TITLES = ['Знакомство', 'Домино', 'Сыщик'] as const;

export interface PilotWord {
  label: string;
  emoji: string;
  iconKey?: IllustrationKey;
}

export interface PilotLetterContent {
  words: PilotWord[];
  distractors: PilotWord[];
  peers: string[];
}

const CONTENT: Record<string, PilotLetterContent> = {
  ph_a: {
    words: [
      { label: 'Арбуз', emoji: '🍉' },
      { label: 'Мама', emoji: '👩', iconKey: 'mom' },
      { label: 'Рама', emoji: '🖼️', iconKey: 'frame' },
    ],
    distractors: [
      { label: 'Дом', emoji: '🏠', iconKey: 'house' },
      { label: 'Кот', emoji: '🐱', iconKey: 'cat' },
      { label: 'Зонт', emoji: '☂️', iconKey: 'umbrella' },
    ],
    peers: ['О', 'У', 'Ы', 'И', 'Л'],
  },
  ph_o: {
    words: [
      { label: 'Облако', emoji: '☁️' },
      { label: 'Дом', emoji: '🏠', iconKey: 'house' },
      { label: 'Кот', emoji: '🐱', iconKey: 'cat' },
    ],
    distractors: [
      { label: 'Сыр', emoji: '🧀' },
      { label: 'Мяч', emoji: '⚽', iconKey: 'ball' },
      { label: 'Лес', emoji: '🌲', iconKey: 'forest' },
    ],
    peers: ['А', 'У', 'Ю', 'Э', 'С'],
  },
  ph_u: {
    words: [
      { label: 'Улитка', emoji: '🐌' },
      { label: 'Луна', emoji: '🌙', iconKey: 'moon' },
      { label: 'Рука', emoji: '✋' },
    ],
    distractors: [
      { label: 'Дом', emoji: '🏠', iconKey: 'house' },
      { label: 'Кот', emoji: '🐱', iconKey: 'cat' },
      { label: 'Сыр', emoji: '🧀' },
    ],
    peers: ['Ч', 'И', 'Ы', 'О', 'А'],
  },
  ph_y: {
    words: [
      { label: 'Мыло', emoji: '🧼', iconKey: 'soap' },
      { label: 'Рыба', emoji: '🐟', iconKey: 'fish' },
      { label: 'Сыр', emoji: '🧀' },
    ],
    distractors: [
      { label: 'Дом', emoji: '🏠', iconKey: 'house' },
      { label: 'Кот', emoji: '🐱', iconKey: 'cat' },
      { label: 'Лес', emoji: '🌲', iconKey: 'forest' },
    ],
    peers: ['И', 'Ь', 'В', 'М', 'Н'],
  },
  ph_i: {
    words: [
      { label: 'Игла', emoji: '🪡' },
      { label: 'Лиса', emoji: '🦊', iconKey: 'fox' },
      { label: 'Лимон', emoji: '🍋', iconKey: 'lemon' },
    ],
    distractors: [
      { label: 'Дом', emoji: '🏠', iconKey: 'house' },
      { label: 'Кот', emoji: '🐱', iconKey: 'cat' },
      { label: 'Сыр', emoji: '🧀' },
    ],
    peers: ['Й', 'Ы', 'Н', 'П', 'Ш'],
  },
};

export function pilotLetter(letterId: string): PhonemeUnit | null {
  return PHONEMES.find((unit) => unit.id === letterId) ?? null;
}

export function pilotContent(letterId: string): PilotLetterContent | null {
  return CONTENT[letterId] ?? null;
}

export function pilotGreetingText(childName: string): string {
  const name = childName.trim();
  return name
    ? `Привет, ${name}! Давай поиграем со звуками!`
    : 'Привет! Давай поиграем со звуками!';
}

export function pilotTransitionText(letter: PhonemeUnit, letterIndex: number): string {
  return letterIndex === 0
    ? `Начинаем с буквы ${letter.letter}.`
    : `Молодец! Теперь буква ${letter.letter}.`;
}

export function pilotTaskText(letter: PhonemeUnit, stage: 1 | 2 | 3): string {
  if (stage === 1) return `Обведи букву ${letter.letter} и найди такую же.`;
  if (stage === 2) return `Найди слово, где живёт звук ${letter.soundCue}.`;
  return `Найди все буквы ${letter.letter}. Их две.`;
}

function rotate<T>(items: T[], shift: number): T[] {
  if (items.length === 0) return [];
  const safeShift = ((shift % items.length) + items.length) % items.length;
  return [...items.slice(safeShift), ...items.slice(0, safeShift)];
}

/** Three big letter tiles: the target + two visually similar peers. */
export function buildLetterQuizChoices(letterId: string, trial: number): string[] {
  const content = pilotContent(letterId);
  const unit = pilotLetter(letterId);
  if (!content || !unit) return [];
  const peers = rotate(content.peers, trial).slice(0, 2);
  return rotate([unit.letter, ...peers], trial + 1);
}

/** Three word cards for the domino stage: one word with the target sound + two distractors. */
export function buildDominoChoices(
  letterId: string,
  trial: number
): Array<{ word: PilotWord; isCorrect: boolean }> {
  const content = pilotContent(letterId);
  if (!content) return [];
  const correct = content.words[trial % content.words.length];
  const distractors = rotate(content.distractors, trial).slice(0, 2);
  return rotate(
    [
      { word: correct, isCorrect: true },
      ...distractors.map((word) => ({ word, isCorrect: false })),
    ],
    trial + 1
  );
}

/** Six letter tiles: two targets + four visually similar distractors. */
export function buildDetectiveTiles(
  letterId: string,
  trial: number
): Array<{ id: string; letter: string; isTarget: boolean }> {
  const content = pilotContent(letterId);
  const unit = pilotLetter(letterId);
  if (!content || !unit) return [];
  const peers = rotate(content.peers, trial).slice(0, 4);
  const raw = [
    { letter: unit.letter, isTarget: true },
    { letter: peers[0], isTarget: false },
    { letter: peers[1], isTarget: false },
    { letter: unit.letter, isTarget: true },
    { letter: peers[2], isTarget: false },
    { letter: peers[3], isTarget: false },
  ];
  return rotate(raw, trial + 2).map((item, index) => ({
    id: `${letterId}_tile_${trial}_${index}`,
    letter: item.letter,
    isTarget: item.isTarget,
  }));
}
