import React, { useEffect, useRef, useState } from 'react';

interface ConfettiBurstProps {
  active: boolean;
  listenGlobal?: boolean;
  onComplete?: () => void;
}

type CelebrationListener = () => void;
const celebrationListeners = new Set<CelebrationListener>();

export function triggerCelebration(): void {
  for (const listener of celebrationListeners) {
    listener();
  }
}

export function subscribeCelebration(listener: CelebrationListener): () => void {
  celebrationListeners.add(listener);
  return () => {
    celebrationListeners.delete(listener);
  };
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rotation: number;
  vr: number;
  opacity: number;
}

const COLORS = ['#0284C7', '#059669', '#D97706', '#DC2626', '#FACC15', '#38BDF8'];

export const ConfettiBurst: React.FC<ConfettiBurstProps> = ({
  active,
  listenGlobal = false,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [globalActive, setGlobalActive] = useState(false);
  const [globalBurstKey, setGlobalBurstKey] = useState(0);

  useEffect(() => {
    if (!listenGlobal) return;
    return subscribeCelebration(() => {
      setGlobalActive(true);
      setGlobalBurstKey((k) => k + 1);
    });
  }, [listenGlobal]);

  const isActive = active || globalActive;

  useEffect(() => {
    if (!isActive) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = (canvas.width = window.innerWidth);
    const height = (canvas.height = window.innerHeight);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const particles: Particle[] = [];
    const total = 84;

    for (let i = 0; i < total; i++) {
      const fromLeft = i % 2 === 0;
      const originX = fromLeft ? width * 0.25 : width * 0.75;
      const originY = height * 0.42;
      const angle = fromLeft
        ? -Math.PI / 2 + (Math.random() * 1.1 - 0.25)
        : -Math.PI / 2 - (Math.random() * 1.1 - 0.25);
      const speed = 7 + Math.random() * 9;

      particles.push({
        x: prefersReduced ? width * (0.15 + Math.random() * 0.7) : originX,
        y: prefersReduced ? height * (0.15 + Math.random() * 0.55) : originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        w: 10 + Math.random() * 7,
        h: 6 + Math.random() * 5,
        color: COLORS[i % COLORS.length],
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.22,
        opacity: 1,
      });
    }

    const drawParticles = () => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = p.opacity;
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
    };

    if (prefersReduced) {
      drawParticles();
      const t = setTimeout(() => {
        ctx.clearRect(0, 0, width, height);
        setGlobalActive(false);
        onCompleteRef.current?.();
      }, 2000);
      return () => clearTimeout(t);
    }

    let rafId = 0;
    const startedAt = performance.now();
    const durationMs = 2400;

    // Draw initial burst frame synchronously so there is zero blank frame
    drawParticles();

    const tick = (now: number) => {
      const elapsed = now - startedAt;

      for (const p of particles) {
        p.vy += 0.28; // gravity
        p.vx *= 0.99; // drag
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vr;

        if (elapsed > durationMs * 0.65) {
          p.opacity = Math.max(0, 1 - (elapsed - durationMs * 0.65) / (durationMs * 0.35));
        }
      }

      drawParticles();

      if (elapsed < durationMs) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
        setGlobalActive(false);
        onCompleteRef.current?.();
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isActive, globalBurstKey]);

  if (!isActive) return null;

  return (
    <canvas
      ref={canvasRef}
      data-testid="confetti-burst"
      aria-hidden="true"
      className="fixed inset-0 z-50 pointer-events-none"
    />
  );
};
