import { DownloadOutlined, HistoryOutlined, ReloadOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { Button, PageHeader, Space, Tag } from '@shared/ui';

interface InventoryMovementsHeaderProps {
  isWarehouse: boolean;
  assignedWarehouseName?: string;
  onExportCsv: () => void;
  onRefresh: () => void;
}

export const InventoryMovementsHeader: FC<InventoryMovementsHeaderProps> = ({
  isWarehouse,
  assignedWarehouseName,
  onExportCsv,
  onRefresh,
}) => {
  return (
    <PageHeader
      icon={<HistoryOutlined className="text-brand-primary" />}
      title="Lịch Sử Biến Động Tồn"
      subtitle={
        <div className="flex flex-wrap items-center gap-2">
          <span>Nhật ký theo dõi biến động nhập, xuất, chuyển vị trí, kiểm kê và đổi trạng thái (UC-107)</span>
          {isWarehouse && assignedWarehouseName && (
            <Tag color="blue" className="ml-1 font-semibold">
              Khu vực: {assignedWarehouseName}
            </Tag>
          )}
        </div>
      }
      breadcrumbItems={[{ title: 'Biến Động Tồn' }]}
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
