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

const WingPointer: React.FC = () => (
  <svg viewBox="0 0 84 84" className="tutor-hint-wing-svg" aria-hidden="true">
    <path
      d="M16 54 C 7 40 12 20 30 12 C 45 5 64 12 70 29 C 75 43 65 56 51 60 L 39 64 L 32 78 L 25 76 L 30 61 C 24 60 19 58 16 54 Z"
      fill="#FFF9EF"
      stroke="#6D28D9"
      strokeWidth="4"
      strokeLinejoin="round"
    />
    <path d="M29 28 C 35 24 44 23 51 27" stroke="#A78BFA" strokeWidth="3" strokeLinecap="round" fill="none" />
    <path d="M27 38 C 35 33 47 32 56 36" stroke="#A78BFA" strokeWidth="3" strokeLinecap="round" fill="none" />
    <path d="M27 48 C 35 44 45 43 53 46" stroke="#C4B5FD" strokeWidth="3" strokeLinecap="round" fill="none" />
    <circle cx="29" cy="63" r="6" fill="#FBBF24" stroke="#B45309" strokeWidth="1.5" />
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
          <span className="tutor-hint-wing" aria-hidden="true">
            <WingPointer />
          </span>
        </>
      ) : (
        <>
          <span className="tutor-hint-tap-ring" aria-hidden="true" />
          <span className="tutor-hint-wing tutor-hint-wing-tap" aria-hidden="true">
            <WingPointer />
          </span>
        </>
      )}
    </div>
  );
};
