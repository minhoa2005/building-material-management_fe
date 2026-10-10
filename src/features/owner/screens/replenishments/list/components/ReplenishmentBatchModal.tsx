import React from 'react';
import { Button, Dialog } from '@shared/ui';

interface ReplenishmentBatchModalProps {
  open: boolean;
  onClose: () => void;
  selectedCount: number;
  onConfirm: () => void;
}

export const ReplenishmentBatchModal: React.FC<ReplenishmentBatchModalProps> = React.memo(
  ({ open, onClose, selectedCount, onConfirm }) => {
    return (
      <Dialog
        open={open}
        onClose={onClose}
        title="Xác Nhận Phê Duyệt Hàng Loạt"
        width={460}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={onClose}>
              Huỷ
            </Button>
            <Button variant="primary" onClick={onConfirm}>
              Xác Nhận Duyệt ({selectedCount} phiếu)
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-text-main">
            Bạn đã chọn <strong className="text-brand">{selectedCount}</strong> yêu cầu bổ sung hàng tồn kho.
          </p>
          <p className="text-text-secondary">
            Hệ thống sẽ tự động duyệt toàn bộ số lượng đề xuất ban đầu và chuyển lệnh cho bộ phận Kế toán để liên hệ nhà cung cấp lập PO đặt hàng.
          </p>
        </div>
      </Dialog>
    );
  },
);

ReplenishmentBatchModal.displayName = 'ReplenishmentBatchModal';
