import React from 'react';
import {
  AppstoreOutlined,
  CheckCircleOutlined,
  DollarOutlined,
  InboxOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import { Card, Tag } from '@shared/ui';
import type { TileProductDetail } from '@features/owner/ownerTypes';

export interface ProductSalesInfoTabProps {
  product: TileProductDetail;
  formatVND: (val: number) => string;
}

export const ProductSalesInfoTab: React.FC<ProductSalesInfoTabProps> = React.memo(
  ({ product, formatVND }) => {
    const boxPkg = product.packaging.find((p) => p.name === 'Hộp');
    const sqmPerBox = boxPkg?.sqm || 1.44;
    const piecesPerBox = boxPkg?.factor || 4;
    const pricePerBox = Math.round(product.refPrice * sqmPerBox);

    // Stock allocation across warehouses (Sales only sees available stock)
    const hnSqm = Math.round(product.currentStockSqm * 0.7);
    const hnBoxes = Math.round(product.currentBoxes * 0.7);
    const daSqm = Math.max(0, product.currentStockSqm - hnSqm);
    const daBoxes = Math.max(0, product.currentBoxes - hnBoxes);

    return (
      <div className="space-y-6 text-xs">
        {/* 1. Header Highlights: Pricing & Available Stock */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="border-border-divider bg-bg-neutral/40 p-4 rounded-xl space-y-3">
            <div className="flex items-center gap-2 text-brand font-bold text-sm">
              <DollarOutlined />
              <span>Bảng Giá Bán Tư Vấn Khách Hàng</span>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-border-divider">
              <div>
                <span className="text-text-secondary block">Đơn giá theo mét vuông (m²):</span>
                <span className="text-lg font-black text-brand font-mono">
                  {formatVND(product.refPrice)}
                </span>
                <span className="text-[11px] text-text-muted block">Giá niêm yết bán lẻ</span>
              </div>
              <div>
                <span className="text-text-secondary block">Đơn giá theo hộp ({sqmPerBox} m²):</span>
                <span className="text-lg font-black text-text-main font-mono">
                  {formatVND(pricePerBox)}
                </span>
                <span className="text-[11px] text-text-muted block">Quy đổi = đ/m² × m²/hộp</span>
              </div>
            </div>
          </Card>

          <Card className="border-border-divider bg-bg-neutral/40 p-4 rounded-xl space-y-3">
            <div className="flex items-center gap-2 text-status-success font-bold text-sm">
              <CheckCircleOutlined />
              <span>Tồn Kho Khả Dụng Xuất Bán (Sẵn Sàng Giao)</span>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-border-divider">
              <div>
                <span className="text-text-secondary block">Tổng lượng khả dụng:</span>
                <span className="text-lg font-black text-status-success font-mono">
                  {product.currentStockSqm.toLocaleString()} m²
                </span>
                <span className="text-[11px] text-text-muted block">
                  ≈ {product.currentBoxes.toLocaleString()} hộp nguyên
                </span>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between items-center text-[11px]">
                  <span className="text-text-secondary">Kho Hà Nội:</span>
                  <strong className="font-mono text-text-main">
                    {hnSqm.toLocaleString()} m² ({hnBoxes} hộp)
                  </strong>
                </div>
                <div className="flex justify-between items-center text-[11px]">
                  <span className="text-text-secondary">Kho Đông Anh:</span>
                  <strong className="font-mono text-text-main">
                    {daSqm.toLocaleString()} m² ({daBoxes} hộp)
                  </strong>
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* 2. Technical Specifications & Tile Characteristics */}
        <Card className="border-border-divider p-5 rounded-xl space-y-4">
          <div className="flex items-center gap-2 border-b border-border-divider/70 pb-3">
            <AppstoreOutlined className="text-brand text-sm" />
            <h3 className="font-bold text-text-main text-sm m-0">Thông Số Kỹ Thuật & Đặc Tính Gạch</h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            <div>
              <span className="text-text-secondary block mb-0.5">Tên thương mại:</span>
              <span className="font-semibold text-text-main text-sm">{product.name}</span>
            </div>
            <div>
              <span className="text-text-secondary block mb-0.5">Mã SKU:</span>
              <span className="font-mono font-bold text-brand">{product.sku}</span>
            </div>
            <div>
              <span className="text-text-secondary block mb-0.5">Mã vạch EAN-13:</span>
              <span className="font-mono text-text-main">{product.barcode || '—'}</span>
            </div>
            <div>
              <span className="text-text-secondary block mb-0.5">Nhóm hàng:</span>
              <span className="font-semibold text-text-main">{product.category}</span>
            </div>

            <div>
              <span className="text-text-secondary block mb-0.5">Kích thước (D × R × C):</span>
              <span className="font-mono font-semibold text-text-main">
                {product.dimensions.length} × {product.dimensions.width} mm
                {product.dimensions.thickness ? ` (Dày ${product.dimensions.thickness} mm)` : ''}
              </span>
            </div>
            <div>
              <span className="text-text-secondary block mb-0.5">Bề mặt men:</span>
              <span className="font-semibold text-text-main">Men {product.surface}</span>
            </div>
            <div>
              <span className="text-text-secondary block mb-0.5">Chất liệu xương gạch:</span>
              <span className="font-semibold text-text-main">{product.material}</span>
            </div>
            <div>
              <span className="text-text-secondary block mb-0.5">Phân loại phẩm cấp:</span>
              <Tag color={product.grade === 'A1' ? 'purple' : 'default'} className="font-bold">
                Loại {product.grade === 'A1' ? '1 (A1)' : product.grade}
              </Tag>
            </div>

            <div>
              <span className="text-text-secondary block mb-0.5">Thương hiệu sản xuất:</span>
              <span className="font-semibold text-text-main">{product.brand}</span>
            </div>
            <div>
              <span className="text-text-secondary block mb-0.5">Xuất xứ:</span>
              <span className="text-text-main">{product.origin || 'Việt Nam'}</span>
            </div>
            <div>
              <span className="text-text-secondary block mb-0.5">Ngưỡng lô lẻ:</span>
              <span className="font-mono text-text-main">{product.oddLotThreshold} m²</span>
            </div>
            <div>
              <span className="text-text-secondary block mb-0.5">Trạng thái kinh doanh:</span>
              <Tag color={product.status === 'active' ? 'success' : 'default'}>
                {product.status === 'active' ? 'Đang kinh doanh' : 'Ngừng kinh doanh'}
              </Tag>
            </div>
          </div>

          {product.description && (
            <div className="pt-3 border-t border-border-divider/60">
              <span className="text-text-secondary block mb-1 font-semibold">Mô tả & Hướng dẫn sử dụng:</span>
              <p className="text-text-main m-0 bg-bg-neutral/40 p-3 rounded-lg border border-border-divider/50">
                {product.description}
              </p>
            </div>
          )}
        </Card>

        {/* 3. Packaging & Conversions */}
        <Card className="border-border-divider p-5 rounded-xl space-y-3">
          <div className="flex items-center gap-2 border-b border-border-divider/70 pb-3">
            <InboxOutlined className="text-brand text-sm" />
            <h3 className="font-bold text-text-main text-sm m-0">Quy Cách Đóng Thùng & Khối Lượng</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-bg-neutral/40 p-3.5 rounded-lg border border-border-divider">
              <span className="text-text-secondary block mb-1 font-semibold">Quy đổi hộp nguyên:</span>
              <div className="font-mono text-sm font-bold text-brand">
                1 Hộp = {piecesPerBox} Viên = {sqmPerBox} m²
              </div>
              <span className="text-[11px] text-text-muted mt-1 block">
                Kho chỉ xuất nguyên hộp chẵn
              </span>
            </div>

            <div className="bg-bg-neutral/40 p-3.5 rounded-lg border border-border-divider">
              <span className="text-text-secondary block mb-1 font-semibold">Khối lượng kiện hàng:</span>
              <div className="font-mono text-sm font-bold text-text-main">
                {boxPkg?.weightKg || 32} kg / hộp
              </div>
              <span className="text-[11px] text-text-muted mt-1 block">
                Phục vụ tính tải trọng xe vận chuyển
              </span>
            </div>

            <div className="bg-bg-neutral/40 p-3.5 rounded-lg border border-border-divider">
              <span className="text-text-secondary block mb-1 font-semibold">Diện tích 1 viên:</span>
              <div className="font-mono text-sm font-bold text-text-main">
                {product.sqmPerPiece} m² / viên
              </div>
              <span className="text-[11px] text-text-muted mt-1 block">
                ≈ {(1 / product.sqmPerPiece).toFixed(1)} viên / m²
              </span>
            </div>
          </div>

          <div className="p-3 bg-brand-light/40 border border-brand/20 rounded-lg text-brand flex items-center gap-2">
            <InfoCircleOutlined className="text-base shrink-0" />
            <span>
              Lưu ý bán hàng: Khi khách hàng mua gạch theo m², luôn tính toán cộng % hao hụt thi công (3–7%)
              và làm tròn lên số hộp nguyên chẵn trước khi tạo yêu cầu xuất kho.
            </span>
          </div>
        </Card>
      </div>
    );
  },
);

ProductSalesInfoTab.displayName = 'ProductSalesInfoTab';
