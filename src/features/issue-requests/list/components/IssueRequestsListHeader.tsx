import React from 'react';
import { PlusOutlined, FileExcelOutlined } from '@ant-design/icons';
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

  const stats = [
    { label: 'Tổng số', value: kpiCounts.total },
    { label: 'Chờ xuất', value: kpiCounts.pending },
    { label: 'Đang soạn', value: kpiCounts.picking },
    { label: 'Đã xuất', value: kpiCounts.dispatched },
    ...(!isWarehouse && kpiCounts.draft > 0 ? [{ label: 'Bản nháp', value: kpiCounts.draft }] : []),
  ];

  return (
    <div className="flex flex-col gap-4 border-b border-border-divider pb-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold text-text-main sm:text-2xl">
              {isWarehouse ? 'Hàng đợi soạn hàng và xuất kho' : 'Yêu cầu xuất kho'}
            </h1>
            {isWarehouse && assignedWarehouseName && (
              <Tag className="border-border-divider bg-bg-surface text-xs font-medium text-text-secondary">
                {assignedWarehouseName}
              </Tag>
            )}
          </div>
          <p className="mt-1 text-sm text-text-secondary">
            {isWarehouse
              ? `Danh sách lệnh cần chuẩn bị, soạn hàng và đóng gói xuất giao tại ${assignedWarehouseName || 'kho trực thuộc'}`
              : 'Theo dõi, lập phiếu và điều phối tiến độ giao gạch ốp lát tới công trình và khách hàng'}
          </p>
        </div>

        <dl className="m-0 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-text-secondary">
          {stats.map((stat) => (
            <div key={stat.label} className="flex items-baseline gap-2">
              <dt>{stat.label}</dt>
              <dd className="m-0 font-semibold tabular-nums text-text-main">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="flex flex-wrap items-center gap-3 self-start sm:self-center">
        <Button
          variant="secondary"
          onClick={onExportExcel}
          className="flex items-center gap-2"
        >
          <FileExcelOutlined />
          Xuất Excel
        </Button>

        {isSales && (
          <Button
            variant="primary"
            onClick={() => navigate('/issue-requests/create')}
            className="flex items-center gap-2"
          >
            <PlusOutlined />
            Tạo yêu cầu xuất
          </Button>
        )}
      </div>
    </div>
  );
});

IssueRequestsListHeader.displayName = 'IssueRequestsListHeader';
