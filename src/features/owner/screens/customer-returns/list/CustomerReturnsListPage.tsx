import { UndoOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-sales-returns.md
export const CustomerReturnsListPage: FC = () => (
  <ScreenSkeleton
    screenId='M-S09 · M-K15 · M-N35'
    title='Hàng Khách Trả'
    icon={<UndoOutlined />}
    breadcrumbItems={['Hàng Khách Trả']}
    workflow='screen-sales-returns'
  />
);
