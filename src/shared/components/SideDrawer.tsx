import { Drawer } from '@shared/ui';
import clsx from 'clsx';
import type { FC, ReactNode } from 'react';

export interface SideDrawerProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  /** Defaults to 480. */
  width?: number | string;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * The plain right-hand drawer for a workflow that is too long for a modal.
 * CONVENTIONS §11.7 keeps modals for destructive confirmations and short
 * mandatory actions; everything longer belongs here or inline.
 *
 * `AdvancedSearchDrawer` is not this — it hardcodes an apply/reset search footer.
 */
export const SideDrawer: FC<SideDrawerProps> = ({
  open,
  onClose,
  title,
  width = 480,
  footer,
  children,
  className,
}) => (
  <Drawer
    open={open}
    onClose={onClose}
    title={title}
    width={width}
    footer={footer}
    destroyOnHidden
    className={clsx(className)}
  >
    {children}
  </Drawer>
);
