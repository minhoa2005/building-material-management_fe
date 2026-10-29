import { DatabaseOutlined, DownloadOutlined, ReloadOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { Button, PageHeader, Space, Tag } from '@shared/ui';

interface InventoryListHeaderProps {
  role: string;
  isWarehouse: boolean;
  assignedWarehouseName?: string;
  onExportCsv: () => void;
  onRefresh: () => void;
}

export const InventoryListHeader: FC<InventoryListHeaderProps> = ({
  role,
  isWarehouse,
  assignedWarehouseName,
  onExportCsv,
  onRefresh,
}) => {
  const getSubtitle = () => {
    if (isWarehouse) {
      return 'Tra cứu tồn kho theo lô sản xuất, vị trí lưu trữ và quản lý trạng thái tồn (M-N15 • UC-47, 48, 49)';
    }
    if (role === 'accountant') {
      return 'Theo dõi số lượng, tuổi kho, giá vốn và tổng giá trị tài sản tồn kho theo lô (M-K14 • UC-47)';
    }
    if (role === 'sales') {
      return 'Tra cứu khả dụng tồn kho theo lô, tone màu, cỡ gạch phục vụ tư vấn bán hàng (M-S04 • UC-47)';
    }
    return 'Quản trị toàn diện tồn kho theo lô, vị trí, giá vốn và trạng thái lưu kho (M-N15 • M-K14 • UC-47)';
  };

  return (
    <PageHeader
      icon={<DatabaseOutlined className="text-brand-primary" />}
      title="Tồn Kho Theo Lô / Vị Trí"
      subtitle={
        <div className="flex flex-wrap items-center gap-2">
          <span>{getSubtitle()}</span>
          {isWarehouse && assignedWarehouseName && (
            <Tag color="blue" className="ml-1 font-semibold">
              Khu vực: {assignedWarehouseName}
            </Tag>
          )}
        </div>
      }
      breadcrumbItems={[{ title: 'Tồn Kho' }]}
      extra={
        <Space size="middle">
          <Button
            icon={<ReloadOutlined />}
            onClick={onRefresh}
          >
            Làm mới
          </Button>
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            onClick={onExportCsv}
          >
            Xuất Excel
          </Button>
        </Space>
      }
    />
  );
};
