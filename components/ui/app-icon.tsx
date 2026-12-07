import React from 'react';

interface AppIconProps {
  className?: string;
  size?: number;
}

export const AppIcon: React.FC<AppIconProps> = ({ className = "", size = 32 }) => {
  return (
    <img 
      src="/brand/sinfuga-app-icon.svg"
      alt="SinFuga"
      width={size}
      height={size}
      className={`rounded-lg ${className}`}
    />
  );
}; 