import { SwapOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-warehouse-transfer-detail.md
export const TransferDetailPage: FC = () => (
  <ScreenSkeleton
    screenId='M-N22 · UC-69'
    title='Chi Tiết Chuyển Kho'
    icon={<SwapOutlined />}
    breadcrumbItems={[{ title: 'Chuyển Kho', path: '/transfers' }, 'Chi Tiết Chuyển Kho']}
    workflow='screen-warehouse-transfer-detail'
  />
);
