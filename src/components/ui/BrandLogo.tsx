import React, { useState } from 'react';

export const BRAND_LOGO_URL =
  'https://ik.imagekit.io/sentyaztie/Dicon.png?updatedAt=1750067621393';
export const CRM_BRAND_NAME = 'Sosapient CRM';

const SIZE_STYLES = {
  sm: {
    box: 'h-7 w-7 sm:h-8 sm:w-8 rounded-lg',
    img: 'h-full w-full object-contain',
    title: 'text-sm sm:text-[15px]',
    subtitle: 'text-[10px]',
    gap: 'gap-2 sm:gap-2.5',
  },
  md: {
    box: 'h-8 w-8 sm:h-9 sm:w-9 rounded-lg',
    img: 'h-full w-full object-contain',
    title: 'text-sm sm:text-base md:text-lg',
    subtitle: 'text-[10px] sm:text-[11px]',
    gap: 'gap-2 sm:gap-2.5',
  },
  lg: {
    box: 'h-9 w-9 sm:h-10 sm:w-10 rounded-xl',
    img: 'h-full w-full object-contain',
    title: 'text-base sm:text-lg md:text-xl',
    subtitle: 'text-[11px]',
    gap: 'gap-2.5 sm:gap-3',
  },
  xl: {
    box: 'h-10 w-10 sm:h-12 sm:w-12 rounded-xl',
    img: 'h-full w-full object-contain',
    title: 'text-xl sm:text-2xl lg:text-3xl',
    subtitle: 'text-xs sm:text-sm',
    gap: 'gap-3 sm:gap-4',
  },
} as const;

export function BrandLogo({
  size = 'md',
  showText = true,
  subtitle,
  className = '',
  textClassName = 'text-slate-900 dark:text-slate-100',
  subtitleClassName = 'text-slate-400 dark:text-slate-500',
  logoBoxClassName = 'bg-white dark:bg-slate-900/90 ring-1 ring-slate-200/80 dark:ring-slate-700/80 p-1 shadow-xs',
}: {
  size?: keyof typeof SIZE_STYLES;
  showText?: boolean;
  subtitle?: string;
  className?: string;
  textClassName?: string;
  subtitleClassName?: string;
  logoBoxClassName?: string;
}) {
  const [imgError, setImgError] = useState(false);
  const s = SIZE_STYLES[size];

  return (
    <span className={`inline-flex flex-row items-center ${s.gap} min-w-0 max-w-full ${className}`}>
      {/* Left Side: Brand Logo */}
      <span
        className={`${s.box} shrink-0 inline-flex items-center justify-center overflow-hidden ${
          imgError
            ? 'bg-[#635BDB] text-white font-display font-bold text-sm'
            : logoBoxClassName
        }`}
      >
        {imgError ? (
          <span aria-hidden="true">S</span>
        ) : (
          <img
            src={BRAND_LOGO_URL}
            alt={`${CRM_BRAND_NAME} logo`}
            loading="eager"
            decoding="async"
            onError={() => setImgError(true)}
            className={s.img}
          />
        )}
      </span>

      {/* Right Side: Brand Name Text */}
      {showText && (
        <span className="min-w-0 flex flex-col text-left leading-none">
          <span
            className={`font-display font-bold tracking-tight whitespace-nowrap truncate leading-tight ${s.title} ${textClassName}`}
          >
            {CRM_BRAND_NAME}
          </span>
          {subtitle && (
            <span
              className={`font-medium whitespace-nowrap truncate leading-none mt-0.5 ${s.subtitle} ${subtitleClassName}`}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
