import React from 'react';

interface Point {
  x: number;
  y: number;
}

interface TutorHintProps {
  show: boolean;
  mode: 'drag' | 'tap';
  label: string;
  start?: Point;
  end?: Point;
  quiet?: boolean;
}

const HandPointer: React.FC = () => (
  <svg viewBox="0 0 64 72" className="tutor-hint-wing-svg" aria-hidden="true">
    {/* Soft magic sparkle beside fingertip */}
    <path
      d="M11 6 L12.6 10.4 L17 12 L12.6 13.6 L11 18 L9.4 13.6 L5 12 L9.4 10.4 Z"
      fill="#FACC15"
      stroke="#D97706"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    {/* Classic friendly cartoon hand pointing upward onto the letter card */}
    <g transform="rotate(-10 26 16)">
      {/* Glove / hand body */}
      <path
        d="M21 10 C21 6.5 23.8 4 27 4 C30.2 4 33 6.5 33 10 V27 C34.6 25.4 37.2 25.4 39 27 C40.5 28.4 41.2 29.8 41.4 31 C43 29.6 45.6 29.8 47.4 31.4 C49.1 33 49.6 34.8 49.6 36.8 C51.2 35.8 53.6 36.4 54.8 38.4 C55.6 39.8 55.8 42.2 55.4 45.2 C54.7 50.6 51.8 55 46.5 56.8 L24 56.8 C19.5 55.2 17 51.2 16 46 L11.5 36.5 C10 33.4 11 30.2 13.6 29 C16 27.9 18.8 29 20.4 31.8 L21 33 Z"
        fill="#FFFDF9"
        stroke="#5B21B6"
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* Curled finger creases */}
      <path
        d="M33 27 V36 M41.4 31 V38 M49.6 36.8 V42"
        fill="none"
        stroke="#7C3AED"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      {/* Subtle fingertip highlight */}
      <rect x="24" y="7" width="6" height="5" rx="2.5" fill="#FDE68A" opacity="0.85" />
      {/* Storybook sleeve cuff */}
      <rect
        x="21"
        y="56"
        width="28"
        height="10"
        rx="4.5"
        fill="#DDD6FE"
        stroke="#5B21B6"
        strokeWidth="2.8"
      />
    </g>
  </svg>
);

export const TutorHint: React.FC<TutorHintProps> = ({
  show,
  mode,
  label,
  start,
  end,
  quiet = false,
}) => {
  if (!show) return null;

  const from = start || end || { x: 0, y: 0 };
  const to = end || start || from;
  const trailWidth = Math.max(0, Math.round(to.x - from.x));

  return (
    <div
      className={`tutor-hint ${mode === 'drag' ? 'tutor-hint-drag' : 'tutor-hint-tap'} ${
        quiet ? 'tutor-hint-quiet' : ''
      }`}
      style={
        {
          '--hint-x1': `${from.x}px`,
          '--hint-y1': `${from.y}px`,
          '--hint-x2': `${to.x}px`,
          '--hint-y2': `${to.y}px`,
        } as React.CSSProperties
      }
      role="status"
      aria-live="polite"
    >
      <span className="tutor-hint-label">{label}</span>
      {mode === 'drag' ? (
        <>
          <span className="tutor-hint-start-ring" aria-hidden="true" />
          <span className="tutor-hint-end-ring" aria-hidden="true" />
          {trailWidth > 16 && (
            <span
              aria-hidden="true"
              className="tutor-hint-trail"
              style={{
                left: `${from.x + 18}px`,
                top: `${from.y}px`,
                width: `${Math.max(0, trailWidth - 36)}px`,
              }}
            />
          )}
          <span className="tutor-hint-wing" aria-hidden="true">
            <HandPointer />
          </span>
        </>
      ) : (
        <>
          <span className="tutor-hint-tap-ring" aria-hidden="true" />
          <span className="tutor-hint-wing tutor-hint-wing-tap" aria-hidden="true">
            <HandPointer />
          </span>
        </>
      )}
    </div>
  );
};
