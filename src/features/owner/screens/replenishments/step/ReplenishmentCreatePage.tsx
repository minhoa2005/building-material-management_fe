import { CheckSquareOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-accountant-replenishment-create.md
export const ReplenishmentCreatePage: FC = () => (
  <ScreenSkeleton
    screenId='M-K08'
    title='Tạo Yêu Cầu Bổ Sung Hàng'
    icon={<CheckSquareOutlined />}
    breadcrumbItems={[{ title: 'Bổ Sung Hàng', path: '/replenishments' }, 'Tạo Yêu Cầu Bổ Sung Hàng']}
    workflow='screen-accountant-replenishment-create'
  />
);
