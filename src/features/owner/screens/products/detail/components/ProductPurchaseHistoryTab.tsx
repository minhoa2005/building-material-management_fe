import React from 'react';
import { Card, Table } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';

export interface PurchaseHistoryItem {
  key: string;
  date: string;
  poCode: string;
  supplier: string;
  qty: string;
  unitPrice: number;
  receiptCode: string;
  creator: string;
}

export interface ProductPurchaseHistoryTabProps {
  purchaseHistory: PurchaseHistoryItem[];
  formatVND: (num: number) => string;
}

export const ProductPurchaseHistoryTab: React.FC<ProductPurchaseHistoryTabProps> = React.memo(({
  purchaseHistory,
  formatVND,
}) => {
  const columns: ColumnsType<PurchaseHistoryItem> = [
    { title: 'Ngày Nhập', dataIndex: 'date', key: 'date', width: 120 },
    {
      title: 'Số Đơn PO',
      dataIndex: 'poCode',
      key: 'poCode',
      width: 170,
      render: (v) => <span className="font-mono font-bold text-brand">{v}</span>,
    },
    { title: 'Nhà Cung Cấp', dataIndex: 'supplier', key: 'supplier' },
    { title: 'Số Lượng', dataIndex: 'qty', key: 'qty', width: 180 },
    {
      title: 'Đơn Giá Mua (đ/m²)',
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      width: 160,
      render: (p) => <span className="font-mono font-semibold">{formatVND(p)}</span>,
    },
    {
      title: 'Số Phiếu Nhập Kho',
      dataIndex: 'receiptCode',
      key: 'receiptCode',
      width: 160,
    },
    { title: 'Người Tạo', dataIndex: 'creator', key: 'creator', width: 150 },
  ];

  return (
    <div className="space-y-4 pt-2">
      <Card className="border-border-divider shadow-xs">
        <div className="mb-3.5">
          <h3 className="text-sm font-bold text-text-main">
            Đơn mua hàng (PO) đã nhập kho
          </h3>
          <p className="text-xs text-text-muted">
            Theo dõi lịch sử đơn giá và số lượng nhập từ nhà cung cấp
          </p>
        </div>
        <Table
          columns={columns}
          dataSource={purchaseHistory}
          rowKey="key"
          pagination={false}
        />
      </Card>
    </div>
  );
});

ProductPurchaseHistoryTab.displayName = 'ProductPurchaseHistoryTab';
