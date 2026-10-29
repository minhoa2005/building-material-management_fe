import React, { useState } from 'react';
import { ExclamationCircleOutlined } from '@ant-design/icons';
import { Button, Dialog, Input, message } from '@shared/ui';

export interface IssueRequestCancelModalProps {
  open: boolean;
  requestNumber: string;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

export const IssueRequestCancelModal: React.FC<IssueRequestCancelModalProps> = React.memo(
  ({ open, requestNumber, onClose, onConfirm }) => {
    const [reason, setReason] = useState('');

    const handleConfirm = () => {
      if (!reason.trim()) {
        message.error('Vui lòng nhập lý do huỷ yêu cầu xuất kho!');
        return;
      }
      onConfirm(reason.trim());
      setReason('');
    };

    return (
      <Dialog
        open={open}
        onClose={onClose}
        title={`Xác nhận huỷ yêu cầu xuất kho: ${requestNumber}`}
        footer={
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setReason('');
                onClose();
              }}
            >
              Đóng
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleConfirm}
              className="bg-status-error! hover:bg-status-error/90! border-status-error!"
            >
              Xác nhận huỷ yêu cầu
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-1 text-xs">
          <div className="rounded-lg bg-status-error/10 border border-status-error/30 p-3 text-status-error flex items-start gap-2">
            <ExclamationCircleOutlined className="mt-0.5 shrink-0 text-base" />
            <p className="leading-relaxed">
              Thao tác này sẽ chuyển yêu cầu xuất kho sang trạng thái <strong>Đã huỷ</strong>. Bộ phận kho vận sẽ không thể tiếp nhận soạn hàng cho phiếu này nữa.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold text-text-main block">
              Lý do huỷ bỏ <span className="text-status-error">*</span>:
            </label>
            <Input.TextArea
              rows={3}
              placeholder="VD: Khách hàng đổi mẫu gạch sang khổ lớn hơn, dời lịch thi công, v.v."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              showCount
            />
          </div>
        </div>
      </Dialog>
    );
  },
);

IssueRequestCancelModal.displayName = 'IssueRequestCancelModal';
