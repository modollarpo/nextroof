'use client';

import React from 'react';
import Image from 'next/image';

export function NRLogoMark({ size = 48, className = '', white = false }: { size?: number; className?: string; white?: boolean }) {
  return (
    <Image 
      src={white ? "/logo-mark-white.svg" : "/logo-mark.svg"} 
      alt="NextRoof Mark" 
      className={className}
      width={size}
      height={size}
      style={{ height: size, width: 'auto' }}
    />
  );
}

export function NRLogoFull({ white = false, className = '' }: { white?: boolean; className?: string }) {
  return (
    <Image 
      src={white ? "/logo-white.svg" : "/logo.svg"} 
      alt="NextRoof Logo" 
      width={156}
      height={34}
      className={className}
      style={{ height: '34px', width: 'auto' }}
    />
  );
}
