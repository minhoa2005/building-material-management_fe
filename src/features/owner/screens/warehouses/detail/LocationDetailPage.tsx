import { EnvironmentOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-warehouse-location-detail.md
export const LocationDetailPage: FC = () => (
  <ScreenSkeleton
    screenId='M-N18'
    title='Chi Tiết Vị Trí'
    icon={<EnvironmentOutlined />}
    breadcrumbItems={[{ title: 'Kho & Vị Trí', path: '/warehouses' }, 'Chi Tiết Vị Trí']}
    workflow='screen-warehouse-location-detail'
  />
);
