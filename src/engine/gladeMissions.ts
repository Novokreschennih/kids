import { getChapterForLevel, isChapterFinalLevel } from './adventure';
import { getPrimerLesson } from './primerCourse';

export interface GladeMissionContent {
  levelNumber: number;
  /** Зачем идём на эту поляну. */
  mission: string;
  /** Что ждёт ребёнка в конце. */
  reward: string;
  /** Короткое продолжение сказки главы. */
  storyBeat: string;
  /** Текст для автоматической озвучки вступления к поляне. */
  spokenText: string;
}

const CHAPTER_STORY_BEATS: Record<number, string> = {
  1: 'В утреннем лесу погасли фонарики, и Тиша с Умкой отправляются за первым талисманом — Фонариком первых звуков.',
  2: 'Весенний ручей размыл тропу к книжной поляне, и друзьям нужны крепкие мосты-слова.',
  3: 'Озорной ветер рассыпал страницы лесной сказки — помоги собрать их в волшебный Свиток слов.',
  4: 'Лесные друзья готовят большой пикник и очень ждут помощи с Корзинкой дружбы.',
  5: 'На высоком холме дремлет звёздный маяк — он просыпается от редких букв и добрых историй.',
  6: 'Последние знаки и Большая Книга Сказок уже совсем близко — впереди большой финал!',
};

function lowerFirst(text: string): string {
  if (!text) return text;
  return text.charAt(0).toLowerCase() + text.slice(1);
}

function upperFirst(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function getGladeMission(levelNumber: number): GladeMissionContent {
  const lesson = getPrimerLesson(levelNumber);
  const chapter = getChapterForLevel(levelNumber);
  const storyBeat = CHAPTER_STORY_BEATS[chapter.id] ?? chapter.storyParagraph;
  const words = (lesson?.words ?? []).filter((word) => word.trim().length > 0).slice(0, 3);
  const wordsText = words.length > 0 ? words.join(', ') : '';
  const chapterReward = `${chapter.storyRewardEmoji} «${chapter.storyRewardTitle}»`;
  const chapterRewardPlain = `«${chapter.storyRewardTitle}»`;
  const finalLevel = isChapterFinalLevel(levelNumber);

  let mission: string;
  if (levelNumber === 1) {
    mission = 'Научимся слушать первые звуки, подбирать рифмы и делить слова на слоги.';
  } else if (lesson?.targetLetter) {
    mission = wordsText
      ? `Познакомимся с буквой ${lesson.targetLetter}, её звуком и прочитаем слова: ${wordsText}.`
      : `Познакомимся с буквой ${lesson.targetLetter}, споём её звук и найдём букву среди других.`;
  } else {
    mission = lesson?.goal
      ? `Повторим изученное: ${lowerFirst(lesson.goal)}.`
      : 'Повторим знакомые буквы и прочитаем новые слова.';
  }

  const reward = finalLevel
    ? `звёзды, жёлуди и главная награда главы — ${chapterReward}!`
    : `звёзды, жёлуди и новые слова, а впереди — ${chapterReward}.`;
  const spokenReward = finalLevel
    ? `звёзды, жёлуди и главная награда главы — ${chapterRewardPlain}!`
    : `звёзды, жёлуди и новые слова, а впереди — ${chapterRewardPlain}.`;

  const spokenText = `Зачем идём на эту поляну? ${mission} В конце тебя ждут ${spokenReward}`;

  return {
    levelNumber,
    mission,
    reward: upperFirst(reward),
    storyBeat,
    spokenText,
  };
}
