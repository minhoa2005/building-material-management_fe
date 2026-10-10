import React from 'react';
import { ArrowRightOutlined, InboxOutlined } from '@ant-design/icons';
import { Button, Card, Tag } from '@shared/ui';
import type { PackagingLevel, TileProductDetail } from '@features/owner/ownerTypes';

export interface ProductDetailSidebarProps {
  product: TileProductDetail;
  canEdit: boolean;
  isLowStock: boolean;
  boxPkg?: PackagingLevel;
  piecesPerSqm: string;
  totalStockValue: number;
  formatVND: (num: number) => string;
  onNavigatePackaging: () => void;
}

export const ProductDetailSidebar: React.FC<ProductDetailSidebarProps> = React.memo(({
  product,
  canEdit,
  isLowStock,
  boxPkg,
  piecesPerSqm,
  totalStockValue,
  formatVND,
  onNavigatePackaging,
}) => {
  const length = product.dimensions.length;
  const width = product.dimensions.width;

  return (
    <div className="lg:col-span-4 min-w-0 space-y-6">
      {/* CARD 1: MÔ PHỎNG HÌNH HỌC & BỀ MẶT VIÊN GẠCH */}
      <Card className="border-border-divider shadow-xs">
        <span className="text-xs font-bold uppercase tracking-wider text-text-main flex items-center gap-1.5 mb-3">
          <span className="h-2 w-2 rounded-full bg-brand" />
          Mô Phỏng Hình Học &amp; Tỷ Lệ Thực Tế
        </span>

        {/* Visualizer Box */}
        <div className="h-44 rounded-xl bg-bg-neutral-pill/60 border border-border-divider flex items-center justify-center p-3 relative shadow-inner">
          <div
            className="border-2 border-brand bg-brand-light/40 rounded flex flex-col items-center justify-center transition-all duration-300 relative shadow-xs"
            style={{
              width: `${Math.min(180, Math.max(70, Math.round((width / Math.max(length, width)) * 160)))}px`,
              height: `${Math.min(130, Math.max(60, Math.round((length / Math.max(length, width)) * 120)))}px`,
            }}
          >
            {/* Surface texture effect */}
            <div
              className={`absolute inset-0 rounded pointer-events-none ${
                product.surface === 'Bóng'
                  ? 'bg-gradient-to-tr from-transparent via-white/40 to-transparent'
                  : product.surface === 'Nhám'
                    ? 'bg-[radial-gradient(#00000015_1px,transparent_1px)] [background-size:6px_6px]'
                    : 'opacity-20 bg-gray-400'
              }`}
            />
            <span className="font-mono text-xs font-black text-brand relative z-10">
              {length}×{width}
            </span>
            <span className="text-[10px] text-brand/80 font-semibold relative z-10">
              {product.surface} &bull; {product.material}
            </span>
            <span className="absolute -bottom-2.5 right-1 text-[9px] bg-white border border-brand/30 px-1 rounded text-brand font-bold z-20">
              Dày {product.dimensions.thickness || 9}mm
            </span>
          </div>
        </div>

        {/* Geometry Details */}
        <div className="mt-3.5 space-y-1.5 text-xs">
          <div className="flex justify-between text-text-secondary">
            <span className="text-text-muted">Kích thước chuẩn:</span>
            <span className="font-mono font-semibold">
              {length} × {width} mm
            </span>
          </div>
          <div className="flex justify-between text-text-secondary">
            <span className="text-text-muted">Định mức diện tích:</span>
            <span className="font-mono font-bold text-brand">{product.sqmPerPiece} m² / viên</span>
          </div>
          <div className="flex justify-between text-text-secondary">
            <span className="text-text-muted">Mật độ quy đổi:</span>
            <span className="font-mono">1 m² ≈ {piecesPerSqm} viên</span>
          </div>
        </div>
      </Card>

      {/* CARD 2: TỒN KHO & ĐỊNH GIÁ TOÀN HỆ THỐNG */}
      <Card className="border-border-divider shadow-xs">
        <span className="text-xs font-bold uppercase tracking-wider text-text-main flex items-center gap-1.5 mb-3">
          <span className="h-2 w-2 rounded-full bg-brand" />
          Tồn Kho Khả Dụng &amp; Định Giá
        </span>

        <div className="rounded-xl bg-bg-neutral/50 p-3.5 border border-border-divider/70">
          <div className="flex items-baseline justify-between">
            <span className="text-[11px] font-semibold text-text-muted uppercase">
              Tổng tồn toàn kho
            </span>
            <Tag
              className={`rounded-full text-[10px] font-bold px-2 py-0.2 ${
                isLowStock
                  ? 'bg-status-error/10 border-status-error/30 text-status-error'
                  : 'bg-bg-neutral-pill border-border-divider text-text-secondary'
              }`}
            >
              {isLowStock ? 'Dưới tồn tối thiểu' : 'Tồn kho an toàn'}
            </Tag>
          </div>

          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-brand font-mono">
              {product.currentStockSqm.toLocaleString()}
            </span>
            <span className="text-xs font-semibold text-text-muted">m²</span>
            <span className="text-xs text-text-muted">
              (≈ {product.currentBoxes.toLocaleString()} hộp)
            </span>
          </div>

          <div className="mt-2.5 pt-2.5 border-t border-border-divider/50 flex justify-between text-xs">
            <span className="text-text-muted">Tổng giá trị tồn kho:</span>
            <span className="font-mono font-bold text-text-main">
              {formatVND(totalStockValue)}
            </span>
          </div>
        </div>

        {/* Warehouse Distribution */}
        <div className="mt-3 space-y-2 text-xs">
          <span className="text-[11px] font-semibold text-text-muted block">
            Phân bổ theo địa điểm kho:
          </span>
          <div className="flex justify-between items-center text-text-secondary">
            <span>Kho Tổng Hà Nội (70%):</span>
            <span className="font-mono font-semibold">
              {Math.round(product.currentStockSqm * 0.7).toLocaleString()} m²
            </span>
          </div>
          <div className="flex justify-between items-center text-text-secondary">
            <span>Kho Đông Anh (30%):</span>
            <span className="font-mono font-semibold">
              {Math.max(0, Math.round(product.currentStockSqm * 0.3)).toLocaleString()} m²
            </span>
          </div>
        </div>
      </Card>

      {/* CARD 3: TÓM TẮT ĐÓNG GÓI & LIÊN KẾT NHANH */}
      <Card className="border-border-divider shadow-xs">
        <span className="text-xs font-bold uppercase tracking-wider text-text-main flex items-center gap-1.5 mb-2.5">
          <InboxOutlined className="text-brand" />
          Quy Cách Đóng Gói
        </span>

        {boxPkg ? (
          <div className="space-y-2 text-xs text-text-secondary">
            <div className="flex justify-between">
              <span className="text-text-muted">Đơn vị xuất kho:</span>
              <span className="font-bold text-brand">Hộp ({boxPkg.factor} viên)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Diện tích mỗi hộp:</span>
              <span className="font-mono font-semibold">{boxPkg.sqm} m²</span>
            </div>
            {boxPkg.weightKg && (
              <div className="flex justify-between">
                <span className="text-text-muted">Khối lượng kiện:</span>
                <span className="font-mono">{boxPkg.weightKg} kg/hộp</span>
              </div>
            )}
            {canEdit && <div className="pt-2 border-t border-border-divider/50">
              <Button
                variant="outline"
                size="sm"
                onClick={onNavigatePackaging}
                rightIcon={<ArrowRightOutlined />}
                className="w-full text-xs"
              >
                Xem chi tiết quy cách đóng gói
              </Button>
            </div>}
          </div>
        ) : (
          <div className="text-xs text-center py-2 space-y-2">
            <p className="text-status-error font-medium">
              Sản phẩm chưa được cấu hình quy cách đóng gói!
            </p>
            {canEdit && <Button
              variant="primary"
              size="sm"
              onClick={onNavigatePackaging}
              rightIcon={<ArrowRightOutlined />}
              className="w-full text-xs"
            >
              Cấu hình quy cách ngay
            </Button>}
          </div>
        )}
      </Card>

      {/* CARD 4: THÔNG TIN HỆ THỐNG */}
      <Card className="border-border-divider shadow-xs">
        <span className="text-xs font-bold uppercase tracking-wider text-text-muted block mb-2">
          Thông Tin Hệ Thống
        </span>
        <div className="space-y-1.5 text-[11px] text-text-muted">
          <div className="flex justify-between">
            <span>Mã nội bộ:</span>
            <span className="font-mono font-semibold text-text-main">{product.id}</span>
          </div>
          <div className="flex justify-between">
            <span>Ngày tạo danh mục:</span>
            <span className="text-text-main">{product.createdAt}</span>
          </div>
          <div className="flex justify-between">
            <span>Người phụ trách:</span>
            <span className="text-text-main">Trần Văn Minh (Chủ CH)</span>
          </div>
          <div className="flex justify-between">
            <span>Trạng thái:</span>
            <span
              className={
                product.status === 'active'
                  ? 'text-text-secondary font-semibold'
                  : 'text-status-error font-semibold'
              }
            >
              {product.status === 'active' ? 'Đang kinh doanh' : 'Tạm dừng kinh doanh'}
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
});

ProductDetailSidebar.displayName = 'ProductDetailSidebar';
