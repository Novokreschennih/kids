import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { PhonemeUnit } from '../../engine/curriculum';
import { evaluateStrokeTraceFromStrokes } from '../../engine/mastery';
import { playSoftChime, speakRussian } from '../../utils/speech';

interface LetterTraceCanvasProps {
  unit: PhonemeUnit;
  soundEnabled: boolean;
  onTraced?: () => void;
}

export const LetterTraceCanvas: React.FC<LetterTraceCanvasProps> = ({
  unit,
  soundEnabled,
  onTraced,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paintedStrokesRef = useRef<Array<Array<[number, number]>>>([]);
  const isDrawingRef = useRef(false);
  const hasTracedRef = useRef(false);
  const [hasTraced, setHasTraced] = useState(false);
  const [traceProgress, setTraceProgress] = useState(0);
  const [showHint, setShowHint] = useState(false);

  const drawGuide = (canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#EADBC0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 34);
    ctx.lineTo(200, 34);
    ctx.moveTo(0, 168);
    ctx.lineTo(200, 168);
    ctx.stroke();

    ctx.save();
    ctx.strokeStyle = 'rgba(180, 152, 114, 0.25)';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const stroke of unit.strokes) {
      if (stroke.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0][0], stroke[0][1]);
      for (let i = 1; i < stroke.length; i++) {
        ctx.lineTo(stroke[i][0], stroke[i][1]);
      }
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = '#947C5E';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([6, 10]);
    for (const stroke of unit.strokes) {
      if (stroke.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0][0], stroke[0][1]);
      for (let i = 1; i < stroke.length; i++) {
        ctx.lineTo(stroke[i][0], stroke[i][1]);
      }
      ctx.stroke();
    }
    ctx.restore();

    if (unit.strokes[0]?.[0]) {
      const [x0, y0] = unit.strokes[0][0];
      const pt1 = unit.strokes[0][1];
      const accent = unit.category === 'vowel' ? '#DC2626' : '#0284C7';
      if (pt1) {
        const dx = pt1[0] - x0;
        const dy = pt1[1] - y0;
        const len = Math.hypot(dx, dy);
        if (len > 12) {
          const ux = dx / len;
          const uy = dy / len;
          const ax = x0 + ux * 24;
          const ay = y0 + uy * 24;
          ctx.save();
          ctx.strokeStyle = accent;
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(ax, ay);
          ctx.moveTo(ax - ux * 7 - uy * 5, ay - uy * 7 + ux * 5);
          ctx.lineTo(ax, ay);
          ctx.lineTo(ax - ux * 7 + uy * 5, ay - uy * 7 - ux * 5);
          ctx.stroke();
          ctx.restore();
        }
      }
      ctx.save();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(x0, y0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  useEffect(() => {
    if (canvasRef.current) drawGuide(canvasRef.current);
    paintedStrokesRef.current = [];
    hasTracedRef.current = false;
    setHasTraced(false);
    setTraceProgress(0);
    setShowHint(false);
  }, [unit.id]);

  const checkTrace = () => {
    if (hasTracedRef.current) return;
    const result = evaluateStrokeTraceFromStrokes(unit.strokes, paintedStrokesRef.current);
    setTraceProgress(Math.round(result.coverage * 100));
    if (!result.complete) return;

    hasTracedRef.current = true;
    setHasTraced(true);
    setShowHint(false);
    playSoftChime('success', soundEnabled);
    speakRussian('Отлично обведено!', soundEnabled, 0.9, 'sentence');
    onTraced?.();
  };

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
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    isDrawingRef.current = true;
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getPointerPos(e);
    paintedStrokesRef.current.push([[x, y]]);
    ctx.strokeStyle = unit.category === 'vowel' ? '#DC2626' : '#0284C7';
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
    const stroke = paintedStrokesRef.current[paintedStrokesRef.current.length - 1];
    if (!stroke) return;
    const { x, y } = getPointerPos(e);
    stroke.push([x, y]);
    ctx.lineTo(x, y);
    ctx.stroke();
    checkTrace();
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    if (
      !hasTracedRef.current &&
      paintedStrokesRef.current.some((stroke) => stroke.length > 0)
    ) {
      checkTrace();
      setShowHint(true);
    }
  };

  const handleClear = () => {
    if (canvasRef.current) drawGuide(canvasRef.current);
    paintedStrokesRef.current = [];
    hasTracedRef.current = false;
    setHasTraced(false);
    setTraceProgress(0);
    setShowHint(false);
  };

  return (
    <div className="rounded-3xl border-2 border-dashed border-[#D8BC91] bg-[#FFF8EB]/70 p-3 sm:p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-extrabold text-amber-950">Обведи пальцем</p>
        <button
          type="button"
          onClick={handleClear}
          aria-label="Очистить букву"
          className="btn-toy inline-flex min-h-11 items-center gap-1 rounded-xl border border-b-2 border-[#DFC99B] bg-[#FDFBF6] px-3 py-1.5 text-xs font-extrabold text-slate-700 hover:bg-white cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Сбросить
        </button>
      </div>
      <canvas
        ref={canvasRef}
        width={200}
        height={200}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        aria-label={`Обвести букву ${unit.letter}`}
        className="mx-auto block w-full max-w-[190px] sm:max-w-[230px] touch-none rounded-2xl border border-[#EFE2C6] bg-[#FFFDF8] shadow-inner"
      />
      {!hasTraced && traceProgress > 0 && (
        <div className="mt-2 space-y-1">
          <div className="h-2 overflow-hidden rounded-full bg-amber-100">
            <div
              className="h-full rounded-full bg-sky-500 transition-[width] duration-150"
              style={{ width: `${Math.min(100, traceProgress)}%` }}
            />
          </div>
          {showHint && (
            <p className="text-center text-[11px] font-semibold text-amber-900">
              Продолжай обводить — нужны все линии буквы.
            </p>
          )}
        </div>
      )}
      {hasTraced && (
        <p className="mt-1.5 text-center text-xs font-extrabold text-emerald-700 animate-card-pop">
          Здорово обведено!
        </p>
      )}
    </div>
  );
};
