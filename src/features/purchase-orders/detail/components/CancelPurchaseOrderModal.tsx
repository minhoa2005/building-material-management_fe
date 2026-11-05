import React, { useState } from 'react';
import { ExclamationCircleOutlined } from '@ant-design/icons';
import { Button, Dialog, Form, Input } from '@shared/ui';
import type { PurchaseOrder } from '@features/purchase-orders/purchaseOrderTypes';

export interface CancelPurchaseOrderModalProps {
  open: boolean;
  order: PurchaseOrder;
  onClose: () => void;
  onCancelConfirm: (reason: string) => void;
}

export const CancelPurchaseOrderModal: React.FC<CancelPurchaseOrderModalProps> = ({
  open,
  order,
  onClose,
  onCancelConfirm,
}) => {
  const [reason, setReason] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = () => {
    if (!reason.trim()) {
      setErrorMsg('Vui lòng nhập lý do huỷ đơn mua hàng.');
      return;
    }
    try {
      onCancelConfirm(reason.trim());
      setReason('');
      setErrorMsg('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể huỷ đơn mua hàng.');
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Xác Nhận Huỷ Đơn Mua Hàng"
      width={480}
      footer={
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-divider">
          <Button variant="outline" onClick={onClose}>
            Đóng
          </Button>
          <Button variant="danger" onClick={handleSubmit}>
            Xác nhận huỷ đơn
          </Button>
        </div>
      }
    >
      <div className="space-y-3 py-1 text-xs">
        <div className="p-3 rounded-lg border border-status-error/30 bg-status-error/5 flex items-start gap-2.5 text-text-main">
          <ExclamationCircleOutlined className="text-status-error text-base shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-status-error">Thao tác không thể hoàn tác!</div>
            <div className="text-[11px] text-text-secondary mt-0.5">
              Đơn mua hàng <strong className="text-text-main">{order.code}</strong> gửi cho đối tác{' '}
              <strong className="text-text-main">{order.supplierName}</strong> sẽ bị huỷ bỏ hoàn toàn.
            </div>
          </div>
        </div>

        <Form layout="vertical">
          <Form.Item
            label="Lý do huỷ đơn mua hàng"
            required
            className="mb-0!"
            validateStatus={errorMsg ? 'error' : undefined}
            help={errorMsg}
          >
            <Input
              status={errorMsg ? 'error' : undefined}
              placeholder="Ví dụ: Khách huỷ đơn công trình, nhà máy thông báo ngừng sản xuất mã gạch này..."
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
            />
          </Form.Item>
        </Form>
      </div>
    </Dialog>
  );
};

