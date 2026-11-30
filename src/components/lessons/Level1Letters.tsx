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
  const isDrawingRef = useRef(false);
  const paintedPointsRef = useRef<Array<[number, number]>>([]);

  const unit: PhonemeUnit = PHONEMES[phonemeIdx] ?? PHONEMES[0];
  const isVowel = unit.category === 'vowel';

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
  }, [phonemeIdx, unit]);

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
    speakRussian(unit.soundCue, soundEnabled, 0.72);
  };

  const handleQuizSelect = (chosen: PhonemeUnit) => {
    const elapsed = Date.now() - startTime;
    speakRussian(chosen.soundCue, soundEnabled, 0.78);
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
      {/* Pedagogical letter selector (Vowels -> Sonorants -> Obstruents) */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4">
        <span className="text-xs font-medium text-slate-500 mr-2">Порядок введения звуков:</span>
        {PHONEMES.map((ph, idx) => {
          const active = idx === phonemeIdx;
          const phVowel = ph.category === 'vowel';
          return (
            <button
              key={ph.id}
              type="button"
              onClick={() => {
                setPhonemeIdx(idx);
                speakRussian(ph.soundCue, soundEnabled, 0.75);
              }}
              aria-label={`Выбрать звук ${ph.letter}`}
              className={`w-10 h-10 rounded-lg font-bold text-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                active
                  ? phVowel
                    ? 'bg-red-600 text-white border-red-700'
                    : 'bg-sky-600 text-white border-sky-700'
                  : 'bg-white text-slate-800 border-slate-200 hover:border-slate-400'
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
        <div className="lg:col-span-7 hc-surface bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-slate-500">
                {isVowel ? 'Гласный звук (поётся)' : 'Согласный звук (произносится чисто)'} · Образец: {unit.sampleWord}
              </div>
              <div className="flex items-baseline gap-4 mt-1">
                <span className={`text-6xl font-extrabold ${isVowel ? 'text-red-600' : 'text-sky-700'}`}>
                  {unit.letter}
                </span>
                <span className="text-lg font-semibold text-slate-700">Звук: «{unit.soundCue}»</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSpeakSound}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-sky-600 text-white font-semibold hover:bg-sky-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-5 h-5" />
              Произнести звук
            </button>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700">
            <strong>Подсказка для совместного чтения:</strong> {unit.parentTip}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800">
                <Pencil className="w-4 h-4 text-slate-500" />
                Обведи букву пальцем или мышкой
              </div>
              <button
                type="button"
                onClick={handleClearCanvas}
                className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 cursor-pointer"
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
                className="w-[200px] h-[200px] rounded-2xl border-2 border-dashed border-slate-300 bg-white touch-none cursor-crosshair shrink-0"
              />
              <div className="space-y-2 text-sm text-slate-600">
                <p>
                  {hasTraced
                    ? 'Отлично! Контур обведён — переходи к проверке звука справа.'
                    : 'Веди линию прямо по серым штрихам сверху вниз. Мультисенсорное письмо помогает запомнить образ буквы.'}
                </p>
                {hasTraced && (
                  <div className="inline-flex items-center gap-2 text-emerald-700 font-semibold">
                    <CheckCircle2 className="w-4 h-4" />
                    Буква обведена
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Quick Sound Recognition Check */}
        <div className="lg:col-span-5 hc-surface bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-500">Быстрая проверка</div>
            <h3 className="text-xl font-bold text-slate-900">
              Где здесь звук «{unit.soundCue}»?
            </h3>
          </div>

          <button
            type="button"
            onClick={handleSpeakSound}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-100 text-slate-800 font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <Volume2 className="w-5 h-5 text-sky-600" />
            Повторить искомый звук
          </button>

          <div className="grid grid-cols-3 gap-3">
            {quizChoices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                onClick={() => handleQuizSelect(choice)}
                aria-label={`Буква ${choice.letter}`}
                className="h-24 rounded-2xl border border-slate-200 bg-slate-50 hover:border-sky-500 hover:bg-sky-50 text-4xl font-extrabold text-slate-900 transition-colors cursor-pointer"
              >
                {choice.letter}
              </button>
            ))}
          </div>

          {quizResult === 'correct' && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-300 p-4 space-y-3">
              <div className="flex items-center gap-2 text-emerald-900 font-semibold">
                <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                Здорово! Ты уверенно узнаёшь звук «{unit.soundCue}».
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
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-700 text-white font-semibold hover:bg-emerald-800 transition-colors cursor-pointer"
              >
                {phonemeIdx < PHONEMES.length - 1 ? 'Следующий звук' : 'Завершить мини-урок'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {quizResult === 'retry' && (
            <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 text-sm text-amber-950 font-medium">
              Это другой звук. Нажми «Произнести звук» и сравни ещё раз — здесь нет ошибок, только проба!
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
