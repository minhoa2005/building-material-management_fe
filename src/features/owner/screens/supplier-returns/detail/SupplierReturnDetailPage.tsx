import { RollbackOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-accountant-supplier-return-detail.md
export const SupplierReturnDetailPage: FC = () => (
  <ScreenSkeleton
    screenId='M-K19 · M-O10 · M-N28'
    title='Chi Tiết Trả Hàng NCC'
    icon={<RollbackOutlined />}
    breadcrumbItems={[{ title: 'Trả Hàng NCC', path: '/supplier-returns' }, 'Chi Tiết Trả Hàng NCC']}
    workflow='screen-accountant-supplier-return-detail'
  />
);
