import {
  AppstoreOutlined,
  BlockOutlined,
  FileSearchOutlined,
  TagOutlined,
} from '@ant-design/icons';
import type { FC } from 'react';
import { useNavigate } from 'react-router-dom';

import { Button, Card, SectionCard, Tag } from '@shared/ui';

import type { StockMovement } from '@features/inventory/movementTypes';

interface MovementProductLotCardProps {
  movement: StockMovement;
}

export const MovementProductLotCard: FC<MovementProductLotCardProps> = ({ movement }) => {
  const navigate = useNavigate();

  const handleTraceLot = () => {
    navigate(`/lots/${movement.lotId}/trace`);
  };

  return (
    <SectionCard
      title={
        <div>
          <div className="text-base font-semibold text-slate-800">
            Thông Tin Sản Phẩm & Lô Gạch
          </div>
          <div className="text-xs font-normal text-slate-500">
            Quy cách kỹ thuật gạch ốp lát và thông số nhận diện lô sản phẩm
          </div>
        </div>
      }
      className="rounded-xl border border-slate-200/80 bg-white shadow-xs"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left Column: Product Specifications */}
        <Card className="rounded-xl border border-slate-200/70 bg-white p-0">
          <div className="p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <AppstoreOutlined className="text-brand-primary" />
              <span>Quy cách sản phẩm</span>
            </div>

            <div className="mt-3 space-y-2.5 text-sm">
              <div className="border-b border-slate-100 pb-2">
                <span className="text-xs text-slate-500">Tên gạch:</span>
                <div className="font-semibold text-slate-900">{movement.productName}</div>
              </div>

              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500">Mã SKU:</span>
                <span className="font-mono font-semibold text-slate-900">{movement.productSku}</span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500">Thương hiệu / Phân loại:</span>
                <span className="font-medium text-slate-700">
                  {movement.brand} · {movement.category}
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500">Kích thước (D x R x C):</span>
                <span className="font-semibold text-slate-900">
                  {movement.dimensions.length} × {movement.dimensions.width}
                  {movement.dimensions.thickness ? ` × ${movement.dimensions.thickness}` : ''} mm
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500">Phẩm cấp gạch:</span>
                <Tag color={movement.grade === 'A1' ? 'blue' : 'default'} className="font-semibold">
                  Loại {movement.grade}
                </Tag>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-slate-500">Quy cách đóng gói:</span>
                <span className="font-medium text-slate-700">
                  {movement.piecesPerBox} viên/hộp ({movement.sqmPerBox} m²/hộp)
                </span>
              </div>
            </div>
          </div>
        </Card>

        {/* Right Column: Lot Information & Traceability */}
        <Card className="rounded-xl border border-slate-200/70 bg-white p-0">
          <div className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <BlockOutlined className="text-brand-primary" />
                <span>Thông số Lô gạch</span>
              </div>
              <Button
                size="small"
                icon={<FileSearchOutlined />}
                onClick={handleTraceLot}
                className="text-xs"
              >
                Truy xuất nguồn gốc lô
              </Button>
            </div>

            <div className="mt-3 space-y-2.5 text-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500">Mã Lô sản xuất:</span>
                <span className="font-mono font-bold text-slate-900">{movement.lotNumber}</span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500">Tone màu (Shade/Mã men):</span>
                <Tag color="cyan" icon={<TagOutlined />} className="font-semibold">
                  Tone {movement.colorTone}
                </Tag>
              </div>

              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500">Cỡ kích thước thực (Calibre):</span>
                <Tag color="purple" className="font-semibold">
                  Calibre {movement.calibre}
                </Tag>
              </div>

              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500">Kho lưu trữ:</span>
                <span className="font-medium text-slate-800">{movement.warehouseName}</span>
              </div>

              <div className="mt-3 rounded-lg border border-indigo-100 bg-indigo-50/50 p-3 text-xs text-indigo-900">
                <div className="font-semibold">Lưu ý quản lý ngành gạch:</div>
                <div className="mt-0.5 text-indigo-700">
                  Các sản phẩm cùng Lô, Tone và Calibre mới đảm bảo tính đồng đều tuyệt đối về sắc thái màu và sai số kích thước khi thi công ốp lát.
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </SectionCard>
  );
};

