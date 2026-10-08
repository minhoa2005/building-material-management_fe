import {
  Empty as AntEmpty,
  type EmptyProps as AntEmptyProps,
} from 'antd';
import clsx from 'clsx';
import type { FC } from 'react';

export type EmptyProps = AntEmptyProps;

type CompoundedEmpty = FC<EmptyProps> & {
  PRESENTED_IMAGE_DEFAULT: typeof AntEmpty.PRESENTED_IMAGE_DEFAULT;
  PRESENTED_IMAGE_SIMPLE: typeof AntEmpty.PRESENTED_IMAGE_SIMPLE;
};

/**
 * Trạng thái trống (Empty):
 * Hiển thị thông báo và hình minh họa khi không có dữ liệu hiển thị trong bảng, danh sách hoặc trang.
 */
export const Empty: CompoundedEmpty = Object.assign(
  (({ className, ...props }: EmptyProps) => (
    <AntEmpty className={clsx(className)} {...props} />
  )) as FC<EmptyProps>,
  {
    PRESENTED_IMAGE_DEFAULT: AntEmpty.PRESENTED_IMAGE_DEFAULT,
    PRESENTED_IMAGE_SIMPLE: AntEmpty.PRESENTED_IMAGE_SIMPLE,
  },
);
