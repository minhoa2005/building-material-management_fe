import React from 'react';
import {
  DownloadOutlined,
  ImportOutlined,
  InfoCircleOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { Button, PageHeader, Space, Tag, Tooltip } from '@shared/ui';

export interface ReceiptsListHeaderProps {
  isWarehouse: boolean;
  isAccountant: boolean;
  assignedWarehouseName?: string;
  onRefresh: () => void;
  onExportCsv: () => void;
  filteredCount: number;
}

export const ReceiptsListHeader: React.FC<ReceiptsListHeaderProps> = ({
  isWarehouse,
  isAccountant,
  assignedWarehouseName,
  onRefresh,
  onExportCsv,
  filteredCount,
}) => {
  return (
    <PageHeader
      title={
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <ImportOutlined className="text-[#11025e] text-xl" />
            <span className="text-xl font-bold text-slate-800">
              Danh Sách Phiếu Nhập Kho
            </span>
          </div>

          {isWarehouse && assignedWarehouseName && (
            <Tag color="purple" className="font-medium text-xs">
              Kho phụ trách: {assignedWarehouseName}
            </Tag>
          )}

          {isAccountant && (
            <Tag color="blue" className="font-medium text-xs">
              Chế độ đối soát Kế toán (M-K12)
            </Tag>
          )}

          <Tooltip title="Phiếu nhập kho được khởi tạo từ Đơn mua hàng (PO) đã duyệt. Thủ kho thực hiện kiểm hàng và nghiệm thu theo quy trình UC-36 → UC-40.">
            <InfoCircleOutlined className="text-slate-400 hover:text-slate-600 text-sm cursor-pointer" />
          </Tooltip>
        </div>
      }
      subtitle={
        <span className="text-xs text-slate-500">
          Theo dõi tiến độ kiểm hàng thực tế, phát hiện chênh lệch và hoàn tất nhập kho vào từng vị trí lưu trữ
        </span>
      }
      breadcrumbItems={[{ title: 'Phiếu Nhập Kho' }]}
      extra={
        <Space size="middle">
          <Button
            icon={<ReloadOutlined />}
            onClick={onRefresh}
            aria-label="Làm mới dữ liệu"
          >
            Làm mới
          </Button>

          <Button
            type="primary"
            icon={<DownloadOutlined />}
            onClick={onExportCsv}
            disabled={filteredCount === 0}
            aria-label="Xuất Excel"
          >
            Xuất Excel
          </Button>
        </Space>
      }
    />
  );
};
