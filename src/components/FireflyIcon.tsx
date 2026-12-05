import React from 'react';

interface FireflyIconProps {
  className?: string;
}

export const FireflyIcon: React.FC<FireflyIconProps> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    {/* Soft golden aura */}
    <circle cx="12" cy="14" r="8" fill="#FDE68A" fillOpacity="0.45" />
    {/* Delicate translucent wings */}
    <ellipse
      cx="8.5"
      cy="8.5"
      rx="4.2"
      ry="2.3"
      transform="rotate(-28 8.5 8.5)"
      fill="#E0F2FE"
      stroke="#38BDF8"
      strokeWidth="1.2"
    />
    <ellipse
      cx="15.5"
      cy="8.5"
      rx="4.2"
      ry="2.3"
      transform="rotate(28 15.5 8.5)"
      fill="#E0F2FE"
      stroke="#38BDF8"
      strokeWidth="1.2"
    />
    {/* Tiny head */}
    <circle cx="12" cy="8.5" r="2.2" fill="#475569" />
    {/* Glowing abdomen */}
    <ellipse cx="12" cy="14.5" rx="3.5" ry="4.5" fill="#FBBF24" stroke="#D97706" strokeWidth="1.3" />
    <circle cx="11.2" cy="13.5" r="1.1" fill="#FEF9C3" />
    {/* Antennae */}
    <path d="M10.8 6.6 Q9.5 4.8 8.5 5" stroke="#475569" strokeWidth="1.2" strokeLinecap="round" />
    <path d="M13.2 6.6 Q14.5 4.8 15.5 5" stroke="#475569" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);
