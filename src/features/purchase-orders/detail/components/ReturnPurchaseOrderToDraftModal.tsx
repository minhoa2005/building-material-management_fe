import { useRef, useState } from 'react';
import { ArrowLeftOutlined, ReloadOutlined, RollbackOutlined } from '@ant-design/icons';
import { Alert, Button, Dialog, Input, message } from '@shared/ui';
import {
  useReturnPurchaseOrderToDraftMutation,
} from '../../api/purchaseOrdersApi';
import type { CancelPurchaseOrderInput, PurchaseOrderDetail } from '@shared/types/purchase-orders/purchase-order.types';
import { FieldError, focusFirstFieldError } from '@shared/components/FieldError';
import { commandResultUncertain } from './purchaseOrderCommandErrors';

export interface ReturnPurchaseOrderToDraftModalProps {
  order: PurchaseOrderDetail;
  onClose: () => void;
}

export function ReturnPurchaseOrderToDraftModal({ order, onClose }: ReturnPurchaseOrderToDraftModalProps) {
  const [returnToDraft, { isLoading }] = useReturnPurchaseOrderToDraftMutation();
  const [reason, setReason] = useState('');
  const [validated, setValidated] = useState(false);
  const validateReason = () => !reason.trim() ? 'Vui lòng nhập lý do đưa đơn về nháp.'
    : reason.trim().length > 2000 ? 'Lý do tối đa 2.000 ký tự.' : undefined;
  const error = validated ? validateReason() : undefined;
  const [uncertain, setUncertain] = useState(false);
  // An uncertain result is retried with the same operation key.
  const pending = useRef<CancelPurchaseOrderInput | null>(null);

  const submit = async () => {
    const trimmed = reason.trim();
    if (isLoading) return;
    if (!pending.current) {
      setValidated(true);
      if (validateReason()) { focusFirstFieldError(); return; }
    }
    const payload = pending.current
      ?? { id: order.id, expectedVersion: order.version, operationKey: crypto.randomUUID(), reason: trimmed };
    pending.current = payload;
    try {
      await returnToDraft(payload).unwrap();
      pending.current = null;
      message.success('Đã đưa đơn mua về nháp. Sửa xong hãy mở đơn lại.');
      onClose();
    } catch (failure) {
      const unknown = commandResultUncertain(failure);
      setUncertain(unknown);
      if (!unknown) pending.current = null;
      if (failure instanceof Error) message.error(failure.message);
    }
  };

  const locked = isLoading || uncertain;
  return (
    <Dialog
      open
      title={`Đưa đơn mua ${order.documentNo} về nháp`}
      onClose={() => { if (!locked) onClose(); }}
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="outline" leftIcon={<ArrowLeftOutlined />} disabled={locked} onClick={onClose}>Quay lại</Button>
          <Button type="primary" leftIcon={uncertain ? <ReloadOutlined /> : <RollbackOutlined />} loading={isLoading} onClick={() => void submit()}>
            {uncertain ? 'Thử lại' : 'Đưa về nháp'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-4">
        <p>
          Nhà cung cấp: <strong>{order.supplier?.name ?? '—'}</strong>, Kho nhận:{' '}
          <strong>{order.warehouse?.name ?? '—'}</strong>, {order.lines.length} mặt hàng.
        </p>
        <p>
          Đơn mua sẽ chuyển từ Chờ nhận về Nháp để sửa, giữ nguyên mã đơn. Kho chưa tiếp nhận được hàng cho đến khi đơn được mở lại.
        </p>
        <div>
          <label htmlFor="po-return-reason" className="mb-1 block text-sm font-medium text-text-secondary">
            Lý do đưa về nháp <span aria-hidden>*</span>
          </label>
          <FieldError error={error}>{(aria) => <Input.TextArea
            {...aria}
            id="po-return-reason"
            status={error ? "error" : undefined}
            aria-required="true"
            rows={3}
            maxLength={2000}
            showCount
            value={reason}
            disabled={locked}
            onChange={(event) => setReason(event.target.value)}
          />}</FieldError>
        </div>
        {uncertain && (
          <Alert type="warning" showIcon message="Chưa xác định kết quả đưa về nháp. Thử lại cùng yêu cầu trước khi đóng hộp thoại." />
        )}
      </div>
    </Dialog>
  );
}
