import { FileTextOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-accountant-purchase-order-detail.md
export const PurchaseOrderDetailPage: FC = () => (
  <ScreenSkeleton
    screenId='M-K11 · M-N08'
    title='Chi Tiết Đơn Mua Hàng'
    icon={<FileTextOutlined />}
    breadcrumbItems={[{ title: 'Đơn Mua Hàng', path: '/purchase-orders' }, 'Chi Tiết Đơn Mua Hàng']}
    workflow='screen-accountant-purchase-order-detail'
  />
);
