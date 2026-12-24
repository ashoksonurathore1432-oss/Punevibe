import React, { useState } from 'react';
import { Coffee } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  fallbackTitle,
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#2B221B] via-[#1C1612] to-[#120F0C] text-[#C9A25E]/80 p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Coffee className="w-6 h-6 mb-1.5 opacity-80" strokeWidth={1.5} />
        <span className="font-serif text-xs tracking-wide text-[#E8DEC8]/90 line-clamp-2">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
};
