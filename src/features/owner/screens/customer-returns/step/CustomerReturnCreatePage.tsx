import { UndoOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { ScreenSkeleton } from '@features/owner/components/ScreenSkeleton';

// Skeleton only — implement with .agents/workflows/screen-sales-return-create.md
export const CustomerReturnCreatePage: FC = () => (
  <ScreenSkeleton
    screenId='M-S08'
    title='Ghi Nhận Hàng Khách Trả'
    icon={<UndoOutlined />}
    breadcrumbItems={[{ title: 'Hàng Khách Trả', path: '/returns' }, 'Ghi Nhận Hàng Khách Trả']}
    workflow='screen-sales-return-create'
  />
);
