import { FileSearchOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-warehouse-inventory-movement-detail.md
export const InventoryMovementDetailPage: FC = () => (
  <ScreenSkeleton
    screenId='M-N14'
    title='Chi Tiết Biến Động'
    icon={<FileSearchOutlined />}
    breadcrumbItems={[{ title: 'Biến Động Tồn', path: '/inventory/movements' }, 'Chi Tiết Biến Động']}
    workflow='screen-warehouse-inventory-movement-detail'
  />
);
