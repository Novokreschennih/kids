import React, { useEffect, useState } from 'react';
import { Glasses, GraduationCap, Sparkles, Star } from 'lucide-react';

interface UmkaAvatarProps {
  size?: 'sm' | 'md' | 'lg';
  stage?: number;
  celebrateTick?: number;
  onClick?: () => void;
  title?: string;
}

export const UmkaAvatar: React.FC<UmkaAvatarProps> = ({
  size = 'lg',
  stage = 0,
  celebrateTick = 0,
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

  const handlePress = () => {
    setIsCelebrating(true);
    setTimeout(() => setIsCelebrating(false), 720);
    onClick?.();
  };

  const inner = (
    <div
      data-stage={normalizedStage}
      className={`umka-avatar relative overflow-visible ${sizeClass} shrink-0 ${
        isCelebrating ? 'animate-owl-celebrate' : 'animate-owl-float'
      }`}
    >
      <div className="umka-avatar__frame border-2 border-amber-300 bg-gradient-to-b from-amber-100 to-sky-100">
        {!imgFailed ? (
          <img
            src="/src/assets/images/companion_owl_umka_1796011483290.jpg"
            alt="Совёнок Умка с книжкой"
            referrerPolicy="no-referrer"
            loading="eager"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center font-display font-black text-amber-800 text-lg">
            Умка
          </div>
        )}
      </div>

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
            strokeWidth={2.3}
          />
        )}
        {normalizedStage >= 3 && (
          <GraduationCap
            className="umka-accessory umka-scholar-cap umka-accessory-pop"
            strokeWidth={2.1}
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
