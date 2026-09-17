import clsx from 'clsx';
import type { FC, HTMLAttributes, ReactNode } from 'react';

export interface PageContainerProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  className?: string;
}

export const PageContainer: FC<PageContainerProps> = ({ children, className, ...rest }) => (
  <div className={clsx('flex w-full flex-1 flex-col gap-2.5 p-3 min-h-0', className)} {...rest}>
    {children}
  </div>
);
