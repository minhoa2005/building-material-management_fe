import React, { useState } from 'react';
import { ExclamationCircleOutlined, RollbackOutlined } from '@ant-design/icons';
import { Button, Dialog, Input } from '@shared/ui';

interface IssueRequestReturnToSalesModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  requestCode: string;
}

export const IssueRequestReturnToSalesModal: React.FC<IssueRequestReturnToSalesModalProps> = React.memo(({
  open,
  onClose,
  onConfirm,
  requestCode,
}) => {
  const [reason, setReason] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = () => {
    if (!reason.trim()) {
      setErrorMsg('Vui lòng nhập chi tiết lý do trả yêu cầu về Sales.');
      return;
    }
    setErrorMsg('');
    onConfirm(reason.trim());
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Trả yêu cầu xuất kho về Sales (${requestCode})`}
      icon={<RollbackOutlined />}
      width={500}
      footer={
        <div className="flex items-center justify-end gap-2 pt-3">
          <Button onClick={onClose}>Huỷ bỏ</Button>
          <Button danger type="primary" onClick={handleSubmit}>
            Xác nhận trả về Sales
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-1">
        <div className="p-3 bg-status-danger-light border border-status-danger-border rounded-md text-color-error text-xs space-y-1">
          <div className="font-bold flex items-center gap-2">
            <ExclamationCircleOutlined /> Lưu ý giải phóng tồn kho:
          </div>
          <p className="leading-relaxed">
            Toàn bộ số lượng gạch đang ở trạng thái <strong>Giữ chỗ</strong> của phiếu này sẽ
            được giải phóng quay trở lại <strong>Khả dụng</strong>. Trạng thái phiếu sẽ chuyển về{' '}
            <strong>Nháp</strong> để nhân viên Sales chỉnh sửa lại số lượng hoặc đổi lô khác.
          </p>
        </div>

        {errorMsg && (
          <div className="p-2 bg-status-danger-light rounded-sm text-color-error text-xs">
            {errorMsg}
          </div>
        )}

        <div>
          <label className="block mb-1 text-xs font-semibold text-text-muted">
            Lý do trả về Sales <span className="text-color-error">*</span>
          </label>
          <Input.TextArea
            rows={4}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (errorMsg) setErrorMsg('');
            }}
            placeholder="Ví dụ: Không có lô nào đủ số lượng một mình (khách không đồng ý khác tone), hoặc lô chỉ định trong kho đã bị phong toả kiểm định..."
            className="w-full"
          />
        </div>
      </div>
    </Dialog>
  );
});

IssueRequestReturnToSalesModal.displayName = 'IssueRequestReturnToSalesModal';
