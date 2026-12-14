import React from 'react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  isLight?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ size = 'md', showTagline = true, isLight = false }) => {
  const iconSizes = {
    sm: 32,
    md: 44,
    lg: 64
  };

  const titleSizes = {
    sm: 'text-lg',
    md: 'text-2xl',
    lg: 'text-4xl'
  };

  const s = iconSizes[size];

  return (
    <div className="flex items-center gap-3">
      {/* Premium Emblem: Shield + Pin + Forward Guidance Arrow */}
      <svg
        width={s}
        height={s}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="flex-shrink-0 drop-shadow-md transition-transform hover:scale-105 duration-300"
      >
        <defs>
          <linearGradient id="shieldGrad" x1="10" y1="10" x2="90" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#123B5D" />
            <stop offset="100%" stopColor="#087F72" />
          </linearGradient>
          <linearGradient id="arrowGrad" x1="40" y1="30" x2="80" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF9B32" />
            <stop offset="100%" stopColor="#FF6B00" />
          </linearGradient>
          <linearGradient id="pinGrad" x1="30" y1="20" x2="70" y2="70" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#087F72" />
            <stop offset="100%" stopColor="#0B9E8E" />
          </linearGradient>
        </defs>

        {/* Outer Protective Shield */}
        <path
          d="M50 8C65 14 84 15 88 22C88 56 68 84 50 94C32 84 12 56 12 22C16 15 35 14 50 8Z"
          fill="url(#shieldGrad)"
          stroke="#FFFFFF"
          strokeWidth="2.5"
        />

        {/* Inner Protective Halo */}
        <path
          d="M50 16C62 21 76 22 80 27C80 54 64 76 50 84C36 76 20 54 20 27C24 22 38 21 50 16Z"
          fill="#123B5D"
          opacity="0.65"
        />

        {/* Location Pin Core */}
        <path
          d="M50 24C41.7 24 35 30.7 35 39C35 50.5 50 67 50 67C50 67 65 50.5 65 39C65 30.7 58.3 24 50 24Z"
          fill="url(#pinGrad)"
        />

        {/* Forward Guidance Chevron / Charioteer's Guiding Wing */}
        <path
          d="M44 48L60 38L47 30L51 38L44 48Z"
          fill="url(#arrowGrad)"
          stroke="#FFFFFF"
          strokeWidth="1.2"
        />

        {/* Center Golden Pivot / Shield Crest */}
        <circle cx="50" cy="38" r="4.5" fill="#FFD166" stroke="#123B5D" strokeWidth="1.5" />
      </svg>

      {/* Brand Typography */}
      <div className="flex flex-col text-left leading-none">
        <div className="flex items-baseline gap-2">
          <span
            className={`font-black tracking-tight ${titleSizes[size]} ${
              isLight ? 'text-white' : 'text-[#123B5D]'
            }`}
          >
            SAARATHI
          </span>
          <span
            className={`font-bold font-serif ${size === 'lg' ? 'text-2xl' : 'text-sm'} text-[#087F72]`}
          >
            సారథి
          </span>
        </div>
        {showTagline && (
          <span
            className={`text-xs font-medium tracking-wide mt-1 ${
              isLight ? 'text-gray-200' : 'text-gray-600'
            }`}
          >
            Your Trusted Companion • ప్రతి అవసరానికి ఒకే వేదిక
          </span>
        )}
      </div>
    </div>
  );
};
