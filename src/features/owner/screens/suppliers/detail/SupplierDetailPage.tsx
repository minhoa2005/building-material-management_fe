import { ShopOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-accountant-supplier-detail.md
export const SupplierDetailPage: FC = () => (
  <ScreenSkeleton
    screenId='M-K06 · M-O07'
    title='Chi Tiết Nhà Cung Cấp'
    icon={<ShopOutlined />}
    breadcrumbItems={[{ title: 'Nhà Cung Cấp', path: '/suppliers' }, 'Chi Tiết Nhà Cung Cấp']}
    workflow='screen-accountant-supplier-detail'
  />
);
