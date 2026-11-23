import { Popover as AntPopover, type PopoverProps as AntPopoverProps } from 'antd';
import clsx from 'clsx';
import type { FC } from 'react';

/** Popover props, inherited from Ant Design. */
export type PopoverProps = AntPopoverProps;

/** Shared popover wrapper so features never import antd directly. */
export const Popover: FC<PopoverProps> = ({ className, ...props }) => (
  <AntPopover className={clsx(className)} {...props} />
);
