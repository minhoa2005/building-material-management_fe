import { FileDoneOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-warehouse-receipt-detail.md
export const ReceiptDetailPage: FC = () => (
  <ScreenSkeleton
    screenId='M-N10 · M-K13'
    title='Chi Tiết Phiếu Nhập'
    icon={<FileDoneOutlined />}
    breadcrumbItems={[{ title: 'Phiếu Nhập', path: '/receipts' }, 'Chi Tiết Phiếu Nhập']}
    workflow='screen-warehouse-receipt-detail'
  />
);
