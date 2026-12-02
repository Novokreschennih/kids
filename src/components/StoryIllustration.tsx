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
  mom: '/src/assets/images/word_card_mom_1796115872996.jpg',
  frame: '/src/assets/images/word_card_frame_1796115874069.jpg',
  milk: '/src/assets/images/word_card_milk_1796115875420.jpg',
  sun: '/src/assets/images/word_card_sun_1796115875455.jpg',
  ball: '/src/assets/images/word_card_ball_1796115876120.jpg',
  snowball: '/src/assets/images/word_card_snowball_1796213796360.jpg',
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
      <div className={`overflow-hidden rounded-xl bg-[#FDFBF6] ${className}`}>
        <img
          key={resolvedSrc}
          src={resolvedSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="eager"
          decoding="async"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover ${
            illustrationKey === 'mom' ? 'object-[50%_22%]' : 'object-center'
          }`}
        />
      </div>
    );
  }

  return (
    <div
      className={`overflow-hidden rounded-xl bg-[#FDFBF6] flex items-center justify-center ${className}`}
      role="img"
      aria-label={alt}
    >
      <InlineVectorArt illustrationKey={illustrationKey} />
    </div>
  );
};

const InlineVectorArt: React.FC<{ illustrationKey: IllustrationKey }> = ({ illustrationKey }) => {
  switch (illustrationKey) {
    case 'umbrella':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="umbSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="65%" stopColor="#F0F9FF" />
              <stop offset="100%" stopColor="#ECFDF5" />
            </linearGradient>
            <radialGradient id="umbPuddle" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#BAE6FD" />
              <stop offset="100%" stopColor="#7DD3FC" />
            </radialGradient>
          </defs>
          <rect width="240" height="180" fill="url(#umbSky)" />
          {/* Fluffy rain clouds */}
          <g fill="#FFFFFF" opacity="0.92">
            <circle cx="54" cy="34" r="18" />
            <circle cx="74" cy="28" r="22" />
            <circle cx="96" cy="35" r="16" />
            <circle cx="164" cy="30" r="16" />
            <circle cx="182" cy="26" r="19" />
            <circle cx="198" cy="33" r="14" />
          </g>
          {/* Raindrops */}
          <g fill="#38BDF8" opacity="0.75">
            <path d="M38 58 Q42 66 38 70 Q34 66 38 58 Z" />
            <path d="M204 56 Q208 64 204 68 Q200 64 204 56 Z" />
            <path d="M52 86 Q56 94 52 98 Q48 94 52 86 Z" />
            <path d="M192 84 Q196 92 192 96 Q188 92 192 84 Z" />
            <path d="M32 108 Q36 116 32 120 Q28 116 32 108 Z" />
          </g>
          {/* Ground & puddle */}
          <path d="M0 140 Q120 128 240 140 L240 180 L0 180 Z" fill="#BBF7D0" />
          <ellipse cx="122" cy="154" rx="74" ry="15" fill="url(#umbPuddle)" stroke="#38BDF8" strokeWidth="2" />
          <ellipse cx="122" cy="154" rx="46" ry="7" fill="none" stroke="#E0F2FE" strokeWidth="2" />
          {/* Paper boat in puddle */}
          <polygon points="154,148 182,148 175,156 161,156" fill="#FFFFFF" stroke="#64748B" strokeWidth="1.5" />
          <polygon points="168,136 168,148 178,148" fill="#F8FAFC" stroke="#64748B" strokeWidth="1.5" />
          {/* Umbrella shaft & wooden handle */}
          <line x1="120" y1="36" x2="120" y2="132" stroke="#475569" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M120 132 C120 146 138 146 138 134" fill="none" stroke="#92400E" strokeWidth="6" strokeLinecap="round" />
          {/* Striped colorful umbrella dome */}
          <path d="M46 96 C54 44 186 44 194 96 Q175 88 157 96 Q138 88 120 96 Q102 88 83 96 Q64 88 46 96 Z" fill="#EF4444" stroke="#B91C1C" strokeWidth="2.5" />
          <path d="M83 96 C90 54 110 47 120 46 C103 55 96 74 83 96 Z" fill="#FACC15" />
          <path d="M120 46 C130 47 150 54 157 96 C144 74 137 55 120 46 Z" fill="#38BDF8" />
          <path d="M120 46 C125 62 125 80 120 96 C115 80 115 62 120 46 Z" fill="#FACC15" />
          {/* Cute grass & flowers */}
          <circle cx="38" cy="156" r="4" fill="#F472B6" />
          <circle cx="38" cy="156" r="1.5" fill="#FDE047" />
          <circle cx="206" cy="158" r="4.5" fill="#FB923C" />
          <circle cx="206" cy="158" r="1.8" fill="#FEF08A" />
        </svg>
      );
    case 'forest':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="forSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#BAE6FD" />
              <stop offset="65%" stopColor="#ECFDF5" />
              <stop offset="100%" stopColor="#BBF7D0" />
            </linearGradient>
          </defs>
          <rect width="240" height="180" fill="url(#forSky)" />
          {/* Soft hills */}
          <path d="M0 128 Q68 106 140 124 Q194 112 240 126 L240 180 L0 180 Z" fill="#86EFAC" />
          <path d="M0 144 Q90 130 240 146 L240 180 L0 180 Z" fill="#4ADE80" />
          {/* Warm sun peek */}
          <circle cx="198" cy="34" r="18" fill="#FDE047" opacity="0.85" />
          {/* Distant pine */}
          <rect x="34" y="102" width="10" height="32" rx="3" fill="#78350F" />
          <polygon points="39,34 14,108 64,108" fill="#15803D" />
          <polygon points="39,24 19,78 59,78" fill="#16A34A" />
          {/* Center lush oak & birch */}
          <rect x="114" y="88" width="14" height="54" rx="4" fill="#92400E" />
          <circle cx="121" cy="64" r="34" fill="#22C55E" />
          <circle cx="98" cy="74" r="24" fill="#16A34A" />
          <circle cx="144" cy="74" r="24" fill="#4ADE80" />
          {/* Right pine */}
          <rect x="186" y="106" width="11" height="34" rx="3" fill="#78350F" />
          <polygon points="191,48 164,114 218,114" fill="#15803D" />
          <polygon points="191,34 170,84 212,84" fill="#22C55E" />
          {/* Cute red mushroom & daisies */}
          <rect x="74" y="142" width="8" height="14" rx="3" fill="#FEF3C7" />
          <path d="M64 144 C64 130 92 130 92 144 Z" fill="#EF4444" />
          <circle cx="72" cy="138" r="2.2" fill="#FFFFFF" />
          <circle cx="82" cy="136" r="1.8" fill="#FFFFFF" />
          <circle cx="152" cy="156" r="4" fill="#FFFFFF" />
          <circle cx="152" cy="156" r="1.8" fill="#FACC15" />
          <circle cx="166" cy="150" r="3.5" fill="#F472B6" />
          <circle cx="166" cy="150" r="1.5" fill="#FEF08A" />
        </svg>
      );
    case 'burrow':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="burSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#DBEAFE" />
              <stop offset="100%" stopColor="#ECFDF5" />
            </linearGradient>
          </defs>
          <rect width="240" height="180" fill="url(#burSky)" />
          {/* Grassy mound */}
          <path d="M18 156 C38 58 202 58 222 156 Z" fill="#86EFAC" stroke="#22C55E" strokeWidth="3" />
          <path d="M0 154 Q120 144 240 154 L240 180 L0 180 Z" fill="#4ADE80" />
          {/* Round cozy wooden burrow door */}
          <circle cx="120" cy="126" r="34" fill="#92400E" stroke="#78350F" strokeWidth="4" />
          <circle cx="120" cy="126" r="28" fill="#B45309" />
          <line x1="108" y1="100" x2="108" y2="152" stroke="#78350F" strokeWidth="2.5" />
          <line x1="120" y1="98" x2="120" y2="154" stroke="#78350F" strokeWidth="2.5" />
          <line x1="132" y1="100" x2="132" y2="152" stroke="#78350F" strokeWidth="2.5" />
          <circle cx="136" cy="126" r="4" fill="#FACC15" />
          {/* Warm glowing lantern & stepping stones */}
          <circle cx="164" cy="116" r="7" fill="#FEF08A" stroke="#CA8A04" strokeWidth="2" />
          <ellipse cx="120" cy="164" rx="14" ry="5" fill="#CBD5E1" />
          <ellipse cx="102" cy="172" rx="10" ry="4" fill="#E2E8F0" />
          {/* Wildflowers on roof */}
          <circle cx="72" cy="108" r="4.5" fill="#F472B6" />
          <circle cx="72" cy="108" r="1.8" fill="#FDE047" />
          <circle cx="170" cy="98" r="4" fill="#FFFFFF" />
          <circle cx="170" cy="98" r="1.6" fill="#FACC15" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" aria-hidden="true">
          <rect width="240" height="180" fill="#F8FAFC" />
          <circle cx="120" cy="90" r="38" fill="#BAE6FD" stroke="#0284C7" strokeWidth="4" />
        </svg>
      );
  }
};
