import { PlusSquareOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-warehouse-lot-create.md
export const LotCreatePage: FC = () => (
  <ScreenSkeleton
    screenId='M-N06'
    title='Tạo Lô Hàng'
    icon={<PlusSquareOutlined />}
    breadcrumbItems={[{ title: 'Lô Hàng', path: '/lots' }, 'Tạo Lô Hàng']}
    workflow='screen-warehouse-lot-create'
  />
);
