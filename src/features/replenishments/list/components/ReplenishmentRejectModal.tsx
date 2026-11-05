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
    const [touched, setTouched] = React.useState(false);
    const hasError = touched && !rejectionReason.trim();

    React.useEffect(() => {
      if (open) {
        setTouched(false);
      }
    }, [open]);

    const handleConfirm = () => {
      setTouched(true);
      if (!rejectionReason.trim()) return;
      onConfirm();
    };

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
              onClick={handleConfirm}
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
                onChange={(e) => {
                  onReasonChange(e.target.value);
                  if (touched) setTouched(false);
                }}
                status={hasError ? 'error' : undefined}
                placeholder="VD: Tồn kho dự án sắp hoàn trả 150 hộp; Ưu tiên cân đối dòng tiền sang tuần sau..."
                rows={4}
              />
              {hasError && (
                <span className="mt-1 block text-xs text-status-error">
                  Vui lòng nhập lý do từ chối yêu cầu bổ sung.
                </span>
              )}
            </div>
          </div>
        )}
      </Dialog>
    );
  },
);

ReplenishmentRejectModal.displayName = 'ReplenishmentRejectModal';

