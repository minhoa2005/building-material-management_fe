import React from 'react';
import { ThunderboltOutlined } from '@ant-design/icons';
import { Button, Card, Input, Select } from '@shared/ui';
import type { TileCategory } from '@features/owner/ownerTypes';

export interface ProductBasicInfoCardProps {
  sku: string;
  onSkuChange: (val: string) => void;
  onAutoGenerateSku: () => void;
  name: string;
  onNameChange: (val: string) => void;
  category: TileCategory;
  onCategoryChange: (val: TileCategory) => void;
  barcode: string;
  onBarcodeChange: (val: string) => void;
  description: string;
  onDescriptionChange: (val: string) => void;
  errors: Record<string, string>;
}

export const ProductBasicInfoCard: React.FC<ProductBasicInfoCardProps> = React.memo(({
  sku,
  onSkuChange,
  onAutoGenerateSku,
  name,
  onNameChange,
  category,
  onCategoryChange,
  barcode,
  onBarcodeChange,
  description,
  onDescriptionChange,
  errors,
}) => {
  return (
    <Card className="border-border-divider shadow-xs">
      <div className="flex items-center justify-between mb-4 border-b border-border-divider/50 pb-2.5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-brand" />
          Nhóm 1: Thông Tin Cơ Bản &amp; Định Danh SKU
        </h2>
        <span className="text-[11px] text-text-muted">Định danh chuẩn toàn chuỗi WMSD</span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Mã SP */}
        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            Mã sản phẩm (SKU) <span className="text-status-error">*</span>
          </label>
          <div className="flex gap-2">
            <Input
              value={sku}
              onChange={(e) => onSkuChange(e.target.value.toUpperCase())}
              placeholder="VD: GK-PRI-600600-A1-01"
              className={`font-mono font-bold ${errors.sku ? 'border-status-error' : ''}`}
            />
            <Button
              variant="outline"
              leftIcon={<ThunderboltOutlined />}
              onClick={onAutoGenerateSku}
              title="Tự động sinh mã SKU theo chuẩn ngành gạch"
              className="shrink-0"
            >
              Tự sinh
            </Button>
          </div>
          {errors.sku && <p className="mt-1 text-xs text-status-error">{errors.sku}</p>}
          <span className="text-[10px] text-text-muted mt-0.5 block">
            Quy tắc: GK-[Hãng]-[Kích thước]-[Phẩm cấp]-[Số ngẫu nhiên]
          </span>
        </div>

        {/* Tên mẫu */}
        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            Tên mẫu sản phẩm <span className="text-status-error">*</span>
          </label>
          <Input
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="VD: Gạch Lát Nền Prime Khắc Kim Bóng Kiếng"
            className={errors.name ? 'border-status-error' : ''}
          />
          {errors.name && <p className="mt-1 text-xs text-status-error">{errors.name}</p>}
        </div>

        {/* Nhóm hàng */}
        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            Nhóm hàng <span className="text-status-error">*</span>
          </label>
          <Select
            value={category}
            onChange={(val) => onCategoryChange(val as TileCategory)}
            options={[
              { value: 'Gạch lát nền', label: 'Gạch lát nền' },
              { value: 'Gạch ốp tường', label: 'Gạch ốp tường' },
              { value: 'Gạch ngoại thất', label: 'Gạch ngoại thất' },
              { value: 'Gạch trang trí', label: 'Gạch trang trí' },
            ]}
            className="w-full"
          />
        </div>

        {/* Mã vạch */}
        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            Mã vạch (Barcode EAN-13)
          </label>
          <Input
            value={barcode}
            onChange={(e) => onBarcodeChange(e.target.value)}
            placeholder="VD: 8935001234567 (tuỳ chọn)"
            className="font-mono"
          />
          <span className="text-[10px] text-text-muted mt-0.5 block">
            Hỗ trợ máy quét mã vạch không dây cầm tay
          </span>
        </div>

        {/* Mô tả */}
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-text-main mb-1">
            Mô tả chi tiết / Ghi chú kỹ thuật thi công
          </label>
          <Input.TextArea
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            placeholder="VD: Men vi tinh siêu bóng chống trầy xước, dùng cho phòng khách lớn và sảnh khách sạn. Đề xuất thợ dùng ke nêm 1.5mm..."
            rows={2}
          />
        </div>
      </div>
    </Card>
  );
});

ProductBasicInfoCard.displayName = 'ProductBasicInfoCard';
