import type { IllustrationKey } from './curriculum';

export type WordBankTheme = 'nature' | 'animals' | 'home' | 'food' | 'transport' | 'things';

export interface WordBankEntry {
  word: string;
  label: string;
  emoji: string;
  illustrationKey?: IllustrationKey;
  theme: WordBankTheme;
}

/**
 * Тематический словарь для уроков Букваря и игровых заданий.
 * Каждое слово используется только после того, как ребёнок прошёл все его буквы.
 */
export const EXTRA_WORD_BANK: readonly WordBankEntry[] = [
  { word: 'лес', label: 'Лес', emoji: '🌲', illustrationKey: 'forest', theme: 'nature' },

  { word: 'утка', label: 'Утка', emoji: '🦆', illustrationKey: 'duck', theme: 'animals' },
  { word: 'коза', label: 'Коза', emoji: '🐐', illustrationKey: 'goat', theme: 'animals' },
  { word: 'курица', label: 'Курица', emoji: '🐔', illustrationKey: 'hen', theme: 'animals' },
  { word: 'петух', label: 'Петух', emoji: '🐓', illustrationKey: 'rooster', theme: 'animals' },
  { word: 'овца', label: 'Овца', emoji: '🐑', illustrationKey: 'sheep', theme: 'animals' },
  { word: 'щенок', label: 'Щенок', emoji: '🐶', illustrationKey: 'puppy', theme: 'animals' },
  { word: 'котёнок', label: 'Котёнок', emoji: '🐱', illustrationKey: 'kitten', theme: 'animals' },
  { word: 'лось', label: 'Лось', emoji: '🫎', illustrationKey: 'elk', theme: 'animals' },
  { word: 'белка', label: 'Белка', emoji: '🐿️', illustrationKey: 'squirrel', theme: 'animals' },
  { word: 'синица', label: 'Синица', emoji: '🐦', illustrationKey: 'tit', theme: 'animals' },

  { word: 'сосна', label: 'Сосна', emoji: '🌲', illustrationKey: 'pine', theme: 'nature' },
  { word: 'берёза', label: 'Берёза', emoji: '🌳', illustrationKey: 'birch', theme: 'nature' },
  { word: 'река', label: 'Река', emoji: '🏞️', illustrationKey: 'river', theme: 'nature' },
  { word: 'ручей', label: 'Ручей', emoji: '💧', illustrationKey: 'stream', theme: 'nature' },
  { word: 'море', label: 'Море', emoji: '🌊', illustrationKey: 'sea', theme: 'nature' },
  { word: 'гора', label: 'Гора', emoji: '⛰️', illustrationKey: 'mountain', theme: 'nature' },
  { word: 'поле', label: 'Поле', emoji: '🌾', illustrationKey: 'field', theme: 'nature' },
  { word: 'лист', label: 'Лист', emoji: '🍃', illustrationKey: 'leaf', theme: 'nature' },
  { word: 'снег', label: 'Снег', emoji: '❄️', illustrationKey: 'snow', theme: 'nature' },
  { word: 'радуга', label: 'Радуга', emoji: '🌈', illustrationKey: 'rainbow', theme: 'nature' },

  { word: 'стол', label: 'Стол', emoji: '🪑', illustrationKey: 'table', theme: 'home' },
  { word: 'стул', label: 'Стул', emoji: '🪑', illustrationKey: 'chair', theme: 'home' },
  { word: 'окно', label: 'Окно', emoji: '🪟', illustrationKey: 'window', theme: 'home' },
  { word: 'дверь', label: 'Дверь', emoji: '🚪', illustrationKey: 'door', theme: 'home' },
  { word: 'кровать', label: 'Кровать', emoji: '🛏️', illustrationKey: 'bed', theme: 'home' },
  { word: 'ложка', label: 'Ложка', emoji: '🥄', illustrationKey: 'spoon', theme: 'home' },
  { word: 'тарелка', label: 'Тарелка', emoji: '🍽️', illustrationKey: 'plate', theme: 'home' },
  { word: 'чашка', label: 'Чашка', emoji: '☕', illustrationKey: 'cup', theme: 'home' },
  { word: 'каша', label: 'Каша', emoji: '🥣', illustrationKey: 'porridge', theme: 'food' },
  { word: 'суп', label: 'Суп', emoji: '🍲', illustrationKey: 'soup', theme: 'food' },
  { word: 'огурец', label: 'Огурец', emoji: '🥒', illustrationKey: 'cucumber', theme: 'food' },
  { word: 'хлеб', label: 'Хлеб', emoji: '🍞', illustrationKey: 'bread', theme: 'food' },

  { word: 'поезд', label: 'Поезд', emoji: '🚂', illustrationKey: 'train', theme: 'transport' },
  { word: 'вагон', label: 'Вагон', emoji: '🚃', illustrationKey: 'carriage', theme: 'transport' },
  { word: 'машина', label: 'Машина', emoji: '🚗', illustrationKey: 'car', theme: 'transport' },
  { word: 'книга', label: 'Книга', emoji: '📕', illustrationKey: 'book', theme: 'things' },
  { word: 'рюкзак', label: 'Рюкзак', emoji: '🎒', illustrationKey: 'backpack', theme: 'things' },
  { word: 'шапка', label: 'Шапка', emoji: '🧢', illustrationKey: 'hat', theme: 'things' },
  { word: 'шарф', label: 'Шарф', emoji: '🧣', illustrationKey: 'scarf', theme: 'things' },
  { word: 'подушка', label: 'Подушка', emoji: '🛏️', illustrationKey: 'pillow', theme: 'things' },
];

const WORD_BANK_BY_WORD = new Map(
  EXTRA_WORD_BANK.map((entry) => [entry.word.toLowerCase(), entry])
);

export function getWordBankEntry(word: string): WordBankEntry | null {
  return WORD_BANK_BY_WORD.get(word.trim().toLowerCase()) ?? null;
}

export function getWordBankVisual(word: string): {
  label: string;
  emoji: string;
  iconKey?: IllustrationKey;
} | null {
  const entry = getWordBankEntry(word);
  if (!entry) return null;
  return {
    label: entry.label,
    emoji: entry.emoji,
    iconKey: entry.illustrationKey,
  };
}

export function isWordReadableWithLetters(
  word: string,
  unlockedLetters: readonly string[]
): boolean {
  const allowed = new Set(unlockedLetters.map((letter) => letter.toUpperCase()));
  for (const char of word.toUpperCase()) {
    if (char >= 'А' && char <= 'Я') {
      if (!allowed.has(char)) return false;
    } else if (char === 'Ё') {
      if (!allowed.has('Ё')) return false;
    }
  }
  return true;
}

/** Слова из тематического словаря, которые уже можно прочитать на этом уроке. */
export function listReadableWordBank(unlockedLetters: readonly string[]): WordBankEntry[] {
  return EXTRA_WORD_BANK.filter((entry) =>
    isWordReadableWithLetters(entry.word, unlockedLetters)
  );
}
