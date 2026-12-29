import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'hero';
  showTagline?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showTagline = false,
  className = '',
}) => {
  const iconDim =
    size === 'sm' ? 'h-8 w-8' : size === 'md' ? 'h-10 w-10' : size === 'lg' ? 'h-14 w-14' : 'h-16 w-16 sm:h-20 sm:w-20';
  const textSize =
    size === 'sm'
      ? 'text-base tracking-[0.22em]'
      : size === 'md'
      ? 'text-lg tracking-[0.24em]'
      : size === 'lg'
      ? 'text-2xl sm:text-3xl tracking-[0.26em]'
      : 'text-3xl sm:text-5xl tracking-[0.28em]';

  return (
    <div className={`inline-flex items-center gap-3.5 select-none ${className}`}>
      <div className={`relative shrink-0 ${iconDim}`}>
        <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-electric-purple/40 to-electric-blue/30 blur-md opacity-80" />
        <svg viewBox="0 0 64 64" fill="none" className="relative h-full w-full drop-shadow-lg">
          <defs>
            <linearGradient id="hsLogoGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#c084fc" />
              <stop offset="50%" stopColor="#818cf8" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
          </defs>
          <rect
            x="2"
            y="2"
            width="60"
            height="60"
            rx="16"
            fill="#0a0a14"
            stroke="url(#hsLogoGrad)"
            strokeOpacity="0.65"
            strokeWidth="2"
          />
          <path
            d="M16 19V45M16 32H30M30 19V45"
            stroke="#FFFFFF"
            strokeWidth="4.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M48 23.5C46.8 20.6 44 19 40.5 19C36.8 19 34 21.3 34 24.5C34 31.8 49 28.4 49 37.5C49 41.8 45.2 45 40.2 45C36.4 45 33.4 43.2 32.3 40.2"
            stroke="url(#hsLogoGrad)"
            strokeWidth="4.4"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span className={`font-display font-bold text-white whitespace-nowrap ${textSize}`}>
          HS <span className="accent-text">CREATION</span>
        </span>
        {showTagline && (
          <span className="mt-1.5 text-[10px] sm:text-xs font-mono uppercase tracking-[0.34em] text-white/45">
            Interactive Multiplayer Studio
          </span>
        )}
      </div>
    </div>
  );
};
