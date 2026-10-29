import React from 'react';
import { Button, Dialog, Input } from '@shared/ui';
import type { ReplenishmentOrder } from '@features/replenishments/types';

interface ReplenishmentRejectModalProps {
  open: boolean;
  onClose: () => void;
  order: ReplenishmentOrder | null;
  rejectionReason: string;
  onReasonChange: (reason: string) => void;
  onConfirm: () => void;
}

export const ReplenishmentRejectModal: React.FC<ReplenishmentRejectModalProps> = React.memo(
  ({ open, onClose, order, rejectionReason, onReasonChange, onConfirm }) => {
    return (
      <Dialog
        open={open}
        onClose={onClose}
        title="Từ Chối Yêu Cầu Bổ Sung Hàng"
        width={480}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={onClose}>
              Huỷ
            </Button>
            <Button
              variant="primary"
              onClick={onConfirm}
              className="bg-status-error! hover:bg-status-error/90! border-status-error! text-white"
            >
              Xác Nhận Từ Chối
            </Button>
          </div>
        }
      >
        {order && (
          <div className="space-y-3 py-2 text-xs">
            <p className="text-text-secondary">
              Bạn đang từ chối yêu cầu bổ sung{' '}
              <strong className="text-brand font-mono">{order.code}</strong> từ kho{' '}
              <strong>{order.warehouseName}</strong>.
            </p>
            <div>
              <label className="block font-semibold text-text-main mb-1">
                Lý do từ chối <span className="text-status-error">*</span>:
              </label>
              <Input.TextArea
                value={rejectionReason}
                onChange={(e) => onReasonChange(e.target.value)}
                placeholder="VD: Tồn kho dự án sắp hoàn trả 150 hộp; Ưu tiên cân đối dòng tiền sang tuần sau; Tốc độ bán thực tế đang chững..."
                rows={4}
              />
            </div>
          </div>
        )}
      </Dialog>
    );
  },
);

ReplenishmentRejectModal.displayName = 'ReplenishmentRejectModal';

