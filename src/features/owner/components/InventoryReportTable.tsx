import React from 'react';
import { InboxOutlined } from '@ant-design/icons';
import { formatCurrency } from '@shared/lib/format';
import type { TileProduct } from '../types';

export interface InventoryReportTableProps {
  products: TileProduct[];
  className?: string;
}

export const InventoryReportTable: React.FC<InventoryReportTableProps> = ({
  products,
  className = '',
}) => {
  return (
    <div className={`overflow-x-auto ${className}`}>
      <table className="w-full text-left text-xs text-text-secondary">
        <thead className="bg-bg-app font-semibold uppercase text-text-muted text-[11px] border-b border-border-divider">
          <tr>
            <th className="px-4 py-3">Mã SKU &amp; Tên Sản Phẩm</th>
            <th className="px-3 py-3">Số Lô &amp; Tone</th>
            <th className="px-3 py-3 text-right">Tồn Đầu Kỳ</th>
            <th className="px-3 py-3 text-right">Nhập Trong Kỳ</th>
            <th className="px-3 py-3 text-right">Xuất Trong Kỳ</th>
            <th className="px-3 py-3 text-right">Tồn Cuối Kỳ</th>
            <th className="px-3 py-3 text-right">Giá Vốn BQ</th>
            <th className="px-4 py-3 text-right">Thành Tiền Tồn</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-divider">
          {products.length === 0 ? (
            <tr>
              <td colSpan={8} className="py-12 text-center text-text-muted">
                <InboxOutlined className="text-3xl mb-2 text-text-muted/60 block" />
                <div className="font-medium text-xs">Không có dữ liệu tồn kho</div>
              </td>
            </tr>
          ) : (
            products.map((p) => {
              const initialStock = p.stockQty + 200;
              const importStock = p.stockQty > 1000 ? 1000 : 0;
              const exportStock = initialStock + importStock - p.stockQty;
              const valuation = p.stockQty * p.importPriceAvg;
              return (
                <tr key={p.id} className="hover:bg-bg-app/50 transition-colors">
                  <td className="px-4 py-3 font-medium text-text-main">
                    <div>{p.name}</div>
                    <div className="text-[10px] font-mono text-text-muted">{p.sku}</div>
                  </td>
                  <td className="px-3 py-3">
                    <span className="font-semibold text-brand-dark">{p.batchNumber}</span>{' '}
                    <span className="text-[11px] text-text-muted">({p.colorTone})</span>
                  </td>
                  <td className="px-3 py-3 text-right font-mono">{initialStock.toLocaleString('vi-VN')} m²</td>
                  <td className="px-3 py-3 text-right font-mono text-brand-dark font-semibold">
                    +{importStock.toLocaleString('vi-VN')} m²
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-text-muted font-semibold">
                    -{exportStock.toLocaleString('vi-VN')} m²
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-bold text-text-main">
                    {p.stockQty.toLocaleString('vi-VN')} m²
                  </td>
                  <td className="px-3 py-3 text-right font-mono">
                    {p.importPriceAvg.toLocaleString('vi-VN')} đ
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-brand-dark">
                    {formatCurrency(valuation)}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
};
