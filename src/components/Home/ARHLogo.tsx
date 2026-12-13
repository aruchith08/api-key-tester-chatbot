import React from 'react';

interface ARHLogoProps {
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

export const ARHLogo: React.FC<ARHLogoProps> = ({ className = '', size = 'md' }) => {
  const sizeClasses = {
    xs: 'h-7 sm:h-[34px] w-auto',
    sm: 'w-[96px] sm:w-[108px] md:w-[116px]',
    md: 'w-[128px] sm:w-[152px] md:w-[172px]',
    lg: 'w-[150px] sm:w-[180px] md:w-[205px]',
  };

  return (
    <div className={`relative flex items-center justify-center select-none ${className}`}>
      <img
        src="/assets/figma/arh-logo.png"
        alt="ARH Logo"
        className={`relative object-contain transition-transform duration-300 hover:scale-[1.02] ${sizeClasses[size]}`}
        loading="eager"
        draggable={false}
      />
    </div>
  );
};
