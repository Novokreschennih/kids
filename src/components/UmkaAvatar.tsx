import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';

interface UmkaAvatarProps {
  size?: 'sm' | 'md' | 'lg';
  celebrateTick?: number;
  onClick?: () => void;
  title?: string;
}

export const UmkaAvatar: React.FC<UmkaAvatarProps> = ({
  size = 'lg',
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
        : 'w-24 h-24 rounded-3xl';

  const handlePress = () => {
    setIsCelebrating(true);
    setTimeout(() => setIsCelebrating(false), 720);
    onClick?.();
  };

  const inner = (
    <div
      className={`relative ${sizeClass} border-2 border-amber-300 bg-gradient-to-b from-amber-100 to-sky-100 overflow-hidden shrink-0 ${
        isCelebrating ? 'animate-owl-celebrate' : 'animate-owl-float'
      }`}
    >
      {!imgFailed ? (
        <img
          src="/src/assets/images/companion_owl_umka_1796011483290.jpg"
          alt="Совёнок Умка с книжкой"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center font-display font-black text-amber-800 text-lg">
          Умка
        </div>
      )}
      {isCelebrating && (
        <span
          aria-hidden="true"
          className="absolute top-1 right-1 text-amber-500 animate-star-twinkle drop-shadow-sm"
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
