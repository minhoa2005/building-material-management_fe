import { ShoppingOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-accountant-purchase-orders.md
export const PurchaseOrdersListPage: FC = () => (
  <ScreenSkeleton
    screenId='M-K10 · M-N07'
    title='Đơn Mua Hàng'
    icon={<ShoppingOutlined />}
    breadcrumbItems={['Đơn Mua Hàng']}
    workflow='screen-accountant-purchase-orders'
  />
);
