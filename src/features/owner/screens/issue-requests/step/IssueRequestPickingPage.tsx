import { CarryOutOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-warehouse-issue-picking.md
export const IssueRequestPickingPage: FC = () => (
  <ScreenSkeleton
    screenId='M-N34'
    title='Soạn Hàng & Xuất Kho'
    icon={<CarryOutOutlined />}
    breadcrumbItems={[{ title: 'Yêu Cầu Xuất Kho', path: '/issue-requests' }, 'Soạn Hàng & Xuất Kho']}
    workflow='screen-warehouse-issue-picking'
  />
);
