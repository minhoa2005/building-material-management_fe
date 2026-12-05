import clsx from 'clsx';
import type { FC, HTMLAttributes, ReactNode } from 'react';

export interface PageContainerProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  className?: string;
}

export const PageContainer: FC<PageContainerProps> = ({ children, className, ...rest }) => (
  <div className={clsx('w-full min-w-0 flex-1 space-y-4 p-4 md:space-y-6 md:p-6', className)} {...rest}>
    {children}
  </div>
);
