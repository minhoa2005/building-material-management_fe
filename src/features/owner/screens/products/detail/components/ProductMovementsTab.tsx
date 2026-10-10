import React from 'react';
import { Card, Select, Table } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';

export interface StockMovementItem {
  key: string;
  date: string;
  docType: string;
  typeKey: string;
  warehouse: string;
  inQty: string;
  outQty: string;
  balance: string;
  performer: string;
}

export interface ProductMovementsTabProps {
  stockMovements: StockMovementItem[];
  docTypeFilter: string;
  onDocTypeFilterChange: (val: string) => void;
}

export const ProductMovementsTab: React.FC<ProductMovementsTabProps> = React.memo(({
  stockMovements,
  docTypeFilter,
  onDocTypeFilterChange,
}) => {
  const filteredMovements =
    docTypeFilter === 'all'
      ? stockMovements
      : stockMovements.filter((m) => m.typeKey === docTypeFilter);

  const columns: ColumnsType<StockMovementItem> = [
    { title: 'Ngày Giờ', dataIndex: 'date', key: 'date', width: 140 },
    { title: 'Chứng Từ Gốc', dataIndex: 'docType', key: 'docType' },
    { title: 'Kho Giao Dịch', dataIndex: 'warehouse', key: 'warehouse' },
    {
      title: 'SL Nhập (+)',
      dataIndex: 'inQty',
      key: 'inQty',
      width: 150,
      render: (v) => (
        <span className={v !== '—' ? 'text-status-success font-semibold' : 'text-text-muted'}>
          {v}
        </span>
      ),
    },
    {
      title: 'SL Xuất (-)',
      dataIndex: 'outQty',
      key: 'outQty',
      width: 150,
      render: (v) => (
        <span className={v !== '—' ? 'text-status-error font-semibold' : 'text-text-muted'}>
          {v}
        </span>
      ),
    },
    {
      title: 'Tồn Sau GD',
      dataIndex: 'balance',
      key: 'balance',
      width: 180,
      render: (v) => <span className="font-semibold text-brand font-mono">{v}</span>,
    },
    {
      title: 'Người Thực Hiện',
      dataIndex: 'performer',
      key: 'performer',
      width: 160,
    },
  ];

  return (
    <div className="space-y-4 pt-2">
      <Card className="border-border-divider shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-bold text-text-main">
              Nhật ký nhập - xuất - chuyển kho
            </h3>
            <p className="text-xs text-text-muted">
              Mọi biến động đều được lưu vết chi tiết theo chứng từ
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-text-muted">Loại chứng từ:</span>
            <Select
              value={docTypeFilter}
              onChange={(v) => onDocTypeFilterChange(v as string)}
              options={[
                { value: 'all', label: 'Tất cả loại giao dịch' },
                { value: 'export', label: 'Xuất bán khách hàng' },
                { value: 'import', label: 'Nhập mua từ NCC' },
                { value: 'transfer', label: 'Điều chuyển kho' },
              ]}
              className="w-52"
            />
          </div>
        </div>

        <Table
          columns={columns}
          dataSource={filteredMovements}
          rowKey="key"
          pagination={false}
        />
      </Card>
    </div>
  );
});

ProductMovementsTab.displayName = 'ProductMovementsTab';
