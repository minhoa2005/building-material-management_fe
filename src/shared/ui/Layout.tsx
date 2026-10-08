import {
  Layout as AntLayout,
  type LayoutProps as AntLayoutProps,
  type SiderProps,
} from 'antd';
import clsx from 'clsx';
import type { FC } from 'react';

export type LayoutProps = AntLayoutProps;
export type { SiderProps };

type CompoundedLayout = FC<LayoutProps> & {
  Header: typeof AntLayout.Header;
  Footer: typeof AntLayout.Footer;
  Content: typeof AntLayout.Content;
  Sider: typeof AntLayout.Sider;
};

/**
 * Khung bố cục trang (Layout):
 * Phân chia cấu trúc cơ bản của ứng dụng web gồm Header, Sider, Content và Footer.
 */
export const Layout: CompoundedLayout = Object.assign(
  (({ className, ...props }: LayoutProps) => (
    <AntLayout className={clsx(className)} {...props} />
  )) as FC<LayoutProps>,
  {
    Header: AntLayout.Header,
    Footer: AntLayout.Footer,
    Content: AntLayout.Content,
    Sider: AntLayout.Sider,
  },
);
