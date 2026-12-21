import React, { useEffect, useState } from 'react';
import { Glasses, GraduationCap, Sparkles, Star, Volume2 } from 'lucide-react';
import umkaPortraitImg from '../assets/images/companion_owl_umka_1796011483290.jpg';
import { FireflyIcon } from './FireflyIcon';

interface UmkaAvatarProps {
  size?: 'sm' | 'md' | 'lg';
  stage?: number;
  fireflyCount?: number;
  celebrateTick?: number;
  speaking?: boolean;
  onClick?: () => void;
  title?: string;
}

const FIREFLY_ORBS = [
  { threshold: 1, posClass: '-top-2 -left-2.5', delay: '0s', sizeClass: 'w-5 h-5 sm:w-6 sm:h-6' },
  { threshold: 25, posClass: 'top-0 -right-3', delay: '0.6s', sizeClass: 'w-5 h-5 sm:w-6 sm:h-6' },
  { threshold: 75, posClass: '-bottom-2 left-1', delay: '1.2s', sizeClass: 'w-5 h-5 sm:w-6 sm:h-6' },
  { threshold: 150, posClass: 'bottom-0 -right-2.5', delay: '1.8s', sizeClass: 'w-5 h-5 sm:w-6 sm:h-6' },
];

export const UmkaAvatar: React.FC<UmkaAvatarProps> = ({
  size = 'lg',
  stage = 0,
  fireflyCount = 0,
  celebrateTick = 0,
  speaking = false,
  onClick,
  title,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [isCelebrating, setIsCelebrating] = useState(false);

  useEffect(() => {
    if (celebrateTick <= 0) return;
    setIsCelebrating(true);
    const timer = setTimeout(() => setIsCelebrating(false), 720);
    return () => clearTimeout(timer);
  }, [celebrateTick]);

  const sizeClass =
    size === 'sm'
      ? 'w-11 h-11 rounded-xl'
      : size === 'md'
        ? 'w-16 h-16 rounded-2xl'
        : 'w-20 h-20 sm:w-24 sm:h-24 rounded-3xl';
  const normalizedStage = Number.isFinite(stage)
    ? Math.max(0, Math.min(4, Math.floor(stage)))
    : 0;
  const visibleFireflies = size === 'sm'
    ? []
    : FIREFLY_ORBS.filter((orb) => fireflyCount >= orb.threshold);

  const handlePress = () => {
    setIsCelebrating(true);
    setTimeout(() => setIsCelebrating(false), 720);
    onClick?.();
  };

  const inner = (
    <div
      data-stage={normalizedStage}
      data-speaking={speaking ? 'true' : undefined}
      className={`umka-avatar relative overflow-visible ${sizeClass} shrink-0 ${
        isCelebrating ? 'animate-owl-celebrate' : 'animate-owl-float'
      }`}
    >
      {speaking && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-1 ${sizeClass} rounded-2xl ring-2 ring-amber-400/90 shadow-[0_0_16px_rgba(245,158,11,0.55)] animate-pulse`}
        />
      )}
      <div
        className={`umka-avatar__frame border-2 ${
          speaking ? 'border-amber-400' : 'border-amber-300'
        } bg-[#FDFBF6] shadow-xs`}
      >
        {!imgFailed ? (
          <img
            src={umkaPortraitImg}
            alt="Совёнок Умка с книжкой"
            referrerPolicy="no-referrer"
            loading="eager"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover scale-[1.06]"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center font-display font-black text-amber-800 text-lg">
            Умка
          </div>
        )}
      </div>

      {speaking && (
        <span
          aria-hidden="true"
          className="absolute -bottom-1 -right-1 z-20 inline-flex h-5 w-5 items-center justify-center rounded-full border border-white bg-amber-400 text-amber-950 shadow-sm"
        >
          <Volume2 className="h-3 w-3 animate-pulse" />
        </span>
      )}

      {visibleFireflies.map((orb, idx) => (
        <span
          key={idx}
          aria-hidden="true"
          style={{ animationDelay: orb.delay }}
          className={`umka-firefly-sprite pointer-events-none absolute z-20 ${orb.sizeClass} ${orb.posClass}`}
        >
          <FireflyIcon className="w-full h-full drop-shadow-[0_2px_6px_rgba(245,158,11,0.65)]" />
        </span>
      ))}

      <span className="absolute inset-0 z-10 overflow-visible pointer-events-none" aria-hidden="true">
        {normalizedStage >= 1 && (
          <span className="umka-accessory umka-scarf umka-accessory-pop">
            <span className="umka-scarf__band" />
            <span className="umka-scarf__tail" />
          </span>
        )}
        {normalizedStage >= 2 && (
          <Glasses
            className="umka-accessory umka-glasses umka-accessory-pop"
            strokeWidth={2.4}
          />
        )}
        {normalizedStage >= 3 && (
          <GraduationCap
            className="umka-accessory umka-scholar-cap umka-accessory-pop"
            strokeWidth={2.2}
          />
        )}
        {normalizedStage >= 4 && (
          <Star
            className="umka-accessory umka-celebration-star"
            fill="currentColor"
            strokeWidth={1.8}
          />
        )}
      </span>

      {isCelebrating && (
        <span
          aria-hidden="true"
          className="absolute -top-2 -right-2 z-20 text-amber-500 animate-star-twinkle drop-shadow-sm"
        >
          <Sparkles className="w-4 h-4 fill-amber-300" />
        </span>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={handlePress}
        title={title || 'Нажми на Умку!'}
        aria-label={title || 'Погладить совёнка Умку'}
        className="cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-600 rounded-3xl shrink-0"
      >
        {inner}
      </button>
    );
  }

  return inner;
};
