import React, { useState } from 'react';
import { MailOutlined, PaperClipOutlined, SendOutlined } from '@ant-design/icons';
import { Alert, Button, Dialog, Form, Input } from '@shared/ui';
import type { PurchaseOrder } from '@features/purchase-orders/purchaseOrderTypes';

export interface SendSupplierModalProps {
  open: boolean;
  order: PurchaseOrder;
  onClose: () => void;
  onSendConfirm: (notes: string) => void;
}

export const SendSupplierModal: React.FC<SendSupplierModalProps> = ({
  open,
  order,
  onClose,
  onSendConfirm,
}) => {
  const [notes, setNotes] = useState('Kính gửi Quý đối tác đơn đặt hàng mới. Vui lòng xác nhận tiến độ giao hàng.');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const supplierEmail = `order@${order.supplierId.toLowerCase().replace(/[^a-z0-9]/g, '')}.vn`;

  const handleSend = () => {
    setSending(true);
    setErrorMsg('');

    // Simulate SMTP network call
    setTimeout(() => {
      try {
        onSendConfirm(notes.trim());
        setSending(false);
        onClose();
      } catch (err) {
        setSending(false);
        setErrorMsg(err instanceof Error ? err.message : 'Lỗi gửi email qua máy chủ SMTP.');
      }
    }, 400);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Gửi Đơn Mua Hàng Cho Nhà Cung Cấp Qua Email"
      width={560}
      footer={
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-divider">
          <Button variant="outline" onClick={onClose} disabled={sending}>
            Huỷ
          </Button>
          <Button
            variant="primary"
            leftIcon={<SendOutlined />}
            loading={sending}
            onClick={handleSend}
          >
            {sending ? 'Đang gửi email qua SMTP...' : 'Gửi đơn qua SMTP'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-1 text-xs">
        {errorMsg && <Alert type="error" message={errorMsg} showIcon />}

        <div className="p-3 bg-bg-neutral/40 rounded-lg border border-border-divider space-y-1.5">
          <div className="flex items-center gap-2">
            <MailOutlined className="text-brand text-sm" />
            <span className="font-semibold text-text-muted">Đến:</span>
            <span className="font-mono text-text-main font-bold">{order.supplierName} ({supplierEmail})</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-text-muted">Tiêu đề:</span>
            <span className="text-text-main font-medium">
              [Ceratile ERP] Đơn đặt hàng gạch ốp lát #{order.code} - {order.orderedAt.split('-').reverse().join('/')}
            </span>
          </div>
          <div className="flex items-center gap-2 pt-1 border-t border-border-divider/50 text-text-muted">
            <PaperClipOutlined />
            <span>Đính kèm:</span>
            <span className="font-mono text-brand font-semibold">{order.code}_PurchaseOrder.pdf</span>
          </div>
        </div>

        <Form layout="vertical">
          <Form.Item label="Nội dung lời nhắn gửi kèm cho NCC" className="mb-0!">
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nhập ghi chú yêu cầu gửi kèm cho đại diện kinh doanh của nhà máy..."
            />
          </Form.Item>
        </Form>
      </div>
    </Dialog>
  );
};

