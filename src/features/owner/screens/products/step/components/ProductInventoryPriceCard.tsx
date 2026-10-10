import React from 'react';
import { Card, Input } from '@shared/ui';

export interface ProductInventoryPriceCardProps {
  minStockSqm: number | '';
  onMinStockSqmChange: (val: number | '') => void;
  maxStockSqm: number | '';
  onMaxStockSqmChange: (val: number | '') => void;
  refPrice: number | '';
  onRefPriceChange: (val: number | '') => void;
  errors: Record<string, string>;
}

export const ProductInventoryPriceCard: React.FC<ProductInventoryPriceCardProps> = React.memo(({
  minStockSqm,
  onMinStockSqmChange,
  maxStockSqm,
  onMaxStockSqmChange,
  refPrice,
  onRefPriceChange,
  errors,
}) => {
  return (
    <Card className="border-border-divider shadow-xs">
      <div className="flex items-center justify-between mb-4 border-b border-border-divider/50 pb-2.5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-brand" />
          Nhóm 4: Ngưỡng Tồn An Toàn &amp; Giá Bán Tham Chiếu
        </h2>
        <span className="text-[11px] text-text-muted">
          Cơ sở tính toán cho Bảng điều hành &amp; Cảnh báo
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            Tồn tối thiểu an toàn (m²) <span className="text-status-error">*</span>
          </label>
          <Input
            type="number"
            value={minStockSqm}
            onChange={(e) => onMinStockSqmChange(e.target.value ? Number(e.target.value) : '')}
            placeholder="VD: 500"
            className={errors.minStockSqm ? 'border-status-error font-mono' : 'font-mono'}
          />
          {errors.minStockSqm && (
            <p className="mt-1 text-xs text-status-error">{errors.minStockSqm}</p>
          )}
          <span className="text-[11px] text-text-muted mt-0.5 block">
            Dưới ngưỡng này hệ thống kích hoạt cảnh báo bổ sung
          </span>
        </div>

        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            Tồn tối đa sức chứa (m²) <span className="text-status-error">*</span>
          </label>
          <Input
            type="number"
            value={maxStockSqm}
            onChange={(e) => onMaxStockSqmChange(e.target.value ? Number(e.target.value) : '')}
            placeholder="VD: 2500"
            className={errors.maxStockSqm ? 'border-status-error font-mono' : 'font-mono'}
          />
          {errors.maxStockSqm && (
            <p className="mt-1 text-xs text-status-error">{errors.maxStockSqm}</p>
          )}
          <span className="text-[11px] text-text-muted mt-0.5 block">
            Tránh nhập vượt quá sức chứa chịu tải của vị trí kệ
          </span>
        </div>

        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            Giá bán tham chiếu (đ/m²) <span className="text-status-error">*</span>
          </label>
          <Input
            type="number"
            value={refPrice}
            onChange={(e) => onRefPriceChange(e.target.value ? Number(e.target.value) : '')}
            placeholder="VD: 220000"
            className={
              errors.refPrice
                ? 'border-status-error font-mono font-bold text-brand'
                : 'font-mono font-bold text-brand'
            }
          />
          {errors.refPrice && <p className="mt-1 text-xs text-status-error">{errors.refPrice}</p>}
          <span className="text-[11px] text-text-muted mt-0.5 block">
            Giá cơ sở cho bảng báo giá bán lẻ và xuất kho
          </span>
        </div>
      </div>
    </Card>
  );
});

ProductInventoryPriceCard.displayName = 'ProductInventoryPriceCard';
