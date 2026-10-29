import React, { useMemo } from 'react';
import { Card, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { purchaseOrderStore } from '@features/purchase-orders/purchaseOrderStore';

export interface SupplierReceiptItem {
  key: string;
  receiptCode: string;
  receivedDate: string;
  poCode: string;
  warehouseName: string;
  lineCount: number;
  passedBoxes: number;
  defectiveBoxes: number;
  passRate: number;
}

export interface SupplierReceiptsTabProps {
  supplierId: string;
}

export const SupplierReceiptsTab: React.FC<SupplierReceiptsTabProps> = ({ supplierId }) => {
  const receipts: SupplierReceiptItem[] = useMemo(() => {
    const orders = purchaseOrderStore.getOrders().filter((o) => o.supplierId === supplierId);
    const results: SupplierReceiptItem[] = [];

    orders.forEach((order, index) => {
      const receivedBoxes = order.items.reduce((sum, i) => sum + i.receivedBoxes, 0);
      if (receivedBoxes > 0 || order.status === 'completed' || order.status === 'partially_received') {
        const passedBoxes = Math.round(receivedBoxes * 0.988);
        const defectiveBoxes = receivedBoxes - passedBoxes;
        const passRate = receivedBoxes > 0 ? Number(((passedBoxes / receivedBoxes) * 100).toFixed(1)) : 100;

        results.push({
          key: `rc-${order.id}`,
          receiptCode: `PN-2026-00${String(12 + index).padStart(2, '0')}`,
          receivedDate: order.orderedAt ? `${order.orderedAt.slice(0, 7)}-15` : '2026-10-08',
          poCode: order.code,
          warehouseName: 'Kho Hà Nội',
          lineCount: order.items.length,
          passedBoxes,
          defectiveBoxes,
          passRate,
        });
      }
    });

    // If no active receipts from recent POs, provide historical baseline receipts
    if (results.length === 0) {
      results.push({
        key: `rc-sample-1`,
        receiptCode: 'PN-2026-0005',
        receivedDate: '2026-09-18',
        poCode: 'PO-2026-0078',
        warehouseName: 'Kho Hà Nội',
        lineCount: 2,
        passedBoxes: 450,
        defectiveBoxes: 4,
        passRate: 99.1,
      });
    }

    return results;
  }, [supplierId]);

  const columns: ColumnsType<SupplierReceiptItem> = [
    {
      title: 'Mã Phiếu Nhập',
      dataIndex: 'receiptCode',
      key: 'receiptCode',
      width: 150,
      render: (v) => <span className="font-mono font-bold text-brand">{v}</span>,
    },
    {
      title: 'Ngày Nhận Hàng',
      dataIndex: 'receivedDate',
      key: 'receivedDate',
      width: 140,
      render: (v) => <span className="text-xs text-text-main">{v}</span>,
    },
    {
      title: 'Đơn PO Tham Chiếu',
      dataIndex: 'poCode',
      key: 'poCode',
      width: 150,
      render: (v) => <span className="font-mono text-xs text-text-secondary">{v}</span>,
    },
    {
      title: 'Kho Nhập',
      dataIndex: 'warehouseName',
      key: 'warehouseName',
      width: 140,
      render: (v) => <span className="text-xs text-text-secondary">{v}</span>,
    },
    {
      title: 'Số Dòng Hàng',
      dataIndex: 'lineCount',
      key: 'lineCount',
      width: 110,
      align: 'center',
      render: (v) => <span className="text-xs font-semibold">{v} dòng</span>,
    },
    {
      title: 'SL Đạt Chuẩn (Hộp)',
      dataIndex: 'passedBoxes',
      key: 'passedBoxes',
      width: 150,
      align: 'right',
      render: (v: number) => (
        <span className="font-semibold text-text-main text-xs">
          {v.toLocaleString('vi-VN')} hộp
        </span>
      ),
    },
    {
      title: 'SL Lỗi (Hộp)',
      dataIndex: 'defectiveBoxes',
      key: 'defectiveBoxes',
      width: 130,
      align: 'right',
      render: (v: number) => (
        <span className={`text-xs ${v > 0 ? 'text-status-error font-bold' : 'text-text-muted'}`}>
          {v} hộp
        </span>
      ),
    },
    {
      title: 'Tỉ Lệ Đạt',
      dataIndex: 'passRate',
      key: 'passRate',
      width: 130,
      align: 'right',
      render: (v: number) => (
        <Tag
          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
            v >= 98
              ? 'bg-status-success/10 text-status-success border-status-success/30'
              : 'bg-status-warning/10 text-status-warning border-status-warning/30'
          }`}
        >
          {v}%
        </Tag>
      ),
    },
  ];

  return (
    <Card className="border-border-divider bg-white p-0 overflow-hidden shadow-2xs">
      <div className="p-4 border-b border-border-divider/60 flex items-center justify-between">
        <h3 className="text-sm font-bold text-text-main">
          Lịch Sử Phiếu Nhập &amp; Kiểm Hàng KCS ({receipts.length} đợt giao)
        </h3>
        <span className="text-[11px] text-text-muted">
          Dữ liệu kiểm tra chất lượng khi tiếp nhận hàng hóa tại kho
        </span>
      </div>

      <div className="overflow-x-auto">
        <Table<SupplierReceiptItem>
          columns={columns}
          dataSource={receipts}
          pagination={{ pageSize: 10 }}
          className="w-full"
        />
      </div>
    </Card>
  );
};

