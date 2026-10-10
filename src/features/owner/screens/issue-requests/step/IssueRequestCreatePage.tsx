import { ExportOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-sales-issue-request-create.md
export const IssueRequestCreatePage: FC = () => (
  <ScreenSkeleton
    screenId='M-S07'
    title='Tạo Yêu Cầu Xuất Kho'
    icon={<ExportOutlined />}
    breadcrumbItems={[{ title: 'Yêu Cầu Xuất Kho', path: '/issue-requests' }, 'Tạo Yêu Cầu Xuất Kho']}
    workflow='screen-sales-issue-request-create'
  />
);
