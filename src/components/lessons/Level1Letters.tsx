import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, RotateCcw, CheckCircle2, ArrowRight, Pencil } from 'lucide-react';
import { PHONEMES, PhonemeUnit } from '../../engine/curriculum';
import {
  ErrorPatternId,
  evaluateStrokeTraceCoverage,
  LearnerState,
  orderItemsBySrs,
} from '../../engine/mastery';
import { playSoftChime, speakRussian } from '../../utils/speech';

interface Level1LettersProps {
  state: LearnerState;
  soundEnabled: boolean;
  onAttempt: (params: {
    itemId: string;
    label: string;
    level: number;
    isCorrect: boolean;
    responseMs: number;
    errorPattern?: ErrorPatternId;
  }) => void;
  onFinishMicroLesson: () => void;
}

export const Level1Letters: React.FC<Level1LettersProps> = ({
  state,
  soundEnabled,
  onAttempt,
  onFinishMicroLesson,
}) => {
  const initialPhonemeIdx = useMemo(() => {
    const ordered = orderItemsBySrs(PHONEMES, state);
    const dueFirst = ordered[0];
    if (dueFirst) {
      const dueMastery = state.items[dueFirst.id];
      if (dueMastery && dueMastery.attempts > 0 && dueMastery.score < 0.7) {
        const idx = PHONEMES.findIndex((p) => p.id === dueFirst.id);
        if (idx >= 0) return idx;
      }
    }
    return 5; // Default spotlight on М
  }, []);

  const [phonemeIdx, setPhonemeIdx] = useState(initialPhonemeIdx);
  const [hasTraced, setHasTraced] = useState(false);
  const [quizResult, setQuizResult] = useState<'idle' | 'correct' | 'retry'>('idle');
  const [startTime, setStartTime] = useState(() => Date.now());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const alphabetRef = useRef<HTMLDivElement | null>(null);
  const isDrawingRef = useRef(false);
  const paintedPointsRef = useRef<Array<[number, number]>>([]);

  const unit: PhonemeUnit = PHONEMES[phonemeIdx] ?? PHONEMES[0];
  const isVowel = unit.category === 'vowel';
  const isSpecial = unit.category === 'special';
  const isIotatedVowel = ['Е', 'Ё', 'Ю', 'Я'].includes(unit.letter);
  const hasSingleSound = !isSpecial && !isIotatedVowel;

  // Build 3 deterministic quiz choices prioritizing visually similar mirrorPairs when available
  const quizChoices = useMemo(() => {
    const mirrorDistractors = (unit.mirrorPairs ?? [])
      .map((letter) => PHONEMES.find((p) => p.letter === letter))
      .filter((p): p is PhonemeUnit => Boolean(p && p.id !== unit.id));
    const fallbackDistractors = PHONEMES.filter(
      (p) => p.id !== unit.id && !mirrorDistractors.some((m) => m.id === p.id),
    );
    const distractors = [...mirrorDistractors, ...fallbackDistractors].slice(0, 2);
    return [unit, ...distractors].sort((a, b) => a.letter.localeCompare(b.letter, 'ru'));
  }, [unit]);

  const drawGuide = (canvas: HTMLCanvasElement, ph: PhonemeUnit) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle ruled paper lines
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 34);
    ctx.lineTo(200, 34);
    ctx.moveTo(0, 168);
    ctx.lineTo(200, 168);
    ctx.stroke();

    // Soft translucent base guide
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const stroke of ph.strokes) {
      if (stroke.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0][0], stroke[0][1]);
      for (let i = 1; i < stroke.length; i++) {
        ctx.lineTo(stroke[i][0], stroke[i][1]);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Crisp dashed centerline + starting point dot
    ctx.save();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([6, 10]);

    for (const stroke of ph.strokes) {
      if (stroke.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0][0], stroke[0][1]);
      for (let i = 1; i < stroke.length; i++) {
        ctx.lineTo(stroke[i][0], stroke[i][1]);
      }
      ctx.stroke();
    }
    ctx.restore();

    if (ph.strokes[0]?.[0]) {
      ctx.save();
      ctx.fillStyle = ph.category === 'vowel' ? '#DC2626' : '#0284C7';
      ctx.beginPath();
      ctx.arc(ph.strokes[0][0][0], ph.strokes[0][0][1], 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  useEffect(() => {
    if (canvasRef.current) {
      drawGuide(canvasRef.current, unit);
    }
    paintedPointsRef.current = [];
    setHasTraced(false);
    setQuizResult('idle');
    setStartTime(Date.now());

    const container = alphabetRef.current;
    const selected = container?.querySelector<HTMLElement>(`[data-phoneme-id="${unit.id}"]`);
    if (container && selected) {
      container.scrollTo({
        left: selected.offsetLeft - container.clientWidth / 2 + selected.clientWidth / 2,
        behavior: 'auto',
      });
    }
  }, [phonemeIdx, unit]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      speakRussian(unit.soundCue, soundEnabled, 0.72, 'phoneme');
    }, 300);
    return () => window.clearTimeout(timer);
  }, [unit.id, unit.soundCue, soundEnabled]);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = e.currentTarget.width / rect.width;
    const scaleY = e.currentTarget.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    isDrawingRef.current = true;
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getPointerPos(e);
    paintedPointsRef.current.push([x, y]);

    ctx.strokeStyle = isVowel ? '#DC2626' : '#0284C7';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPointerPos(e);
    paintedPointsRef.current.push([x, y]);
    ctx.lineTo(x, y);
    ctx.stroke();
    if (!hasTraced && evaluateStrokeTraceCoverage(unit.strokes, paintedPointsRef.current)) {
      setHasTraced(true);
    }
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
  };

  const handleClearCanvas = () => {
    if (canvasRef.current) {
      drawGuide(canvasRef.current, unit);
    }
    paintedPointsRef.current = [];
    setHasTraced(false);
  };

  const handleSpeakSound = () => {
    speakRussian(unit.soundCue, soundEnabled, 0.72, 'phoneme');
  };

  const handleQuizSelect = (chosen: PhonemeUnit) => {
    const elapsed = Date.now() - startTime;
    speakRussian(chosen.soundCue, soundEnabled, 0.78, 'phoneme');
    if (chosen.id === unit.id) {
      playSoftChime('success', soundEnabled);
      setQuizResult('correct');
      onAttempt({
        itemId: unit.id,
        label: unit.letter,
        level: 1,
        isCorrect: true,
        responseMs: elapsed,
      });
    } else {
      playSoftChime('gentle', soundEnabled);
      setQuizResult('retry');
      const isMirror = Boolean(unit.mirrorPairs?.includes(chosen.letter));
      onAttempt({
        itemId: unit.id,
        label: unit.letter,
        level: 1,
        isCorrect: false,
        responseMs: elapsed,
        errorPattern: isMirror ? 'mirror_confusion' : undefined,
      });
    }
  };

  return (
    <div className="space-y-6" data-testid="level-1-stage">
      <div ref={alphabetRef} className="flex flex-nowrap items-center gap-2 overflow-x-auto border-b-2 border-sky-200/80 pb-3" aria-label="Алфавит">
        {PHONEMES.map((ph, idx) => {
          const active = idx === phonemeIdx;
          const phVowel = ph.category === 'vowel';
          return (
            <button
              key={ph.id}
              type="button"
              data-phoneme-id={ph.id}
              onClick={() => setPhonemeIdx(idx)}
              aria-label={ph.category === 'special' ? `Выбрать букву ${ph.letter}` : `Выбрать звук ${ph.letter}`}
              className={`btn-toy w-11 h-11 rounded-xl font-display font-black text-lg cursor-pointer whitespace-nowrap shrink-0 border-2 border-b-4 ${
                active
                  ? phVowel
                    ? 'bg-rose-500 text-white border-rose-700'
                    : 'bg-sky-500 text-white border-sky-700'
                  : phVowel
                    ? 'bg-rose-50 text-rose-800 border-rose-200 hover:border-rose-400'
                    : 'bg-sky-50 text-sky-900 border-sky-200 hover:border-sky-400'
              }`}
            >
              {ph.letter}
            </button>
          );
        })}
      </div>

      {/* Main Two-Zone Interactive Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Sound Card & Tracing Canvas */}
        <div className="lg:col-span-7 hc-surface bg-white/95 border-2 border-sky-200 rounded-3xl p-6 space-y-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <span
                className={`font-display w-20 h-20 rounded-2xl border-2 border-b-4 flex items-center justify-center text-5xl font-black ${
                  isVowel
                    ? 'bg-rose-50 text-rose-600 border-rose-300'
                    : 'bg-sky-50 text-sky-700 border-sky-300'
                }`}
              >
                {unit.letter}
              </span>
              {!isSpecial && (
                <span className="font-display text-xl font-extrabold text-slate-800">
                  «{unit.soundCue}»
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleSpeakSound}
              aria-label={isSpecial ? `Прослушать пояснение о букве ${unit.letter}` : `Послушать звук ${unit.soundCue}`}
              className="btn-toy inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-sky-500 text-white font-display font-extrabold border-b-4 border-sky-700 hover:bg-sky-600 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-5 h-5" />
              Слушать
            </button>
          </div>

          <details className="rounded-2xl bg-amber-50/80 border border-amber-200 px-4 py-3 text-sm text-amber-950">
            <summary className="cursor-pointer font-bold">Взрослому</summary>
            <p className="mt-2">{unit.parentTip}</p>
            <p className="mt-2">Пример: {unit.sampleWord}</p>
          </details>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-sm font-bold text-slate-800">
                <Pencil className="w-4 h-4 text-sky-600" />
                Обведи букву
              </div>
              <button
                type="button"
                onClick={handleClearCanvas}
                className="btn-toy inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 text-sm font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Очистить
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-5">
              <canvas
                ref={canvasRef}
                width={200}
                height={200}
                data-testid="letter-tracing-canvas"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
                className="w-[200px] h-[200px] rounded-3xl border-2 border-dashed border-sky-300 bg-sky-50/30 touch-none cursor-crosshair shrink-0"
              />
              <div className="text-sm text-slate-600">
                {hasTraced ? (
                  <div className="animate-card-pop inline-flex items-center gap-2 text-emerald-700 font-bold">
                    <CheckCircle2 className="w-5 h-5" />
                    Готово!
                  </div>
                ) : (
                  <p>Веди по линиям</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Quick Sound Recognition Check */}
        <div className="lg:col-span-5 hc-surface bg-white/95 border-2 border-amber-200 rounded-3xl p-6 space-y-5 shadow-sm">
          <h3 className="font-display text-2xl font-black text-slate-900">
            {hasSingleSound ? `Где звук «${unit.soundCue}»?` : `Где буква «${unit.letter}»?`}
          </h3>

          <button
            type="button"
            onClick={handleSpeakSound}
            aria-label={isSpecial ? `Повторить пояснение о букве ${unit.letter}` : `Повторить звук ${unit.soundCue}`}
            className="btn-toy w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-sky-50 text-sky-900 border-2 border-b-4 border-sky-200 font-display font-extrabold hover:bg-sky-100 cursor-pointer"
          >
            <Volume2 className="w-5 h-5 text-sky-600" />
            Слушать
          </button>

          <div className="grid grid-cols-3 gap-3">
            {quizChoices.map((choice) => {
              const choiceVowel = choice.category === 'vowel';
              return (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => handleQuizSelect(choice)}
                  aria-label={`Буква ${choice.letter}`}
                  className={`btn-toy h-24 rounded-2xl border-2 border-b-4 font-display text-4xl font-black cursor-pointer ${
                    choiceVowel
                      ? 'bg-rose-50/80 border-rose-200 text-rose-700 hover:border-rose-400 hover:bg-rose-100/70'
                      : 'bg-sky-50/80 border-sky-200 text-sky-800 hover:border-sky-400 hover:bg-sky-100/70'
                  }`}
                >
                  {choice.letter}
                </button>
              );
            })}
          </div>

          {quizResult === 'correct' && (
            <div className="animate-card-pop rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-4 space-y-3">
              <div className="flex items-center gap-2 text-emerald-950 font-bold">
                <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                Верно!
              </div>
              <button
                type="button"
                onClick={() => {
                  if (phonemeIdx < PHONEMES.length - 1) {
                    setPhonemeIdx((i) => i + 1);
                  } else {
                    onFinishMicroLesson();
                  }
                }}
                className="btn-toy w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
              >
                {phonemeIdx < PHONEMES.length - 1 ? 'Дальше' : 'Готово'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {quizResult === 'retry' && (
            <div className="animate-gentle-wobble rounded-2xl bg-amber-50 border-2 border-amber-300 p-4 text-sm text-amber-950 font-medium">
              Ещё раз
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
