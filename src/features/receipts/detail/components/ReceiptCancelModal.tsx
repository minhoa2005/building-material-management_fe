import React, { useState } from 'react';
import { ExclamationCircleOutlined } from '@ant-design/icons';
import { Button, Dialog, Input, message } from '@shared/ui';
import type { GoodsReceipt } from '@features/receipts/goodsReceiptTypes';

export interface ReceiptCancelModalProps {
  open: boolean;
  receipt: GoodsReceipt;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

export const ReceiptCancelModal: React.FC<ReceiptCancelModalProps> = ({
  open,
  receipt,
  onCancel,
  onConfirm,
}) => {
  const [reason, setReason] = useState('');

  const handleOk = () => {
    if (!reason.trim()) {
      message.error('Vui lòng nhập lý do huỷ phiếu nhập kho!');
      return;
    }
    onConfirm(reason.trim());
    setReason('');
  };

  const handleClose = () => {
    setReason('');
    onCancel();
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      footer={[
        <Button key='close' onClick={handleClose}>
          Đóng
        </Button>,
        <Button
          key='submit'
          danger
          type='primary'
          onClick={handleOk}
        >
          Xác nhận huỷ phiếu
        </Button>,
      ]}
      title={
        <div className='flex items-center gap-2 text-rose-700 font-bold'>
          <ExclamationCircleOutlined /> Huỷ Phiếu Nhập Kho {receipt.code}
        </div>
      }
      width={500}
    >
      <div className='space-y-3 py-2 text-xs'>
        <p className='text-slate-600'>
          Bạn có chắc chắn muốn huỷ phiếu nhập kho này? Hành động này sẽ chuyển trạng thái
          phiếu sang <strong>Đã huỷ</strong> và không thể hoàn tác.
        </p>
        <div>
          <label className='block font-semibold text-slate-700 mb-1'>
            Lý do huỷ phiếu <span className='text-rose-500'>*</span>:
          </label>
          <Input.TextArea
            rows={3}
            placeholder='Nhập nguyên nhân huỷ (VD: Sai chứng từ, hàng trả về NCC trước kiểm, huỷ đơn mua...)'
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
      </div>
    </Dialog>
  );
};

