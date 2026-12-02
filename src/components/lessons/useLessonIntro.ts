import { useEffect, useMemo } from 'react';
import { LEVELS } from '../../engine/curriculum';
import { speakRussian } from '../../utils/speech';

interface UseLessonIntroOptions {
  levelId: number;
  soundEnabled: boolean;
  autoPlay: boolean;
  completed?: boolean;
}

/**
 * Plays a short, pre-generated level introduction on entry.
 * It deliberately never speaks the target letter, syllable or word.
 */
export function useLessonIntro({
  levelId,
  soundEnabled,
  autoPlay,
  completed = false,
}: UseLessonIntroOptions) {
  const introText = useMemo(() => {
    const level = LEVELS.find((item) => item.id === levelId);
    if (!level) return '';
    return `Уровень ${level.id}. ${level.title}. ${level.goal}`;
  }, [levelId]);

  useEffect(() => {
    if (!introText || !soundEnabled || !autoPlay || completed) return;
    const timer = window.setTimeout(() => {
      speakRussian(introText, soundEnabled, 0.9, 'sentence');
    }, 350);
    return () => window.clearTimeout(timer);
  }, [introText, soundEnabled, autoPlay, completed]);

  return {
    introText,
    replayIntro: () => speakRussian(introText, soundEnabled, 0.9, 'sentence'),
  };
}
