import { DragOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-warehouse-location-move-detail.md
export const LocationMoveDetailPage: FC = () => (
  <ScreenSkeleton
    screenId='M-N20'
    title='Chi Tiết Phiếu Chuyển Vị Trí'
    icon={<DragOutlined />}
    breadcrumbItems={[{ title: 'Chuyển Vị Trí', path: '/location-moves' }, 'Chi Tiết Phiếu Chuyển Vị Trí']}
    workflow='screen-warehouse-location-move-detail'
  />
);
