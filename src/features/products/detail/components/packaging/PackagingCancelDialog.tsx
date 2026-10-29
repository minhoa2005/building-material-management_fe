import React from 'react';
import { InfoCircleOutlined } from '@ant-design/icons';
import { Button, Dialog } from '@shared/ui';

export interface PackagingCancelDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export const PackagingCancelDialog: React.FC<PackagingCancelDialogProps> = React.memo(({
  open,
  onClose,
  onConfirm,
}) => {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Xác nhận huỷ thay đổi"
      width={400}
      footer={
        <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
          <Button variant="outline" onClick={onClose}>
            Tiếp tục sửa
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            Rời đi không lưu
          </Button>
        </div>
      }
    >
      <div className="py-2 text-xs text-text-secondary flex items-start gap-2">
        <InfoCircleOutlined className="text-brand text-sm mt-0.5" />
        <span>
          Bạn có thay đổi chưa lưu trên bảng quy cách đóng gói. Bạn có chắc muốn rời đi?
        </span>
      </div>
    </Dialog>
  );
});

PackagingCancelDialog.displayName = 'PackagingCancelDialog';
