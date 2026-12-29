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

  // Gülen yıldız (public/icons altındaki ana ekran simgeleriyle aynı çizim)
  const renderIconSvg = () => (
    <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full drop-shadow-xs" aria-hidden="true">
      {variant === 'badge' && (
        <>
          <defs>
            <linearGradient id={`logoBg-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#1D4ED8" />
              <stop offset="1" stopColor="#38BDF8" />
            </linearGradient>
          </defs>
          <rect width="100" height="100" rx="24" fill={`url(#logoBg-${uid})`} />
        </>
      )}
      <path
        d="M50 20l9.4 19 21 3.1-15.2 14.8 3.6 20.9L50 68l-18.8 9.8 3.6-20.9L19.6 42.1l21-3.1z"
        fill="#FBBF24"
        stroke="#FBBF24"
        strokeWidth="9"
        strokeLinejoin="round"
      />
      <circle cx="42" cy="47" r="3.6" fill="#1E3A8A" />
      <circle cx="58" cy="47" r="3.6" fill="#1E3A8A" />
      <path d="M41 56c4 6 14 6 18 0" stroke="#1E3A8A" strokeWidth="4" strokeLinecap="round" />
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
