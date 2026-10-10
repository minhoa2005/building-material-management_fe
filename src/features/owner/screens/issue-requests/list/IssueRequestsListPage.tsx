import { ExportOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-sales-issue-requests.md
export const IssueRequestsListPage: FC = () => (
  <ScreenSkeleton
    screenId='M-S05 · M-N33'
    title='Yêu Cầu Xuất Kho'
    icon={<ExportOutlined />}
    breadcrumbItems={['Yêu Cầu Xuất Kho']}
    workflow='screen-sales-issue-requests'
  />
);
