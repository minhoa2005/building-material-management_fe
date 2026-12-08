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
  const validateReason = () => !reason.trim() ? 'Vui lòng nhập lý do thu hồi đơn.'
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
      message.success('Đã thu hồi đơn mua về nháp. Sửa xong bấm Xác nhận lại.');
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
      title={`Thu hồi đơn mua ${order.documentNo}`}
      onClose={() => { if (!locked) onClose(); }}
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="outline" leftIcon={<ArrowLeftOutlined />} disabled={locked} onClick={onClose}>Quay lại</Button>
          <Button type="primary" leftIcon={uncertain ? <ReloadOutlined /> : <RollbackOutlined />} loading={isLoading} onClick={() => void submit()}>
            {uncertain ? 'Thử lại' : 'Thu hồi đơn'}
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
          Đơn về trạng thái Nháp để sửa; sửa xong bấm Xác nhận lại. Mã đơn được giữ nguyên; kho chưa tiếp nhận được hàng cho đến khi đơn được xác nhận lại.
        </p>
        <div>
          <label htmlFor="po-return-reason" className="mb-1 block text-sm font-medium text-text-secondary">
            Lý do thu hồi đơn <span aria-hidden>*</span>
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
          <Alert type="warning" showIcon message="Chưa xác định kết quả thu hồi đơn. Thử lại cùng yêu cầu trước khi đóng hộp thoại." />
        )}
      </div>
    </Dialog>
  );
}
