import { ExceptionOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-warehouse-defective-good-detail.md
export const DefectiveGoodDetailPage: FC = () => (
  <ScreenSkeleton
    screenId='M-N12'
    title='Chi Tiết Hàng Lỗi'
    icon={<ExceptionOutlined />}
    breadcrumbItems={[{ title: 'Hàng Lỗi', path: '/defective-goods' }, 'Chi Tiết Hàng Lỗi']}
    workflow='screen-warehouse-defective-good-detail'
  />
);
