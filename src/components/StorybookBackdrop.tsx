import React from 'react';

export type StoryScene = 'meadow' | 'forest' | 'town' | 'castle' | 'parent';

interface StorybookBackdropProps {
  scene: StoryScene;
  quiet?: boolean;
}

const SCENE_LABEL: Record<StoryScene, string> = {
  meadow: 'Солнечный луг',
  forest: 'Лесная библиотека',
  town: 'Городок слов',
  castle: 'Замок чтения',
  parent: 'Тихий кабинет',
};

const MeadowScene: React.FC = () => (
  <g>
    <rect width="1440" height="900" fill="url(#meadowSky)" />
    <circle cx="1130" cy="170" r="82" fill="#FFE7A1" opacity="0.85" />
    <circle cx="1130" cy="170" r="118" fill="#FFE7A1" opacity="0.22" />
    <g className="cloud cloud-a" opacity="0.82">
      <ellipse cx="270" cy="150" rx="92" ry="34" fill="#FFFFFF" />
      <ellipse cx="340" cy="132" rx="64" ry="28" fill="#FFFFFF" />
      <ellipse cx="215" cy="132" rx="54" ry="24" fill="#FFFFFF" />
    </g>
    <g className="cloud cloud-b" opacity="0.7">
      <ellipse cx="820" cy="105" rx="78" ry="28" fill="#FFFFFF" />
      <ellipse cx="875" cy="90" rx="52" ry="22" fill="#FFFFFF" />
    </g>
    <path d="M0 560 Q 220 470 430 545 T 840 525 T 1240 555 T 1440 520 V 900 H 0 Z" fill="#CDE9C9" />
    <path d="M0 650 Q 260 570 520 635 T 1040 615 T 1440 650 V 900 H 0 Z" fill="#B7DEBB" />
    <path d="M0 740 Q 300 660 620 720 T 1160 700 T 1440 735 V 900 H 0 Z" fill="#A6D4AE" />
    <g opacity="0.78">
      {[90, 190, 300, 1240, 1330].map((x, index) => (
        <g key={x} transform={`translate(${x} ${470 + (index % 3) * 16})`}>
          <rect x="-4" y="0" width="8" height="80" rx="4" fill="#A97856" />
          <circle cx="0" cy="-8" r="34" fill="#8FCB9E" />
          <circle cx="-20" cy="6" r="23" fill="#A5D8AE" />
          <circle cx="20" cy="4" r="26" fill="#7BBE90" />
        </g>
      ))}
    </g>
    <g className="flower-row" opacity="0.8">
      {[130, 260, 390, 520, 660, 800, 970, 1120, 1260].map((x, index) => (
        <g key={x} transform={`translate(${x} ${770 + (index % 2) * 18})`}>
          <path d="M0 0 C -4 -18 -4 -30 0 -42" stroke="#6FAF83" strokeWidth="3" fill="none" />
          <circle cx="0" cy="-48" r="7" fill={index % 3 === 0 ? '#F6B7C8' : index % 3 === 1 ? '#FFE08A' : '#C9B4F4'} />
        </g>
      ))}
    </g>
    <circle className="story-spark s1" cx="210" cy="300" r="4" fill="#FFF4C2" />
    <circle className="story-spark s2" cx="1030" cy="330" r="3" fill="#FFF4C2" />
    <circle className="story-spark s3" cx="760" cy="240" r="3" fill="#FFF4C2" />
  </g>
);

const ForestScene: React.FC = () => (
  <g>
    <rect width="1440" height="900" fill="url(#forestSky)" />
    <path d="M0 610 Q 240 520 500 590 T 980 570 T 1440 600 V 900 H 0 Z" fill="#BFDCCB" />
    <path d="M0 710 Q 320 630 640 690 T 1160 670 T 1440 700 V 900 H 0 Z" fill="#A8CDB6" />
    <g opacity="0.9">
      {[100, 250, 1190, 1340].map((x, index) => (
        <g key={x} transform={`translate(${x} ${330 + (index % 2) * 40})`}>
          <rect x="-12" y="60" width="24" height="360" rx="10" fill="#B08968" opacity="0.75" />
          <circle cx="0" cy="30" r="82" fill={index % 2 ? '#8FC8A5' : '#79B992'} opacity="0.9" />
          <circle cx="-55" cy="80" r="55" fill="#A7D5B6" opacity="0.85" />
          <circle cx="58" cy="86" r="62" fill="#6FB08B" opacity="0.8" />
        </g>
      ))}
    </g>
    <g opacity="0.5" transform="translate(0 170)">
      <rect x="420" y="430" width="300" height="22" rx="11" fill="#B08968" />
      <rect x="720" y="430" width="300" height="22" rx="11" fill="#B08968" />
      {[
        [450, '#E8A87C'],
        [500, '#9AB6D9'],
        [550, '#F2C66D'],
        [760, '#C9B4F4'],
        [810, '#8FC8A5'],
        [860, '#F6B7C8'],
      ].map(([x, color], index) => (
        <rect key={x} x={Number(x)} y={388 - (index % 2) * 6} width="38" height="42" rx="5" fill={color as string} opacity="0.9" />
      ))}
    </g>
    <g className="lantern lantern-a" transform="translate(380 250)">
      <path d="M0 0 V 46" stroke="#8A6A4F" strokeWidth="3" />
      <rect x="-18" y="46" width="36" height="46" rx="12" fill="#FFE3A0" opacity="0.9" />
      <rect x="-18" y="46" width="36" height="46" rx="12" fill="none" stroke="#C99A54" strokeWidth="2" />
    </g>
    <g className="lantern lantern-b" transform="translate(1060 210)">
      <path d="M0 0 V 52" stroke="#8A6A4F" strokeWidth="3" />
      <rect x="-16" y="52" width="32" height="42" rx="11" fill="#FFE3A0" opacity="0.85" />
      <rect x="-16" y="52" width="32" height="42" rx="11" fill="none" stroke="#C99A54" strokeWidth="2" />
    </g>
    <circle className="story-spark s1" cx="310" cy="520" r="4" fill="#FFF4C2" />
    <circle className="story-spark s2" cx="650" cy="380" r="3" fill="#FFF4C2" />
    <circle className="story-spark s3" cx="980" cy="540" r="4" fill="#FFF4C2" />
    <circle className="story-spark s4" cx="1180" cy="420" r="3" fill="#FFF4C2" />
  </g>
);

