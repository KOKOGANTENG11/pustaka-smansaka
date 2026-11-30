import React from 'react';

interface LoadingSpinnerProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  text?: string;
  glowColor?: string;
  className?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = 'md',
  text,
  glowColor = '#1E3A8A',
  className = '',
}) => {
  const sizeMap = {
    xs: { dim: 18, stroke: 2 },
    sm: { dim: 24, stroke: 2.5 },
    md: { dim: 34, stroke: 3 },
    lg: { dim: 44, stroke: 3.5 },
    xl: { dim: 56, stroke: 4 },
  };

  const { dim, stroke } = sizeMap[size];
  const radius = (dim - stroke * 2) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className={`inline-flex flex-col items-center justify-center gap-2 select-none ${className}`}>
      <div className="relative flex items-center justify-center">
        <svg
          width={dim}
          height={dim}
          viewBox={`0 0 ${dim} ${dim}`}
          className="animate-spin duration-700 ease-linear text-[#1E3A8A] dark:text-[#3B82F6]"
        >
          <circle
            cx={dim / 2}
            cy={dim / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke}
            className="text-slate-200 dark:text-slate-800"
          />
          <circle
            cx={dim / 2}
            cy={dim / 2}
            r={radius}
            fill="none"
            stroke={glowColor === '#10b981' ? 'currentColor' : glowColor}
            strokeWidth={stroke}
            strokeDasharray={circumference}
            strokeDashoffset={circumference * 0.7}
            strokeLinecap="round"
          />
        </svg>
      </div>

      {text && (
        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
          {text}
        </span>
      )}
    </div>
  );
};
