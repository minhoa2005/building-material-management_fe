import { DragOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-warehouse-location-moves.md
export const LocationMovesListPage: FC = () => (
  <ScreenSkeleton
    screenId='M-N19'
    title='Chuyển Vị Trí Trong Kho'
    icon={<DragOutlined />}
    breadcrumbItems={['Chuyển Vị Trí Trong Kho']}
    workflow='screen-warehouse-location-moves'
  />
);
