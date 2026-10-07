import React from 'react';
import { EyeOutlined, InboxOutlined } from '@ant-design/icons';
import { Button } from '@shared/ui';
import type { TileProduct } from '../types';

export interface ProductBatchTableProps {
  products: TileProduct[];
  onViewDetail: (product: TileProduct) => void;
  className?: string;
}

export const ProductBatchTable: React.FC<ProductBatchTableProps> = ({
  products,
  onViewDetail,
  className = '',
}) => {
  return (
    <div className={`overflow-x-auto ${className}`}>
      <table className="w-full text-left text-xs text-text-secondary">
        <thead className="bg-bg-app font-semibold uppercase text-text-muted text-[11px] border-b border-border-divider">
          <tr>
            <th className="px-4 py-3">Mã SKU &amp; Tên Gạch</th>
            <th className="px-3 py-3">Nhãn Hàng</th>
            <th className="px-3 py-3">Quy Cách &amp; Kích Thước</th>
            <th className="px-3 py-3">Số Lô &amp; Mã Màu (Tone)</th>
            <th className="px-3 py-3 text-right">Giá Vốn BQ</th>
            <th className="px-3 py-3 text-right">Giá Bán</th>
            <th className="px-3 py-3 text-center">Tồn Thực Tế</th>
            <th className="px-3 py-3 text-center">Khả Dụng</th>
            <th className="px-3 py-3">Vị Trí Kho</th>
            <th className="px-3 py-3 text-center">Thao Tác</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-divider">
          {products.length === 0 ? (
            <tr>
              <td colSpan={10} className="py-12 text-center text-text-muted">
                <InboxOutlined className="text-3xl mb-2 text-text-muted/60 block" />
                <div className="font-medium text-xs">Không tìm thấy sản phẩm gạch hoặc số lô phù hợp</div>
              </td>
            </tr>
          ) : (
            products.map((prod) => (
              <tr key={prod.id} className="hover:bg-bg-app/50 transition-colors">
                <td className="px-4 py-3.5">
                  <div className="font-bold text-text-main">{prod.name}</div>
                  <div className="font-mono text-[11px] text-text-muted">{prod.sku}</div>
                </td>
                <td className="px-3 py-3.5">
                  <span className="inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold bg-bg-app text-brand-dark border border-border-divider">
                    {prod.brand}
                  </span>
                </td>
                <td className="px-3 py-3.5">
                  <div className="font-medium text-text-main">{prod.dimensions}</div>
                  <div className="text-[11px] text-text-muted">{prod.packaging}</div>
                </td>
                <td className="px-3 py-3.5">
                  <div className="font-semibold text-brand-dark">{prod.batchNumber}</div>
                  <div className="text-[11px] text-text-secondary">{prod.colorTone}</div>
                </td>
                <td className="px-3 py-3.5 text-right font-mono">
                  {prod.importPriceAvg.toLocaleString('vi-VN')} đ/m²
                </td>
                <td className="px-3 py-3.5 text-right font-mono font-bold text-text-main">
                  {prod.sellingPrice.toLocaleString('vi-VN')} đ/m²
                </td>
                <td className="px-3 py-3.5 text-center font-bold text-text-main">
                  {prod.stockQty.toLocaleString('vi-VN')} m²
                </td>
                <td className="px-3 py-3.5 text-center">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-bold ${
                      prod.availableQty > 0
                        ? 'bg-brand-light text-brand-dark'
                        : 'bg-bg-app text-text-muted font-normal'
                    }`}
                  >
                    {prod.availableQty.toLocaleString('vi-VN')} m²
                  </span>
                </td>
                <td className="px-3 py-3.5">
                  <span className="text-[11px] font-medium text-text-secondary">
                    {prod.warehouseLocation}
                  </span>
                </td>
                <td className="px-3 py-3.5 text-center">
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<EyeOutlined />}
                    onClick={() => onViewDetail(prod)}
                  >
                    Chi Tiết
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
