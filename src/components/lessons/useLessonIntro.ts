import { useEffect, useMemo } from 'react';
import { LEVELS } from '../../engine/curriculum';
import { LEVEL_LESSONS, LessonNumber } from '../../engine/lessons';
import { speakRussian } from '../../utils/speech';

interface UseLessonIntroOptions {
  levelId: number;
  activeLesson: LessonNumber;
  soundEnabled: boolean;
  autoPlay: boolean;
  completed?: boolean;
}

export function useLessonIntro({
  levelId,
  activeLesson,
  soundEnabled,
  autoPlay,
  completed = false,
}: UseLessonIntroOptions) {
  const introText = useMemo(() => {
    const level = LEVELS.find((item) => item.id === levelId);
    const lessons = LEVEL_LESSONS[levelId] ?? [];
    const lesson = lessons.find((item) => item.lessonNumber === activeLesson);
    return [
      `Уровень ${levelId}.`,
      level?.title ? `${level.title}.` : '',
      lesson?.title ? `${lesson.title}.` : '',
    ]
      .filter(Boolean)
      .join(' ');
  }, [levelId, activeLesson]);

  useEffect(() => {
    if (!soundEnabled || !autoPlay || completed) return;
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
