import React, { useState, useEffect } from 'react';
import { Modal, Input, Button } from '@shared/ui';
import { ExclamationCircleOutlined } from '@ant-design/icons';
import type { IssueRequest } from '@features/issue-requests/issueRequestTypes';

interface IssueRequestsCancelModalProps {
  open: boolean;
  request: IssueRequest | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

export const IssueRequestsCancelModal: React.FC<IssueRequestsCancelModalProps> = React.memo(({
  open,
  request,
  onClose,
  onConfirm,
}) => {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setReason('');
      setError('');
    }
  }, [open]);

  const handleSubmit = () => {
    if (!reason.trim()) {
      setError('Vui lòng nhập lý do huỷ yêu cầu xuất kho.');
      return;
    }
    onConfirm(reason.trim());
  };

  if (!request) return null;

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      title={
        <div className="flex items-center gap-2 text-base font-bold text-status-danger">
          <ExclamationCircleOutlined className="text-lg" />
          Huỷ Yêu Cầu Xuất Kho {request.code}
        </div>
      }
      width={500}
    >
      <div className="space-y-4 py-2 text-xs">
        <p className="text-text-secondary leading-relaxed">
          Bạn đang thực hiện huỷ yêu cầu xuất kho cho khách hàng{' '}
          <strong className="text-text-main font-semibold">{request.customerName}</strong>{' '}
          ({request.customerPhone}). Hành động này sẽ chuyển trạng thái phiếu sang{' '}
          <strong className="text-status-danger font-semibold">Đã huỷ</strong> và giải phóng
          hàng giữ chỗ trong kho.
        </p>

        <div>
          <label className="mb-2 block font-semibold text-text-main">
            Lý do huỷ <span className="text-status-danger">*</span>
          </label>
          <Input.TextArea
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError('');
            }}
            placeholder="Ví dụ: Khách hàng đổi thiết kế gạch khác / Khách hoãn ngày nhận nhà..."
            className="w-full text-xs"
          />
          {error && <p className="mt-1 text-xs text-status-danger font-medium">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-border-divider">
          <Button variant="secondary" onClick={onClose} className="text-xs">
            Đóng
          </Button>
          <Button
            type="primary"
            variant="primary"
            onClick={handleSubmit}
            className="bg-status-danger! border-status-danger! hover:bg-status-danger! text-xs font-semibold text-white"
          >
            Xác nhận huỷ
          </Button>
        </div>
      </div>
    </Modal>
  );
});

IssueRequestsCancelModal.displayName = 'IssueRequestsCancelModal';

