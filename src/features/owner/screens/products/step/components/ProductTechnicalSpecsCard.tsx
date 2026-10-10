import React from 'react';
import { Button, Card, Input, Select } from '@shared/ui';
import type { TileGrade, TileMaterial, TileSurface } from '@features/owner/ownerTypes';

export interface ProductTechnicalSpecsCardProps {
  length: number | '';
  onLengthChange: (val: number | '') => void;
  width: number | '';
  onWidthChange: (val: number | '') => void;
  thickness: number | '';
  onThicknessChange: (val: number | '') => void;
  surface: TileSurface;
  onSurfaceChange: (val: TileSurface) => void;
  material: TileMaterial;
  onMaterialChange: (val: TileMaterial) => void;
  grade: TileGrade;
  onGradeChange: (val: TileGrade) => void;
  brand: string;
  onBrandChange: (val: string) => void;
  origin: string;
  onOriginChange: (val: string) => void;
  defaultSupplier: string;
  onDefaultSupplierChange: (val: string) => void;
  waterAbsorption: string;
  onWaterAbsorptionChange: (val: string) => void;
  slipResistance: string;
  onSlipResistanceChange: (val: string) => void;
  suppliers: Array<{ id: string; name: string }>;
  errors: Record<string, string>;
  onSelectDimensionPreset: (l: number, w: number, th: number) => void;
}

export const ProductTechnicalSpecsCard: React.FC<ProductTechnicalSpecsCardProps> = React.memo(({
  length,
  onLengthChange,
  width,
  onWidthChange,
  thickness,
  onThicknessChange,
  surface,
  onSurfaceChange,
  material,
  onMaterialChange,
  grade,
  onGradeChange,
  brand,
  onBrandChange,
  origin,
  onOriginChange,
  defaultSupplier,
  onDefaultSupplierChange,
  waterAbsorption,
  onWaterAbsorptionChange,
  slipResistance,
  onSlipResistanceChange,
  suppliers,
  errors,
  onSelectDimensionPreset,
}) => {
  return (
    <Card className="border-border-divider shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 border-b border-border-divider/50 pb-2.5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-brand" />
          Nhóm 2: Thuộc Tính Kỹ Thuật &amp; Kích Thước Gạch
        </h2>
        {/* Dimension Presets */}
        <div className="mt-2 sm:mt-0 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-text-muted font-medium">Chọn nhanh:</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onSelectDimensionPreset(300, 300, 8)}
            className="!h-6 !min-h-0 !px-2 text-[11px] font-semibold"
          >
            300×300
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onSelectDimensionPreset(300, 600, 9)}
            className="!h-6 !min-h-0 !px-2 text-[11px] font-semibold"
          >
            300×600
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onSelectDimensionPreset(600, 600, 9.5)}
            className="!h-6 !min-h-0 !px-2 text-[11px] font-semibold"
          >
            600×600
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onSelectDimensionPreset(800, 800, 10.5)}
            className="!h-6 !min-h-0 !px-2 text-[11px] font-semibold"
          >
            800×800
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onSelectDimensionPreset(600, 1200, 11)}
            className="!h-6 !min-h-0 !px-2 text-[11px] font-semibold"
          >
            600×1200
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {/* Chiều dài mm */}
        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            Chiều dài (mm) <span className="text-status-error">*</span>
          </label>
          <Input
            type="number"
            value={length}
            onChange={(e) => onLengthChange(e.target.value ? Number(e.target.value) : '')}
            placeholder="VD: 600"
            className={errors.length ? 'border-status-error font-mono' : 'font-mono'}
          />
          {errors.length && <p className="mt-1 text-xs text-status-error">{errors.length}</p>}
        </div>

        {/* Chiều rộng mm */}
        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            Chiều rộng (mm) <span className="text-status-error">*</span>
          </label>
          <Input
            type="number"
            value={width}
            onChange={(e) => onWidthChange(e.target.value ? Number(e.target.value) : '')}
            placeholder="VD: 600"
            className={errors.width ? 'border-status-error font-mono' : 'font-mono'}
          />
          {errors.width && <p className="mt-1 text-xs text-status-error">{errors.width}</p>}
        </div>

        {/* Độ dày mm */}
        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            Độ dày (mm)
          </label>
          <Input
            type="number"
            value={thickness}
            onChange={(e) => onThicknessChange(e.target.value ? Number(e.target.value) : '')}
            placeholder="VD: 9.5"
            className="font-mono"
          />
        </div>

        {/* Bề mặt */}
        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            Bề mặt men <span className="text-status-error">*</span>
          </label>
          <Select
            value={surface}
            onChange={(val) => onSurfaceChange(val as TileSurface)}
            options={[
              { value: 'Bóng', label: 'Bóng (Polished / Glossy)' },
              { value: 'Mờ', label: 'Mờ (Matt mịn)' },
              { value: 'Nhám', label: 'Nhám (Anti-slip / Sần)' },
              { value: 'Khác', label: 'Khác (Men vi tinh)' },
            ]}
            className="w-full"
          />
        </div>

        {/* Chất liệu xương gạch */}
        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            Chất liệu xương gạch <span className="text-status-error">*</span>
          </label>
          <Select
            value={material}
            onChange={(val) => onMaterialChange(val as TileMaterial)}
            options={[
              { value: 'Ceramic', label: 'Ceramic (Xương đỏ)' },
              { value: 'Porcelain', label: 'Porcelain (Bán sứ)' },
              { value: 'Granite', label: 'Granite (Đồng chất)' },
              { value: 'Khác', label: 'Khác' },
            ]}
            className="w-full"
          />
        </div>

        {/* Phân loại - SKU riêng */}
        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            Phân loại phẩm cấp <span className="text-status-error">*</span>
          </label>
          <Select
            value={grade}
            onChange={(val) => onGradeChange(val as TileGrade)}
            options={[
              { value: 'A1', label: 'Loại 1 (A1 - Cao cấp nhất)' },
              { value: 'A2', label: 'Loại 2 (A2 - Lỗi men nhẹ)' },
              { value: 'A3', label: 'Loại 3 (A3 - Loại công trình)' },
            ]}
            className="w-full"
          />
        </div>

        {/* Thương hiệu */}
        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            Thương hiệu
          </label>
          <Input value={brand} onChange={(e) => onBrandChange(e.target.value)} />
        </div>

        {/* Xuất xứ */}
        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            Xuất xứ
          </label>
          <Input value={origin} onChange={(e) => onOriginChange(e.target.value)} />
        </div>

        {/* Nhà cung cấp mặc định */}
        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            Nhà cung cấp chính
          </label>
          <Select
            value={defaultSupplier}
            onChange={(val) => onDefaultSupplierChange(val as string)}
            options={suppliers.map((s) => ({ value: s.name, label: s.name }))}
            className="w-full"
          />
        </div>

        {/* Độ hút nước */}
        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            Độ hút nước E (%)
          </label>
          <Input
            value={waterAbsorption}
            onChange={(e) => onWaterAbsorptionChange(e.target.value)}
            placeholder="VD: E ≤ 0.5%"
          />
        </div>

        {/* Khả năng chống trượt */}
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-text-main mb-1">
            Chỉ số chống trơn trượt (DIN 51130)
          </label>
          <Input
            value={slipResistance}
            onChange={(e) => onSlipResistanceChange(e.target.value)}
            placeholder="VD: R9 cho phòng khách, R11 cho ngoại thất..."
          />
        </div>
      </div>
    </Card>
  );
});

ProductTechnicalSpecsCard.displayName = 'ProductTechnicalSpecsCard';
