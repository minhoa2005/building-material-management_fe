import { BarChartOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-warehouse-report-inventory-by-lot-location.md
export const InventoryByLotLocationReportPage: FC = () => (
  <ScreenSkeleton
    screenId='M-N30 · UC-103'
    title='Báo Cáo Tồn Theo Lô & Vị Trí'
    icon={<BarChartOutlined />}
    breadcrumbItems={['Báo Cáo Tồn Theo Lô & Vị Trí']}
    workflow='screen-warehouse-report-inventory-by-lot-location'
  />
);
