import React, { useState } from 'react';
import { IllustrationKey } from '../engine/curriculum';

interface StoryIllustrationProps {
  illustrationKey: IllustrationKey;
  imageSrc?: string;
  alt: string;
  className?: string;
}

const IMAGE_MAP: Partial<Record<IllustrationKey, string>> = {
  soap: '/src/assets/images/word_card_soap_1796011484120.jpg',
  moon: '/src/assets/images/word_card_moon_1796011484423.jpg',
  lemon: '/src/assets/images/word_card_lemon_1796011484508.jpg',
  fox: '/src/assets/images/word_card_fox_1796013520772.jpg',
  cat: '/src/assets/images/word_card_cat_1796013522018.jpg',
  house: '/src/assets/images/word_card_house_1796013521594.jpg',
  fish: '/src/assets/images/word_card_fish_1796013521905.jpg',
};

export const StoryIllustration: React.FC<StoryIllustrationProps> = ({
  illustrationKey,
  imageSrc,
  alt,
  className = 'w-full h-40',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedSrc = imageSrc || IMAGE_MAP[illustrationKey];

  if (resolvedSrc && !imgFailed) {
    return (
      <div className={`overflow-hidden rounded-xl bg-slate-100 ${className}`}>
        <img
          src={resolvedSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`overflow-hidden rounded-xl bg-slate-50 flex items-center justify-center p-2 ${className}`}
      role="img"
      aria-label={alt}
    >
      <InlineVectorArt illustrationKey={illustrationKey} />
    </div>
  );
};

const InlineVectorArt: React.FC<{ illustrationKey: IllustrationKey }> = ({ illustrationKey }) => {
  switch (illustrationKey) {
    case 'mom':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="12" fill="#FEF2F2" />
          <circle cx="80" cy="48" r="22" fill="#FDE68A" stroke="#0F172A" strokeWidth="2.5" />
          <path d="M56 46 C56 20, 104 20, 104 46" fill="#92400E" />
          <circle cx="72" cy="48" r="2.5" fill="#0F172A" />
          <circle cx="88" cy="48" r="2.5" fill="#0F172A" />
          <path d="M73 57 Q80 63 87 57" fill="none" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M50 110 C52 80, 108 80, 110 110" fill="#FB7185" stroke="#0F172A" strokeWidth="2.5" />
          <path d="M122 36 C122 30, 130 28, 133 34 C136 28, 144 30, 144 36 C144 44, 133 50, 133 50 C133 50, 122 44, 122 36 Z" fill="#E11D48" />
        </svg>
      );
    case 'frame':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="12" fill="#EFF6FF" />
          <rect x="34" y="18" width="92" height="84" rx="4" fill="#BAE6FD" stroke="#92400E" strokeWidth="8" />
          <line x1="80" y1="18" x2="80" y2="102" stroke="#92400E" strokeWidth="5" />
          <line x1="34" y1="60" x2="126" y2="60" stroke="#92400E" strokeWidth="5" />
          <circle cx="56" cy="40" r="7" fill="#FFFFFF" fillOpacity="0.8" />
          <circle cx="104" cy="80" r="9" fill="#FFFFFF" fillOpacity="0.7" />
        </svg>
      );
    case 'milk':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="12" fill="#F0F9FF" />
          <path d="M56 34 L104 34 L98 98 C98 102, 62 102, 62 98 Z" fill="#FFFFFF" stroke="#0284C7" strokeWidth="3" />
          <path d="M58 46 Q80 52 102 46" fill="none" stroke="#BAE6FD" strokeWidth="3" />
          <path d="M103 48 C118 48, 118 74, 100 76" fill="none" stroke="#0284C7" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    case 'cat':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="12" fill="#FFFBEB" />
          <polygon points="50,48 58,20 74,40" fill="#F59E0B" stroke="#0F172A" strokeWidth="2.5" />
          <polygon points="110,48 102,20 86,40" fill="#F59E0B" stroke="#0F172A" strokeWidth="2.5" />
          <circle cx="80" cy="64" r="30" fill="#FBBF24" stroke="#0F172A" strokeWidth="2.5" />
          <circle cx="69" cy="60" r="3.5" fill="#0F172A" />
          <circle cx="91" cy="60" r="3.5" fill="#0F172A" />
          <polygon points="76,68 84,68 80,73" fill="#EC4899" />
          <line x1="38" y1="66" x2="58" y2="68" stroke="#0F172A" strokeWidth="2" />
          <line x1="102" y1="68" x2="122" y2="66" stroke="#0F172A" strokeWidth="2" />
        </svg>
      );
    case 'house':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="12" fill="#ECFDF5" />
          <polygon points="80,18 32,56 128,56" fill="#DC2626" stroke="#0F172A" strokeWidth="2.5" />
          <rect x="44" y="56" width="72" height="48" fill="#FEF3C7" stroke="#0F172A" strokeWidth="2.5" />
          <rect x="70" y="72" width="20" height="32" fill="#92400E" />
          <rect x="52" y="66" width="14" height="14" fill="#38BDF8" stroke="#0F172A" strokeWidth="2" />
        </svg>
      );
    case 'sun':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="12" fill="#FEFCE8" />
          <circle cx="80" cy="60" r="24" fill="#FACC15" stroke="#CA8A04" strokeWidth="3" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const x1 = 80 + Math.cos(rad) * 32;
            const y1 = 60 + Math.sin(rad) * 32;
            const x2 = 80 + Math.cos(rad) * 44;
            const y2 = 60 + Math.sin(rad) * 44;
            return <line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#EAB308" strokeWidth="4" strokeLinecap="round" />;
          })}
        </svg>
      );
    case 'fish':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="12" fill="#ECFEFF" />
          <polygon points="108,60 134,42 134,78" fill="#0284C7" />
          <ellipse cx="76" cy="60" rx="38" ry="22" fill="#38BDF8" stroke="#0369A1" strokeWidth="2.5" />
          <circle cx="54" cy="54" r="3.5" fill="#0F172A" />
        </svg>
      );
    case 'ball':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="12" fill="#EEF2FF" />
          <circle cx="80" cy="60" r="32" fill="#FB7185" stroke="#0F172A" strokeWidth="2.5" />
          <path d="M52 44 Q80 60 52 76" fill="none" stroke="#FFFFFF" strokeWidth="4" />
          <path d="M108 44 Q80 60 108 76" fill="none" stroke="#FFFFFF" strokeWidth="4" />
        </svg>
      );
    case 'umbrella':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="12" fill="#EFF6FF" />
          <path d="M32 62 C38 26, 122 26, 128 62 Z" fill="#0284C7" stroke="#0F172A" strokeWidth="2.5" />
          <path d="M56 62 C60 36, 100 36, 104 62 Z" fill="#38BDF8" />
          <line x1="80" y1="24" x2="80" y2="92" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
          <path d="M80 92 C80 102, 92 102, 92 92" fill="none" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'forest':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="12" fill="#ECFDF5" />
          <rect x="46" y="76" width="10" height="28" fill="#78350F" />
          <polygon points="51,22 26,78 76,78" fill="#16A34A" stroke="#0F172A" strokeWidth="2" />
          <rect x="100" y="80" width="10" height="24" fill="#78350F" />
          <polygon points="105,34 82,82 128,82" fill="#22C55E" stroke="#0F172A" strokeWidth="2" />
        </svg>
      );
    case 'burrow':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="12" fill="#F0FDF4" />
          <path d="M22 98 C34 46, 126 46, 138 98 Z" fill="#86EFAC" stroke="#15803D" strokeWidth="2.5" />
          <path d="M58 98 C62 66, 98 66, 102 98 Z" fill="#451A03" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="12" fill="#F1F5F9" />
          <circle cx="80" cy="60" r="26" fill="#0284C7" fillOpacity="0.2" stroke="#0284C7" strokeWidth="3" />
        </svg>
      );
  }
};
