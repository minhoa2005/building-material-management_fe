import React from 'react';
import { AlertOutlined, InboxOutlined } from '@ant-design/icons';
import { Button } from '@shared/ui';
import { formatCurrency } from '@shared/lib/format';
import type { SalesOrderDelivery } from '../types';

export interface SalesOrdersTableProps {
  orders: SalesOrderDelivery[];
  onViewDelivery: (order: SalesOrderDelivery) => void;
  className?: string;
}

export const SalesOrdersTable: React.FC<SalesOrdersTableProps> = ({
  orders,
  onViewDelivery,
  className = '',
}) => {
  return (
    <div className={`overflow-x-auto ${className}`}>
      <table className="w-full text-left text-xs text-text-secondary">
        <thead className="bg-bg-app font-semibold uppercase text-text-muted text-[11px] border-b border-border-divider">
          <tr>
            <th className="px-4 py-3">Mã Đơn &amp; Khách Hàng</th>
            <th className="px-3 py-3">Mặt Hàng &amp; Lô Phân Bổ</th>
            <th className="px-3 py-3 text-center">Khối Lượng</th>
            <th className="px-3 py-3 text-center">Tiến Độ Giao</th>
            <th className="px-3 py-3 text-right">Tổng Tiền &amp; Cọc</th>
            <th className="px-3 py-3">Lái Xe &amp; Thu Tiền</th>
            <th className="px-3 py-3 text-center">Hóa Đơn MISA</th>
            <th className="px-3 py-3 text-center">Thao Tác</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-divider">
          {orders.length === 0 ? (
            <tr>
              <td colSpan={8} className="py-12 text-center text-text-muted">
                <InboxOutlined className="text-3xl mb-2 text-text-muted/60 block" />
                <div className="font-medium text-xs">Không có đơn bán hàng nào trong danh sách</div>
              </td>
            </tr>
          ) : (
            orders.map((ord) => (
              <tr key={ord.id} className="hover:bg-bg-app/50 transition-colors">
                <td className="px-4 py-3.5">
                  <div className="font-bold text-text-main">{ord.orderCode}</div>
                  <div className="text-[11px] font-medium text-text-secondary">
                    {ord.customerName}
                  </div>
                  <div className="text-[10px] text-text-muted">{ord.phone}</div>
                </td>
                <td className="px-3 py-3.5">
                  <div className="font-medium text-text-main">{ord.productName}</div>
                  <div className="text-[11px] text-text-secondary">
                    Phân bổ: <span className="font-semibold text-brand-dark">{ord.batchAllocated}</span>
                  </div>
                  {ord.isDifferentBatchWarning && (
                    <span className="mt-1 inline-flex items-center gap-1 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 border border-rose-200">
                      <AlertOutlined /> Xuất 2 lô khác màu
                    </span>
                  )}
                </td>
                <td className="px-3 py-3.5 text-center font-bold text-text-main">
                  {ord.totalQty} m²
                </td>
                <td className="px-3 py-3.5 text-center">
                  <div className="font-bold text-brand-dark">
                    {ord.deliveredQty} / {ord.totalQty} m²
                  </div>
                  <div className="text-[10px] text-text-muted">
                    (Đợt {ord.currentPhase}/{ord.deliveryPhases})
                  </div>
                </td>
                <td className="px-3 py-3.5 text-right font-mono">
                  <div className="font-bold text-text-main">{formatCurrency(ord.totalAmount)}</div>
                  <div className="text-[11px] text-text-secondary">
                    Đã cọc: {formatCurrency(ord.depositAmount)}
                  </div>
                  <div className="text-[10px] text-text-main font-semibold">
                    Còn nợ: {formatCurrency(ord.remainingAmount)}
                  </div>
                </td>
                <td className="px-3 py-3.5">
                  {ord.driverName ? (
                    <div>
                      <div className="font-medium text-text-main">{ord.driverName}</div>
                      <div className="text-[10px] text-text-muted">{ord.truckPlate}</div>
                      {ord.cashCollectedByDriver ? (
                        <div className="text-[11px] font-bold text-brand-dark">
                          Đã thu: {formatCurrency(ord.cashCollectedByDriver)}
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <span className="text-text-muted">Chưa điều xe</span>
                  )}
                </td>
                <td className="px-3 py-3.5 text-center">
                  {ord.misaInvoiceStatus === 'exported' ? (
                    <span className="inline-block rounded px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Đã Xuất HĐĐT
                    </span>
                  ) : ord.misaInvoiceStatus === 'draft' ? (
                    <span className="inline-block rounded px-2 py-0.5 text-[11px] font-semibold bg-brand-light text-brand-dark border border-brand/20">
                      Bản Nháp
                    </span>
                  ) : (
                    <span className="inline-block rounded px-2 py-0.5 text-[11px] font-medium bg-bg-app text-text-muted border border-border-divider">
                      Chưa Xuất
                    </span>
                  )}
                </td>
                <td className="px-3 py-3.5 text-center">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onViewDelivery(ord)}
                  >
                    Xem Đợt Giao
                  </Button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};
