import React, { useState } from 'react';
import { useTheme } from '../theme/ThemeContext';
import type { ThemeArtAsset } from '../theme/types';
import companionUmkaImg from '../assets/images/companion_owl_umka_1796011483290.jpg';
import lessonBunnyImg from '../assets/images/lesson_clapping_bunny_1796470296983.jpg';
import lessonMagicLettersImg from '../assets/images/lesson_magic_letters_1796470297624.jpg';
import lessonRhymeHouseImg from '../assets/images/lesson_rhyme_house_1796470296941.jpg';
import lessonStoryScrollImg from '../assets/images/lesson_story_scroll_1796470297794.jpg';
import stationHearingImg from '../assets/images/station_hearing_1796468490984.jpg';
import stationPhrasesImg from '../assets/images/station_phrases_1796468493128.jpg';
import stationSoundsImg from '../assets/images/station_sounds_1796468492195.jpg';
import stationStoriesImg from '../assets/images/station_stories_1796468493437.jpg';
import stationSyllablesImg from '../assets/images/station_syllables_1796468491786.jpg';
import stationWarmupImg from '../assets/images/station_warmup_1796468490633.jpg';
import wordBallImg from '../assets/images/word_card_ball_1796115876120.jpg';
import wordCatImg from '../assets/images/word_card_cat_1796013522018.jpg';
import wordFishImg from '../assets/images/word_card_fish_1796013521905.jpg';
import wordFoxImg from '../assets/images/word_card_fox_1796013520772.jpg';
import wordHouseImg from '../assets/images/word_card_house_1796013521594.jpg';
import wordMomImg from '../assets/images/word_card_mom_1796115872996.jpg';
import wordMoonImg from '../assets/images/word_card_moon_1796011484423.jpg';
import wordSnowballImg from '../assets/images/word_card_snowball_1796213796360.jpg';

export type StationArtId = 'warmup' | 'level_0' | 'level_1' | 'level_2' | 'level_3' | 'level_4' | 'level_5';
export type LessonArtId =
  | 'l0_1' | 'l0_2' | 'l0_3'
  | 'l1_1' | 'l1_2' | 'l1_3'
  | 'l2_1' | 'l2_2' | 'l2_3'
  | 'l3_1' | 'l3_2' | 'l3_3'
  | 'l4_1' | 'l4_2' | 'l4_3'
  | 'l5_1' | 'l5_2' | 'l5_3';

const WATERCOLOR_ART_MAP: Record<
  StationArtId | LessonArtId,
  { src: string; scaleClass: string; posClass?: string }
> = {
  warmup: { src: stationWarmupImg, scaleClass: 'scale-[1.26]' },
  level_0: { src: stationHearingImg, scaleClass: 'scale-[1.24]' },
  level_1: { src: stationSoundsImg, scaleClass: 'scale-[1.22]' },
  level_2: { src: stationSyllablesImg, scaleClass: 'scale-[1.24]' },
  level_3: { src: wordHouseImg, scaleClass: 'scale-[1.28]' },
  level_4: { src: stationPhrasesImg, scaleClass: 'scale-[1.22]' },
  level_5: { src: stationStoriesImg, scaleClass: 'scale-[1.16]' },

  l0_1: { src: stationHearingImg, scaleClass: 'scale-[1.24]' },
  l0_2: { src: lessonRhymeHouseImg, scaleClass: 'scale-[1.22]' },
  l0_3: { src: lessonBunnyImg, scaleClass: 'scale-[1.18]' },

  l1_1: { src: stationSoundsImg, scaleClass: 'scale-[1.22]' },
  l1_2: { src: wordFoxImg, scaleClass: 'scale-[1.16]' },
  l1_3: { src: lessonMagicLettersImg, scaleClass: 'scale-[1.18]' },

  l2_1: { src: stationSyllablesImg, scaleClass: 'scale-[1.24]' },
  l2_2: { src: wordCatImg, scaleClass: 'scale-[1.18]' },
  l2_3: { src: wordFishImg, scaleClass: 'scale-[1.18]' },

  l3_1: { src: wordHouseImg, scaleClass: 'scale-[1.26]' },
  l3_2: { src: wordMomImg, scaleClass: 'scale-[1.14]', posClass: 'object-[50%_22%]' },
  l3_3: { src: wordMoonImg, scaleClass: 'scale-[1.18]' },

  l4_1: { src: stationPhrasesImg, scaleClass: 'scale-[1.22]' },
  l4_2: { src: wordSnowballImg, scaleClass: 'scale-[1.16]' },
  l4_3: { src: wordBallImg, scaleClass: 'scale-[1.16]' },

  l5_1: { src: stationStoriesImg, scaleClass: 'scale-[1.16]' },
  l5_2: { src: lessonStoryScrollImg, scaleClass: 'scale-[1.16]' },
  l5_3: { src: companionUmkaImg, scaleClass: 'scale-[1.14]' },
};

