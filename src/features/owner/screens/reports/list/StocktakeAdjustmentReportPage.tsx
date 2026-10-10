import { BarChartOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-warehouse-report-stocktake-adjustment.md
export const StocktakeAdjustmentReportPage: FC = () => (
  <ScreenSkeleton
    screenId='M-N32 · UC-106'
    title='Báo Cáo Kiểm Kê & Điều Chỉnh'
    icon={<BarChartOutlined />}
    breadcrumbItems={['Báo Cáo Kiểm Kê & Điều Chỉnh']}
    workflow='screen-warehouse-report-stocktake-adjustment'
  />
);
