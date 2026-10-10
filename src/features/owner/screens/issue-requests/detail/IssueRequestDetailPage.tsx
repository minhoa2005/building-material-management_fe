import { ExportOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-sales-issue-request-detail.md
export const IssueRequestDetailPage: FC = () => (
  <ScreenSkeleton
    screenId='M-S06'
    title='Chi Tiết Yêu Cầu Xuất Kho'
    icon={<ExportOutlined />}
    breadcrumbItems={[{ title: 'Yêu Cầu Xuất Kho', path: '/issue-requests' }, 'Chi Tiết Yêu Cầu Xuất Kho']}
    workflow='screen-sales-issue-request-detail'
  />
);
