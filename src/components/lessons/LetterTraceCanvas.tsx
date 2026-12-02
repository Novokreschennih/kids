import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { PhonemeUnit } from '../../engine/curriculum';
import { evaluateStrokeTraceCoverage } from '../../engine/mastery';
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
  const paintedPointsRef = useRef<Array<[number, number]>>([]);
  const isDrawingRef = useRef(false);
  const [hasTraced, setHasTraced] = useState(false);

  const drawGuide = (canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 34);
    ctx.lineTo(200, 34);
    ctx.moveTo(0, 168);
    ctx.lineTo(200, 168);
    ctx.stroke();

    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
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
    ctx.strokeStyle = '#64748B';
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
    paintedPointsRef.current = [];
    setHasTraced(false);
  }, [unit.id]);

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
    paintedPointsRef.current.push([x, y]);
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
    const { x, y } = getPointerPos(e);
    paintedPointsRef.current.push([x, y]);
    ctx.lineTo(x, y);
    ctx.stroke();
    if (!hasTraced && evaluateStrokeTraceCoverage(unit.strokes, paintedPointsRef.current)) {
      setHasTraced(true);
      playSoftChime('success', soundEnabled);
      speakRussian('Отлично обведено!', soundEnabled, 0.9, 'sentence');
      onTraced?.();
    }
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
  };

  const handleClear = () => {
    if (canvasRef.current) drawGuide(canvasRef.current);
    paintedPointsRef.current = [];
    setHasTraced(false);
  };

  return (
    <div className="rounded-2xl border-2 border-dashed border-sky-200 bg-sky-50/40 p-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-xs font-bold text-slate-600">Обведи букву пальцем</p>
        <button
          type="button"
          onClick={handleClear}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Очистить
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
        className="mx-auto block w-full max-w-[240px] touch-none rounded-xl bg-white"
      />
      <p className="mt-2 text-center text-xs font-semibold text-slate-500">
        {hasTraced ? 'Здорово! Буква обведена.' : 'Веди от точки по стрелке.'}
      </p>
    </div>
  );
};
