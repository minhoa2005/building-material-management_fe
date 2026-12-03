import { useRef, useState } from 'react';
import { ArrowLeftOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Dialog, Input, message } from '@shared/ui';
import {
  useReopenPurchaseOrderMutation,
} from '../../api/purchaseOrdersApi';
import type { PurchaseOrderDetail, ReopenPurchaseOrderInput } from '@shared/types/purchase-orders/purchase-order.types';
import { FieldError, focusFirstFieldError } from '@shared/components/FieldError';
import { commandResultUncertain } from './purchaseOrderCommandErrors';

export interface ReopenPurchaseOrderModalProps {
  order: PurchaseOrderDetail;
  onClose: () => void;
}

export function ReopenPurchaseOrderModal({ order, onClose }: ReopenPurchaseOrderModalProps) {
  const [reopen, { isLoading }] = useReopenPurchaseOrderMutation();
  const [reason, setReason] = useState('');
  const [validated, setValidated] = useState(false);
  const validateReason = () => !reason.trim() ? 'Vui lòng nhập lý do mở lại đơn mua hàng.'
    : reason.trim().length > 2000 ? 'Lý do tối đa 2.000 ký tự.' : undefined;
  const error = validated ? validateReason() : undefined;
  const [uncertain, setUncertain] = useState(false);
  // An uncertain result is retried with the same operation key.
  const pending = useRef<ReopenPurchaseOrderInput | null>(null);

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
      await reopen(payload).unwrap();
      pending.current = null;
      message.success('Đã mở lại đơn mua. Kho có thể nhận tiếp phần chưa nhận.');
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
      title={`Mở lại đơn mua ${order.documentNo}`}
      onClose={() => { if (!locked) onClose(); }}
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="outline" leftIcon={<ArrowLeftOutlined aria-hidden />} disabled={locked} onClick={onClose}>Quay lại</Button>
          <Button type="primary" leftIcon={<ReloadOutlined aria-hidden />} loading={isLoading} onClick={() => void submit()}>
            {uncertain ? 'Thử lại' : 'Mở lại đơn'}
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
          Đơn mua sẽ trở về trạng thái Chờ nhận hàng hoặc Đã nhận một phần. Phần số lượng đã chốt thiếu trước đó vẫn
          giữ nguyên trạng thái đã chốt. Sau khi mở lại, nhân viên kho có thể tiếp tục nhận phần hàng đã hoàn tác, hoặc
          Kế toán có thể chốt thiếu phần còn lại.
        </p>
        <div>
          <label htmlFor="po-reopen-reason" className="mb-1 block text-sm font-medium text-text-secondary">
            Lý do mở lại <span aria-hidden>*</span>
          </label>
          <FieldError error={error}>{(aria) => <Input.TextArea
            {...aria}
            id="po-reopen-reason"
            rows={3}
            maxLength={2000}
            showCount
            value={reason}
            aria-required="true"
            status={error ? 'error' : undefined}
            disabled={locked}
            onChange={(event) => setReason(event.target.value)}
          />}</FieldError>
        </div>
        {uncertain && (
          <Alert type="warning" showIcon message="Chưa xác định kết quả mở lại đơn. Thử lại cùng yêu cầu trước khi đóng hộp thoại." />
        )}
      </div>
    </Dialog>
  );
}
