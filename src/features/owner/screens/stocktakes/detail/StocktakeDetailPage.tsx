import { AuditOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-warehouse-stocktake-detail.md
export const StocktakeDetailPage: FC = () => (
  <ScreenSkeleton
    screenId='M-N25'
    title='Chi Tiết Đợt Kiểm Kê'
    icon={<AuditOutlined />}
    breadcrumbItems={[{ title: 'Kiểm Kê', path: '/stocktakes' }, 'Chi Tiết Đợt Kiểm Kê']}
    workflow='screen-warehouse-stocktake-detail'
  />
);
