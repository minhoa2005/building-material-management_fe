import { BarChartOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-accountant-report-purchase-receipt.md
export const PurchaseReceiptReportPage: FC = () => (
  <ScreenSkeleton
    screenId='M-K20 · UC-104'
    title='Báo Cáo Mua Hàng & Nhập Hàng'
    icon={<BarChartOutlined />}
    breadcrumbItems={['Báo Cáo Mua Hàng & Nhập Hàng']}
    workflow='screen-accountant-report-purchase-receipt'
  />
);
