import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false }) => {
  return (
    <div className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <div className="w-8 h-8 rounded-lg bg-[#9275D8] flex items-center justify-center shrink-0">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 6.5H19L8.5 17.5H20"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="19" cy="6.5" r="1.8" fill="#EDE7FA" />
        </svg>
      </div>
      {!compact && (
        <span className="font-display text-[19px] font-bold tracking-tight text-[#242234]">
          Gate<span className="text-[#9275D8]">Z</span>
        </span>
      )}
    </div>
  );
};
