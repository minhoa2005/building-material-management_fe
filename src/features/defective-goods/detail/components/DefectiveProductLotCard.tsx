import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRightOutlined,
  BarcodeOutlined,
  CompassOutlined,
} from '@ant-design/icons';
import { Button, Card, Tag } from '@shared/ui';
import type { DefectiveGood } from '@features/defective-goods/defectiveGoodTypes';

export interface DefectiveProductLotCardProps {
  item: DefectiveGood;
}

export const DefectiveProductLotCard: React.FC<DefectiveProductLotCardProps> = ({ item }) => {
  const navigate = useNavigate();

  return (
    <Card className="border-border-divider shadow-xs p-5 space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-border-divider">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-brand-light text-brand">
            <BarcodeOutlined className="text-sm" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-text-main">Thông Tin Sản Phẩm & Lô Hàng Lỗi</h3>
            <p className="text-[11px] text-text-muted">Đặc tính kỹ thuật, quy cách gạch và định danh lô</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/products/${item.productId}`)}
            className="text-xs text-brand hover:underline"
            rightIcon={<ArrowRightOutlined className="text-[10px]" />}
          >
            Hồ sơ sản phẩm
          </Button>
        </div>
      </div>

      {/* Grid thông tin chi tiết */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-text-muted">Mã sản phẩm (SKU):</span>
            <span className="font-mono font-bold text-brand">{item.productSku}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-text-muted">Tên thương mại:</span>
            <span className="font-semibold text-text-main text-right">{item.productName}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-text-muted">Nhóm phân loại:</span>
            <span className="text-text-secondary">{item.category} • {item.brand}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-text-muted">Kích thước & Độ dày:</span>
            <span className="font-mono font-semibold text-text-main">
              {item.dimensions.length} × {item.dimensions.width} mm
              {item.dimensions.thickness ? ` (${item.dimensions.thickness} mm)` : ''}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-text-muted">Phân loại phẩm cấp:</span>
            <Tag className={`font-bold text-[11px] px-2 py-0.5 rounded ${
              item.grade === 'A1'
                ? 'bg-brand/10 text-brand border-brand/20'
                : 'bg-bg-neutral text-text-secondary'
            }`}>
              Loại {item.grade === 'A1' ? '1 (A1)' : item.grade === 'A2' ? '2 (A2)' : '3 (A3)'}
            </Tag>
          </div>
        </div>

        <div className="space-y-2.5 md:border-l md:border-border-divider md:pl-4">
          <div className="flex items-center justify-between">
            <span className="text-text-muted">Số lô gạch (Lot No.):</span>
            <div className="flex items-center gap-1.5">
              <span className="font-mono font-bold text-text-main">{item.lotNumber}</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate(`/lots/${item.lotId || item.lotNumber}/trace`)}
                className="px-1! text-xs text-brand"
                title="Truy xuất nguồn gốc lô"
              >
                <CompassOutlined className="text-xs" />
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-text-muted">Mã Tone màu (Shade):</span>
            <span className="font-mono font-bold bg-brand-light text-brand px-2 py-0.5 rounded text-xs">
              Tone {item.colorTone}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-text-muted">Cỡ gạch (Calibre):</span>
            <span className="font-mono font-semibold bg-bg-neutral text-text-main px-2 py-0.5 rounded text-xs">
              Cal {item.calibre}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-text-muted">Quy cách đóng gói:</span>
            <span className="font-semibold text-text-main">
              {item.piecesPerBox} viên/hộp • {item.sqmPerBox} m²/hộp
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-text-muted">Đơn giá vốn tham chiếu:</span>
            <span className="font-mono font-bold text-text-main">
              {new Intl.NumberFormat('vi-VN').format(item.unitPrice)} đ/m²
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
};

