import { BarcodeOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-warehouse-lot-detail.md
export const LotDetailPage: FC = () => (
  <ScreenSkeleton
    screenId='M-N05'
    title='Chi Tiết Lô Hàng'
    icon={<BarcodeOutlined />}
    breadcrumbItems={[{ title: 'Lô Hàng', path: '/lots' }, 'Chi Tiết Lô Hàng']}
    workflow='screen-warehouse-lot-detail'
  />
);
