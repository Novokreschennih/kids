import React from 'react';
import { ArrowLeft, Check, Volume2 } from 'lucide-react';
import umkaPortraitImg from '../assets/images/companion_owl_umka_1796011483290.jpg';
import { LEVEL_LESSONS, LessonNumber } from '../engine/lessons';
import { PILOT_LETTER_IDS, PILOT_STAGE_TITLES, pilotLetter } from '../engine/letterPilot';
import { LearnerState } from '../engine/mastery';
import { FOREST_THEME } from '../theme/defaultTheme';
import { useTheme } from '../theme/ThemeContext';
import type { ThemeScene } from '../theme/types';
import { LessonArtId, StorybookStationArt } from './StorybookStationArt';
import { useLessonIntro } from './lessons/useLessonIntro';

interface LessonPickerViewProps {
  levelId: number;
  state: LearnerState;
  activeLesson: LessonNumber;
  completedLessons: LessonNumber[];
  onSelectLesson: (lesson: LessonNumber) => void;
  onBackToMap: () => void;
}

const LEVEL_HEADINGS: Record<number, string> = {
  0: '0. Слух',
  1: '1. Звуки',
  2: '2. Слоги',
  3: '3. Слова',
  4: '4. Фразы',
  5: '5. Истории',
};

const PICKER_SCENE_BY_LEVEL: Record<number, ThemeScene> = {
  0: 'forest',
  1: 'town',
  2: 'meadow',
  3: 'castle',
  4: 'meadow',
  5: 'forest',
};

const LEVEL_THEMES: Record<number, { ring: string; badge: string; frame: string }> = {
  0: {
    ring: 'ring-sky-400/80 shadow-sky-200/80',
    badge: 'bg-sky-600',
    frame: 'border-sky-300 bg-[#FDFBF6]',
  },
  1: {
    ring: 'ring-rose-400/80 shadow-rose-200/80',
    badge: 'bg-rose-500',
    frame: 'border-rose-300 bg-[#FDFBF6]',
  },
  2: {
    ring: 'ring-indigo-400/80 shadow-indigo-200/80',
    badge: 'bg-indigo-500',
    frame: 'border-indigo-300 bg-[#FDFBF6]',
  },
  3: {
    ring: 'ring-emerald-400/80 shadow-emerald-200/80',
    badge: 'bg-emerald-600',
    frame: 'border-emerald-300 bg-[#FDFBF6]',
  },
  4: {
    ring: 'ring-amber-400/80 shadow-amber-200/80',
    badge: 'bg-amber-600',
    frame: 'border-amber-300 bg-[#FDFBF6]',
  },
  5: {
    ring: 'ring-violet-400/80 shadow-violet-200/80',
    badge: 'bg-violet-600',
    frame: 'border-violet-300 bg-[#FDFBF6]',
  },
};

