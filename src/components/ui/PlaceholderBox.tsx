import React, { useState } from 'react';
import { isSafeUrl } from '../../lib/commerce';

interface PlaceholderBoxProps {
  src?: string | null;
  alt: string;
  label: string;
  className?: string;
  roundedClass?: string;
}

export function PlaceholderBox({
  src,
  alt,
  label,
  className = '',
  roundedClass = 'rounded-[16px]',
}: PlaceholderBoxProps) {
  const [failed, setFailed] = useState(false);
  const validSrc = !failed && isSafeUrl(src, true) ? src : null;

  return (
    <div
      className={`relative overflow-hidden bg-[var(--placeholder)] flex items-center justify-center text-center select-none ${roundedClass} ${className}`}
    >
      {validSrc ? (
        <img
          src={validSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span className="text-[13px] font-medium text-[var(--muted)] px-3 leading-snug">
          {label}
        </span>
      )}
    </div>
  );
}
