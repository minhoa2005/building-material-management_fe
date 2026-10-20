import React from 'react';
import {
  ArrowRightOutlined,
  EditOutlined,
  HistoryOutlined,
  LockOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import { Button, Card, Input, Select, Tooltip } from '@shared/ui';
import type { TileCategory, TileProductDetail } from '@features/owner/ownerTypes';

export interface ProductInfoTabProps {
  product: TileProductDetail;
  isEditing: boolean;
  canEdit: boolean;
  canViewCost: boolean;
  editForm: Partial<TileProductDetail>;
  setEditForm: React.Dispatch<React.SetStateAction<Partial<TileProductDetail>>>;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  formatVND: (num: number) => string;
}

export const ProductInfoTab: React.FC<ProductInfoTabProps> = React.memo(({
  product,
  isEditing,
  canEdit,
  canViewCost,
  editForm,
  setEditForm,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  formatVND,
}) => {
  const latestCostPrice = 175000;
  const currentSellPrice =
    isEditing && typeof editForm.refPrice === 'number' ? editForm.refPrice : product.refPrice;
  const marginPerSqm = currentSellPrice - latestCostPrice;
  const marginPercent =
    latestCostPrice > 0 ? Math.round((marginPerSqm / latestCostPrice) * 1000) / 10 : 0;

  return (
    <div className="space-y-4 pt-2">
      {/* EDIT MODE FORM */}
      {isEditing ? (
        <div className="space-y-4">
          {/* Nhóm 1: Định danh */}
          <Card className="border-border-divider shadow-xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-text-main mb-3 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-brand" />
              Nhóm 1: Thông Tin Định Danh &amp; Phân Loại
            </h2>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-text-muted mb-1 flex items-center gap-1">
                  <LockOutlined className="text-text-muted" /> Mã sản phẩm (SKU)
                </label>
                <Tooltip title="Mã SKU là mã định danh hệ thống, cố định để tham chiếu xuất nhập kho">
                  <Input
                    value={product.sku}
                    disabled
                    className="bg-bg-neutral-pill font-mono font-bold text-text-muted cursor-not-allowed"
                  />
                </Tooltip>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-text-main mb-1">
                  Tên mẫu sản phẩm <span className="text-status-error">*</span>
                </label>
                <Input
                  value={editForm.name}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="Nhập tên mẫu sản phẩm..."
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-text-main mb-1">
                  Nhóm hàng gạch <span className="text-status-error">*</span>
                </label>
                <Select
                  value={editForm.category}
                  onChange={(val) =>
                    setEditForm((prev) => ({ ...prev, category: val as TileCategory }))
                  }
                  options={[
                    { value: 'Gạch lát nền', label: 'Gạch lát nền' },
                    { value: 'Gạch ốp tường', label: 'Gạch ốp tường' },
                    { value: 'Gạch ngoại thất', label: 'Gạch ngoại thất' },
                    { value: 'Gạch trang trí', label: 'Gạch trang trí' },
                  ]}
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-text-main mb-1">
                  Mã vạch (Barcode EAN-13)
                </label>
                <Input
                  value={editForm.barcode}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, barcode: e.target.value }))}
                  placeholder="VD: 8935001234567"
                  className="font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-text-main mb-1">
                  Thương hiệu
                </label>
                <Input
                  value={editForm.brand}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, brand: e.target.value }))}
                  placeholder="VD: Prime, Viglacera..."
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-text-main mb-1">
                  Nhà cung cấp mặc định
                </label>
                <Input
                  value={editForm.defaultSupplier}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, defaultSupplier: e.target.value }))
                  }
                  placeholder="VD: Nhà máy Prime Vĩnh Phúc..."
                />
              </div>
            </div>
          </Card>

          {/* Nhóm 2: Kỹ thuật & Kích thước (Locked) */}
          <Card className="border-border-divider shadow-xs bg-bg-neutral/20">
            <div className="flex items-center justify-between mb-3 border-b border-border-divider/50 pb-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-text-muted" />
                Nhóm 2: Thuộc Tính Kỹ Thuật &amp; Kích Thước (Đã khoá)
              </h2>
              <span className="text-[11px] text-text-muted italic flex items-center gap-1">
                <LockOutlined /> Khoá do sản phẩm đã phát sinh số liệu tồn kho
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-text-muted mb-1">
                  Kích thước quy cách (D×R mm)
                </label>
                <Input
                  value={`${product.dimensions.length} × ${product.dimensions.width} mm`}
                  disabled
                  className="bg-bg-neutral-pill font-mono cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-text-muted mb-1">
                  Bề mặt men
                </label>
                <Input
                  value={`Men ${product.surface}`}
                  disabled
                  className="bg-bg-neutral-pill cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-text-muted mb-1">
                  Chất liệu xương
                </label>
                <Input
                  value={`Xương ${product.material}`}
                  disabled
                  className="bg-bg-neutral-pill cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-text-muted mb-1">
                  Phân loại phẩm cấp
                </label>
                <Input
                  value={`Loại ${product.grade} (A${product.grade.replace('A', '')})`}
                  disabled
                  className="bg-bg-neutral-pill cursor-not-allowed font-semibold text-brand"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-text-muted mb-1">
                  Đơn vị tính cơ bản
                </label>
                <Input
                  value="Viên (Cố định hệ thống)"
                  disabled
                  className="bg-bg-neutral-pill cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-text-muted mb-1">
                  Định mức diện tích (m²/viên)
                </label>
                <Input
                  value={`${product.sqmPerPiece} m²/viên`}
                  disabled
                  className="bg-bg-neutral-pill font-mono font-bold text-brand cursor-not-allowed"
                />
              </div>
            </div>
          </Card>

          {/* Nhóm 3: Giá bán & Tồn an toàn */}
          <Card className="border-border-divider shadow-xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-text-main mb-3 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-brand" />
              Nhóm 3: Thiết Lập Giá Bán &amp; Ngưỡng Tồn Kho An Toàn
            </h2>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-text-main mb-1">
                  Giá bán tham chiếu (đ/m²) <span className="text-status-error">*</span>
                </label>
                <Input
                  type="number"
                  value={editForm.refPrice}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, refPrice: Number(e.target.value) }))
                  }
                  className="font-mono font-bold text-brand"
                />
                <span className="text-[10px] text-text-muted mt-0.5 block">
                  Không hồi tố các đơn đã lập
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-text-main mb-1">
                  Tồn tối thiểu an toàn (m²) <span className="text-status-error">*</span>
                </label>
                <Input
                  type="number"
                  value={editForm.minStockSqm}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, minStockSqm: Number(e.target.value) }))
                  }
                  className="font-mono"
                />
                <span className="text-[10px] text-text-muted mt-0.5 block">
                  Cảnh báo khi tồn kho thấp hơn
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-text-main mb-1">
                  Tồn tối đa sức chứa (m²) <span className="text-status-error">*</span>
                </label>
                <Input
                  type="number"
                  value={editForm.maxStockSqm}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, maxStockSqm: Number(e.target.value) }))
                  }
                  className="font-mono"
                />
                <span className="text-[10px] text-text-muted mt-0.5 block">
                  Ngưỡng giới hạn nhập kho
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-text-main mb-1">
                  Ngưỡng cảnh báo lô lẻ (m²) <span className="text-status-error">*</span>
                </label>
                <Input
                  type="number"
                  value={editForm.oddLotThreshold}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, oddLotThreshold: Number(e.target.value) }))
                  }
                  className="font-mono"
                />
                <span className="text-[10px] text-text-muted mt-0.5 block">
                  Cảnh báo lượng tồn vụn vặt
                </span>
              </div>

              <div className="sm:col-span-2 lg:col-span-4">
                <label className="block text-[11px] font-semibold text-text-main mb-1">
                  Mô tả chi tiết / Ghi chú kỹ thuật thi công
                </label>
                <Input.TextArea
                  value={editForm.description}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder="Ghi chú về bề mặt, công năng sử dụng, hướng dẫn lát nền..."
                  rows={2}
                />
              </div>
            </div>
          </Card>

          {/* Bottom action save/cancel bar */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <Button variant="outline" onClick={onCancelEdit}>
              Huỷ bỏ
            </Button>
            <Button variant="primary" leftIcon={<SaveOutlined />} onClick={onSaveEdit}>
              Lưu thay đổi thông tin
            </Button>
          </div>
        </div>
      ) : (
        /* READ-ONLY VIEW MODE */
        <div className="space-y-4">
          {/* Specs Grid Card */}
          <Card className="border-border-divider shadow-xs">
            <div className="flex items-center justify-between border-b border-border-divider/50 pb-2.5 mb-3.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-brand" />
                Thông Số Kỹ Thuật &amp; Thuộc Tính Sản Phẩm
              </h2>
              {canEdit && (
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<EditOutlined />}
                  onClick={onStartEdit}
                  className="text-xs h-7! font-medium"
                >
                  Sửa mục này
                </Button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 text-xs">
              <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40">
                <span className="text-[11px] font-semibold text-text-muted uppercase block">
                  Mã SKU
                </span>
                <span className="mt-1 font-mono font-black text-brand text-sm block">
                  {product.sku}
                </span>
              </div>

              <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40">
                <span className="text-[11px] font-semibold text-text-muted uppercase block">
                  Nhóm hàng
                </span>
                <span className="mt-1 font-bold text-text-main text-sm block">
                  {product.category}
                </span>
              </div>

              <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40">
                <span className="text-[11px] font-semibold text-text-muted uppercase block">
                  Kích thước quy cách
                </span>
                <span className="mt-1 font-mono font-bold text-text-main text-sm block">
                  {product.dimensions.length} × {product.dimensions.width} mm
                </span>
              </div>

              <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40">
                <span className="text-[11px] font-semibold text-text-muted uppercase block">
                  Phẩm cấp chất lượng
                </span>
                <span className="mt-1 font-bold text-brand text-sm block">
                  Loại {product.grade} (A{product.grade.replace('A', '')})
                </span>
              </div>

              <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40">
                <span className="text-[11px] font-semibold text-text-muted uppercase block">
                  Bề mặt men
                </span>
                <span className="mt-1 font-bold text-text-main text-sm block">
                  Men {product.surface}
                </span>
              </div>

              <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40">
                <span className="text-[11px] font-semibold text-text-muted uppercase block">
                  Chất liệu xương
                </span>
                <span className="mt-1 font-bold text-text-main text-sm block">
                  Xương {product.material}
                </span>
              </div>

              <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40">
                <span className="text-[11px] font-semibold text-text-muted uppercase block">
                  ĐVT cơ bản
                </span>
                <span className="mt-1 font-bold text-text-main text-sm block">Viên</span>
              </div>

              <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40">
                <span className="text-[11px] font-semibold text-text-muted uppercase block">
                  Định mức m²/viên
                </span>
                <span className="mt-1 font-mono font-bold text-brand text-sm block">
                  {product.sqmPerPiece} m²/viên
                </span>
              </div>

              <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40">
                <span className="text-[11px] font-semibold text-text-muted uppercase block">
                  Thương hiệu
                </span>
                <span className="mt-1 font-bold text-text-main text-sm block">{product.brand}</span>
              </div>

              <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40">
                <span className="text-[11px] font-semibold text-text-muted uppercase block">
                  Mã vạch Barcode
                </span>
                <span className="mt-1 font-mono font-medium text-text-main text-xs block">
                  {product.barcode || '—'}
                </span>
              </div>

              <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40 sm:col-span-2">
                <span className="text-[11px] font-semibold text-text-muted uppercase block">
                  Nhà cung cấp mặc định
                </span>
                <span className="mt-1 font-medium text-text-main text-sm block">
                  {product.defaultSupplier}
                </span>
              </div>
            </div>
          </Card>

          {/* Financial Pricing & Stock Thresholds Card */}
          <Card className="border-border-divider shadow-xs">
            <div className="flex items-center justify-between border-b border-border-divider/50 pb-2.5 mb-3.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-brand" />
                Giá Bán Tham Chiếu &amp; Ngưỡng Tồn Kho An Toàn
              </h2>
              {canEdit && (
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<EditOutlined />}
                  onClick={onStartEdit}
                  className="text-xs h-7! font-medium"
                >
                  Sửa giá &amp; ngưỡng
                </Button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 text-xs">
              <div className="rounded-lg bg-brand-light/60 p-3 border border-brand/20">
                <span className="text-[11px] font-semibold text-brand uppercase block">
                  Giá bán tham chiếu
                </span>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-lg font-black text-brand font-mono">
                    {formatVND(product.refPrice)}
                  </span>
                  <span className="text-[11px] text-text-muted">/ m²</span>
                </div>
              </div>

              <div className="rounded-lg bg-bg-neutral/40 p-3 border border-border-divider/40">
                <span className="text-[11px] font-semibold text-text-muted uppercase block">
                  Tồn tối thiểu an toàn
                </span>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-base font-extrabold text-text-main font-mono">
                    {product.minStockSqm.toLocaleString()}
                  </span>
                  <span className="text-[11px] text-text-muted">m²</span>
                </div>
              </div>

              <div className="rounded-lg bg-bg-neutral/40 p-3 border border-border-divider/40">
                <span className="text-[11px] font-semibold text-text-muted uppercase block">
                  Tồn tối đa sức chứa
                </span>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-base font-extrabold text-text-main font-mono">
                    {product.maxStockSqm.toLocaleString()}
                  </span>
                  <span className="text-[11px] text-text-muted">m²</span>
                </div>
              </div>

              <div className="rounded-lg bg-bg-neutral/40 p-3 border border-border-divider/40">
                <span className="text-[11px] font-semibold text-text-muted uppercase block">
                  Ngưỡng cảnh báo lô lẻ
                </span>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-base font-extrabold text-text-main font-mono">
                    {product.oddLotThreshold}
                  </span>
                  <span className="text-[11px] text-text-muted">m²</span>
                </div>
              </div>
            </div>

            {/* Description row */}
            <div className="mt-3.5 rounded-lg bg-bg-neutral/30 p-3 border border-border-divider/30 text-xs">
              <span className="text-[11px] font-semibold text-text-muted uppercase block mb-1">
                Mô tả chi tiết &amp; Ghi chú kỹ thuật thi công:
              </span>
              <p className="text-text-secondary leading-relaxed">
                {product.description || 'Chưa có ghi chú mô tả kỹ thuật cho mã sản phẩm này.'}
              </p>
            </div>
          </Card>

          {/* Profit Margin Analysis Banner (Hidden for Sales) */}
          {canViewCost && (
            <div className="rounded-xl bg-bg-neutral-pill p-4 border border-border-divider flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
              <div>
                <span className="text-[11px] text-text-muted uppercase font-bold tracking-wider">
                  Phân tích biên độ lợi nhuận thương mại
                </span>
                <div className="mt-1 flex items-baseline gap-3">
                  <span className="text-sm font-bold text-text-main">
                    Giá vốn gần nhất: <strong>{formatVND(latestCostPrice)}</strong>
                  </span>
                  <ArrowRightOutlined className="text-[11px] text-text-muted" />
                  <span className="text-sm font-bold text-brand">
                    Giá bán: <strong>{formatVND(currentSellPrice)}</strong>
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <span className="text-[11px] text-text-muted">Chênh lệch gộp:</span>
                  <div className="font-bold text-brand font-mono text-sm">
                    +{formatVND(marginPerSqm)}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg font-bold bg-brand text-white text-xs">
                  +{marginPercent}% Gross Margin
                </span>
              </div>
            </div>
          )}

          {/* Lịch sử đổi giá tham chiếu */}
          {product.priceHistory && product.priceHistory.length > 0 && (
            <Card className="border-border-divider shadow-xs">
              <h3 className="text-xs font-bold uppercase text-text-muted mb-2.5 flex items-center gap-1.5">
                <HistoryOutlined /> Lịch sử thay đổi giá bán tham chiếu
              </h3>
              <div className="divide-y divide-border-divider/50 text-xs">
                {product.priceHistory.map((item, idx) => (
                  <div
                    key={item.date + idx}
                    className="py-2.5 flex justify-between items-center text-text-secondary"
                  >
                    <span>
                      Ngày {item.date} &bull; Người đổi: <strong>{item.changedBy}</strong>
                    </span>
                    <span className="font-mono flex items-center gap-1.5">
                      {formatVND(item.oldPrice)}{' '}
                      <ArrowRightOutlined className="text-[10px] text-text-muted" />{' '}
                      <strong className="text-brand">{formatVND(item.newPrice)}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
});

ProductInfoTab.displayName = 'ProductInfoTab';
