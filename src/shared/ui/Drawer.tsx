import { Drawer as AntDrawer, type DrawerProps as AntDrawerProps } from 'antd';
import clsx from 'clsx';
import type { FC } from 'react';

/**
 * Props của component Drawer (thừa hưởng từ Ant Design DrawerProps).
 */
export type DrawerProps = AntDrawerProps;

const DEFAULT_DRAWER_STYLES: DrawerProps['styles'] = {
  header: {
    padding: '16px 20px',
    borderBottom: '1px solid var(--color-border-divider, #e6e8f0)',
  },
  body: {
    padding: '20px',
  },
  footer: {
    padding: '12px 20px',
    borderTop: '1px solid var(--color-border-divider, #e6e8f0)',
  },
};

/**
 * Ngăn kéo hiển thị thông tin trượt từ cạnh màn hình (Drawer):
 * Thường dùng cho xem chi tiết, bộ lọc nâng cao hoặc biểu mẫu phụ.
 */
export const Drawer: FC<DrawerProps> = ({ className, styles, ...props }) => {
  const mergedStyles = typeof styles === 'object' && styles !== null
    ? {
        ...DEFAULT_DRAWER_STYLES,
        ...styles,
        header: {
          ...DEFAULT_DRAWER_STYLES?.header,
          ...('header' in styles ? styles.header : {}),
        },
        body: {
          ...DEFAULT_DRAWER_STYLES?.body,
          ...('body' in styles ? styles.body : {}),
        },
        footer: {
          ...DEFAULT_DRAWER_STYLES?.footer,
          ...('footer' in styles ? styles.footer : {}),
        },
      }
    : (styles ?? DEFAULT_DRAWER_STYLES);

  return (
    <AntDrawer
      className={clsx(className)}
      styles={mergedStyles}
      {...props}
    />
  );
};
