import React from 'react';

interface VegIndicatorProps {
  isVeg: boolean;
  size?: 'sm' | 'md';
  withLabel?: boolean;
  lightSurface?: boolean;
}

export const VegIndicator: React.FC<VegIndicatorProps> = ({
  isVeg,
  size = 'sm',
  withLabel = false,
  lightSurface = false,
}) => {
  const boxClass = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const dotClass = size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2';
  const colorBorder = isVeg ? 'border-emerald-700' : 'border-red-700';
  const colorDot = isVeg ? 'bg-emerald-700' : 'bg-red-700';
  const labelText = isVeg ? 'Veg' : 'Non-Veg';

  return (
    <span className="inline-flex items-center gap-1.5 shrink-0" title={labelText}>
      <span
        className={`${boxClass} inline-flex items-center justify-center border ${colorBorder} bg-transparent rounded-[2px]`}
        aria-hidden="true"
      >
        <span className={`${dotClass} rounded-full ${colorDot}`} />
      </span>
      {withLabel && (
        <span
          className={`text-[11px] font-medium whitespace-nowrap ${
            lightSurface ? 'text-[#5C4033]' : 'text-[#C8B9A6]'
          }`}
        >
          {labelText}
        </span>
      )}
    </span>
  );
};
