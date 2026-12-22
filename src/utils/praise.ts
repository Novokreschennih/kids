/**
 * Общий пул коротких похвал для детских заданий.
 * Фразы заранее озвучены локальными клипами; очередь чередует их без повторов подряд.
 */
export const PRAISE_PHRASES = [
  'Молодец!',
  'Здорово!',
  'Как здорово!',
  'Верно!',
  'Точно!',
  'Отлично!',
  'Супер!',
  'Ура!',
  'Как хорошо!',
  'Правильно!',
  'Чудесно!',
  'Классно!',
] as const;

let praiseCursor = 0;

export function nextPraisePhrase(): string {
  const phrase = PRAISE_PHRASES[praiseCursor % PRAISE_PHRASES.length];
  praiseCursor = (praiseCursor + 1) % PRAISE_PHRASES.length;
  return phrase;
}

export function resetPraiseRotationForTests(): void {
  praiseCursor = 0;
}
