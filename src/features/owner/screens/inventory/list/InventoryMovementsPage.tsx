import { HistoryOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-warehouse-inventory-movements.md
export const InventoryMovementsPage: FC = () => (
  <ScreenSkeleton
    screenId='M-N13'
    title='Lịch Sử Biến Động Tồn'
    icon={<HistoryOutlined />}
    breadcrumbItems={['Lịch Sử Biến Động Tồn']}
    workflow='screen-warehouse-inventory-movements'
  />
);