const TownScene: React.FC = () => (
  <g>
    <rect width="1440" height="900" fill="url(#townSky)" />
    <circle cx="230" cy="150" r="66" fill="#FFE7A1" opacity="0.8" />
    <path d="M0 600 Q 240 520 480 590 T 960 570 T 1440 600 V 900 H 0 Z" fill="#D7E8D2" />
    <path d="M0 710 Q 320 640 650 700 T 1180 680 T 1440 710 V 900 H 0 Z" fill="#C3DEBF" />
    <g opacity="0.94">
      {[
        [330, 480, 170, 190, '#F6D3B5', '#C97B63'],
        [560, 510, 210, 170, '#F2C7C0', '#B86A5C'],
        [820, 470, 190, 210, '#E8D6B8', '#A97856'],
        [1050, 520, 220, 160, '#D9E5F2', '#6F8FB3'],
      ].map(([x, y, w, h, wall, roof]) => (
        <g key={String(x)} transform={`translate(${x} ${y})`}>
          <rect width={Number(w)} height={Number(h)} rx="8" fill={wall as string} />
          <path d={`M -14 ${0} L ${Number(w) / 2} -70 L ${Number(w) + 14} 0 Z`} fill={roof as string} />
          <rect x={Number(w) * 0.16} y={Number(h) * 0.36} width="32" height="36" rx="5" fill="#FFE7A0" />
          <rect x={Number(w) * 0.62} y={Number(h) * 0.36} width="32" height="36" rx="5" fill="#FFE7A0" />
          <rect x={Number(w) * 0.38} y={Number(h) * 0.7} width="42" height="60" rx="5" fill="#B98664" />
        </g>
      ))}
    </g>
    <g opacity="0.75">
      <path d="M0 820 Q 300 730 620 800 T 1160 780 T 1440 810 V 900 H 0 Z" fill="#B5D7B6" />
      <path d="M480 900 Q 600 760 720 900" fill="#E8D6B8" opacity="0.7" />
    </g>
    <circle className="story-spark s1" cx="430" cy="380" r="3" fill="#FFF4C2" />
    <circle className="story-spark s2" cx="930" cy="350" r="4" fill="#FFF4C2" />
  </g>
);

const CastleScene: React.FC = () => (
  <g>
    <rect width="1440" height="900" fill="url(#castleSky)" />
    <circle cx="1120" cy="170" r="70" fill="#FFF7D6" opacity="0.9" />
    <circle cx="1148" cy="150" r="18" fill="#E9E4FF" opacity="0.7" />
    <circle cx="1090" cy="195" r="10" fill="#E9E4FF" opacity="0.5" />
    <g fill="#FFF4C2">
      <circle className="story-spark s1" cx="220" cy="150" r="4" />
      <circle className="story-spark s2" cx="430" cy="240" r="3" />
      <circle className="story-spark s3" cx="720" cy="120" r="4" />
      <circle className="story-spark s4" cx="900" cy="260" r="3" />
      <circle className="story-spark s5" cx="1280" cy="300" r="4" />
    </g>
    <path d="M0 620 Q 260 540 520 610 T 980 590 T 1440 620 V 900 H 0 Z" fill="#CBD5E8" />
    <path d="M0 740 Q 320 660 680 720 T 1200 700 T 1440 740 V 900 H 0 Z" fill="#B7C4DE" />
    <g transform="translate(560 330)" opacity="0.92">
      <rect x="0" y="180" width="320" height="220" rx="8" fill="#C7B8E8" />
      <rect x="-40" y="120" width="70" height="280" rx="8" fill="#B4A3DD" />
      <rect x="290" y="140" width="76" height="260" rx="8" fill="#B4A3DD" />
      <rect x="130" y="60" width="60" height="340" rx="8" fill="#D5C8F0" />
      <path d="M-50 120 L -5 55 L 40 120 Z" fill="#8E77C7" />
      <path d="M280 140 L 328 70 L 376 140 Z" fill="#8E77C7" />
      <path d="M120 60 L 160 -10 L 200 60 Z" fill="#8E77C7" />
      <rect x="145" y="220" width="30" height="48" rx="14" fill="#FFF2B8" />
      <rect x="88" y="240" width="24" height="34" rx="5" fill="#FFF2B8" />
      <rect x="208" y="240" width="24" height="34" rx="5" fill="#FFF2B8" />
    </g>
    <g opacity="0.55" fill="#FFF4C2">
      <circle cx="760" cy="760" r="4" />
      <circle cx="820" cy="800" r="3" />
      <circle cx="900" cy="750" r="4" />
    </g>
  </g>
);

