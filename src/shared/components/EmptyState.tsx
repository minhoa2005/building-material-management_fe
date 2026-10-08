import { Empty } from '@shared/ui';
import clsx from 'clsx';
import type { FC, ReactNode } from 'react';

export interface EmptyStateProps {
  description?: ReactNode;
  action?: ReactNode;
  /** 'simple' uses AntD's compact illustration — for inline panels and dropdowns. */
  variant?: 'default' | 'simple';
  className?: string;
}

export const EmptyState: FC<EmptyStateProps> = ({
  description = 'Không có dữ liệu',
  action,
  variant = 'default',
  className,
}) => (
  <Empty
    description={description}
    image={variant === 'simple' ? Empty.PRESENTED_IMAGE_SIMPLE : undefined}
    className={clsx(className)}
  >
    {action}
  </Empty>
);
