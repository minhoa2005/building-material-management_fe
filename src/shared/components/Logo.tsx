import clsx from 'clsx';
import type { FC } from 'react';

import { branding } from '@config/branding';

export interface LogoProps {
  className?: string;
  width?: number;
  height?: number;
  showText?: boolean;
}

export const Logo: FC<LogoProps> = ({
  className,
  width = 34,
  height = 34,
  showText = true,
}) => (
  <span
    role="img"
    aria-label={branding.productName}
    className={clsx('inline-flex items-center gap-2.5 select-none', className)}
  >
    <svg
      width={width}
      height={height}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 drop-shadow-xs"
    >
      <rect width="36" height="36" rx="9" fill="#11025e" />
      {/* 4 Ceramic Tiles Grid */}
      <rect x="6" y="6" width="10.5" height="10.5" rx="2.5" fill="#ffffff" fillOpacity="0.95" />
      <rect x="19.5" y="6" width="10.5" height="10.5" rx="2.5" fill="#9686e5" />
      <rect x="6" y="19.5" width="10.5" height="10.5" rx="2.5" fill="#6e55d6" />
      <rect x="19.5" y="19.5" width="10.5" height="10.5" rx="2.5" fill="#ffffff" fillOpacity="0.85" />
    </svg>
    {showText && (
      <span className="flex flex-col leading-none">
        <span className="flex items-center text-[16px] font-black tracking-tight text-text-main">
          CERATILE
          <span className="ml-1 rounded bg-brand-light px-1 py-0.5 text-[11px] font-extrabold text-brand leading-none">
            ERP
          </span>
        </span>
        <span className="mt-0.5 text-[10px] font-semibold tracking-wider uppercase text-text-muted">
          Gạch &amp; VLXD
        </span>
      </span>
    )}
  </span>
);
