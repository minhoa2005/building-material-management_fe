import React, { useMemo } from 'react';
import { Card, EmptyState, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { formatCurrency } from '@shared/lib/format';
import { useCurrentRole } from '@shared/hooks';
import type { PurchaseOrder, PurchaseOrderItem } from '@features/purchase-orders/purchaseOrderTypes';

export interface PurchaseOrderItemsTableProps {
  order: PurchaseOrder;
}

export const PurchaseOrderItemsTable: React.FC<PurchaseOrderItemsTableProps> = ({ order }) => {
  const currentRole = useCurrentRole();
  const canViewPrice = currentRole === 'owner' || currentRole === 'accountant';

  // Financial calculations (only relevant if canViewPrice)
  const subtotal = useMemo(() => {
    if (!canViewPrice) return 0;
    return order.items.reduce(
      (sum, item) => sum + item.qtyBoxes * item.sqmPerBox * (item.unitPrice || 0),
      0
    );
  }, [order.items, canViewPrice]);

  const vatRate = order.vatRate ?? 10;
  const discountAmount = order.discountAmount ?? 0;
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const vatAmount = Math.round((taxableAmount * vatRate) / 100);
  const totalPayment = taxableAmount + vatAmount;

  const baseColumns: ColumnsType<PurchaseOrderItem> = [
    {
      title: 'Sản Phẩm',
      key: 'product',
      width: 250,
      render: (_, item) => (
        <div>
          <div className="font-bold text-text-main text-xs">{item.productName}</div>
          <div className="text-(length:--font-size-sm) font-mono text-brand mt-0.5">{item.productSku}</div>
        </div>
      ),
    },
    {
      title: 'SL Đặt',
      key: 'orderedQty',
      width: 110,
      align: 'right',
      render: (_, item) => (
        <span className="font-semibold text-text-main text-xs tabular-nums">
          {item.qtyBoxes.toLocaleString('vi-VN')} <span className="text-(length:--font-size-sm) text-text-secondary">hộp</span>
        </span>
      ),
    },
    {
      title: 'm² Quy Đổi',
      key: 'sqm',
      width: 110,
      align: 'right',
      render: (_, item) => (
        <span className="text-text-secondary text-xs">
          {(item.qtyBoxes * item.sqmPerBox).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} m²
        </span>
      ),
    },
    ...(canViewPrice
      ? [
          {
            title: 'Đơn Giá / m²',
            key: 'unitPrice',
            width: 130,
            align: 'right' as const,
            render: (_: unknown, item: PurchaseOrderItem) => (
              <span className="font-mono text-text-main text-xs">
                {item.unitPrice != null ? formatCurrency(item.unitPrice) : '—'}
              </span>
            ),
          },
          {
            title: 'Thành Tiền',
            key: 'totalAmount',
            width: 150,
            align: 'right' as const,
            render: (_: unknown, item: PurchaseOrderItem) => (
              <span className="font-mono font-bold text-brand text-xs">
                {item.unitPrice != null
                  ? formatCurrency(item.qtyBoxes * item.sqmPerBox * item.unitPrice)
                  : '—'}
              </span>
            ),
          },
        ]
      : []),
    {
      title: 'SL NCC Xác Nhận',
      key: 'confirmedBoxes',
      width: 140,
      align: 'right',
      render: (_, item) => {
        if (item.confirmedBoxes === undefined) {
          return <span className="text-text-muted text-xs italic">Chờ NCC</span>;
        }
        const isLess = item.confirmedBoxes < item.qtyBoxes;
        return (
          <div className="text-right">
            <span className={`font-semibold text-xs ${isLess ? 'text-status-error' : 'text-status-success'}`}>
              {item.confirmedBoxes.toLocaleString('vi-VN')} hộp
            </span>
            {isLess && (
              <span className="block text-(length:--font-size-sm) text-status-error">
                Thiếu {(item.qtyBoxes - item.confirmedBoxes)} hộp
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: 'SL Đã Nhận',
      key: 'receivedBoxes',
      width: 120,
      align: 'right',
      render: (_, item) => (
        <span className="font-semibold text-text-main text-xs">
          {(item.receivedBoxes || 0).toLocaleString('vi-VN')} hộp
        </span>
      ),
    },
    {
      title: 'SL Còn Lại',
      key: 'remainingBoxes',
      width: 140,
      align: 'right',
      render: (_, item) => {
        const remaining = Math.max(0, item.qtyBoxes - (item.receivedBoxes || 0));
        return (
          <div className="text-right">
            <span className={`font-bold text-xs ${remaining > 0 ? 'text-brand' : 'text-text-muted'}`}>
              {remaining.toLocaleString('vi-VN')} hộp
            </span>
            <span className="block text-(length:--font-size-sm) text-text-secondary tabular-nums">
              ≈ {(remaining * item.sqmPerBox).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} m²
            </span>
          </div>
        );
      },
    },
  ];

  return (
    <Card className="border-border-divider p-0 overflow-hidden shadow-xs">
      <div className="p-4 border-b border-border-divider flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-text-main">Danh Sách Mặt Hàng Trong PO</h2>
          <p className="text-xs text-text-secondary mt-0.5">
            Chi tiết quy cách, m² quy đổi{canViewPrice ? ', đơn giá mua vào' : ''} và tiến độ xác nhận / nhập kho.
          </p>
        </div>
        <Tag className="rounded-full border-border-brand bg-brand-light text-brand text-xs font-semibold">
          {order.items.length} dòng sản phẩm
        </Tag>
      </div>

      <Table<PurchaseOrderItem>
        columns={baseColumns}
        dataSource={order.items}
        rowKey="id"
        pagination={false}
        scroll={{ x: 1000 }}
        locale={{
          emptyText: <EmptyState description="Đơn mua hàng chưa có dòng sản phẩm nào" />,
        }}
      />

      {/* Footer */}
      <div className="p-4 bg-bg-neutral/20 border-t border-border-divider flex flex-col md:flex-row md:items-start justify-between gap-6">
        <div className="text-xs text-text-secondary space-y-1 max-w-md">
          <p>
            • Điều khoản thanh toán: <strong className="text-text-main">{order.paymentTerms}</strong>
          </p>
          <p>
            • Quy cách đóng gói và bốc xếp theo hợp đồng nguyên tắc nhà cung cấp.
          </p>
          {order.discrepancyReason && (
            <p className="text-status-error font-medium">
              • Lý do điều chỉnh SL của NCC: {order.discrepancyReason}
            </p>
          )}
        </div>

        {canViewPrice && (
          <div className="w-full md:w-80 space-y-2 text-xs">
            <div className="flex justify-between items-center text-text-secondary">
              <span>Tiền hàng (chưa thuế):</span>
              <span className="font-mono font-medium text-text-main">{formatCurrency(subtotal)}</span>
            </div>

            {discountAmount > 0 && (
              <div className="flex justify-between items-center text-status-success">
                <span>Chiết khấu thương mại:</span>
                <span className="font-mono font-medium">-{formatCurrency(discountAmount)}</span>
              </div>
            )}

            <div className="flex justify-between items-center text-text-secondary">
              <span>Thuế GTGT (VAT {vatRate}%):</span>
              <span className="font-mono font-medium text-text-main">{formatCurrency(vatAmount)}</span>
            </div>

            <div className="pt-2 border-t border-border-divider flex justify-between items-center">
              <span className="font-bold text-text-main text-sm">Tổng thanh toán:</span>
              <span className="font-mono font-black text-brand text-base">
                {formatCurrency(totalPayment)}
              </span>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
};

