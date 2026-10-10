import { ShopOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-accountant-supplier-create.md
export const SupplierCreatePage: FC = () => (
  <ScreenSkeleton
    screenId='M-K05'
    title='Tạo Nhà Cung Cấp'
    icon={<ShopOutlined />}
    breadcrumbItems={[{ title: 'Nhà Cung Cấp', path: '/suppliers' }, 'Tạo Nhà Cung Cấp']}
    workflow='screen-accountant-supplier-create'
  />
);
