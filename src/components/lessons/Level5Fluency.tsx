import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Play, Volume2, CheckCircle2, ArrowRight, ShieldCheck, Sparkles, Loader2 } from 'lucide-react';
import { STORIES } from '../../engine/curriculum';
import { buildAiContextFromState, evaluateAsrAttempt, LearnerState } from '../../engine/mastery';
import { scrollPageToTop } from '../../utils/scroll';
import { loadAiStories, saveAiStory } from '../../utils/storyLibrary';
import {
  playSoftChime,
  speakRussian,
  startRussianRecognition,
  SpeechRecognitionHandle,
} from '../../utils/speech';

type FluencyStory = (typeof STORIES)[number] & { isAiGenerated?: boolean };

interface Level5FluencyProps {
  state: LearnerState;
  soundEnabled: boolean;
  localVoiceConsent: boolean;
  voiceResetToken: number;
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
  localVoiceConsent,
  voiceResetToken,
  onAttempt,
  onStoryComplete,
  onFinishMicroLesson,
  onRecordedClipChange,
}) => {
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

  const recHandleRef = useRef<SpeechRecognitionHandle | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioUrlRef = useRef<string | null>(null);
  const readAlongTimersRef = useRef<number[]>([]);

  const allStories: FluencyStory[] = [...STORIES, ...customStories];
  const story = allStories[storyIdx] ?? allStories[0];
  const currentSentence = story.sentences[activeLine] ?? story.sentences[0];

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

    // Local-only recording for child self-playback ("Послушай себя")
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
        // Microphone permission denied or unavailable in headless browser; graceful fallback below
      }
    }

    const handle = startRussianRecognition({
      onResult: (transcript, confidence) => {
        const evaluated = evaluateAsrAttempt(currentSentence, transcript, confidence);
        setAsrFeedback({ ...evaluated, transcript });
        if (evaluated.status === 'accepted') {
          playSoftChime('success', soundEnabled);
        }
      },
      onError: () => {
        // Never punish child if mic/ASR fails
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
      // Headless or browser without Web Speech ASR: enter gentle non-punitive parent-confirm flow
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
    playSoftChime('success', soundEnabled);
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
      playSoftChime('success', soundEnabled);
      setQuestionSolved(true);
      onStoryComplete(story.id);
    } else {
      playSoftChime('gentle', soundEnabled);
    }
  };

  const handleGeneratePersonalStory = async () => {
    if (isGeneratingStory) return;
    setStoryGenError(null);
    setIsGeneratingStory(true);
    try {
      const ctx = buildAiContextFromState(state);
      const res = await fetch('/api/ai/story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          childName: ctx.childName,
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
    } else {
      onFinishMicroLesson();
    }
    scrollPageToTop();
  };

  return (
    <div className="space-y-6" data-testid="level-5-stage">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-sky-200/80 pb-4">
        <div className="text-sm text-slate-600 font-mono-num font-semibold">
          История {storyIdx + 1} из {allStories.length}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleGeneratePersonalStory}
            disabled={isGeneratingStory}
            className="btn-toy inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-b-4 border-violet-300 bg-violet-50 text-violet-950 font-display font-extrabold hover:bg-violet-100 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            {isGeneratingStory ? (
              <Loader2 className="w-4 h-4 text-violet-700 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4 text-violet-700" />
            )}
            {isGeneratingStory ? 'Сочиняем историю...' : 'Личная история'}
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
            className="btn-toy inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-sky-50 text-sky-900 border-2 border-b-4 border-sky-200 font-display font-extrabold hover:bg-sky-100 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Volume2 className="w-5 h-5 text-sky-600" />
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
        <details className="rounded-2xl border border-violet-200 bg-violet-50/70 px-4 py-3">
          <summary className="cursor-pointer font-display text-sm font-extrabold text-violet-950">
            Мои истории ({customStories.length})
          </summary>
          <div className="mt-3 flex flex-wrap gap-2">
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
                      : 'border-violet-200 bg-white text-violet-900 hover:border-violet-400'
                  }`}
                >
                  {savedStory.title}
                </button>
              );
            })}
          </div>
        </details>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Story text with reading guide */}
        <div className="lg:col-span-7 hc-surface bg-white/95 border-2 border-violet-200 rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm">
          <div className="space-y-1">
            {story.isAiGenerated && (
              <div className="text-xs font-bold text-violet-700">
                Подобрано по знакомым словам · Для {state.childName}
              </div>
            )}
            <h2 className="font-display text-2xl sm:text-3xl font-black text-slate-900">{story.title}</h2>
          </div>

          <div className="space-y-3">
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
                  className={`btn-toy w-full text-left px-5 py-4 rounded-2xl border-2 border-b-4 cursor-pointer text-xl sm:text-2xl font-display font-bold transition-colors ${
                    isActive
                      ? 'bg-sky-50 border-sky-400 text-slate-950 ring-2 ring-sky-300/50'
                      : 'bg-slate-50/80 border-slate-200 text-slate-600 hover:text-slate-900 hover:border-sky-300'
                  }`}
                >
                  {line}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {!isListening ? (
              <button
                type="button"
                onClick={handleStartReadAloud}
                className="btn-toy inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-sky-500 text-white font-display font-extrabold border-b-4 border-sky-700 hover:bg-sky-600 cursor-pointer"
              >
                <Mic className="w-5 h-5" />
                Прочитать строку вслух
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopReadAloud}
                className="btn-toy inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-rose-600 text-white font-display font-extrabold border-b-4 border-rose-800 hover:bg-rose-700 cursor-pointer"
              >
                <Square className="w-4 h-4" />
                Остановить запись
              </button>
            )}

            {audioUrl && (
              <button
                type="button"
                onClick={handlePlaySelf}
                className="btn-toy inline-flex items-center gap-2 px-4 py-3 rounded-2xl border-2 border-b-4 border-slate-300 bg-white text-slate-800 font-display font-bold hover:bg-slate-50 cursor-pointer"
              >
                <Play className="w-4 h-4 text-sky-600" />
                Послушать себя
              </button>
            )}

            <button
              type="button"
              onClick={handleParentConfirm}
              className="btn-toy inline-flex items-center gap-2 px-4 py-3 rounded-2xl border-2 border-b-4 border-emerald-300 bg-emerald-50 text-emerald-900 font-display font-extrabold hover:bg-emerald-100 cursor-pointer"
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

        {/* Comprehension Check */}
        <div className="lg:col-span-5 hc-surface bg-white/95 border-2 border-amber-200 rounded-3xl p-6 space-y-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-amber-700">Проверка понимания</div>
              <h3 className="font-display text-2xl font-black text-slate-900 mt-1">{story.comprehensionQuestion}</h3>
            </div>
            <button
              type="button"
              onClick={() => speakRussian(story.comprehensionQuestion, soundEnabled, 0.88, 'sentence')}
              aria-label="Послушать вопрос"
              className="btn-toy p-2.5 rounded-xl bg-amber-50 border border-b-2 border-amber-200 text-amber-800 hover:bg-amber-100 cursor-pointer shrink-0"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-3">
            {story.options.map((opt) => (
              <div key={opt.id} className="flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => handleAnswerQuestion(opt.isCorrect)}
                  className="btn-toy flex-1 text-left px-4 py-3.5 rounded-2xl border-2 border-b-4 border-sky-200 bg-sky-50/50 hover:border-sky-400 hover:bg-sky-100/70 font-display font-bold text-slate-900 cursor-pointer"
                >
                  {opt.text}
                </button>
                <button
                  type="button"
                  onClick={() => speakRussian(opt.text, soundEnabled, 0.88, 'sentence')}
                  aria-label={`Послушать вариант ответа: ${opt.text}`}
                  className="btn-toy px-3 rounded-2xl border-2 border-b-4 border-sky-200 bg-white text-sky-700 hover:bg-sky-50 cursor-pointer shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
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
                className="btn-toy w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
              >
                {storyIdx < allStories.length - 1 ? 'Следующая история' : 'Завершить мини-урок'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
