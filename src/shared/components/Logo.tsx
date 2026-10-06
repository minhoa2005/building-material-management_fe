import clsx from 'clsx';
import type { FC } from 'react';

import { branding } from '@config/branding';

export interface LogoProps {
  className?: string;
  width?: number;
  height?: number;
}

export const Logo: FC<LogoProps> = ({ className, width = 32, height = 28 }) => (
  <span
    role="img"
    aria-label={branding.productName}
    className={clsx('inline-flex items-center gap-2 select-none', className)}
  >
    <svg
      width={width}
      height={height}
      viewBox="0 0 120 90"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M15 45L45 75L105 15"
        stroke="#11025e"
        strokeWidth="16"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 25L35 55"
        stroke="#24128f"
        strokeWidth="16"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
    <span className="text-lg font-black tracking-wide text-text-main">{branding.productName}</span>
  </span>
);
