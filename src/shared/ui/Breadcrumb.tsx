import {
  Breadcrumb as AntBreadcrumb,
  type BreadcrumbProps as AntBreadcrumbProps,
  type BreadcrumbItemProps,
} from 'antd';
import type { BreadcrumbItemType } from 'antd/es/breadcrumb/Breadcrumb';
import clsx from 'clsx';
import type { FC } from 'react';

export type BreadcrumbProps = AntBreadcrumbProps;
export type { BreadcrumbItemType, BreadcrumbItemProps };

/**
 * Đường dẫn điều hướng phân cấp (Breadcrumb):
 * Giúp người dùng biết vị trí hiện tại trong hệ thống phân cấp trang và dễ dàng quay lại các cấp cha.
 */
export const Breadcrumb: FC<BreadcrumbProps> = ({ className, ...props }) => (
  <AntBreadcrumb className={clsx(className)} {...props} />
);
