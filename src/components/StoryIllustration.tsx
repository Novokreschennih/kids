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
  forest: '/src/assets/images/scenes/forest.webp',
  dad: '/src/assets/images/word_card_dad.jpg',
  peony: '/src/assets/images/word_card_peony.jpg',
  banana: '/src/assets/images/word_card_banana.jpg',
  note: '/src/assets/images/word_card_note.jpg',
  bow: '/src/assets/images/word_card_bow.jpg',
  fog: '/src/assets/images/word_card_fog.jpg',
  python: '/src/assets/images/word_card_python.jpg',
  willow: '/src/assets/images/word_card_willow.jpg',
  cotton: '/src/assets/images/word_card_cotton.jpg',
  screw: '/src/assets/images/word_card_screw.jpg',
  smoke: '/src/assets/images/word_card_smoke.jpg',
  sofa: '/src/assets/images/word_card_sofa.jpg',
  water: '/src/assets/images/word_card_water.jpg',
  mint: '/src/assets/images/word_card_mint.jpg',
  pit: '/src/assets/images/word_card_pit.jpg',
  uncle: '/src/assets/images/word_card_uncle.jpg',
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
              <stop offset="0%" stopColor="#DCEEF8" />
              <stop offset="65%" stopColor="#F5EFE0" />
              <stop offset="100%" stopColor="#DCEFD2" />
            </linearGradient>
            <radialGradient id="umbPuddle" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#D8F0FA" />
              <stop offset="100%" stopColor="#8CCCE8" />
            </radialGradient>
          </defs>
          <rect width="240" height="180" fill="url(#umbSky)" />
          {/* Soft storybook clouds */}
          <g fill="#FFFDF8" opacity="0.9">
            <circle cx="52" cy="34" r="18" />
            <circle cx="72" cy="28" r="22" />
            <circle cx="94" cy="35" r="16" />
            <circle cx="164" cy="30" r="16" />
            <circle cx="182" cy="26" r="19" />
            <circle cx="198" cy="33" r="14" />
          </g>
          {/* Gentle raindrops */}
          <g fill="#5FAED4" opacity="0.78">
            <path d="M38 58 Q42 66 38 70 Q34 66 38 58 Z" />
            <path d="M204 56 Q208 64 204 68 Q200 64 204 56 Z" />
            <path d="M52 86 Q56 94 52 98 Q48 94 52 86 Z" />
            <path d="M192 84 Q196 92 192 96 Q188 92 192 84 Z" />
            <path d="M32 108 Q36 116 32 120 Q28 116 32 108 Z" />
          </g>
          {/* Mossy meadow & puddle */}
          <path d="M0 140 Q120 126 240 140 L240 180 L0 180 Z" fill="#A5D993" />
          <ellipse cx="122" cy="154" rx="74" ry="15" fill="url(#umbPuddle)" stroke="#5FAED4" strokeWidth="2" />
          <ellipse cx="122" cy="154" rx="46" ry="7" fill="none" stroke="#EFF8FD" strokeWidth="2" />
          {/* Paper boat */}
          <polygon points="154,148 182,148 175,156 161,156" fill="#FFFDF8" stroke="#6F441E" strokeWidth="1.4" />
          <polygon points="168,136 168,148 178,148" fill="#FFF8EB" stroke="#6F441E" strokeWidth="1.4" />
          {/* Umbrella shaft & warm wooden handle */}
          <line x1="120" y1="36" x2="120" y2="132" stroke="#6F441E" strokeWidth="4.2" strokeLinecap="round" />
          <path d="M120 132 C120 146 138 146 138 134" fill="none" stroke="#9C5E2A" strokeWidth="6" strokeLinecap="round" />
          {/* Painted fairytale dome */}
          <path d="M46 96 C54 44 186 44 194 96 Q175 88 157 96 Q138 88 120 96 Q102 88 83 96 Q64 88 46 96 Z" fill="#E35D52" stroke="#8F342C" strokeWidth="2.4" />
          <path d="M83 96 C90 54 110 47 120 46 C103 55 96 74 83 96 Z" fill="#F4C753" />
          <path d="M120 46 C130 47 150 54 157 96 C144 74 137 55 120 46 Z" fill="#68B5DC" />
          <path d="M120 46 C125 62 125 80 120 96 C115 80 115 62 120 46 Z" fill="#F6D56E" />
          {/* Wildflowers */}
          <circle cx="38" cy="156" r="4.5" fill="#F48FB1" />
          <circle cx="38" cy="156" r="1.7" fill="#FCE279" />
          <circle cx="206" cy="158" r="4.8" fill="#F59E56" />
          <circle cx="206" cy="158" r="1.9" fill="#FEF08A" />
        </svg>
      );
    case 'forest':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="forSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#DCEEF8" />
              <stop offset="65%" stopColor="#F5F3DF" />
              <stop offset="100%" stopColor="#CBE5B8" />
            </linearGradient>
          </defs>
          <rect width="240" height="180" fill="url(#forSky)" />
          <path d="M0 128 Q68 106 140 124 Q194 112 240 126 L240 180 L0 180 Z" fill="#9ED38C" />
          <path d="M0 144 Q90 130 240 146 L240 180 L0 180 Z" fill="#77B96B" />
          <circle cx="198" cy="34" r="18" fill="#FCE279" opacity="0.9" />
          <rect x="34" y="102" width="10" height="32" rx="3" fill="#7C4A22" />
          <polygon points="39,34 14,108 64,108" fill="#3D7F44" />
          <polygon points="39,24 19,78 59,78" fill="#4E9652" />
          <rect x="114" y="88" width="14" height="54" rx="4" fill="#8D5527" />
          <circle cx="121" cy="64" r="34" fill="#63AB5B" />
          <circle cx="98" cy="74" r="24" fill="#4C9349" />
          <circle cx="144" cy="74" r="24" fill="#82C474" />
          <rect x="186" y="106" width="11" height="34" rx="3" fill="#7C4A22" />
          <polygon points="191,48 164,114 218,114" fill="#3D7F44" />
          <polygon points="191,34 170,84 212,84" fill="#5CA359" />
        </svg>
      );
    case 'burrow':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="burSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#DCEEF8" />
              <stop offset="62%" stopColor="#F9F2DF" />
              <stop offset="100%" stopColor="#D7EBC4" />
            </linearGradient>
            <radialGradient id="burGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#FBBF24" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="240" height="180" fill="url(#burSky)" />
          {/* Sunlit tree silhouettes */}
          <circle cx="42" cy="40" r="28" fill="#B5DBA0" opacity="0.6" />
          <circle cx="204" cy="44" r="32" fill="#B5DBA0" opacity="0.6" />
          {/* Cozy mossy hillside burrow */}
          <path d="M18 156 C38 56 202 56 222 156 Z" fill="#9ED38C" stroke="#5A9C4D" strokeWidth="2.8" />
          <path d="M0 152 Q120 140 240 152 L240 180 L0 180 Z" fill="#79BD6B" />
          {/* Round oak door */}
          <circle cx="120" cy="126" r="35" fill="#7C4A22" stroke="#5B3416" strokeWidth="3.5" />
          <circle cx="120" cy="126" r="29" fill="#AE6B32" />
          <line x1="108" y1="100" x2="108" y2="152" stroke="#6F441E" strokeWidth="2.2" />
          <line x1="120" y1="98" x2="120" y2="154" stroke="#6F441E" strokeWidth="2.2" />
          <line x1="132" y1="100" x2="132" y2="152" stroke="#6F441E" strokeWidth="2.2" />
          <circle cx="136" cy="126" r="4.2" fill="#F6C84C" stroke="#8C5A2B" strokeWidth="1.2" />
          {/* Warm glowing brass lantern + halo */}
          <circle cx="166" cy="116" r="18" fill="url(#burGlow)" />
          <circle cx="166" cy="116" r="7" fill="#FEF08A" stroke="#B7791F" strokeWidth="1.8" />
          {/* Stepping stones & wildflowers */}
          <ellipse cx="120" cy="164" rx="15" ry="5.5" fill="#EADCC1" stroke="#BFA57B" strokeWidth="1.2" />
          <ellipse cx="98" cy="172" rx="11" ry="4.2" fill="#F5EAD3" stroke="#BFA57B" strokeWidth="1.1" />
          <circle cx="72" cy="108" r="4.5" fill="#F48FB1" />
          <circle cx="72" cy="108" r="1.8" fill="#FCE279" />
          <circle cx="170" cy="96" r="4.2" fill="#FFFDF8" />
          <circle cx="170" cy="96" r="1.7" fill="#F6C84C" />
          <rect x="48" y="144" width="6" height="10" rx="2.5" fill="#FFF8EB" />
          <path d="M40 146 C40 135 62 135 62 146 Z" fill="#E35D52" />
          <circle cx="47" cy="141" r="1.4" fill="#FFFFFF" />
          <circle cx="55" cy="140" r="1.3" fill="#FFFFFF" />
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
