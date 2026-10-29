import React from 'react';
import {
  DownloadOutlined,
  ReloadOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Button, PageHeader, Tag } from '@shared/ui';

export interface DefectiveGoodsListHeaderProps {
  isWarehouse: boolean;
  assignedWarehouseName?: string;
  onExportCsv: () => void;
  onRefresh: () => void;
}

export const DefectiveGoodsListHeader: React.FC<DefectiveGoodsListHeaderProps> = ({
  isWarehouse,
  assignedWarehouseName,
  onExportCsv,
  onRefresh,
}) => {
  return (
    <PageHeader
      className="p-0 bg-transparent"
      breadcrumbItems={[
        { title: 'Quản Lý Kho', path: '/inventory' },
        'Danh Sách Hàng Lỗi',
      ]}
      title={
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="p-1.5 rounded-lg bg-status-error/10 text-status-error">
            <WarningOutlined className="text-xl" />
          </span>
          <span className="text-2xl font-black text-text-main tracking-tight">
            Danh Sách Hàng Lỗi & Khuyết Tật Gạch
          </span>
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-brand/10 text-brand border border-border-brand/30">
            M-N11 • UC-51
          </span>
          {isWarehouse && assignedWarehouseName && (
            <Tag className="rounded-full px-2.5 py-0.5 text-xs font-semibold bg-bg-neutral text-text-secondary border-border-divider">
              Khu vực: {assignedWarehouseName}
            </Tag>
          )}
        </div>
      }
      subtitle={
        <div className="text-xs text-text-muted mt-1 leading-relaxed">
          Theo dõi, thẩm định và quản lý các biên bản gạch hư hỏng, nứt vỡ, lệch màu phát sinh từ nhập hàng, xuất kho, kiểm kê và khách trả.
        </div>
      }
      extra={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="md"
            leftIcon={<ReloadOutlined />}
            onClick={onRefresh}
            className="text-xs"
          >
            Làm mới
          </Button>
          <Button
            variant="outline"
            size="md"
            leftIcon={<DownloadOutlined />}
            onClick={onExportCsv}
            className="text-xs"
          >
            Xuất Excel / CSV
          </Button>
        </div>
      }
    />
  );
};
