import React, { useMemo } from 'react';
import { Button, Card, EmptyState, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { ReceiptDraft } from '@features/receipts/receiptDraftTypes';
import type { PurchaseOrder } from '@features/purchase-orders/purchaseOrderTypes';

export interface PurchaseOrderReceiptsTabProps {
  order: PurchaseOrder;
  drafts: ReceiptDraft[];
}

interface ReceiptRow {
  id: string;
  code: string;
  warehouseName: string;
  receivedAt: string;
  boxesCount: number;
  sqmTotal: number;
  passBoxes?: number;
  defectBoxes?: number;
  status: 'draft' | 'inspecting' | 'completed';
}

export const PurchaseOrderReceiptsTab: React.FC<PurchaseOrderReceiptsTabProps> = ({ order, drafts }) => {
  const receiptsList: ReceiptRow[] = useMemo(() => {
    const list: ReceiptRow[] = [];

    // 1. If PO already has received boxes (e.g. sample mock for po-demo-02)
    const totalReceived = order.items.reduce((acc, item) => acc + (item.receivedBoxes || 0), 0);
    if (totalReceived > 0) {
      list.push({
        id: `rc-history-${order.id}`,
        code: `PN-2026-0012`,
        warehouseName: 'Kho Đông Anh',
        receivedAt: '2026-10-08',
        boxesCount: totalReceived,
        sqmTotal: order.items.reduce((acc, item) => acc + (item.receivedBoxes || 0) * item.sqmPerBox, 0),
        passBoxes: totalReceived,
        defectBoxes: 0,
        status: 'completed',
      });
    }

    // 2. Draft receipts created in this session
    drafts.forEach((draft) => {
      const boxesCount = draft.items.reduce((acc, line) => acc + line.qtyBoxes, 0);
      const sqmTotal = draft.items.reduce((acc, line) => acc + line.qtyBoxes * line.sqmPerBox, 0);
      list.push({
        id: draft.id,
        code: draft.code,
        warehouseName: draft.warehouseName,
        receivedAt: draft.receivedAt,
        boxesCount,
        sqmTotal,
        passBoxes: undefined,
        defectBoxes: undefined,
        status: 'draft',
      });
    });

    return list;
  }, [order, drafts]);

  const columns: ColumnsType<ReceiptRow> = [
    {
      title: 'Mã Phiếu Nhập',
      key: 'code',
      width: 180,
      render: (_, r) => (
        <Button
          variant="link"
          size="sm"
          to={`/receipts/${r.id}`}
          className="px-0! font-mono font-bold text-brand hover:underline"
        >
          {r.code}
        </Button>
      ),
    },
    {
      title: 'Kho Nhận Hàng',
      dataIndex: 'warehouseName',
      key: 'warehouseName',
      width: 200,
      render: (name) => <span className="font-medium text-text-main text-xs">{name}</span>,
    },
    {
      title: 'Ngày Nhận',
      dataIndex: 'receivedAt',
      key: 'receivedAt',
      width: 140,
      render: (date) => (
        <span className="text-text-secondary text-xs">
          {date.split('-').reverse().join('/')}
        </span>
      ),
    },
    {
      title: 'SL Thực Nhận',
      key: 'qty',
      width: 160,
      align: 'right',
      render: (_, r) => (
        <div className="text-right">
          <span className="font-bold text-text-main text-xs">
            {r.boxesCount.toLocaleString('vi-VN')} hộp
          </span>
          <span className="block text-[10px] text-text-muted">
            ≈ {r.sqmTotal.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} m²
          </span>
        </div>
      ),
    },
    {
      title: 'SL Đạt Chuẩn',
      key: 'pass',
      width: 140,
      align: 'right',
      render: (_, r) => (
        <span className="text-status-success font-medium text-xs">
          {r.passBoxes !== undefined ? `${r.passBoxes.toLocaleString('vi-VN')} hộp` : '—'}
        </span>
      ),
    },
    {
      title: 'SL Hàng Lỗi KCS',
      key: 'defect',
      width: 140,
      align: 'right',
      render: (_, r) => (
        <span className={r.defectBoxes && r.defectBoxes > 0 ? 'text-status-error font-bold text-xs' : 'text-text-muted text-xs'}>
          {r.defectBoxes !== undefined ? `${r.defectBoxes.toLocaleString('vi-VN')} hộp` : '—'}
        </span>
      ),
    },
    {
      title: 'Trạng Thái',
      key: 'status',
      width: 150,
      render: (_, r) => {
        if (r.status === 'completed') {
          return <Tag color="success">Hoàn tất nhập kho</Tag>;
        }
        if (r.status === 'inspecting') {
          return <Tag color="warning">Đang kiểm hàng</Tag>;
        }
        return <Tag color="default">Nháp (Chưa kiểm)</Tag>;
      },
    },
  ];

  return (
    <Card className="border-border-divider p-0 overflow-hidden shadow-xs">
      <div className="p-4 border-b border-border-divider flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-text-main">Danh Sách Phiếu Nhập Kho Liên Quan</h2>
          <p className="text-xs text-text-secondary mt-0.5">
            Các đợt giao hàng thực tế từ nhà máy đã được thủ kho tạo phiếu và nghiệm thu.
          </p>
        </div>
        <Tag className="rounded-full border-border-brand bg-brand-light text-brand text-xs font-semibold">
          {receiptsList.length} phiếu nhập
        </Tag>
      </div>

      <Table<ReceiptRow>
        columns={columns}
        dataSource={receiptsList}
        rowKey="id"
        pagination={false}
        scroll={{ x: 1000 }}
        locale={{
          emptyText: (
            <EmptyState
              description="Chưa có phiếu nhập kho nào được sinh từ đơn mua hàng này"
            />
          ),
        }}
      />
    </Card>
  );
};

