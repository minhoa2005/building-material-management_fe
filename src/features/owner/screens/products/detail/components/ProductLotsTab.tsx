import React from 'react';
import { Card, Select, Table } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { TileLot } from '@features/owner/ownerTypes';

export interface ProductLotsTabProps {
  lots: TileLot[];
  warehouseFilter: string;
  onWarehouseFilterChange: (val: string) => void;
}

export const ProductLotsTab: React.FC<ProductLotsTabProps> = React.memo(({
  lots,
  warehouseFilter,
  onWarehouseFilterChange,
}) => {
  const filteredLots =
    warehouseFilter === 'all'
      ? lots
      : lots.filter((l) => l.warehouseName.includes(warehouseFilter));

  const columns: ColumnsType<TileLot> = [
    {
      title: 'Mã Lô',
      dataIndex: 'lotNumber',
      key: 'lotNumber',
      render: (v) => <span className="font-mono font-bold text-brand">{v}</span>,
    },
    { title: 'Tone Màu', dataIndex: 'colorTone', key: 'colorTone' },
    { title: 'Cỡ Gạch (Calibre)', dataIndex: 'calibre', key: 'calibre' },
    { title: 'Kho Lưu Trữ', dataIndex: 'warehouseName', key: 'warehouseName' },
    {
      title: 'Vị Trí Kệ',
      dataIndex: 'locationName',
      key: 'locationName',
      render: (loc) => (
        <span className="font-mono text-xs px-2 py-0.5 rounded bg-bg-neutral-pill border border-border-divider">
          {loc}
        </span>
      ),
    },
    {
      title: 'Tồn Khả Dụng',
      key: 'stock',
      render: (_, record: TileLot) => (
        <span className="font-semibold text-text-main">
          {record.remainingBoxes} hộp ({record.remainingSqm} m²)
        </span>
      ),
    },
    {
      title: 'Trạng Thái Chất Lượng',
      dataIndex: 'qualityStatus',
      key: 'qualityStatus',
      render: (st: string) => {
        if (st === 'quarantine') {
          return <span className="text-status-error font-semibold">Phong toả</span>;
        }
        if (st === 'monitoring') {
          return <span className="text-text-secondary font-semibold">Theo dõi</span>;
        }
        return <span className="text-status-success font-semibold">Bình thường</span>;
      },
    },
  ];

  return (
    <div className="space-y-4 pt-2">
      <Card className="border-border-divider shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-bold text-text-main">
              Phạm vi xem: Mọi kho trên toàn hệ thống (Độc quyền Store Owner)
            </h3>
            <p className="text-xs text-text-muted">
              Mỗi lô gạch bắt buộc phải cùng Tone màu và Cỡ hạt calibre
            </p>
          </div>

          {/* Filter warehouse */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-text-muted">Lọc kho:</span>
            <Select
              value={warehouseFilter}
              onChange={(v) => onWarehouseFilterChange(v as string)}
              options={[
                { value: 'all', label: 'Tất cả các kho' },
                { value: 'Hà Nội', label: 'Kho Hà Nội' },
                { value: 'Đông Anh', label: 'Kho Đông Anh' },
              ]}
              className="w-44"
            />
          </div>
        </div>

        <Table columns={columns} dataSource={filteredLots} rowKey="id" pagination={false} />
      </Card>
    </div>
  );
});

ProductLotsTab.displayName = 'ProductLotsTab';
