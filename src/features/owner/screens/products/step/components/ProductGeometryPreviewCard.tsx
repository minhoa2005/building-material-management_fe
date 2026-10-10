import React from 'react';
import { Card } from '@shared/ui';
import type { TileGrade, TileMaterial, TileSurface } from '@features/owner/ownerTypes';

export interface ProductGeometryPreviewCardProps {
  length: number | '';
  width: number | '';
  thickness: number | '';
  surface: TileSurface;
  material: TileMaterial;
  grade: TileGrade;
  brand: string;
  origin: string;
  sqmPerPiece: number;
  boxEstimatedSqm: number;
  boxEstimatedPrice: number;
  minStockBudget: number;
  maxStockBudget: number;
  formatVND: (num: number) => string;
}

export const ProductGeometryPreviewCard: React.FC<ProductGeometryPreviewCardProps> = React.memo(({
  length,
  width,
  thickness,
  surface,
  material,
  grade,
  brand,
  origin,
  sqmPerPiece,
  boxEstimatedSqm,
  boxEstimatedPrice,
  minStockBudget,
  maxStockBudget,
  formatVND,
}) => {
  return (
    <>
      {/* CARD 1: MÔ PHỎNG HÌNH HỌC & TỶ LỆ THỰC TẾ */}
      <Card className="border-border-divider shadow-xs">
        <span className="text-xs font-bold uppercase tracking-wider text-text-main flex items-center gap-1.5 mb-3">
          <span className="h-2 w-2 rounded-full bg-brand" />
          Mô Phỏng Hình Học &amp; Tỷ Lệ Viên Gạch
        </span>

        {/* Visualizer Box */}
        <div className="h-44 rounded-xl bg-bg-neutral-pill/60 border border-border-divider flex items-center justify-center p-3 relative shadow-inner">
          {typeof length === 'number' && typeof width === 'number' && length > 0 && width > 0 ? (
            <div
              className="border-2 border-brand bg-brand-light/40 rounded flex flex-col items-center justify-center transition-all duration-300 relative shadow-xs"
              style={{
                width: `${Math.min(180, Math.max(70, Math.round((width / Math.max(length, width)) * 160)))}px`,
                height: `${Math.min(140, Math.max(60, Math.round((length / Math.max(length, width)) * 130)))}px`,
              }}
            >
              <span className="font-mono text-xs font-black text-brand">
                {length}×{width} mm
              </span>
              <span className="text-[11px] font-bold text-brand/80 mt-0.5">
                {sqmPerPiece} m²
              </span>
            </div>
          ) : (
            <span className="text-xs text-text-muted">Nhập kích thước để xem tỷ lệ hình học</span>
          )}
          <span className="absolute bottom-1.5 right-2.5 text-[10px] font-bold text-text-muted bg-white px-1.5 py-0.5 rounded border border-border-divider/50">
            Độ dày: {thickness || '—'} mm
          </span>
        </div>

        {/* Spec Tag Badges */}
        <div className="mt-3.5 space-y-2 text-xs divide-y divide-border-divider/40">
          <div className="flex justify-between pt-1">
            <span className="text-text-muted">Bề mặt men:</span>
            <strong className="text-text-main">{surface}</strong>
          </div>
          <div className="flex justify-between pt-1.5">
            <span className="text-text-muted">Xương gạch:</span>
            <strong className="text-text-main">{material}</strong>
          </div>
          <div className="flex justify-between pt-1.5 items-center">
            <span className="text-text-muted">Phân loại phẩm cấp:</span>
            <span className="px-2 py-0.5 rounded font-black bg-brand text-white text-[11px]">
              Loại {grade}
            </span>
          </div>
          <div className="flex justify-between pt-1.5">
            <span className="text-text-muted">Thương hiệu / Xuất xứ:</span>
            <strong className="text-text-main">{brand} ({origin})</strong>
          </div>
        </div>

        {/* Conversion Breakdown */}
        <div className="mt-3.5 pt-3 border-t border-border-divider text-[11px] space-y-1.5 text-text-secondary bg-bg-neutral-pill/60 p-2.5 rounded-lg">
          <div className="font-bold text-text-main flex items-center justify-between">
            <span>Ước tính quy cách bao bì:</span>
            <span className="text-brand font-mono font-bold">1 hộp = 4 viên</span>
          </div>
          <div className="flex justify-between">
            <span>&bull; 1 viên gạch:</span>
            <strong className="text-text-main">{sqmPerPiece} m²</strong>
          </div>
          <div className="flex justify-between">
            <span>&bull; 1 hộp (4 viên):</span>
            <strong className="text-text-main">{boxEstimatedSqm} m² (~28 kg)</strong>
          </div>
          <div className="flex justify-between">
            <span>&bull; 1 pallet (40 hộp):</span>
            <strong className="text-text-main">{Math.round(boxEstimatedSqm * 40 * 100) / 100} m² (~1.15 tấn)</strong>
          </div>
        </div>
      </Card>

      {/* CARD 2: DỰ TOÁN NGÂN SÁCH TỒN KHO & ĐƠN GIÁ HỘP */}
      <Card className="border-border-divider shadow-xs">
        <span className="text-xs font-bold uppercase tracking-wider text-text-main flex items-center gap-1.5 mb-3">
          <span className="h-2 w-2 rounded-full bg-brand" />
          Dự Toán Ngân Sách Tồn Kho &amp; Giá Thành
        </span>

        <div className="space-y-2.5 text-xs">
          <div className="p-2.5 rounded-lg bg-bg-neutral-pill/80 border border-border-divider/60 flex justify-between items-center">
            <div>
              <span className="text-[10px] text-text-muted uppercase font-bold block">Giá bán theo hộp (4 viên)</span>
              <span className="text-sm font-black text-brand font-mono">{formatVND(boxEstimatedPrice)}</span>
            </div>
            <span className="text-[10px] text-text-secondary">/{boxEstimatedSqm} m²</span>
          </div>

          <div className="flex justify-between text-[11px] pt-1">
            <span className="text-text-muted">Vốn tồn kho an toàn (Min):</span>
            <strong className="text-text-main font-mono">{formatVND(minStockBudget)}</strong>
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="text-text-muted">Vốn tồn kho tối đa (Max):</span>
            <strong className="text-text-main font-mono">{formatVND(maxStockBudget)}</strong>
          </div>
        </div>
      </Card>
    </>
  );
});

ProductGeometryPreviewCard.displayName = 'ProductGeometryPreviewCard';
