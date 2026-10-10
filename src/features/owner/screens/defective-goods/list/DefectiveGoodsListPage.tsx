import { WarningOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-warehouse-defective-goods.md
export const DefectiveGoodsListPage: FC = () => (
  <ScreenSkeleton
    screenId='M-N11'
    title='Hàng Lỗi'
    icon={<WarningOutlined />}
    breadcrumbItems={['Hàng Lỗi']}
    workflow='screen-warehouse-defective-goods'
  />
);
