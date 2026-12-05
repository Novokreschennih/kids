import { LearnerState } from './mastery';

export { LEVEL_COMPLETION_XP } from './mastery';

export type PetStage = 0 | 1 | 2 | 3 | 4;
export type PetAccessoryId = 'scarf' | 'glasses' | 'scholar-cap' | 'celebration-star';

export interface PetAccessory {
  id: PetAccessoryId;
  label: string;
}

export interface PetProgress {
  stage: PetStage;
  stageName: string;
  experience: number;
  currentThreshold: number;
  nextThreshold: number | null;
  progressPct: number;
  accessories: PetAccessory[];
  nextAccessory: PetAccessory | null;
}

const PET_STAGES = [
  { threshold: 0, name: 'Умка' },
  { threshold: 50, name: 'Умка в шарфе' },
  { threshold: 100, name: 'Умка в очках' },
  { threshold: 200, name: 'Умка-знаток' },
  { threshold: 300, name: 'Праздничный Умка' },
] as const;

const PET_ACCESSORIES: readonly PetAccessory[] = [
  { id: 'scarf', label: 'Тёплый шарф' },
  { id: 'glasses', label: 'Очки читателя' },
  { id: 'scholar-cap', label: 'Шапочка знатока' },
  { id: 'celebration-star', label: 'Праздничная звезда' },
];

export function getPetProgress(state: LearnerState): PetProgress {
  const experience = Number.isFinite(state.experience)
    ? Math.max(0, Math.floor(state.experience))
    : 0;
  const stage = PET_STAGES.reduce<PetStage>(
    (currentStage, item, index) => (experience >= item.threshold ? (index as PetStage) : currentStage),
    0,
  );
  const currentThreshold = PET_STAGES[stage].threshold;
  const nextThreshold = stage < PET_STAGES.length - 1 ? PET_STAGES[stage + 1].threshold : null;
  const progressPct = nextThreshold === null
    ? 100
    : Math.round(((experience - currentThreshold) / (nextThreshold - currentThreshold)) * 100);
  const nextAccessory = nextThreshold === null ? null : PET_ACCESSORIES[stage];

  return {
    stage,
    stageName: PET_STAGES[stage].name,
    experience,
    currentThreshold,
    nextThreshold,
    progressPct,
    accessories: PET_ACCESSORIES.slice(0, stage).map((accessory) => ({ ...accessory })),
    nextAccessory: nextAccessory ? { ...nextAccessory } : null,
  };
}

export function formatFireflies(count: number): string {
  const safe = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const mod100 = safe % 100;
  const mod10 = safe % 10;
  if (mod100 >= 11 && mod100 <= 14) {
    return `${safe} светлячков`;
  }
  if (mod10 === 1) {
    return `${safe} светлячок`;
  }
  if (mod10 >= 2 && mod10 <= 4) {
    return `${safe} светлячка`;
  }
  return `${safe} светлячков`;
}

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
