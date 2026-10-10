import { NodeIndexOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-warehouse-lot-trace.md
export const LotTracePage: FC = () => (
  <ScreenSkeleton
    screenId='M-N23'
    title='Truy Xuất Nguồn Gốc Lô'
    icon={<NodeIndexOutlined />}
    breadcrumbItems={[{ title: 'Lô Hàng', path: '/lots' }, 'Truy Xuất Nguồn Gốc Lô']}
    workflow='screen-warehouse-lot-trace'
  />
);
