import { LearnerState } from './mastery';

export interface CompanionChapter {
  id: string;
  chapterNumber: number;
  title: string;
  storyLine: string;
  requiredWords: number;
  unlocked: boolean;
}

export function getCompanionChapters(state: LearnerState): CompanionChapter[] {
  const wordsCount = state.unlockedWords.length;
  const chapters = [
    {
      id: 'ch_1',
      chapterNumber: 1,
      title: 'Знакомство с совёнком Умкой',
      storyLine: 'Умка открыл первую страницу букваря и прислушивается к звукам леса.',
      requiredWords: 0,
    },
    {
      id: 'ch_2',
      chapterNumber: 2,
      title: 'Первые прочитанные слова',
      storyLine: 'Умка радуется: ты уже сам прочитал первое слово и понял его смысл!',
      requiredWords: 1,
    },
    {
      id: 'ch_3',
      chapterNumber: 3,
      title: 'Коллекция душистых открытий',
      storyLine: 'В альбоме уже три слова — Умка рисует к ним картинки вместе с тобой.',
      requiredWords: 3,
    },
    {
      id: 'ch_4',
      chapterNumber: 4,
      title: 'Читатель коротких историй',
      storyLine: 'Теперь вы с Умкой складываете слова в целые предложения и читаете сказки.',
      requiredWords: 5,
    },
    {
      id: 'ch_5',
      chapterNumber: 5,
      title: 'Большой альбом открытий',
      storyLine: 'Все слова уровня прочитаны со смыслом — Умка гордится твоим упорством!',
      requiredWords: 10,
    },
  ];

  return chapters.map((ch) => ({
    ...ch,
    unlocked: wordsCount >= ch.requiredWords,
  }));
}

export function getCurrentCompanionStatus(state: LearnerState): {
  activeChapter: CompanionChapter;
  nextMilestoneWords: number | null;
  shouldSuggestBreak: boolean;
} {
  const chapters = getCompanionChapters(state);
  const unlocked = chapters.filter((c) => c.unlocked);
  const activeChapter = unlocked[unlocked.length - 1] ?? chapters[0];
  const nextLocked = chapters.find((c) => !c.unlocked);

  return {
    activeChapter,
    nextMilestoneWords: nextLocked ? nextLocked.requiredWords : null,
    shouldSuggestBreak: state.minutesPracticedToday >= state.settings.dailyLimitMinutes,
  };
}
