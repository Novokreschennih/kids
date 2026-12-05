import { useEffect, useMemo } from 'react';
import { buildLessonIntroText } from '../../engine/lessons';
import { speakRussian } from '../../utils/speech';

interface UseLessonIntroOptions {
  levelId: number;
  childName: string;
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
  childName,
  soundEnabled,
  autoPlay,
  completed = false,
}: UseLessonIntroOptions) {
  const introText = useMemo(
    () => buildLessonIntroText(levelId, childName),
    [levelId, childName]
  );

  useEffect(() => {
    if (!introText || !soundEnabled || !autoPlay || completed) return;
    const timer = window.setTimeout(() => {
      speakRussian(introText, soundEnabled, 0.9, 'child');
    }, 350);
    return () => window.clearTimeout(timer);
  }, [introText, soundEnabled, autoPlay, completed]);

  return {
    introText,
    replayIntro: () => speakRussian(introText, soundEnabled, 0.9, 'child'),
  };
}
