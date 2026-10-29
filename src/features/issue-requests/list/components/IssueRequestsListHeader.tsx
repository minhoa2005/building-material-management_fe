import React from 'react';
import { ExportOutlined, PlusOutlined, FileExcelOutlined, ShopOutlined } from '@ant-design/icons';
import { Button, Tag } from '@shared/ui';
import { useNavigate } from 'react-router-dom';

interface IssueRequestsListHeaderProps {
  isWarehouse: boolean;
  isSales: boolean;
  assignedWarehouseName?: string;
  kpiCounts: {
    total: number;
    pending: number;
    picking: number;
    dispatched: number;
    delivered: number;
    draft: number;
  };
  onExportExcel: () => void;
}

export const IssueRequestsListHeader: React.FC<IssueRequestsListHeaderProps> = React.memo(({
  isWarehouse,
  isSales,
  assignedWarehouseName,
  kpiCounts,
  onExportExcel,
}) => {
  const navigate = useNavigate();

  const screenCode = isSales ? 'M-S05' : isWarehouse ? 'M-N33' : 'M-S05 · M-N33';

  return (
    <div className="flex flex-col gap-4 border-b border-border-divider pb-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/10 text-brand">
            <ExportOutlined className="text-xl" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-text-main sm:text-2xl">
                {isWarehouse ? 'Hàng Đợi Soạn Hàng & Xuất Kho' : 'Yêu Cầu Xuất Kho'}
              </h1>
              <Tag className="border-0 bg-brand/10 font-mono text-xs font-semibold text-brand">
                {screenCode}
              </Tag>
              {isWarehouse && assignedWarehouseName && (
                <Tag className="flex items-center gap-1 border-0 bg-amber-50 text-xs font-medium text-amber-800">
                  <ShopOutlined className="text-xs" />
                  {assignedWarehouseName}
                </Tag>
              )}
            </div>
            <p className="text-xs text-text-muted sm:text-sm">
              {isWarehouse
                ? `Danh sách lệnh cần chuẩn bị, soạn hàng và đóng gói xuất giao tại ${assignedWarehouseName || 'kho trực thuộc'}`
                : 'Theo dõi, lập phiếu và điều phối tiến độ giao gạch ốp lát tới công trình & khách hàng'}
            </p>
          </div>
        </div>

        {/* Quick KPI stats preview */}
        <div className="flex flex-wrap items-center gap-3 pt-2 text-xs text-text-secondary">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-bg-card px-2.5 py-1 font-medium border border-border-divider">
            Tổng số: <strong className="text-text-main font-semibold">{kpiCounts.total}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-50 px-2.5 py-1 font-medium text-amber-800 border border-amber-200">
            Chờ xuất: <strong className="font-semibold">{kpiCounts.pending}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2.5 py-1 font-medium text-blue-800 border border-blue-200">
            Đang soạn: <strong className="font-semibold">{kpiCounts.picking}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-50 px-2.5 py-1 font-medium text-slate-700 border border-slate-200">
            Đã xuất: <strong className="font-semibold">{kpiCounts.dispatched}</strong>
          </span>
          {!isWarehouse && kpiCounts.draft > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-gray-100 px-2.5 py-1 font-medium text-gray-700 border border-gray-200">
              Bản nháp: <strong className="font-semibold">{kpiCounts.draft}</strong>
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
        <Button
          variant="secondary"
          onClick={onExportExcel}
          className="flex items-center gap-1.5 text-xs font-semibold"
        >
          <FileExcelOutlined className="text-sm text-green-700" />
          Xuất Excel
        </Button>

        {isSales && (
          <Button
            variant="primary"
            onClick={() => navigate('/issue-requests/create')}
            className="flex items-center gap-1.5 text-xs font-semibold"
          >
            <PlusOutlined className="text-sm" />
            Tạo yêu cầu xuất
          </Button>
        )}
      </div>
    </div>
  );
});

IssueRequestsListHeader.displayName = 'IssueRequestsListHeader';
