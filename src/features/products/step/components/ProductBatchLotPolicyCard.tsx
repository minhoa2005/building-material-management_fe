import React from 'react';
import { CheckCircleOutlined } from '@ant-design/icons';
import { Card, Input } from '@shared/ui';

export interface ProductBatchLotPolicyCardProps {
  sqmPerPiece: number;
  length: number | '';
  width: number | '';
  oddLotThreshold: number;
  onOddLotThresholdChange: (val: number) => void;
}

export const ProductBatchLotPolicyCard: React.FC<ProductBatchLotPolicyCardProps> = React.memo(({
  sqmPerPiece,
  length,
  width,
  oddLotThreshold,
  onOddLotThresholdChange,
}) => {
  return (
    <Card className="border-border-divider shadow-xs">
      <div className="flex items-center justify-between mb-4 border-b border-border-divider/50 pb-2.5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-brand" />
          Nhóm 3: Đơn Vị Tính &amp; Ngưỡng Cảnh Báo Lô Lẻ
        </h2>
        <span className="text-[11px] text-text-muted">Chuẩn hóa quản trị theo Lô = Tone + Cỡ</span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            ĐVT cơ bản của hệ thống
          </label>
          <Input value="Viên" disabled className="bg-bg-neutral-pill font-bold" />
          <span className="text-[11px] text-text-muted mt-0.5 block">Cố định cấp nguyên tử là Viên</span>
        </div>

        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            Hệ số diện tích (m²/viên)
          </label>
          <Input
            value={sqmPerPiece ? `${sqmPerPiece} m²/viên` : '—'}
            disabled
            className="bg-bg-neutral-pill font-mono font-bold text-brand"
          />
          <span className="text-[11px] text-text-muted mt-0.5 block">
            Tự tính: {length || 0} × {width || 0} ÷ 1.000.000
          </span>
        </div>

        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            Ngưỡng cảnh báo lô lẻ (m²) <span className="text-status-error">*</span>
          </label>
          <Input
            type="number"
            value={oddLotThreshold}
            onChange={(e) => onOddLotThresholdChange(Number(e.target.value))}
            className="font-mono font-bold"
          />
          <span className="text-[11px] text-text-muted mt-0.5 block">
            Mặc định kế thừa từ chính sách bán hàng
          </span>
        </div>
      </div>

      <div className="mt-4 rounded-lg bg-bg-neutral-pill p-3 border border-border-divider/80 flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs gap-2">
        <div className="flex items-center gap-2">
          <CheckCircleOutlined className="text-brand text-sm shrink-0" />
          <div>
            <span className="font-semibold text-text-main">Quy tắc quản lý lô gạch: </span>
            <span className="text-text-secondary">
              Lô hàng = <strong>Tone màu</strong> + <strong>Cỡ kích thước thực (Calibre)</strong>
            </span>
          </div>
        </div>
        <span className="text-text-muted text-[11px] shrink-0">
          Kho nghiêm cấm xuất lẫn lô trên cùng 1 đơn hàng
        </span>
      </div>
    </Card>
  );
});

ProductBatchLotPolicyCard.displayName = 'ProductBatchLotPolicyCard';