const ParentScene: React.FC = () => (
  <g>
    <rect width="1440" height="900" fill="url(#parentWall)" />
    <rect x="420" y="110" width="600" height="430" rx="18" fill="#DDF0FB" />
    <rect x="420" y="110" width="600" height="430" rx="18" fill="none" stroke="#C9B99F" strokeWidth="16" />
    <path d="M720 120 V 530 M430 330 H 1010" stroke="#C9B99F" strokeWidth="10" opacity="0.8" />
    <circle cx="900" cy="210" r="46" fill="#FFE7A1" opacity="0.75" />
    <path d="M430 480 Q 550 430 670 470 T 900 460 T 1010 480 V 530 H 430 Z" fill="#B7DEBB" opacity="0.8" />
    <rect x="180" y="650" width="1080" height="30" rx="15" fill="#C79A72" />
    <rect x="240" y="680" width="26" height="160" rx="12" fill="#A97856" />
    <rect x="1174" y="680" width="26" height="160" rx="12" fill="#A97856" />
    <g transform="translate(520 600)">
      <rect x="0" y="0" width="120" height="14" rx="7" fill="#E8A87C" />
      <rect x="8" y="-26" width="104" height="26" rx="6" fill="#9AB6D9" />
      <rect x="16" y="-48" width="88" height="22" rx="6" fill="#F2C66D" />
    </g>
    <g transform="translate(760 590)">
      <path d="M0 0 H 90 V 46 A 45 45 0 0 1 0 46 Z" fill="#FFFFFF" />
      <path d="M86 16 Q 118 16 118 38 Q 118 60 86 60" fill="none" stroke="#D7C7B5" strokeWidth="8" />
      <ellipse cx="45" cy="10" rx="40" ry="8" fill="#E8D6C5" />
    </g>
    <g transform="translate(1000 600)">
      <rect x="0" y="0" width="80" height="80" rx="14" fill="#D9B38C" />
      <path d="M40 0 C 10 -30 10 -70 40 -100 C 70 -70 70 -30 40 0 Z" fill="#8FC8A5" />
      <path d="M40 -40 C 20 -60 10 -85 40 -110 C 70 -85 60 -60 40 -40 Z" fill="#A7D5B6" />
    </g>
    <rect x="0" y="840" width="1440" height="60" fill="#D9B38C" opacity="0.55" />
  </g>
);

export const StorybookBackdrop: React.FC<StorybookBackdropProps> = ({ scene, quiet = false }) => {
  return (
    <div
      className={`playful-backdrop storybook-backdrop ${quiet ? 'storybook-quiet' : ''}`}
      data-scene={scene}
      aria-hidden="true"
      data-scene-label={SCENE_LABEL[scene]}
    >
      <svg
        className="storybook-scene-svg"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        role="presentation"
      >
        <defs>
          <linearGradient id="meadowSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EAF7FF" />
            <stop offset="60%" stopColor="#FFF9EF" />
            <stop offset="100%" stopColor="#FFF3D9" />
          </linearGradient>
          <linearGradient id="forestSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E7F5EF" />
            <stop offset="100%" stopColor="#D3E9DB" />
          </linearGradient>
          <linearGradient id="townSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFF1E3" />
            <stop offset="100%" stopColor="#EAF4FF" />
          </linearGradient>
          <linearGradient id="castleSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E9E4FF" />
            <stop offset="100%" stopColor="#CFE8F7" />
          </linearGradient>
          <linearGradient id="parentWall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FBF4EA" />
            <stop offset="100%" stopColor="#F3E7D8" />
          </linearGradient>
        </defs>
        {scene === 'meadow' && <MeadowScene />}
        {scene === 'forest' && <ForestScene />}
        {scene === 'town' && <TownScene />}
        {scene === 'castle' && <CastleScene />}
        {scene === 'parent' && <ParentScene />}
      </svg>
      <div className="storybook-scene-veil" />
      <div className="storybook-particles">
        <span className="story-particle p1" />
        <span className="story-particle p2" />
        <span className="story-particle p3" />
        <span className="story-particle p4" />
        <span className="story-particle p5" />
        <span className="story-particle p6" />
      </div>
    </div>
  );
};
