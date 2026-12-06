import { useEffect, useMemo } from 'react';
import { buildLessonIntroTemplate, buildLessonIntroText } from '../../engine/lessons';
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
  const introText = useMemo(() => buildLessonIntroText(levelId), [levelId]);
  const introTemplate = useMemo(() => buildLessonIntroTemplate(levelId), [levelId]);

  const playIntro = () => {
    speakRussian(introTemplate, soundEnabled, 0.9, 'sentence');
  };

  useEffect(() => {
    if (!introText || !soundEnabled || !autoPlay || completed) return;
    const timer = window.setTimeout(playIntro, 350);
    return () => window.clearTimeout(timer);
  }, [introText, soundEnabled, autoPlay, completed, introTemplate]);

  return {
    introText,
    replayIntro: playIntro,
  };
}
