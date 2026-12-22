import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Play,
  Volume2,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import umkaPortraitImg from '../../assets/images/companion_owl_umka_1796011483290.jpg';
import { IllustrationKey, STORIES } from '../../engine/curriculum';
import {
  buildStorySequencePuzzle,
  isStorySequenceCorrect,
  LessonNumber,
  STORY_CLAIMS,
  StorySequenceLine,
} from '../../engine/lessons';
import { buildAiContextFromState, evaluateAsrAttempt, LearnerState } from '../../engine/mastery';
import { StoryIllustration } from '../StoryIllustration';
import { ConceptHint } from '../ConceptHint';
import { LEVEL_CONCEPTS } from '../../engine/concepts';
import { getAiAuthHeaders } from '../../utils/accountSession';
import { scrollPageToTop } from '../../utils/scroll';
import { loadAiStories, saveAiStory } from '../../utils/storyLibrary';
import {
  playUiChime,
  speakRussian,
  startRussianRecognition,
  SpeechRecognitionHandle,
} from '../../utils/speech';
import { nextPraisePhrase } from '../../utils/praise';
import { LessonProgressDots } from './LessonProgressDots';
import { LessonStepCompleteCard, LessonSubNav } from './LessonSubNav';

const STORY_ILLUSTRATIONS: Record<string, IllustrationKey> = {
  story_1: 'moon',
  story_2: 'lemon',
  story_3: 'umbrella',
  story_4: 'sun',
  story_5: 'burrow',
};

type FluencyStory = (typeof STORIES)[number] & { isAiGenerated?: boolean };

interface Level5FluencyProps {
  state: LearnerState;
  soundEnabled: boolean;
  autoPlayIntro: boolean;
  localVoiceConsent: boolean;
  voiceResetToken: number;
  selectedLesson?: LessonNumber;
  completedLessons?: LessonNumber[];
  hideSubNav?: boolean;
  onSelectLesson?: (lesson: LessonNumber) => void;
  onLessonComplete?: (lesson: LessonNumber) => void;
  onBackToLessons?: () => void;
  onAttempt: (params: {
    itemId: string;
    label: string;
    level: number;
    isCorrect: boolean;
    responseMs: number;
  }) => void;
  onStoryComplete: (storyId: string) => void;
  onFinishMicroLesson: () => void;
  onRecordedClipChange: (hasClip: boolean) => void;
}

