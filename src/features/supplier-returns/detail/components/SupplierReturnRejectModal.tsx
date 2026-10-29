import React, { useState } from 'react';
import { CloseCircleOutlined } from '@ant-design/icons';
import { Button, Dialog, Input } from '@shared/ui';
import type { SupplierReturnOrder } from '@features/supplier-returns/types';

export interface SupplierReturnRejectModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  order: SupplierReturnOrder;
  isSubmitting?: boolean;
}

export const SupplierReturnRejectModal: React.FC<SupplierReturnRejectModalProps> = ({
  open,
  onClose,
  onConfirm,
  order,
  isSubmitting = false,
}) => {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = () => {
    if (!reason.trim()) {
      setError('Vui lòng nhập lý do từ chối yêu cầu trả hàng.');
      return;
    }
    onConfirm(reason.trim());
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Từ chối yêu cầu trả hàng NCC"
      icon={<CloseCircleOutlined className="text-status-error" />}
      footer={
        <div className="flex justify-end gap-2 pt-2 border-t border-border-divider/50">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Huỷ bỏ
          </Button>
          <Button
            variant="danger"
            onClick={handleSubmit}
            loading={isSubmitting}
            leftIcon={<CloseCircleOutlined />}
          >
            Xác nhận từ chối
          </Button>
        </div>
      }
    >
      <div className="space-y-3 py-2 text-xs">
        <p className="text-text-secondary m-0">
          Bạn đang từ chối yêu cầu trả hàng{' '}
          <strong className="text-text-main font-mono">{order.code}</strong> của nhà cung cấp{' '}
          <strong className="text-text-main">{order.supplierName}</strong>. Vui lòng nhập lý do từ
          chối để kế toán và bộ phận kho nắm thông tin.
        </p>

        <div>
          <label className="block font-semibold text-text-main mb-1.5">
            Lý do từ chối <span className="text-status-error">*</span>:
          </label>
          <Input.TextArea
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError('');
            }}
            placeholder="VD: Không đủ căn cứ biên bản KCS, hàng vỡ do lỗi vận chuyển nội bộ kho..."
            className="w-full text-xs"
          />
          {error && <span className="text-[11px] text-status-error block mt-1">{error}</span>}
        </div>
      </div>
    </Dialog>
  );
};

