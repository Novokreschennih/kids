import React, { useId } from 'react';

interface FireflyIconProps {
  className?: string;
}

export const FireflyIcon: React.FC<FireflyIconProps> = ({ className = 'w-6 h-6' }) => {
  const uid = useId().replace(/:/g, '');
  const auraId = `ffAura_${uid}`;
  const glowId = `ffGlow_${uid}`;

  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={auraId} cx="50%" cy="62%" r="50%">
          <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.92" />
          <stop offset="55%" stopColor="#FDE047" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={glowId} cx="45%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="55%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#EA580C" />
        </radialGradient>
      </defs>

      {/* Luminous golden aura */}
      <circle cx="18" cy="21" r="14" fill={`url(#${auraId})`} />

      {/* Tiny warm sparkle rays */}
      <path
        d="M5.5 23.5H8M28 23.5H30.5M18 31.5V33.5"
        stroke="#F59E0B"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.8"
      />

      {/* Iridescent wings */}
      <ellipse
        cx="11.2"
        cy="13.8"
        rx="6.8"
        ry="3.8"
        transform="rotate(-26 11.2 13.8)"
        fill="#E0F2FE"
        stroke="#0284C7"
        strokeWidth="1.5"
      />
      <ellipse
        cx="11.5"
        cy="13.5"
        rx="3.8"
        ry="1.7"
        transform="rotate(-26 11.5 13.5)"
        fill="#FFFFFF"
        opacity="0.75"
      />
      <ellipse
        cx="24.8"
        cy="13.8"
        rx="6.8"
        ry="3.8"
        transform="rotate(26 24.8 13.8)"
        fill="#E0F2FE"
        stroke="#0284C7"
        strokeWidth="1.5"
      />
      <ellipse
        cx="24.5"
        cy="13.5"
        rx="3.8"
        ry="1.7"
        transform="rotate(26 24.5 13.5)"
        fill="#FFFFFF"
        opacity="0.75"
      />

      {/* Antennae */}
      <path d="M15.8 8.8 Q13.5 5.2 11.2 5.8" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M20.2 8.8 Q22.5 5.2 24.8 5.8" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="11" cy="5.8" r="1.1" fill="#F59E0B" />
      <circle cx="25" cy="5.8" r="1.1" fill="#F59E0B" />

      {/* Cute head & eyes */}
      <circle cx="18" cy="11.8" r="4.2" fill="#334155" stroke="#1E293B" strokeWidth="1.3" />
      <circle cx="16.4" cy="11.4" r="1" fill="#FFFFFF" />
      <circle cx="19.6" cy="11.4" r="1" fill="#FFFFFF" />

      {/* Glowing golden lantern abdomen */}
      <ellipse
        cx="18"
        cy="21.8"
        rx="6.2"
        ry="7.6"
        fill={`url(#${glowId})`}
        stroke="#B45309"
        strokeWidth="1.6"
      />
      <ellipse cx="16" cy="19.6" rx="2.1" ry="2.8" fill="#FEF9C3" opacity="0.92" />
      <circle cx="15.8" cy="18.6" r="1" fill="#FFFFFF" />
    </svg>
  );
};
