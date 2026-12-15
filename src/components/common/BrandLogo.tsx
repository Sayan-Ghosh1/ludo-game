import React from 'react';

export const BRAND_LOGO_URL =
  'https://ecicknslrwjspxxaclzu.supabase.co/storage/v1/object/public/logo/Gemini_Generated_Image_81vma281vma281vm.png';

interface BrandLogoProps {
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Displays the official LudoCrown Supabase brand logo framed cleanly around
 * its centered horizontal wordmark and crowned-die artwork.
 */
export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  const sizeClass = size === 'sm' ? 'h-9 w-[76px] rounded-lg' : 'h-10 sm:h-11 w-[86px] sm:w-[94px] rounded-xl';

  return (
    <span
      className={`inline-flex items-center justify-center overflow-hidden bg-[#FAFAFA] border border-white/15 shadow-[0_6px_20px_-6px_rgba(0,0,0,0.85)] shrink-0 ${sizeClass} ${className}`}
    >
      <img
        src={BRAND_LOGO_URL}
        alt="LudoCrown"
        loading="eager"
        decoding="async"
        className="w-full h-full object-cover object-center select-none pointer-events-none"
      />
    </span>
  );
}
