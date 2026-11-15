import React from 'react';
import { Card, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type {
  PurchaseOrderDetail,
  ReceivingSummaryQuantity,
} from '../../api/purchaseOrdersApi';
import { orderUnitQuantity } from '../../api/purchasePresentation';

export interface PurchaseOrderProgressTableProps {
  order: PurchaseOrderDetail;
  quantities?: ReceivingSummaryQuantity[];
  isLoading?: boolean;
}

interface DisplayLine {
  lineId: string;
  lineNo: number;
  productName: string;
  sku: string | null;
  uom: string;
  note: string | null;
  /** "100 M2" when ordered in a non-base unit; other quantities stay in the base unit. */
  orderUnitQty: string | null;
  orderedQty: string;
  receivedQty: string;
  draftCommitmentQty: string;
  outstandingQty: string;
  cancelledQty: string;
  isCompleted: boolean;
  quantityState?: 'KNOWN' | 'INCOMPLETE';
}

export const PurchaseOrderProgressTable: React.FC<PurchaseOrderProgressTableProps> = ({
  order,
  quantities,
  isLoading,
}) => {
  // Merge quantities with order.lines to provide comprehensive progress tracking
  const lines: DisplayLine[] = React.useMemo(() => {
    if (quantities && quantities.length > 0) {
      const lineMap = new Map(order.lines.map((l) => [l.lineId, l]));
      return quantities.map((q, idx) => {
        const line = lineMap.get(q.lineId);
        const snapshot = q.snapshot;
        const productName =
          snapshot?.productNameSnapshot ||
          line?.product.name ||
          line?.product.sku ||
          `Dòng ${idx + 1}`;
        const uom =
          (snapshot?.baseUnitSnapshot as string) ||
          line?.baseUom?.name ||
          line?.baseUom?.code ||
          '—';
        const orderedQty = q.orderedQtyBase ?? line?.orderedQtyBase ?? '0';
        const receivedQty = q.receivedQtyBase ?? line?.receivedQtyBase ?? '0';
        const draftCommitmentQty = q.openDraftCommitmentQtyBase ?? '0';
        const outstandingQty = q.outstandingQtyBase ?? line?.outstandingQtyBase ?? '0';
        const cancelledQty = q.cancelledQtyBase ?? '0';

        const isCompleted =
          Number(outstandingQty) <= 0 &&
          Number(receivedQty) > 0 &&
          Number(draftCommitmentQty) <= 0;

        return {
          lineId: q.lineId,
          lineNo: (snapshot?.lineNo as number) ?? line?.lineNo ?? idx + 1,
          productName,
          sku: line?.product.sku ?? null,
          uom,
          note: (snapshot?.note as string | null | undefined) ?? line?.note ?? null,
          orderUnitQty: orderUnitQuantity(
            (snapshot?.enteredQty as string | undefined) ?? line?.enteredQty,
            (snapshot?.enteredUnit as string | undefined) ?? line?.enteredUnit,
            uom,
          ),
          orderedQty,
          receivedQty,
          draftCommitmentQty,
          outstandingQty,
          cancelledQty,
          isCompleted,
          quantityState: line?.quantityState,
        };
      });
    }

    // Fallback to order.lines
    return order.lines.map((line, idx) => {
      const orderedQty = line.orderedQtyBase ?? '0';
      const receivedQty = line.receivedQtyBase ?? '0';
      const outstandingQty = line.outstandingQtyBase ?? '0';
      return {
        lineId: line.lineId,
        lineNo: line.lineNo ?? idx + 1,
        productName: line.product.name ?? line.product.sku ?? `Dòng ${idx + 1}`,
        sku: line.product.sku ?? null,
        uom: line.baseUom?.name ?? line.baseUom?.code ?? '—',
        note: line.note ?? null,
        orderUnitQty: orderUnitQuantity(line.enteredQty, line.enteredUnit, line.baseUom?.code),
        orderedQty,
        receivedQty,
        draftCommitmentQty: '0',
        outstandingQty,
        cancelledQty: '0',
        isCompleted: Number(outstandingQty) <= 0 && Number(receivedQty) > 0,
        quantityState: line.quantityState,
      };
    });
  }, [order.lines, quantities]);

  const columns: ColumnsType<DisplayLine> = [
    {
      title: 'Mặt hàng',
      key: 'product',
      render: (_, r) => (
        <div className="space-y-0.5">
          <div className="font-medium text-slate-900">{r.productName}</div>
          {r.sku && <div className="text-xs font-mono text-slate-500">{r.sku}</div>}
          {r.note && (
            <div className="text-xs text-slate-600">
              Ghi chú: {r.note}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Đơn vị',
      dataIndex: 'uom',
      key: 'uom',
      width: 90,
      render: (uom) => <span className="text-slate-600 text-xs">{uom}</span>,
    },
    {
      title: 'Đã đặt',
      dataIndex: 'orderedQty',
      key: 'orderedQty',
      align: 'right',
      render: (val, r) =>
        r.orderUnitQty ? (
          <div className="tabular-nums">
            <div className="font-semibold text-slate-800">{r.orderUnitQty}</div>
            <div className="text-[11px] text-slate-500">= {val} {r.uom}</div>
          </div>
        ) : (
          <span className="font-semibold tabular-nums text-slate-800">{val}</span>
        ),
    },
    {
      title: 'Đã nhập',
      dataIndex: 'receivedQty',
      key: 'receivedQty',
      align: 'right',
      render: (val) => (
        <span
          className={`tabular-nums font-semibold ${
            Number(val) > 0 ? 'text-emerald-700' : 'text-slate-600'
          }`}
        >
          {val}
        </span>
      ),
    },
    {
      title: 'Nháp',
      dataIndex: 'draftCommitmentQty',
      key: 'draftCommitmentQty',
      align: 'right',
      render: (val) => (
        <span
          className={`tabular-nums ${
            Number(val) > 0 ? 'font-medium text-amber-700' : 'text-slate-400'
          }`}
        >
          {val}
        </span>
      ),
    },
    {
      title: 'Còn thiếu',
      dataIndex: 'outstandingQty',
      key: 'outstandingQty',
      align: 'right',
      render: (val) => (
        <span
          className={`tabular-nums font-semibold ${
            Number(val) > 0 ? 'text-blue-700' : 'text-slate-500'
          }`}
        >
          {val}
        </span>
      ),
    },
    {
      title: 'Đã hủy',
      dataIndex: 'cancelledQty',
      key: 'cancelledQty',
      align: 'right',
      render: (val) => (
        <span
          className={`tabular-nums ${
            Number(val) > 0 ? 'text-rose-600 font-medium' : 'text-slate-400'
          }`}
        >
          {val}
        </span>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'status',
      align: 'center',
      width: 120,
      render: (_, r) => {
        if (r.quantityState === 'INCOMPLETE') {
          return <Tag color="orange">Chưa đủ căn cứ</Tag>;
        }
        // Nothing left to receive because the remainder was short-closed, fully or after a partial receipt.
        if (Number(r.cancelledQty) > 0 && Number(r.outstandingQty) <= 0 && Number(r.draftCommitmentQty) <= 0) {
          return <Tag color="default">Đã chốt thiếu</Tag>;
        }
        if (r.isCompleted) {
          return <Tag color="green">Nhập đủ</Tag>;
        }
        if (Number(r.receivedQty) > 0) {
          return <Tag color="gold">Nhập 1 phần</Tag>;
        }
        if (Number(r.draftCommitmentQty) > 0) {
          return <Tag color="blue">Đang kiểm</Tag>;
        }
        return <Tag color="default">Chưa nhận</Tag>;
      },
    },
  ];

  return (
    <Card className="rounded-lg border border-slate-200 bg-white shadow-2xs">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-slate-800 text-base">
              Tiến độ nhận hàng theo dòng ({lines.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Theo dõi chi tiết số lượng đã đặt, số lượng thực nhận và số lượng còn thiếu trên từng dòng sản phẩm.
            </p>
          </div>
        </div>
        <Table
          columns={columns}
          dataSource={lines}
          rowKey="lineId"
          pagination={false}
          loading={isLoading}
        />
      </div>
    </Card>
  );
};
