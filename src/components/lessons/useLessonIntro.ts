import { useEffect, useMemo } from 'react';
import { buildLessonIntroTemplate, buildLessonIntroText } from '../../engine/lessons';
import { speakSpeechSequence } from '../../utils/speech';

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

  const playIntro = () => {
    const name = childName.trim() || 'Малыш';
    const template = buildLessonIntroTemplate(levelId);
    speakSpeechSequence(
      [
        { text: name, kind: 'child', rate: 0.9 },
        { text: template, kind: 'sentence', rate: 0.9 },
      ],
      soundEnabled,
      buildLessonIntroText(levelId, name),
      0.9,
      'child'
    );
  };

  useEffect(() => {
    if (!introText || !soundEnabled || !autoPlay || completed) return;
    const timer = window.setTimeout(playIntro, 350);
    return () => window.clearTimeout(timer);
  }, [introText, soundEnabled, autoPlay, completed, levelId, childName]);

  return {
    introText,
    replayIntro: playIntro,
  };
}
