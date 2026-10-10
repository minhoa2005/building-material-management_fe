import { DatabaseOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-warehouse-inventory.md
export const InventoryPage: FC = () => (
  <ScreenSkeleton
    screenId='M-N15 · M-K14 · M-S04'
    title='Tồn Kho Theo Lô / Vị Trí'
    icon={<DatabaseOutlined />}
    breadcrumbItems={['Tồn Kho Theo Lô / Vị Trí']}
    workflow='screen-warehouse-inventory'
  />
);
