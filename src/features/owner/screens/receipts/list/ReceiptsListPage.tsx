import { ImportOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-warehouse-receipts.md
export const ReceiptsListPage: FC = () => (
  <ScreenSkeleton
    screenId='M-N09 · M-K12'
    title='Phiếu Nhập Kho'
    icon={<ImportOutlined />}
    breadcrumbItems={['Phiếu Nhập Kho']}
    workflow='screen-warehouse-receipts'
  />
);
