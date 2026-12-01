import React, { useId } from 'react';

interface AppLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  variant?: 'icon' | 'badge' | 'full';
  className?: string;
  showText?: boolean;
}

export const AppLogo: React.FC<AppLogoProps> = ({
  size = 'md',
  variant = 'badge',
  className = '',
  showText = false,
}) => {
  const sizeMap = {
    xs: { px: 24, textSize: 'text-xs', subSize: 'text-[9px]' },
    sm: { px: 32, textSize: 'text-sm', subSize: 'text-[10px]' },
    md: { px: 42, textSize: 'text-base', subSize: 'text-xs' },
    lg: { px: 54, textSize: 'text-lg', subSize: 'text-xs' },
    xl: { px: 68, textSize: 'text-2xl', subSize: 'text-sm' },
    '2xl': { px: 88, textSize: 'text-3xl', subSize: 'text-base' },
  };

  const { px, textSize, subSize } = sizeMap[size];
  // Sayfada birden fazla logo olduğunda çizim kimlikleri çakışmasın
  const uid = useId().replace(/:/g, '');

  // Autism Awareness Puzzle Piece + Joyful Child Figure Vector
  const renderIconSvg = () => (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full drop-shadow-xs"
    >
      <defs>
        {/* Background gradient */}
        <linearGradient id={`puzzleBgGrad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#11635B" />
          <stop offset="50%" stopColor="#137A6E" />
          <stop offset="100%" stopColor="#43AE9F" />
        </linearGradient>

        {/* Puzzle piece gradient (Cyan to Emerald) */}
        <linearGradient id={`puzzlePieceGrad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>

        {/* Child golden warmth gradient */}
        <linearGradient id={`childGoldGrad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>

        {/* Soft shadow for depth */}
        <filter id={`puzzleShadow-${uid}`} x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#2E2118" floodOpacity="0.25" />
        </filter>
      </defs>

      {/* 1. Base Squircle Badge */}
      {variant === 'badge' && (
        <>
          <rect width="100" height="100" rx="26" fill={`url(#puzzleBgGrad-${uid})`} />
          <rect
            x="1"
            y="1"
            width="98"
            height="98"
            rx="25"
            stroke="rgba(255, 255, 255, 0.2)"
            strokeWidth="1.5"
          />
        </>
      )}

      {/* 2. Autism Awareness Puzzle Piece Shape (Smooth rounded modern jigsaw piece) */}
      {/* Centered with top tab and right tab, left indentation and bottom indentation */}
      <g transform="translate(15, 15) scale(0.70)" filter={`url(#puzzleShadow-${uid})`}>
        {/* Puzzle Piece Body in crisp clean white / soft translucent backdrop */}
        <path
          d="
            M 24 16
            H 38
            C 38 6, 44 0, 50 0
            C 56 0, 62 6, 62 16
            H 76
            A 8 8 0 0 1 84 24
            V 38
            C 94 38, 100 44, 100 50
            C 100 56, 94 62, 84 62
            V 76
            A 8 8 0 0 1 76 84
            H 62
            C 62 74, 56 68, 50 68
            C 44 68, 38 74, 38 84
            H 24
            A 8 8 0 0 1 16 76
            V 62
            C 26 62, 32 56, 32 50
            C 32 44, 26 38, 16 38
            V 24
            A 8 8 0 0 1 24 16
            Z
          "
          fill="#FFFFFF"
          fillOpacity={variant === 'badge' ? 0.96 : 0.9}
        />

        {/* Puzzle interior accent ring / pattern */}
        <path
          d="
            M 28 20
            H 38
            C 38 10, 44 4, 50 4
            C 56 4, 62 10, 62 20
            H 72
            A 4 4 0 0 1 76 24
            V 38
            C 86 38, 92 44, 92 50
            C 92 56, 86 62, 76 62
            V 72
            A 4 4 0 0 1 72 76
            H 62
            C 62 66, 56 60, 50 60
            C 44 60, 38 66, 38 76
            H 28
            A 4 4 0 0 1 24 72
            V 62
            C 34 62, 40 56, 40 50
            C 40 44, 34 38, 24 38
            V 24
            A 4 4 0 0 1 28 20
            Z
          "
          stroke="#E2E8F0"
          strokeWidth="1"
          fill="none"
        />

        {/* 3. Joyful Child Figure Standing & Reaching with Open Arms */}
        {/* Child Head (Bright Golden Sun of Potential & Happiness) */}
        <circle cx="50" cy="34" r="8" fill={`url(#childGoldGrad-${uid})`} />

        {/* Sparkle of Hope in Child's Crown */}
        <circle cx="52" cy="32" r="2.5" fill="#FFFFFF" />

        {/* Child Body & Joyful Arms reaching in a celebratory 'Y' shape */}
        {/* Arms (Curved embracing upward reach) */}
        <path
          d="M 32 40 C 37 49, 44 51, 50 51 C 56 51, 63 49, 68 40"
          stroke="#137A6E"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Torso */}
        <path
          d="M 50 49 V 63"
          stroke="#137A6E"
          strokeWidth="5.5"
          strokeLinecap="round"
        />

        {/* Legs (Active, joyful stance) */}
        <path
          d="M 42 75 L 50 63 L 58 75"
          stroke="#137A6E"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Supporting Mini Heart / Sparkle under Child */}
        <circle cx="50" cy="51" r="3" fill="#F59E0B" />
      </g>
    </svg>
  );

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      {/* Icon Emblem */}
      <div
        style={{ width: `${px}px`, height: `${px}px` }}
        className="shrink-0 relative select-none transition-transform duration-200 hover:scale-105"
      >
        {renderIconSvg()}
      </div>

      {/* Brand Typography */}
      {showText && (
        <div className="min-w-0 flex flex-col justify-center">
          <span className={`font-black tracking-tight text-slate-900 dark:text-white leading-tight ${textSize}`}>
            ReHa<span className="text-blue-600 dark:text-blue-400">Takip</span>
          </span>
          <span className={`text-slate-500 dark:text-slate-400 font-semibold leading-none truncate ${subSize}`}>
            Özel Eğitim & Otizm Seans Yönetimi
          </span>
        </div>
      )}
    </div>
  );
};
