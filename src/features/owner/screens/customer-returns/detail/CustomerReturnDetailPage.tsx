import { UndoOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-sales-return-detail.md
export const CustomerReturnDetailPage: FC = () => (
  <ScreenSkeleton
    screenId='M-K16 · M-N36'
    title='Chi Tiết Hàng Khách Trả'
    icon={<UndoOutlined />}
    breadcrumbItems={[{ title: 'Hàng Khách Trả', path: '/returns' }, 'Chi Tiết Hàng Khách Trả']}
    workflow='screen-sales-return-detail'
  />
);