export const LessonPickerView: React.FC<LessonPickerViewProps> = ({
  levelId,
  state,
  activeLesson,
  completedLessons,
  onSelectLesson,
  onBackToMap,
}) => {
  const theme = LEVEL_THEMES[levelId] ?? LEVEL_THEMES[0];
  const levelHeading = LEVEL_HEADINGS[levelId] ?? `Уровень ${levelId}`;
  const lessonMeta = LEVEL_LESSONS[levelId] ?? [];
  const { theme: activeTheme } = useTheme();
  const pickerScene = PICKER_SCENE_BY_LEVEL[levelId] ?? 'forest';
  const pickerAsset =
    activeTheme.picker ??
    activeTheme.scenes[pickerScene] ??
    FOREST_THEME.scenes[pickerScene];

  const pilotLetterIdx = Math.min(
    Math.max(0, state.letterPilot.letterIndex),
    PILOT_LETTER_IDS.length - 1
  );
  const currentPilotLetter = pilotLetter(PILOT_LETTER_IDS[pilotLetterIdx]);
  const effectiveCompleted: LessonNumber[] =
    levelId === 1
      ? state.letterPilot.completedStages.filter(
          (n): n is LessonNumber => n === 1 || n === 2 || n === 3
        )
      : completedLessons;
  const effectiveActive: LessonNumber =
    levelId === 1 ? state.letterPilot.stage : activeLesson;

  const allCompleted = ([1, 2, 3] as const).every((n) => effectiveCompleted.includes(n));

  const { replayIntro } = useLessonIntro({
    levelId,
    childName: state.childName,
    soundEnabled: state.settings.soundEnabled,
    autoPlay: state.settings.autoPlayLessonIntro,
    completed: allCompleted,
  });

  const lessonNums: readonly LessonNumber[] = [1, 2, 3];

  const renderLessonNode = (lessonNum: LessonNumber, size: 'mobile' | 'desktop') => {
    const artId = `l${levelId}_${lessonNum}` as LessonArtId;
    const isDone = effectiveCompleted.includes(lessonNum);
    const isActive = effectiveActive === lessonNum;
    const meta = lessonMeta.find((l) => l.lessonNumber === lessonNum);
    const ariaTitle =
      levelId === 1
        ? `Урок ${lessonNum}: ${PILOT_STAGE_TITLES[lessonNum - 1]}`
        : `Урок ${lessonNum}: ${meta?.title ?? ''}`;

    return (
      <button
        key={lessonNum}
        type="button"
        onClick={() => onSelectLesson(lessonNum)}
        data-testid={`lesson-picker-${lessonNum}`}
        aria-label={ariaTitle}
        className="btn-toy group relative z-10 flex min-h-11 min-w-11 flex-col items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-600"
      >
        <div
          className={`relative ${
            size === 'mobile' ? 'h-28 w-28 rounded-[28px]' : 'h-40 w-40 md:h-44 md:w-44 lg:h-48 lg:w-48 rounded-[34px]'
          } border-[3px] sm:border-[4px] border-b-[5px] sm:border-b-[7px] p-1 sm:p-1.5 shadow-[0_12px_28px_rgba(74,52,20,0.2)] transition-transform group-hover:-translate-y-1.5 ${
            theme.frame
          } ${
            isActive
              ? `ring-4 ${theme.ring}`
              : isDone
                ? 'ring-2 ring-emerald-400/75'
                : ''
          }`}
        >
          <StorybookStationArt
            artId={artId}
            className={`h-full w-full ${size === 'mobile' ? 'rounded-[22px]' : 'rounded-[26px]'}`}
          />

          {isActive && !isDone && (
            <span
              className="animate-owl-float absolute -top-2.5 -left-2.5 sm:-top-3 sm:-left-3 z-20 flex h-8 w-8 sm:h-11 sm:w-11 overflow-hidden rounded-full border-2 border-white bg-[#FDFBF6] shadow-md ring-2 ring-amber-400"
              aria-hidden="true"
            >
              <img
                src={umkaPortraitImg}
                alt=""
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover scale-110"
              />
            </span>
          )}

          {isDone && (
            <span
              className="absolute -top-2 -right-2 z-20 flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-white shadow-sm"
              aria-hidden="true"
            >
              <Check className="h-4 w-4 stroke-[3]" />
            </span>
          )}

          {isActive && !isDone && (
            <span
              className={`absolute -bottom-2.5 left-1/2 z-20 -translate-x-1/2 rounded-full border border-white ${theme.badge} px-3 py-0.5 text-[10px] sm:text-xs font-extrabold leading-none text-white shadow-sm whitespace-nowrap`}
              aria-hidden="true"
            >
              Играть
            </span>
          )}
        </div>

        <span className="mt-1 rounded-2xl bg-[#FDFBF6]/95 px-3.5 sm:px-4 py-1 sm:py-1.5 font-display text-sm sm:text-lg font-black text-slate-900 shadow-sm ring-1 ring-[#D4B47A] whitespace-nowrap">
          Урок {lessonNum}
        </span>
      </button>
    );
  };

  return (
    <div className="flex-1 flex flex-col gap-3 sm:gap-4" data-testid="lesson-picker-view">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToMap}
          aria-label="На карту пути"
          className="btn-toy inline-flex min-h-11 items-center gap-1.5 rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-[#FDFBF6]/95 px-3.5 py-2 text-sm font-extrabold text-slate-800 hover:border-sky-400 hover:text-sky-800 cursor-pointer shrink-0 shadow-xs"
        >
          <ArrowLeft className="h-4 w-4" />
          На карту
        </button>

        <div className="flex items-center gap-2 min-w-0 rounded-2xl border border-[#DFC99B] bg-[#FDFBF6]/90 px-3.5 py-1.5 shadow-2xs">
          <h1 className="font-display text-lg sm:text-2xl font-black text-slate-900 truncate">
            {levelHeading}
          </h1>
          {levelId === 1 && currentPilotLetter && (
            <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-xl border border-rose-300 bg-rose-50 px-2 font-display text-base font-black text-rose-700 shrink-0">
              {currentPilotLetter.letter}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={replayIntro}
          aria-label="Послушать про уровень"
          className="btn-toy inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-b-4 border-sky-300 bg-[#FDFBF6] text-sky-700 hover:bg-sky-50 cursor-pointer shrink-0 shadow-xs"
        >
          <Volume2 className="h-5 w-5" />
        </button>
      </div>

      <section
        aria-label={`Выбор урока: ${levelHeading}`}
        className="hc-surface relative flex-1 flex flex-col justify-center overflow-hidden rounded-3xl border-2 border-[#D4B47A] bg-[#F4FAEC] px-4 py-5 sm:px-10 sm:py-6 lg:min-h-[calc(100vh-11.8rem)] shadow-[0_18px_48px_rgba(88,63,28,0.16)]"
      >
        <picture className="pointer-events-none absolute inset-0 block">
          {pickerAsset.mobile && (
            <source media="(max-width: 640px)" srcSet={pickerAsset.mobile} />
          )}
          <img
            src={pickerAsset.desktop}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center"
          />
        </picture>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_46%,rgba(255,252,240,0.42)_0%,rgba(255,250,235,0.12)_68%,transparent_100%)]"
        />

        <div className="relative mx-auto w-full max-w-xs sm:hidden" data-testid="lesson-picker-mobile">
          <svg
            viewBox="0 0 300 400"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <path
              d="M 64 54 C 215 54 242 125 236 196 C 230 265 180 285 64 335"
              fill="none"
              stroke="#A7DC97"
              strokeWidth="36"
              strokeLinecap="round"
              opacity="0.65"
            />
            <path
              d="M 64 54 C 215 54 242 125 236 196 C 230 265 180 285 64 335"
              fill="none"
              stroke="#D8BC91"
              strokeWidth="26"
              strokeLinecap="round"
            />
            <path
              d="M 64 54 C 215 54 242 125 236 196 C 230 265 180 285 64 335"
              fill="none"
              stroke="#F5E3C3"
              strokeWidth="18"
              strokeLinecap="round"
            />
            {[
              { x: 146, y: 66, rx: 8, ry: 5, rot: 14 },
              { x: 196, y: 92, rx: 8, ry: 5, rot: 36 },
              { x: 230, y: 136, rx: 6, ry: 8, rot: 12 },
              { x: 222, y: 244, rx: 8, ry: 5, rot: -26 },
              { x: 172, y: 282, rx: 8, ry: 5, rot: -18 },
              { x: 120, y: 310, rx: 8, ry: 5, rot: -12 },
            ].map((stone, idx) => (
              <ellipse
                key={idx}
                cx={stone.x}
                cy={stone.y}
                rx={stone.rx}
                ry={stone.ry}
                transform={`rotate(${stone.rot} ${stone.x} ${stone.y})`}
                fill={idx % 2 === 0 ? '#FFF8EB' : '#EAD5B3'}
                stroke="#C5A980"
                strokeWidth="1.2"
              />
            ))}
            <circle cx="96" cy="144" r="4.5" fill="#FFFFFF" />
            <circle cx="96" cy="144" r="1.8" fill="#FACC15" />
            <circle cx="242" cy="306" r="4.5" fill="#F9A8D4" />
            <circle cx="242" cy="306" r="1.8" fill="#FEF08A" />
          </svg>

          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex justify-start pl-3">{renderLessonNode(1, 'mobile')}</div>
            <div className="flex justify-end pr-3">{renderLessonNode(2, 'mobile')}</div>
            <div className="flex justify-start pl-3">{renderLessonNode(3, 'mobile')}</div>
          </div>
        </div>

        <div className="relative mx-auto hidden w-full max-w-5xl sm:flex flex-1 items-center justify-center py-6" data-testid="lesson-picker-desktop">
          <svg
            viewBox="0 0 900 260"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_4px_12px_rgba(92,68,36,0.14)]"
          >
            <path
              d="M 145 142 Q 300 66 450 118 Q 600 170 755 138"
              fill="none"
              stroke="#97D088"
              strokeWidth="48"
              strokeLinecap="round"
              opacity="0.58"
            />
            <path
              d="M 145 142 Q 300 66 450 118 Q 600 170 755 138"
              fill="none"
              stroke="#D8BC91"
              strokeWidth="34"
              strokeLinecap="round"
            />
            <path
              d="M 145 142 Q 300 66 450 118 Q 600 170 755 138"
              fill="none"
              stroke="#F7E8CC"
              strokeWidth="23"
              strokeLinecap="round"
            />
            {[
              { x: 242, y: 104, rx: 11, ry: 6.5, rot: -12 },
              { x: 302, y: 98, rx: 12, ry: 7, rot: 4 },
              { x: 364, y: 104, rx: 10, ry: 6, rot: 14 },
              { x: 540, y: 142, rx: 11, ry: 6.5, rot: 14 },
              { x: 602, y: 150, rx: 12, ry: 7, rot: 0 },
              { x: 664, y: 146, rx: 10, ry: 6, rot: -12 },
            ].map((stone, idx) => (
              <ellipse
                key={idx}
                cx={stone.x}
                cy={stone.y}
                rx={stone.rx}
                ry={stone.ry}
                transform={`rotate(${stone.rot} ${stone.x} ${stone.y})`}
                fill={idx % 2 === 0 ? '#FFF8EB' : '#EAD5B3'}
                stroke="#C5A980"
                strokeWidth="1.3"
              />
            ))}
          </svg>

          <div className="relative z-10 grid w-full grid-cols-3 items-center gap-8 py-4">
            {lessonNums.map((lessonNum, idx) => (
              <div
                key={lessonNum}
                className={`flex justify-center ${idx === 1 ? '-translate-y-6' : 'translate-y-4'}`}
              >
                {renderLessonNode(lessonNum, 'desktop')}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
