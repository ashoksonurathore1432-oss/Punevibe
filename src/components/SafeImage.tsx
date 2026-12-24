import React, { useEffect, useState } from 'react';
import { Coffee } from 'lucide-react';
import { resolveAssetUrl } from '../shared/assetUrl.ts';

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
  const resolvedSrc = resolveAssetUrl(src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolvedSrc]);

  if (!resolvedSrc || failed) {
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
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
};
