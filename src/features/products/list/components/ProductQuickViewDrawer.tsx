import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRightOutlined } from '@ant-design/icons';
import { Button, Dialog } from '@shared/ui';
import type { TileLot } from '@features/lots/types';
import type { TileProductDetail } from '@features/products/types';

export interface ProductQuickViewDrawerProps {
  product: TileProductDetail | null;
  onClose: () => void;
  lots: TileLot[];
  formatVND: (val: number) => string;
}

export const ProductQuickViewDrawer: React.FC<ProductQuickViewDrawerProps> = React.memo(
  ({ product, onClose, lots, formatVND }) => {
    const navigate = useNavigate();

    return (
      <Dialog
        open={Boolean(product)}
        onClose={onClose}
        title={
          product ? (
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-brand bg-brand-light px-2 py-0.5 rounded">
                {product.sku}
              </span>
              <span className="text-sm font-bold text-text-main truncate max-w-sm">
                {product.name || product.sku}
              </span>
            </div>
          ) : (
            'Xem nhanh sản phẩm'
          )
        }
        width={720}
        footer={
          <div className="flex justify-between items-center w-full pt-2 border-t border-border-divider">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (product) navigate(`/products/${product.id}/packaging`);
              }}
            >
              Cấu hình đóng gói
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={onClose}>
                Đóng
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  if (product) navigate(`/products/${product.id}`);
                }}
                rightIcon={<ArrowRightOutlined />}
              >
                Mở trang chi tiết đầy đủ
              </Button>
            </div>
          </div>
        }
      >
        {product && (
          <div className="space-y-4 py-2 text-xs">
            {/* Top specs grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-bg-neutral-pill p-3.5 rounded-xl border border-border-divider">
              <div>
                <span className="text-[11px] text-text-muted">Kích thước:</span>
                <div className="font-bold text-text-main font-mono">
                  {product.dimensions.length}×{product.dimensions.width} mm
                </div>
              </div>
              <div>
                <span className="text-[11px] text-text-muted">Chất liệu / Bề mặt:</span>
                <div className="font-semibold text-text-main">
                  {product.material} &bull; {product.surface}
                </div>
              </div>
              <div>
                <span className="text-[11px] text-text-muted">Phân loại phẩm cấp:</span>
                <div className="font-bold text-brand">Loại {product.grade}</div>
              </div>
              <div>
                <span className="text-[11px] text-text-muted">Giá bán tham chiếu:</span>
                <div className="font-bold text-text-main">{formatVND(product.refPrice)}</div>
              </div>
            </div>

            {/* Packaging and conversions */}
            <div className="border border-border-divider rounded-xl p-3.5 space-y-2">
              <div className="font-bold text-text-main text-xs uppercase tracking-wide">
                Hệ số quy cách đóng gói:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {product.packaging.map((pkg) => (
                  <div
                    key={pkg.id}
                    className="p-2.5 rounded-lg border border-border-divider bg-white flex flex-col justify-between"
                  >
                    <div>
                      <span className="font-bold text-brand">{pkg.name}</span>
                      <div className="text-xs text-text-main mt-0.5">
                        {pkg.factor} Viên = <strong>{pkg.sqm} m²</strong>
                      </div>
                    </div>
                    {pkg.weightKg && (
                      <span className="text-[11px] text-text-muted mt-1">Trọng lượng: {pkg.weightKg} kg</span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Active Lots in Warehouse */}
            <div className="border border-border-divider rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-text-main text-xs uppercase tracking-wide">
                  Các lô hàng đang lưu kho:
                </span>
                <span className="text-[11px] text-text-muted">
                  Kho chỉ xuất nguyên hộp &bull; Cấm trộn tone màu
                </span>
              </div>
              {lots.filter((l) => l.productId === product.id).length === 0 ? (
                <p className="text-xs text-text-muted py-2">Hiện chưa có lô hàng nào cho mã này.</p>
              ) : (
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {lots
                    .filter((l) => l.productId === product.id)
                    .map((lot: TileLot) => (
                      <div
                        key={lot.id}
                        className="flex items-center justify-between p-2 rounded-lg bg-bg-neutral-pill border border-border-divider text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-bold text-brand">{lot.lotNumber}</span>
                          <span className="text-text-secondary">
                            Tone: <strong>{lot.colorTone}</strong> &bull; Cỡ: <strong>{lot.calibre}</strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="text-text-muted">{lot.warehouseName}</span>
                          <span className="font-bold text-text-main">
                            {lot.remainingSqm.toLocaleString()} m² ({lot.remainingBoxes} hộp)
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Dialog>
    );
  },
);

ProductQuickViewDrawer.displayName = 'ProductQuickViewDrawer';

