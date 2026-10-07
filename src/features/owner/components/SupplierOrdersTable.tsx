import React from 'react';
import { FilePdfOutlined, InboxOutlined } from '@ant-design/icons';
import { Button } from '@shared/ui';
import { formatCurrency } from '@shared/lib/format';
import type { SupplierOrder } from '../types';

export interface SupplierOrdersTableProps {
  orders: SupplierOrder[];
  onReconciliation: (order: SupplierOrder) => void;
  className?: string;
}

export const SupplierOrdersTable: React.FC<SupplierOrdersTableProps> = ({
  orders,
  onReconciliation,
  className = '',
}) => {
  return (
    <div className={`overflow-x-auto ${className}`}>
      <table className="w-full text-left text-xs text-text-secondary">
        <thead className="bg-bg-app font-semibold uppercase text-text-muted text-[11px] border-b border-border-divider">
          <tr>
            <th className="px-4 py-3">Mã PO &amp; Nhà Cung Cấp</th>
            <th className="px-3 py-3">Mặt Hàng Đặt</th>
            <th className="px-3 py-3 text-center">Đặt / Xác Nhận</th>
            <th className="px-3 py-3">Lô Thực Nhận Kho</th>
            <th className="px-3 py-3 text-right">Tổng Tiền &amp; Nợ</th>
            <th className="px-3 py-3 text-center">Hóa Đơn VAT</th>
            <th className="px-3 py-3 text-center">Trạng Thái</th>
            <th className="px-3 py-3 text-center">Thao Tác</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-divider">
          {orders.length === 0 ? (
            <tr>
              <td colSpan={8} className="py-12 text-center text-text-muted">
                <InboxOutlined className="text-3xl mb-2 text-text-muted/60 block" />
                <div className="font-medium text-xs">Không có đơn đặt hàng nhà máy nào</div>
              </td>
            </tr>
          ) : (
            orders.map((sup) => (
              <tr key={sup.id} className="hover:bg-bg-app/50 transition-colors">
                <td className="px-4 py-3.5">
                  <div className="font-bold text-text-main">{sup.poCode}</div>
                  <div className="font-medium text-text-secondary">{sup.supplierName}</div>
                  <div className="text-[10px] text-text-muted">Ngày nhận DK: {sup.expectedDate}</div>
                </td>
                <td className="px-3 py-3.5">
                  <div className="font-medium text-text-main">{sup.productName}</div>
                </td>
                <td className="px-3 py-3.5 text-center font-mono">
                  <span className="font-bold text-text-main">{sup.orderQty}</span> /{' '}
                  <span className="font-bold text-brand-dark">{sup.confirmedQty} m²</span>
                </td>
                <td className="px-3 py-3.5">
                  <span className="font-semibold text-brand-dark">{sup.batchReceived}</span>
                </td>
                <td className="px-3 py-3.5 text-right font-mono">
                  <div className="font-bold text-text-main">{formatCurrency(sup.totalValue)}</div>
                  <div className="text-[11px] text-text-secondary">Đã trả: {formatCurrency(sup.paidAmount)}</div>
                  <div className="text-[10px] text-text-main font-bold">
                    Còn nợ: {formatCurrency(sup.debtRemaining)}
                  </div>
                </td>
                <td className="px-3 py-3.5 text-center">
                  {sup.vatInvoicePdfAttached ? (
                    <span className="inline-flex items-center gap-1 text-xs text-brand-dark font-medium">
                      <FilePdfOutlined /> {sup.vatInvoiceNumber}
                    </span>
                  ) : (
                    <span className="text-text-muted">Chưa đính kèm</span>
                  )}
                </td>
                <td className="px-3 py-3.5 text-center">
                  {sup.status === 'imported' ? (
                    <span className="inline-block rounded px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Đã Nhập Kho
                    </span>
                  ) : sup.status === 'receiving' ? (
                    <span className="inline-block rounded px-2 py-0.5 text-[11px] font-semibold bg-brand-light text-brand-dark border border-brand/20">
                      Đang Kiểm Đếm
                    </span>
                  ) : (
                    <span className="inline-block rounded px-2 py-0.5 text-[11px] font-medium bg-bg-app text-text-main border border-border-divider">
                      NCC Đã Xác Nhận
                    </span>
                  )}
                </td>
                <td className="px-3 py-3.5 text-center">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onReconciliation(sup)}
                  >
                    Đối Soát Nợ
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
