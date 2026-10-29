import React from 'react';
import { CheckCircleOutlined, ExportOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { Card, Tag } from '@shared/ui';
import type { SupplierReturnOrder } from '@features/supplier-returns/types';

export interface SupplierReturnShipmentCardProps {
  order: SupplierReturnOrder;
}

export const SupplierReturnShipmentCard: React.FC<SupplierReturnShipmentCardProps> = ({ order }) => {
  if (order.status !== 'approved' && order.status !== 'completed') {
    return null;
  }

  const isCompleted = order.status === 'completed';

  return (
    <Card className="border-border-divider bg-white p-5 rounded-xl shadow-2xs space-y-4">
      <div className="flex items-center justify-between border-b border-border-divider/60 pb-3">
        <div className="flex items-center gap-2">
          <ExportOutlined className="text-brand text-base" />
          <h2 className="text-base font-bold text-text-main m-0">
            Thực Hiện Xuất Trả Kho (M-N28)
          </h2>
        </div>
        <Tag
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            isCompleted
              ? 'bg-status-success/10 text-status-success border-status-success/30'
              : 'bg-brand-light text-brand border-border-brand/30'
          }`}
        >
          {isCompleted ? 'Đã xuất trả' : 'Chờ xuất kho'}
        </Tag>
      </div>

      {isCompleted ? (
        <div className="bg-status-success/5 border border-status-success/20 rounded-xl p-4 space-y-3 text-xs">
          <div className="flex items-center gap-2">
            <CheckCircleOutlined className="text-status-success text-base" />
            <span className="font-bold text-sm text-status-success">
              Đã Xuất Kho & Bàn Giao Về Nhà Cung Cấp
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-status-success/20">
            <div>
              <span className="text-text-secondary block mb-0.5">Mã chứng từ xuất kho:</span>
              <span className="font-mono font-bold text-brand text-sm">
                {order.shipmentDocCode || 'PX-TH-2026-0021'}
              </span>
            </div>
            <div>
              <span className="text-text-secondary block mb-0.5">Thủ kho thực hiện:</span>
              <span className="font-semibold text-text-main">
                {order.shippedBy || 'Thủ kho Vũ Quốc Dũng'}
              </span>
            </div>
            <div>
              <span className="text-text-secondary block mb-0.5">Thời gian xuất kho:</span>
              <span className="font-medium text-text-main">{order.shippedAt || '—'}</span>
            </div>
          </div>

          {order.shipmentNotes && (
            <div className="pt-2 border-t border-status-success/20">
              <span className="text-text-secondary block mb-0.5 font-semibold">
                Ghi chú xuất kho & biên bản giao nhận:
              </span>
              <p className="text-text-main m-0 bg-white/80 p-2 rounded border border-border-divider/40 italic">
                {order.shipmentNotes}
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-brand-light/30 border border-border-brand/40 rounded-xl p-4 flex items-center gap-3 text-xs">
          <InfoCircleOutlined className="text-brand text-lg shrink-0" />
          <div>
            <span className="font-bold text-text-main block">
              Sẵn sàng xuất kho trả về nhà cung cấp
            </span>
            <span className="text-text-secondary">
              Hồ sơ đã được phê duyệt. Nhân viên kho kiểm tra vị trí lưu trữ hàng lỗi và thực hiện
              bấm nút "Xuất hàng trả NCC" để hoàn tất trừ tồn kho.
            </span>
          </div>
        </div>
      )}
    </Card>
  );
};