export const Level5Fluency: React.FC<Level5FluencyProps> = ({
  state,
  soundEnabled,
  autoPlayIntro,
  localVoiceConsent,
  voiceResetToken,
  selectedLesson,
  completedLessons: completedLessonsProp,
  hideSubNav = false,
  onSelectLesson,
  onLessonComplete,
  onBackToLessons,
  onAttempt,
  onStoryComplete,
  onFinishMicroLesson,
  onRecordedClipChange,
}) => {
  const [activeLesson, setActiveLesson] = useState<LessonNumber>(selectedLesson ?? 1);
  const [internalCompletedLessons, setInternalCompletedLessons] = useState<LessonNumber[]>([]);
  const completedLessons = completedLessonsProp ?? internalCompletedLessons;
  const [lessonFinished, setLessonFinished] = useState(false);

  // Lesson 1 state
  const [customStories, setCustomStories] = useState<FluencyStory[]>(() => loadAiStories());
  const [storyIdx, setStoryIdx] = useState(0);
  const [activeLine, setActiveLine] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [isGeneratingStory, setIsGeneratingStory] = useState(false);
  const [storyGenError, setStoryGenError] = useState<string | null>(null);
  const [asrFeedback, setAsrFeedback] = useState<{
    status: 'accepted' | 'low_confidence' | 'retry_gentle';
    feedback: string;
    transcript?: string;
  } | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [questionSolved, setQuestionSolved] = useState(false);

  // Lesson 2 state (Story sequencing)
  const [seqStoryIdx, setSeqStoryIdx] = useState(0);
  const [placedLines, setPlacedLines] = useState<StorySequenceLine[]>([]);
  const [seqResult, setSeqResult] = useState<'idle' | 'success' | 'retry'>('idle');

  // Lesson 3 state (Truth or Fiction)
  const [claimIdx, setClaimIdx] = useState(0);
  const [claimPicked, setClaimPicked] = useState<boolean | null>(null);
  const [claimResult, setClaimResult] = useState<'idle' | 'success' | 'retry'>('idle');

  const recHandleRef = useRef<SpeechRecognitionHandle | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioUrlRef = useRef<string | null>(null);
  const readAlongTimersRef = useRef<number[]>([]);

  const allStories: FluencyStory[] = [...STORIES, ...customStories];
  const story = allStories[storyIdx] ?? allStories[0];
  const currentSentence = story.sentences[activeLine] ?? story.sentences[0];

  const seqStory = STORIES[seqStoryIdx] ?? STORIES[0];
  const scrambledLines = useMemo(() => buildStorySequencePuzzle(seqStory), [seqStory]);

  const claim = STORY_CLAIMS[claimIdx] ?? STORY_CLAIMS[0];
  const claimStory = STORIES.find((s) => s.id === claim.storyId);

  const clearReadAlongTimers = () => {
    for (const timer of readAlongTimersRef.current) {
      window.clearTimeout(timer);
    }
    readAlongTimersRef.current = [];
  };

  const clearLocalClip = () => {
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setAudioUrl(null);
    onRecordedClipChange(false);
  };

  useEffect(() => {
    if (selectedLesson && selectedLesson !== activeLesson) {
      clearReadAlongTimers();
      clearLocalClip();
      setActiveLesson(selectedLesson);
      setLessonFinished(false);
      setQuestionSolved(false);
      setAsrFeedback(null);
      setPlacedLines([]);
      setSeqResult('idle');
      setClaimPicked(null);
      setClaimResult('idle');
    }
  }, [selectedLesson]);

  const switchLesson = (lesson: LessonNumber) => {
    clearReadAlongTimers();
    clearLocalClip();
    setActiveLesson(lesson);
    onSelectLesson?.(lesson);
    setLessonFinished(false);
    setQuestionSolved(false);
    setAsrFeedback(null);
    setPlacedLines([]);
    setSeqResult('idle');
    setClaimPicked(null);
    setClaimResult('idle');
    scrollPageToTop();
  };

  const finishCurrentLesson = () => {
    setInternalCompletedLessons((prev) => (prev.includes(activeLesson) ? prev : [...prev, activeLesson]));
    onLessonComplete?.(activeLesson);
    setLessonFinished(true);
    playUiChime('celebrate');
    scrollPageToTop();
  };

  const handleSelectStory = (index: number) => {
    clearReadAlongTimers();
    clearLocalClip();
    setStoryIdx(index);
    setActiveLine(0);
    setAsrFeedback(null);
    setQuestionSolved(false);
  };

  useEffect(() => {
    clearLocalClip();
  }, [voiceResetToken]);

  useEffect(() => {
    clearReadAlongTimers();
  }, [story.id]);

  useEffect(() => {
    return () => {
      clearReadAlongTimers();
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
      recHandleRef.current?.stop();
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
    };
  }, []);

  const handleStartReadAloud = async () => {
    setAsrFeedback(null);

    if (!localVoiceConsent) {
      setAsrFeedback({
        status: 'low_confidence',
        feedback:
          'Запись с микрофона отключена в настройках приватности («Родителям → Время и приватность»). Прочитайте историю вслух вместе и нажмите «Подтвердить чтение».',
      });
      return;
    }

    setIsListening(true);

    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        const recorder = new MediaRecorder(stream);
        chunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(chunksRef.current, {
            type: recorder.mimeType || 'audio/webm',
          });
          if (audioUrlRef.current) {
            URL.revokeObjectURL(audioUrlRef.current);
          }
          const url = URL.createObjectURL(blob);
          audioUrlRef.current = url;
          setAudioUrl(url);
          onRecordedClipChange(true);
          stream.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
        };
        mediaRecorderRef.current = recorder;
        recorder.start();
      } catch {
        mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
      }
    }

    const handle = startRussianRecognition({
      onResult: (transcript, confidence) => {
        const evaluated = evaluateAsrAttempt(currentSentence, transcript, confidence);
        setAsrFeedback({ ...evaluated, transcript });
        if (evaluated.status === 'accepted') {
          playUiChime('success');
        }
      },
      onError: () => {
        const fallback = evaluateAsrAttempt(currentSentence, '', 0.2);
        setAsrFeedback(fallback);
      },
      onEnd: () => {
        setIsListening(false);
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
        }
      },
    });

    recHandleRef.current = handle;
    if (!handle.supported) {
      setTimeout(() => {
        setIsListening(false);
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
        }
        setAsrFeedback({
          status: 'low_confidence',
          feedback:
            'Микрофон или распознавание речи в этом браузере недоступны. Прочитайте вслух вместе и нажмите «Подтвердить чтение».',
        });
      }, 500);
    }
  };

  const handleStopReadAloud = () => {
    recHandleRef.current?.stop();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setIsListening(false);
  };

  const handleParentConfirm = () => {
    playUiChime('success');
    setAsrFeedback({
      status: 'accepted',
      feedback: 'Чтение подтверждено! Молодец, что читаешь выразительно.',
    });
    if (activeLine < story.sentences.length - 1) {
      setActiveLine((l) => l + 1);
    }
  };

  const handlePlaySelf = () => {
    if (!audioUrl) return;
    const audio = new Audio(audioUrl);
    audio.play().catch(() => {});
  };

  const handleAnswerQuestion = (isCorrect: boolean) => {
    onAttempt({
      itemId: story.id,
      label: story.title,
      level: 5,
      isCorrect,
      responseMs: 2500,
    });
    if (isCorrect) {
      playUiChime('success');
      setQuestionSolved(true);
      onStoryComplete(story.id);
    } else {
      playUiChime('gentle');
    }
  };

  const handleGeneratePersonalStory = async () => {
    if (isGeneratingStory) return;
    const authHeaders = getAiAuthHeaders();
    if (!authHeaders.Authorization) {
      setStoryGenError(
        'Войдите в аккаунт родителя с активной лицензией, чтобы создавать личные истории.'
      );
      return;
    }
    setStoryGenError(null);
    setIsGeneratingStory(true);
    try {
      const ctx = buildAiContextFromState(state);
      const res = await fetch('/api/ai/story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          masteredLetters: ctx.masteredLetters,
          masteredSyllables: ctx.masteredSyllables,
          unlockedWords: ctx.unlockedWords,
        }),
      });
      const data = (await res.json()) as { story?: FluencyStory; error?: string };
      if (!res.ok || !data.story) {
        setStoryGenError(data.error || 'Не удалось составить личную историю. Попробуйте ещё раз.');
        return;
      }
      clearLocalClip();
      const savedStories = saveAiStory(data.story!);
      setCustomStories(savedStories);
      setStoryIdx(STORIES.length + savedStories.length - 1);
      setActiveLine(0);
      setAsrFeedback(null);
      setQuestionSolved(false);
    } catch {
      setStoryGenError('Не удалось подключиться к серверу историй. Попробуйте ещё раз.');
    } finally {
      setIsGeneratingStory(false);
    }
  };

  const handleNextStory = () => {
    clearLocalClip();
    if (storyIdx < allStories.length - 1) {
      setStoryIdx((i) => i + 1);
      setActiveLine(0);
      setAsrFeedback(null);
      setQuestionSolved(false);
      scrollPageToTop();
    } else {
      finishCurrentLesson();
    }
  };

  const handlePlaceSequenceLine = (line: StorySequenceLine) => {
    if (seqResult === 'success') return;
    if (placedLines.some((l) => l.id === line.id)) return;
    speakRussian(line.text, soundEnabled, 0.85, 'sentence');
    const next = [...placedLines, line];
    setPlacedLines(next);

    if (next.length === seqStory.sentences.length) {
      const isCorrect = isStorySequenceCorrect(seqStory, next);
      onAttempt({
        itemId: seqStory.id,
        label: seqStory.title,
        level: 5,
        isCorrect,
        responseMs: 2500,
      });
      if (isCorrect) {
        playUiChime('success');
        setSeqResult('success');
        onStoryComplete(seqStory.id);
      } else {
        playUiChime('gentle');
        speakRussian('Послушай ещё раз!', soundEnabled, 0.9, 'sentence');
        setSeqResult('retry');
      }
    } else {
      setSeqResult('idle');
    }
  };

  const handleRemoveSequenceLine = (id: string) => {
    if (seqResult === 'success') return;
    setPlacedLines((prev) => prev.filter((l) => l.id !== id));
    setSeqResult('idle');
  };

  const handlePickClaim = (answerIsTrue: boolean) => {
    setClaimPicked(answerIsTrue);
    const isCorrect = answerIsTrue === claim.isTrue;
    onAttempt({
      itemId: claim.storyId,
      label: claim.storyTitle,
      level: 5,
      isCorrect,
      responseMs: 2200,
    });
    if (isCorrect) {
      playUiChime('success');
      speakRussian(nextPraisePhrase(), soundEnabled, 0.92, 'sentence');
      setClaimResult('success');
      onStoryComplete(claim.storyId);
    } else {
      playUiChime('gentle');
      speakRussian('Послушай ещё раз!', soundEnabled, 0.9, 'sentence');
      setClaimResult('retry');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6" data-testid="level-5-stage">
      {!hideSubNav && (
        <LessonSubNav
          levelId={5}
          activeLesson={activeLesson}
          completedLessons={completedLessons}
          accent="violet"
          soundEnabled={soundEnabled}
          autoPlayIntro={autoPlayIntro}
          onSelectLesson={switchLesson}
        />
      )}

      {!lessonFinished && (
        <ConceptHint concepts={LEVEL_CONCEPTS[5] ?? []} soundEnabled={soundEnabled} compact />
      )}

      {lessonFinished ? (
        <LessonStepCompleteCard
          levelId={5}
          lessonNumber={activeLesson}
          onNextLesson={activeLesson < 3 ? switchLesson : undefined}
          onBackToLessons={onBackToLessons}
          onFinishLevel={onFinishMicroLesson}
        />
      ) : activeLesson === 1 ? (
        <div className="hc-surface bg-gradient-to-b from-[#FFFDF9]/95 via-[#FDFBF6]/95 to-[#FBF5E6]/95 border-2 border-[#D4B47A] rounded-3xl p-4 sm:p-8 lg:p-9 max-w-5xl w-full mx-auto space-y-4 sm:space-y-6 shadow-[0_18px_48px_rgba(88,63,28,0.16)]">
          {/* Compact storybook ribbon inside the card */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#EFE2C6]">
            <LessonProgressDots
              current={storyIdx + 1}
              total={allStories.length}
              accent="violet"
              label={`История ${storyIdx + 1} из ${allStories.length}`}
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleGeneratePersonalStory}
                disabled={isGeneratingStory}
                className="btn-toy inline-flex min-h-11 items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-2xl border-2 border-b-4 border-violet-300 bg-violet-50 text-violet-950 font-display text-xs sm:text-sm font-extrabold hover:bg-violet-100 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
              >
                {isGeneratingStory ? (
                  <Loader2 className="w-4 h-4 text-violet-700 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4 text-violet-700" />
                )}
                {isGeneratingStory ? 'Сочиняем...' : 'Личная история'}
              </button>

              <button
                type="button"
                onClick={() => {
                  clearReadAlongTimers();
                  setActiveLine(0);
                  speakRussian(story.sentences.join(' '), soundEnabled, 0.88, 'sentence');
                  let elapsedMs = 0;
                  story.sentences.forEach((line, i) => {
                    if (i > 0) {
                      const timer = window.setTimeout(() => {
                        setActiveLine(i);
                      }, elapsedMs);
                      readAlongTimersRef.current.push(timer);
                    }
                    const wordCount = line.trim().split(/\s+/).filter(Boolean).length;
                    elapsedMs += Math.max(1500, wordCount * 560);
                  });
                }}
                aria-label="Послушать всю историю"
                className="btn-toy inline-flex min-h-11 items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-2xl bg-sky-500 text-white border-b-4 border-sky-700 font-display text-xs sm:text-sm font-extrabold hover:bg-sky-600 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />
                Слушать
              </button>
            </div>
          </div>

          {storyGenError && (
            <div
              role="alert"
              data-testid="ai-story-error"
              className="animate-gentle-wobble rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 font-medium"
            >
              {storyGenError}
            </div>
          )}

          {customStories.length > 0 && (
            <details className="rounded-2xl border border-[#DEC79F] bg-[#FFF8EB] px-4 py-2.5">
              <summary className="cursor-pointer font-display text-sm font-extrabold text-violet-950">
                Мои истории ({customStories.length})
              </summary>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {customStories.map((savedStory, index) => {
                  const globalIndex = STORIES.length + index;
                  return (
                    <button
                      key={savedStory.id}
                      type="button"
                      onClick={() => handleSelectStory(globalIndex)}
                      className={`rounded-xl border px-3 py-2 text-left text-xs font-bold transition-colors cursor-pointer ${
                        story.id === savedStory.id
                          ? 'border-violet-400 bg-violet-600 text-white'
                          : 'border-[#DEC79F] bg-[#FFFDF8] text-violet-900 hover:border-violet-400'
                      }`}
                    >
                      {savedStory.title}
                    </button>
                  );
                })}
              </div>
            </details>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
            <div className="lg:col-span-7 rounded-3xl border-2 border-[#E6D3AF] bg-[#FFFDF8] p-4 sm:p-6 space-y-4 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                <div className="w-full sm:w-32 shrink-0 rounded-2xl border-2 border-[#DFC99B] bg-white p-1.5 shadow-2xs">
                  <StoryIllustration
                    illustrationKey={STORY_ILLUSTRATIONS[story.id] ?? 'forest'}
                    alt={story.title}
                    className="w-full h-24 sm:h-20 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  {story.isAiGenerated && (
                    <div className="text-xs font-bold text-violet-700">Твоя история</div>
                  )}
                  <h2 className="font-display text-2xl sm:text-3xl font-black text-slate-900">{story.title}</h2>
                </div>
              </div>

              <div className="space-y-2.5">
                {story.sentences.map((line, idx) => {
                  const isActive = idx === activeLine;
                  return (
                    <button
                      key={line}
                      type="button"
                      onClick={() => {
                        clearReadAlongTimers();
                        setActiveLine(idx);
                        speakRussian(line, soundEnabled, 0.85, 'sentence');
                      }}
                      data-active-line={isActive ? 'true' : undefined}
                      className={`btn-toy w-full text-left px-4 sm:px-5 py-3.5 rounded-2xl border-2 border-b-4 cursor-pointer text-lg sm:text-2xl font-display font-bold transition-colors ${
                        isActive
                          ? 'bg-sky-50 border-sky-400 text-slate-950 ring-2 ring-sky-300/50'
                          : 'bg-[#FFF8EB]/60 border-[#E6D3AF] text-slate-600 hover:text-slate-900 hover:border-sky-300'
                      }`}
                    >
                      {line}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {!isListening ? (
                  <button
                    type="button"
                    onClick={handleStartReadAloud}
                    className="btn-toy inline-flex min-h-11 items-center gap-2 px-4 sm:px-5 py-2.5 rounded-2xl bg-sky-500 text-white font-display text-sm font-extrabold border-b-4 border-sky-700 hover:bg-sky-600 cursor-pointer"
                  >
                    <Mic className="w-5 h-5" />
                    Прочитать строку вслух
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopReadAloud}
                    className="btn-toy inline-flex min-h-11 items-center gap-2 px-4 sm:px-5 py-2.5 rounded-2xl bg-rose-600 text-white font-display text-sm font-extrabold border-b-4 border-rose-800 hover:bg-rose-700 cursor-pointer"
                  >
                    <Square className="w-4 h-4" />
                    Остановить запись
                  </button>
                )}

                {audioUrl && (
                  <button
                    type="button"
                    onClick={handlePlaySelf}
                    className="btn-toy inline-flex min-h-11 items-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-b-4 border-[#DEC79F] bg-white text-slate-800 font-display text-sm font-bold hover:bg-[#FFF8EB] cursor-pointer"
                  >
                    <Play className="w-4 h-4 text-sky-600" />
                    Послушать себя
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleParentConfirm}
                  className="btn-toy inline-flex min-h-11 items-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-b-4 border-emerald-300 bg-emerald-50 text-emerald-900 font-display text-sm font-extrabold hover:bg-emerald-100 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  Подтвердить чтение
                </button>
              </div>

              {asrFeedback && (
                <div
                  role="status"
                  className={`rounded-2xl border-2 p-4 text-sm font-medium ${
                    asrFeedback.status === 'accepted'
                      ? 'animate-card-pop bg-emerald-50 border-emerald-300 text-emerald-950'
                      : 'bg-amber-50 border-amber-300 text-amber-950'
                  }`}
                >
                  <div>{asrFeedback.feedback}</div>
                  {asrFeedback.transcript && (
                    <div className="text-xs text-slate-600 mt-1">Услышано: «{asrFeedback.transcript}»</div>
                  )}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 rounded-3xl border-2 border-[#E6D3AF] bg-[#FFF8EB]/75 p-4 sm:p-6 space-y-4 shadow-xs">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <span className="h-10 w-10 shrink-0 overflow-hidden rounded-full border-2 border-[#DFC99B] bg-[#FDFBF6] shadow-2xs mt-0.5">
                    <img src={umkaPortraitImg} alt="" aria-hidden="true" className="h-full w-full object-cover scale-110" />
                  </span>
                  <div>
                    <div className="text-xs font-extrabold text-amber-800">Вопрос от Умки</div>
                    <h3 className="font-display text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
                      {story.comprehensionQuestion}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => speakRussian(story.comprehensionQuestion, soundEnabled, 0.88, 'sentence')}
                  aria-label="Послушать вопрос"
                  className="btn-toy inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFFDF8] border-2 border-b-4 border-amber-300 text-amber-800 hover:bg-amber-50 cursor-pointer shrink-0"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2.5">
                {story.options.map((opt) => (
                  <div key={opt.id} className="flex items-stretch gap-2">
                    <button
                      type="button"
                      onClick={() => handleAnswerQuestion(opt.isCorrect)}
                      className="btn-toy flex-1 min-h-11 text-left px-4 py-3 rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-[#FFFDF8] hover:border-sky-400 hover:bg-sky-50 font-display font-bold text-slate-900 cursor-pointer"
                    >
                      {opt.text}
                    </button>
                    <button
                      type="button"
                      onClick={() => speakRussian(opt.text, soundEnabled, 0.88, 'sentence')}
                      aria-label={`Послушать вариант ответа: ${opt.text}`}
                      className="btn-toy inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-b-4 border-sky-200 bg-[#FFFDF8] text-sky-700 hover:bg-sky-50 cursor-pointer shrink-0 self-center"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  </div>
                ))}
              </div>

              {questionSolved && (
                <div className="animate-card-pop rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-950 font-bold">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                    История прочитана и понята!
                  </div>
                  <button
                    type="button"
                    onClick={handleNextStory}
                    className="btn-toy w-full min-h-11 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
                  >
                    {storyIdx < allStories.length - 1 ? 'Следующая история' : 'Завершить урок 1'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : activeLesson === 2 ? (
        /* Lesson 2: Перепутанные события */
        <div className="hc-surface bg-gradient-to-b from-[#FFFDF9]/95 via-[#FDFBF6]/95 to-[#FBF5E6]/95 border-2 border-[#D4B47A] rounded-3xl p-4 sm:p-8 lg:p-9 max-w-5xl w-full mx-auto space-y-4 sm:space-y-6 shadow-[0_18px_48px_rgba(88,63,28,0.16)]">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#EFE2C6]">
            <LessonProgressDots
              current={seqStoryIdx + 1}
              total={STORIES.length}
              accent="violet"
              label={`История ${seqStoryIdx + 1} из ${STORIES.length}`}
            />
            <button
              type="button"
              onClick={() => {
                setPlacedLines([]);
                setSeqResult('idle');
              }}
              className="btn-toy inline-flex min-h-11 items-center gap-1.5 px-3.5 py-2 rounded-2xl border-2 border-b-4 border-[#DEC79F] bg-[#FFFDF8] text-xs font-extrabold text-slate-700 hover:bg-[#FFF8EB] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Сбросить
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-5 text-center sm:text-left">
            <div className="w-36 sm:w-32 shrink-0 rounded-2xl border-2 border-[#DFC99B] bg-[#FFFDF8] p-1.5 shadow-2xs">
              <StoryIllustration
                illustrationKey={STORY_ILLUSTRATIONS[seqStory.id] ?? 'forest'}
                alt={seqStory.title}
                className="w-full h-20 rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <div className="text-xs font-extrabold text-violet-700">История «{seqStory.title}»</div>
              <div className="inline-flex items-center gap-2">
                <h2 className="font-display text-xl sm:text-3xl font-black text-slate-900">
                  Что было сначала, что потом, а что в конце?
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    speakRussian('Что было сначала, что потом, а что в конце?', soundEnabled, 0.88, 'sentence')
                  }
                  aria-label="Послушать задание"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 max-w-2xl mx-auto">
            {['Сначала', 'Потом', 'В конце'].map((stepLabel, slotIdx) => {
              const placed = placedLines[slotIdx];
              return (
                <div
                  key={stepLabel}
                  data-testid={`sequence-slot-${slotIdx}`}
                  className={`rounded-2xl border-2 px-3.5 sm:px-4 py-2.5 flex items-center justify-between gap-3 min-h-[58px] ${
                    seqResult === 'success'
                      ? 'border-emerald-400 bg-emerald-50/70'
                      : placed
                        ? 'border-sky-300 bg-sky-50/60'
                        : 'border-dashed border-[#D8BC91] bg-[#FFF8EB]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 shrink-0">
                    <span className="h-7 w-7 rounded-full bg-violet-100 border border-violet-300 text-violet-900 font-display text-xs font-black inline-flex items-center justify-center">
                      {slotIdx + 1}
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold text-violet-900 w-16 sm:w-20">
                      {stepLabel}
                    </span>
                  </span>
                  {placed ? (
                    <button
                      type="button"
                      onClick={() => handleRemoveSequenceLine(placed.id)}
                      className="flex-1 text-left font-display text-base sm:text-lg font-bold text-slate-900 hover:text-rose-700 cursor-pointer"
                    >
                      {placed.text}
                    </button>
                  ) : (
                    <span className="flex-1 text-sm text-[#9B855B] font-semibold">Выбери ниже…</span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="space-y-2.5 max-w-2xl mx-auto">
            {scrambledLines.map((line) => {
              const isUsed = placedLines.some((p) => p.id === line.id);
              return (
                <div key={line.id} className="flex items-stretch gap-2">
                  <button
                    type="button"
                    disabled={isUsed}
                    onClick={() => handlePlaceSequenceLine(line)}
                    className={`btn-toy flex-1 min-h-11 text-left px-4 sm:px-5 py-3 rounded-2xl border-2 border-b-4 font-display text-base sm:text-lg font-bold transition-all ${
                      isUsed
                        ? 'bg-[#EFE2C6]/60 border-[#DEC79F] text-[#A9936B] cursor-default'
                        : 'bg-[#FFFDF8] border-[#DFC99B] text-slate-900 hover:border-violet-400 hover:bg-violet-50/70 cursor-pointer'
                    }`}
                  >
                    {line.text}
                  </button>
                  <button
                    type="button"
                    onClick={() => speakRussian(line.text, soundEnabled, 0.85, 'sentence')}
                    aria-label={`Послушать строку: ${line.text}`}
                    className="btn-toy inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-b-4 border-sky-200 bg-[#FFFDF8] text-sky-700 hover:bg-sky-50 cursor-pointer shrink-0 self-center"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>
              );
            })}
          </div>

          {seqResult === 'success' && (
            <div className="animate-card-pop rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-emerald-950 font-bold">
                <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                История собрана по порядку!
              </div>
              <button
                type="button"
                onClick={() => {
                  if (seqStoryIdx < STORIES.length - 1) {
                    setSeqStoryIdx((i) => i + 1);
                    setPlacedLines([]);
                    setSeqResult('idle');
                  } else {
                    finishCurrentLesson();
                  }
                }}
                className="btn-toy inline-flex min-h-11 items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
              >
                {seqStoryIdx < STORIES.length - 1 ? 'Следующая история' : 'Завершить урок 2'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {seqResult === 'retry' && (
            <div className="animate-gentle-wobble rounded-2xl bg-amber-50 border-2 border-amber-300 p-4 text-sm text-amber-950 font-medium">
              События чуть перепутались — нажми на строчку сверху, чтобы поменять порядок!
            </div>
          )}
        </div>
      ) : (
        /* Lesson 3: Правда или выдумка */
        <div className="hc-surface bg-gradient-to-b from-[#FFFDF9]/95 via-[#FDFBF6]/95 to-[#FBF5E6]/95 border-2 border-[#D4B47A] rounded-3xl p-4 sm:p-8 lg:p-9 max-w-5xl w-full mx-auto space-y-4 sm:space-y-6 shadow-[0_18px_48px_rgba(88,63,28,0.16)]">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#EFE2C6]">
            <LessonProgressDots
              current={claimIdx + 1}
              total={STORY_CLAIMS.length}
              accent="violet"
              label={`Вопрос ${claimIdx + 1} из ${STORY_CLAIMS.length}`}
            />
            <button
              type="button"
              onClick={() => speakRussian(claim.statement, soundEnabled, 0.85, 'sentence')}
              className="btn-toy inline-flex min-h-11 items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-2xl bg-sky-500 text-white font-display text-xs sm:text-sm font-extrabold border-b-4 border-sky-700 hover:bg-sky-600 cursor-pointer"
            >
              <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />
              Слушать
            </button>
          </div>

          <div className="flex flex-col items-center text-center space-y-2.5">
            <div className="w-36 sm:w-44 rounded-2xl border-2 border-[#DFC99B] bg-[#FFFDF8] p-1.5 shadow-2xs">
              <StoryIllustration
                illustrationKey={STORY_ILLUSTRATIONS[claim.storyId] ?? 'forest'}
                alt={claim.storyTitle}
                className="w-full h-24 sm:h-28 rounded-xl"
              />
            </div>
            <div className="text-xs font-extrabold text-violet-800">
              Рассказ «{claim.storyTitle}»
            </div>
            <h2 className="font-display text-xl sm:text-3xl font-black text-slate-900 leading-snug">
              «{claim.statement}»
            </h2>
          </div>

          {claimStory && (
            <details className="rounded-2xl border border-[#DEC79F] bg-[#FFF8EB] px-4 py-2.5 text-sm">
              <summary className="cursor-pointer font-bold text-violet-900">
                Подглядеть в текст «{claimStory.title}»
              </summary>
              <div className="mt-2 space-y-2 text-slate-700">
                {claimStory.sentences.map((line) => (
                  <div key={line} className="flex items-center justify-between gap-2">
                    <p>{line}</p>
                    <button
                      type="button"
                      onClick={() => speakRussian(line, soundEnabled, 0.86, 'sentence')}
                      aria-label={`Послушать: ${line}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-200 bg-white text-sky-700 hover:bg-sky-50 cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </details>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => handlePickClaim(true)}
              className={`btn-toy min-h-14 py-4 px-6 rounded-3xl border-2 border-b-4 font-display text-2xl font-black cursor-pointer shadow-xs ${
                claimPicked === true && claim.isTrue
                  ? 'bg-emerald-100 border-emerald-600 text-emerald-900 animate-card-pop'
                  : claimPicked === true && !claim.isTrue
                    ? 'bg-amber-50 border-amber-400 text-amber-900 animate-gentle-wobble'
                    : 'bg-emerald-50 border-emerald-400 text-emerald-950 hover:bg-emerald-100'
              }`}
            >
              ✓ Правда
            </button>
            <button
              type="button"
              onClick={() => handlePickClaim(false)}
              className={`btn-toy min-h-14 py-4 px-6 rounded-3xl border-2 border-b-4 font-display text-2xl font-black cursor-pointer shadow-xs ${
                claimPicked === false && !claim.isTrue
                  ? 'bg-emerald-100 border-emerald-600 text-emerald-900 animate-card-pop'
                  : claimPicked === false && claim.isTrue
                    ? 'bg-amber-50 border-amber-400 text-amber-900 animate-gentle-wobble'
                    : 'bg-rose-50 border-rose-400 text-rose-950 hover:bg-rose-100'
              }`}
            >
              ✕ Выдумка
            </button>
          </div>

          {claimResult === 'success' && (
            <div className="animate-card-pop rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-emerald-950 font-bold">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                <span>{claim.explanation}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (claimIdx < STORY_CLAIMS.length - 1) {
                    setClaimIdx((i) => i + 1);
                    setClaimPicked(null);
                    setClaimResult('idle');
                  } else {
                    finishCurrentLesson();
                  }
                }}
                className="btn-toy inline-flex min-h-11 items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
              >
                {claimIdx < STORY_CLAIMS.length - 1 ? 'Дальше' : 'Завершить урок 3'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {claimResult === 'retry' && (
            <div className="animate-gentle-wobble rounded-2xl bg-amber-50 border-2 border-amber-300 p-4 text-sm text-amber-950 font-medium">
              Не совсем! Открой подсказку с текстом рассказа и проверь ещё разок.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
