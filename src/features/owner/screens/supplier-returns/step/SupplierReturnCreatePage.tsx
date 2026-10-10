import { RollbackOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-accountant-supplier-return-create.md
export const SupplierReturnCreatePage: FC = () => (
  <ScreenSkeleton
    screenId='M-K18'
    title='Tạo Yêu Cầu Trả Hàng NCC'
    icon={<RollbackOutlined />}
    breadcrumbItems={[{ title: 'Trả Hàng NCC', path: '/supplier-returns' }, 'Tạo Yêu Cầu Trả Hàng NCC']}
    workflow='screen-accountant-supplier-return-create'
  />
);