interface StorybookStationArtProps {
  artId: StationArtId | LessonArtId;
  className?: string;
}

export const StorybookStationArt: React.FC<StorybookStationArtProps> = ({
  artId,
  className = 'w-full h-full',
}) => {
  const { theme } = useTheme();
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const themedAsset: ThemeArtAsset | undefined =
    theme.stations?.[artId] ?? theme.lessons?.[artId];
  const defaultAsset = WATERCOLOR_ART_MAP[artId];
  const primary = themedAsset ?? defaultAsset;
  const asset =
    primary && primary.src !== failedSrc
      ? primary
      : defaultAsset && defaultAsset.src !== failedSrc
        ? defaultAsset
        : null;
  const usingThemedAsset = Boolean(themedAsset && asset === themedAsset);

  if (asset) {
    return (
      <div className={`${className} overflow-hidden bg-[#FDFBF6]`}>
        <img
          key={asset.src}
          src={asset.src}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          loading={usingThemedAsset ? 'lazy' : 'eager'}
          decoding="async"
          onError={() => setFailedSrc(asset.src)}
          className={`h-full w-full object-cover ${asset.posClass ?? 'object-center'} ${
            asset.scaleClass ?? 'scale-100'
          }`}
        />
      </div>
    );
  }

  switch (artId) {
    case 'warmup':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="stWarmupBg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF3C7" />
              <stop offset="65%" stopColor="#FFFBEB" />
              <stop offset="100%" stopColor="#D1FAE5" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" rx="28" fill="url(#stWarmupBg)" />
          <path d="M0 90 Q60 76 120 90 L120 120 L0 120 Z" fill="#86EFAC" />
          <circle cx="60" cy="54" r="24" fill="#FBBF24" />
          <circle cx="60" cy="54" r="18" fill="#FDE68A" />
          <g stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round">
            <line x1="60" y1="18" x2="60" y2="25" />
            <line x1="60" y1="83" x2="60" y2="88" />
            <line x1="24" y1="54" x2="31" y2="54" />
            <line x1="89" y1="54" x2="96" y2="54" />
            <line x1="35" y1="29" x2="40" y2="34" />
            <line x1="80" y1="74" x2="85" y2="79" />
            <line x1="85" y1="29" x2="80" y2="34" />
            <line x1="35" y1="79" x2="40" y2="74" />
          </g>
          <ellipse cx="86" cy="36" rx="8" ry="6" transform="rotate(-20 86 36)" fill="#F472B6" />
          <ellipse cx="97" cy="40" rx="7" ry="5" transform="rotate(25 97 40)" fill="#EC4899" />
          <circle cx="91" cy="38" r="2.5" fill="#831843" />
          <circle cx="28" cy="99" r="5" fill="#F472B6" />
          <circle cx="28" cy="99" r="2" fill="#FEF08A" />
          <circle cx="90" cy="102" r="4.5" fill="#FFFFFF" />
          <circle cx="90" cy="102" r="2" fill="#FACC15" />
        </svg>
      );

    case 'level_0':
    case 'l0_1':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="stL01Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#CBEAFE" />
              <stop offset="70%" stopColor="#F0F9FF" />
              <stop offset="100%" stopColor="#D1FAE5" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" rx="26" fill="url(#stL01Sky)" />
          <circle cx="26" cy="26" r="14" fill="#FDE68A" opacity="0.85" />
          <path d="M0 90 Q45 76 120 90 L120 120 L0 120 Z" fill="#A7F3D0" />
          <path d="M16 92 Q24 80 28 92 M24 92 Q30 78 36 92" stroke="#22C55E" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          {/* Songbird on branch */}
          <path d="M16 74 Q48 68 78 74" stroke="#92400E" strokeWidth="5" strokeLinecap="round" fill="none" />
          <ellipse cx="45" cy="58" rx="18" ry="14" fill="#38BDF8" stroke="#0284C7" strokeWidth="2" />
          <ellipse cx="46" cy="62" rx="11" ry="8" fill="#E0F2FE" />
          <circle cx="57" cy="46" r="11" fill="#0EA5E9" stroke="#0284C7" strokeWidth="2" />
          <polygon points="67,44 77,48 67,52" fill="#F59E0B" stroke="#B45309" strokeWidth="1.2" />
          <circle cx="60" cy="44" r="2.2" fill="#0F172A" />
          <path d="M27 56 L15 47 L20 63 Z" fill="#0284C7" />
          {/* Sound waves & musical note */}
          <path d="M81 39 Q89 48 81 57" fill="none" stroke="#0284C7" strokeWidth="3" strokeLinecap="round" />
          <path d="M89 32 Q100 48 89 64" fill="none" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" />
          <circle cx="90" cy="25" r="4.5" fill="#F59E0B" />
          <path d="M94.5 25 V14 L105 17 V22" fill="none" stroke="#D97706" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'l0_2':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="stL02Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#DBEAFE" />
              <stop offset="100%" stopColor="#ECFDF5" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" rx="26" fill="url(#stL02Sky)" />
          <path d="M0 88 Q60 76 120 88 L120 120 L0 120 Z" fill="#BBF7D0" />
          {/* Cozy house & snowball rhyme */}
          <rect x="18" y="54" width="38" height="34" rx="6" fill="#FEF3C7" stroke="#D97706" strokeWidth="2.4" />
          <polygon points="12,56 37,33 62,56" fill="#F87171" stroke="#DC2626" strokeWidth="2.4" strokeLinejoin="round" />
          <rect x="32" y="67" width="10" height="21" rx="3" fill="#B45309" />
          <rect x="23" y="61" width="7" height="7" rx="2" fill="#BAE6FD" />
          <circle cx="84" cy="70" r="19" fill="#FFFFFF" stroke="#60A5FA" strokeWidth="2.8" />
          <circle cx="78" cy="64" r="4.5" fill="#DBEAFE" />
          <circle cx="91" cy="75" r="3" fill="#EFF6FF" />
          <path d="M44 27 Q62 14 82 36" fill="none" stroke="#F59E0B" strokeWidth="3.2" strokeDasharray="5 4" strokeLinecap="round" />
          <circle cx="85" cy="40" r="5" fill="#FBBF24" stroke="#D97706" strokeWidth="1.5" />
          <circle cx="24" cy="102" r="4" fill="#F472B6" />
          <circle cx="24" cy="102" r="1.5" fill="#FEF08A" />
        </svg>
      );

    case 'l0_3':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="stL03Bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="100%" stopColor="#FEF3C7" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" rx="26" fill="url(#stL03Bg)" />
          <path d="M0 92 Q60 82 120 92 L120 120 L0 120 Z" fill="#FDE68A" />
          {/* Clapping hands + glowing syllable pearls */}
          <ellipse cx="46" cy="46" rx="14" ry="20" transform="rotate(-22 46 46)" fill="#FDBA74" stroke="#EA580C" strokeWidth="2.5" />
          <ellipse cx="74" cy="46" rx="14" ry="20" transform="rotate(22 74 46)" fill="#FED7AA" stroke="#EA580C" strokeWidth="2.5" />
          <path d="M56 20 L60 12 L64 20" fill="none" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
          <line x1="36" y1="22" x2="29" y2="16" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
          <line x1="84" y1="22" x2="91" y2="16" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
          <circle cx="30" cy="87" r="11" fill="#FBBF24" stroke="#B45309" strokeWidth="2.5" />
          <circle cx="60" cy="87" r="11" fill="#FBBF24" stroke="#B45309" strokeWidth="2.5" />
          <circle cx="90" cy="87" r="11" fill="#FBBF24" stroke="#B45309" strokeWidth="2.5" />
          <circle cx="27" cy="84" r="3" fill="#FEF9C3" />
          <circle cx="57" cy="84" r="3" fill="#FEF9C3" />
          <circle cx="87" cy="84" r="3" fill="#FEF9C3" />
        </svg>
      );

    case 'level_1':
    case 'l1_1':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="stL11Bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFE4E6" />
              <stop offset="100%" stopColor="#FFF1F2" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" rx="26" fill="url(#stL11Bg)" />
          <rect x="20" y="18" width="80" height="82" rx="20" fill="#D97706" opacity="0.2" />
          <rect x="20" y="16" width="80" height="80" rx="20" fill="#FFFDF8" stroke="#FB7185" strokeWidth="3" />
          <path d="M36 74 L60 28 L84 74" fill="none" stroke="#FDA4AF" strokeWidth="4" strokeDasharray="5 5" strokeLinecap="round" />
          <text x="60" y="72" textAnchor="middle" fontFamily="Nunito, sans-serif" fontWeight="900" fontSize="52" fill="#E11D48">
            А
          </text>
          {/* Wooden pencil */}
          <g transform="translate(82 64) rotate(35)">
            <rect x="0" y="0" width="10" height="32" rx="2" fill="#FBBF24" stroke="#B45309" strokeWidth="2" />
            <polygon points="0,32 10,32 5,41" fill="#FDE68A" stroke="#B45309" strokeWidth="1.5" />
            <rect x="0" y="-5" width="10" height="6" rx="2" fill="#FB7185" stroke="#BE123C" strokeWidth="1.5" />
          </g>
        </svg>
      );

    case 'l1_2':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <rect width="120" height="120" rx="26" fill="#FFE4E6" />
          <path d="M0 94 Q60 84 120 94 L120 120 L0 120 Z" fill="#FECDD3" />
          {/* Wooden domino tile */}
          <rect x="14" y="34" width="92" height="54" rx="15" fill="#E11D48" opacity="0.16" />
          <rect x="14" y="30" width="92" height="54" rx="15" fill="#FFFDF8" stroke="#FB7185" strokeWidth="3" />
          <line x1="60" y1="36" x2="60" y2="78" stroke="#FDA4AF" strokeWidth="2.5" strokeDasharray="4 4" />
          <text x="37" y="67" textAnchor="middle" fontFamily="Nunito, sans-serif" fontWeight="900" fontSize="34" fill="#E11D48">
            А
          </text>
          {/* Cute watermelon slice / fruit icon on right side of domino */}
          <path d="M68 64 A16 16 0 0 0 98 64 Z" fill="#FB7185" stroke="#16A34A" strokeWidth="3.5" />
          <circle cx="78" cy="60" r="1.6" fill="#1E293B" />
          <circle cx="84" cy="57" r="1.6" fill="#1E293B" />
          <circle cx="89" cy="60" r="1.6" fill="#1E293B" />
          <circle cx="24" cy="20" r="4" fill="#FACC15" />
          <circle cx="98" cy="96" r="4" fill="#F472B6" />
        </svg>
      );

    case 'l1_3':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <rect width="120" height="120" rx="26" fill="#FFF1F2" />
          <rect x="16" y="20" width="36" height="36" rx="10" fill="#FFFFFF" stroke="#FECDD3" strokeWidth="2.5" />
          <rect x="66" y="20" width="36" height="36" rx="10" fill="#FFFFFF" stroke="#FECDD3" strokeWidth="2.5" />
          <text x="34" y="46" textAnchor="middle" fontFamily="Nunito, sans-serif" fontWeight="900" fontSize="22" fill="#FDA4AF">С</text>
          <text x="84" y="46" textAnchor="middle" fontFamily="Nunito, sans-serif" fontWeight="900" fontSize="22" fill="#FDA4AF">А</text>
          {/* Magnifying glass spotting target letter */}
          <line x1="70" y1="70" x2="96" y2="96" stroke="#9F1239" strokeWidth="9" strokeLinecap="round" />
          <line x1="70" y1="70" x2="96" y2="96" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
          <circle cx="54" cy="56" r="26" fill="#FFFDF8" stroke="#E11D48" strokeWidth="5" />
          <text x="54" y="67" textAnchor="middle" fontFamily="Nunito, sans-serif" fontWeight="900" fontSize="32" fill="#E11D48">
            О
          </text>
          <circle cx="92" cy="22" r="5" fill="#FDE047" />
        </svg>
      );

    case 'level_2':
    case 'l2_1':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="stL21Bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="65%" stopColor="#EEF2FF" />
              <stop offset="100%" stopColor="#DCFCE7" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" rx="26" fill="url(#stL21Bg)" />
          <path d="M0 90 Q60 80 120 90 L120 120 L0 120 Z" fill="#86EFAC" />
          <line x1="10" y1="88" x2="110" y2="88" stroke="#92400E" strokeWidth="4" strokeLinecap="round" />
          {/* Wooden train blocks merging */}
          <rect x="16" y="42" width="41" height="44" rx="11" fill="#0EA5E9" stroke="#0369A1" strokeWidth="2.5" />
          <rect x="63" y="42" width="41" height="44" rx="11" fill="#F43F5E" stroke="#BE123C" strokeWidth="2.5" />
          <circle cx="28" cy="89" r="5" fill="#475569" stroke="#1E293B" strokeWidth="1.5" />
          <circle cx="46" cy="89" r="5" fill="#475569" stroke="#1E293B" strokeWidth="1.5" />
          <circle cx="74" cy="89" r="5" fill="#475569" stroke="#1E293B" strokeWidth="1.5" />
          <circle cx="92" cy="89" r="5" fill="#475569" stroke="#1E293B" strokeWidth="1.5" />
          <text x="36.5" y="72" textAnchor="middle" fontFamily="Nunito, sans-serif" fontWeight="900" fontSize="25" fill="#FFFFFF">М</text>
          <text x="83.5" y="72" textAnchor="middle" fontFamily="Nunito, sans-serif" fontWeight="900" fontSize="25" fill="#FFFFFF">А</text>
          <path d="M38 28 Q60 14 80 28" fill="none" stroke="#F59E0B" strokeWidth="3.8" strokeLinecap="round" />
          <polygon points="80,22 89,29 77,33" fill="#F59E0B" />
        </svg>
      );

    case 'l2_2':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <rect width="120" height="120" rx="26" fill="#E0E7FF" />
          <path d="M0 92 Q60 84 120 92 L120 120 L0 120 Z" fill="#C7D2FE" />
          <rect x="13" y="40" width="44" height="44" rx="13" fill="#FFFDF8" stroke="#6366F1" strokeWidth="3" />
          <rect x="63" y="40" width="44" height="44" rx="13" fill="#4F46E5" stroke="#312E81" strokeWidth="2.5" />
          <text x="35" y="69" textAnchor="middle" fontFamily="Nunito, sans-serif" fontWeight="900" fontSize="22" fill="#312E81">АМ</text>
          <text x="85" y="69" textAnchor="middle" fontFamily="Nunito, sans-serif" fontWeight="900" fontSize="19" fill="#FFFFFF">КОТ</text>
          <path d="M52 24 L60 15 L68 24" fill="none" stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="60" cy="30" r="4.5" fill="#FBBF24" />
        </svg>
      );

    case 'l2_3':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <rect width="120" height="120" rx="26" fill="#EEF2FF" />
          <circle cx="56" cy="60" r="35" fill="#C7D2FE" opacity="0.6" />
          <circle cx="56" cy="60" r="27" fill="#FFFDF8" stroke="#4F46E5" strokeWidth="3.5" />
          <text x="56" y="69" textAnchor="middle" fontFamily="Nunito, sans-serif" fontWeight="900" fontSize="25" fill="#4338CA">ЛА</text>
          <path d="M88 32 Q97 44 88 56" fill="none" stroke="#0EA5E9" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M96 26 Q108 44 96 62" fill="none" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" />
          <circle cx="26" cy="24" r="5" fill="#FACC15" />
        </svg>
      );

    case 'level_3':
    case 'l3_1':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <rect width="120" height="120" rx="26" fill="#ECFDF5" />
          <path d="M0 90 Q60 80 120 90 L120 120 L0 120 Z" fill="#A7F3D0" />
          {/* Cute cat card + word plaque */}
          <circle cx="60" cy="46" r="21" fill="#FB923C" stroke="#C2410C" strokeWidth="2" />
          <polygon points="43,32 39,17 52,28" fill="#FB923C" stroke="#C2410C" strokeWidth="1.8" />
          <polygon points="77,32 81,17 68,28" fill="#FB923C" stroke="#C2410C" strokeWidth="1.8" />
          <circle cx="53" cy="44" r="2.6" fill="#0F172A" />
          <circle cx="67" cy="44" r="2.6" fill="#0F172A" />
          <polygon points="57,50 63,50 60,54" fill="#E11D48" />
          <rect x="24" y="75" width="72" height="27" rx="11" fill="#FFFDF8" stroke="#10B981" strokeWidth="3" />
          <text x="60" y="95" textAnchor="middle" fontFamily="Nunito, sans-serif" fontWeight="900" fontSize="19" fill="#065F46">КОТ</text>
        </svg>
      );

    case 'l3_2':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <rect width="120" height="120" rx="26" fill="#D1FAE5" />
          <path d="M0 94 Q60 84 120 94 L120 120 L0 120 Z" fill="#6EE7B7" />
          <rect x="16" y="48" width="40" height="38" rx="11" fill="#38BDF8" stroke="#0284C7" strokeWidth="2.5" />
          <rect x="64" y="48" width="40" height="38" rx="11" fill="#FB7185" stroke="#E11D48" strokeWidth="2.5" />
          <text x="36" y="74" textAnchor="middle" fontFamily="Nunito, sans-serif" fontWeight="900" fontSize="19" fill="#FFFFFF">МА</text>
          <text x="84" y="74" textAnchor="middle" fontFamily="Nunito, sans-serif" fontWeight="900" fontSize="19" fill="#FFFFFF">МА</text>
          <path d="M46 32 Q60 18 74 32" fill="none" stroke="#059669" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="60" cy="24" r="4.5" fill="#FACC15" />
        </svg>
      );

    case 'l3_3':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <rect width="120" height="120" rx="26" fill="#ECFDF5" />
          <circle cx="60" cy="26" r="10" fill="#FDE047" />
          <rect x="16" y="44" width="40" height="42" rx="11" fill="#FFFDF8" stroke="#10B981" strokeWidth="3" />
          <rect x="64" y="44" width="40" height="42" rx="11" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="3" strokeDasharray="5 4" />
          <text x="36" y="72" textAnchor="middle" fontFamily="Nunito, sans-serif" fontWeight="900" fontSize="20" fill="#065F46">ЛУ</text>
          <text x="84" y="73" textAnchor="middle" fontFamily="Nunito, sans-serif" fontWeight="900" fontSize="25" fill="#D97706">?</text>
        </svg>
      );

    case 'level_4':
    case 'l4_1':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <rect width="120" height="120" rx="26" fill="#FFFBEB" />
          <path d="M18 26 H102 A12 12 0 0 1 112 38 V72 A12 12 0 0 1 102 84 H48 L30 98 V84 H18 A12 12 0 0 1 8 72 V38 A12 12 0 0 1 18 26 Z" fill="#FFFDF8" stroke="#F59E0B" strokeWidth="3" />
          <rect x="20" y="42" width="34" height="11" rx="5.5" fill="#38BDF8" />
          <rect x="60" y="42" width="38" height="11" rx="5.5" fill="#FB7185" />
          <rect x="20" y="60" width="58" height="11" rx="5.5" fill="#34D399" />
          <circle cx="90" cy="65" r="5" fill="#FACC15" />
        </svg>
      );

    case 'l4_2':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <rect width="120" height="120" rx="26" fill="#FEF3C7" />
          <rect x="13" y="40" width="44" height="38" rx="11" fill="#FFFDF8" stroke="#D97706" strokeWidth="2.8" />
          <rect x="63" y="40" width="44" height="38" rx="11" fill="#FEF08A" stroke="#CA8A04" strokeWidth="3" strokeDasharray="5 4" />
          <circle cx="35" cy="59" r="10" fill="#FACC15" />
          <text x="85" y="67" textAnchor="middle" fontFamily="Nunito, sans-serif" fontWeight="900" fontSize="24" fill="#B45309">?</text>
          <circle cx="60" cy="22" r="4.5" fill="#F59E0B" />
        </svg>
      );

    case 'l4_3':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <rect width="120" height="120" rx="26" fill="#FFFBEB" />
          <rect x="16" y="32" width="36" height="26" rx="9" fill="#38BDF8" stroke="#0284C7" strokeWidth="2" />
          <rect x="68" y="32" width="36" height="26" rx="9" fill="#F472B6" stroke="#DB2777" strokeWidth="2" />
          <rect x="32" y="68" width="56" height="26" rx="9" fill="#34D399" stroke="#059669" strokeWidth="2" />
          <path d="M52 45 H68" stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round" />
          <polygon points="64,40 70,45 64,50" fill="#F59E0B" />
        </svg>
      );

    case 'level_5':
    case 'l5_1':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <rect width="120" height="120" rx="26" fill="#F5F3FF" />
          <path d="M16 36 Q38 27 60 36 V90 Q38 81 16 90 Z" fill="#FFFDF8" stroke="#8B5CF6" strokeWidth="3" />
          <path d="M104 36 Q82 27 60 36 V90 Q82 81 104 90 Z" fill="#EDE9FE" stroke="#8B5CF6" strokeWidth="3" />
          <line x1="25" y1="50" x2="50" y2="50" stroke="#A78BFA" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="25" y1="62" x2="50" y2="62" stroke="#C4B5FD" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="25" y1="74" x2="44" y2="74" stroke="#DDD6FE" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="82" cy="54" r="11" fill="#FBBF24" />
          <circle cx="60" cy="20" r="5" fill="#FACC15" />
        </svg>
      );

    case 'l5_2':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <rect width="120" height="120" rx="26" fill="#EDE9FE" />
          <rect x="20" y="22" width="80" height="22" rx="9" fill="#FFFDF8" stroke="#7C3AED" strokeWidth="2.5" />
          <rect x="20" y="49" width="80" height="22" rx="9" fill="#FFFDF8" stroke="#7C3AED" strokeWidth="2.5" />
          <rect x="20" y="76" width="80" height="22" rx="9" fill="#FFFDF8" stroke="#7C3AED" strokeWidth="2.5" />
          <circle cx="34" cy="33" r="6" fill="#34D399" />
          <circle cx="34" cy="60" r="6" fill="#FBBF24" />
          <circle cx="34" cy="87" r="6" fill="#38BDF8" />
          <line x1="46" y1="33" x2="88" y2="33" stroke="#C4B5FD" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="46" y1="60" x2="84" y2="60" stroke="#C4B5FD" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="46" y1="87" x2="78" y2="87" stroke="#C4B5FD" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );

    case 'l5_3':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
          <rect width="120" height="120" rx="26" fill="#F5F3FF" />
          <circle cx="37" cy="60" r="21" fill="#D1FAE5" stroke="#10B981" strokeWidth="3.2" />
          <path d="M27 60 L34 67 L48 51" fill="none" stroke="#059669" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="83" cy="60" r="21" fill="#FFE4E6" stroke="#F43F5E" strokeWidth="3.2" />
          <path d="M75 52 L91 68 M91 52 L75 68" fill="none" stroke="#E11D48" strokeWidth="4.2" strokeLinecap="round" />
          <circle cx="60" cy="24" r="4.5" fill="#FACC15" />
        </svg>
      );
  }
};
