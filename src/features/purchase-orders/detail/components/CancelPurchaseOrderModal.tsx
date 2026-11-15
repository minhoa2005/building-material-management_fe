import { useRef, useState } from 'react';
import { Alert, Button, Dialog, Input, message } from '@shared/ui';
import {
  useCancelPurchaseOrderMutation,
  type CancelPurchaseOrderInput,
  type PurchaseOrderDetail,
} from '../../api/purchaseOrdersApi';
import { commandErrorMessage, commandResultUncertain } from './purchaseOrderCommandErrors';

export interface CancelPurchaseOrderModalProps {
  order: PurchaseOrderDetail;
  onClose: () => void;
}

export function CancelPurchaseOrderModal({ order, onClose }: CancelPurchaseOrderModalProps) {
  const [cancel, { isLoading }] = useCancelPurchaseOrderMutation();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [uncertain, setUncertain] = useState(false);
  // An uncertain result is retried with the same operation key.
  const pending = useRef<CancelPurchaseOrderInput | null>(null);

  const submit = async () => {
    const trimmed = reason.trim();
    if (!pending.current && !trimmed) {
      setError('Vui lòng nhập lý do hủy đơn mua hàng.');
      return;
    }
    setError('');
    const payload = pending.current
      ?? { id: order.id, expectedVersion: order.version, operationKey: crypto.randomUUID(), reason: trimmed };
    pending.current = payload;
    try {
      await cancel(payload).unwrap();
      pending.current = null;
      message.success('Đã hủy PO. Yêu cầu bổ sung có thể lập đơn mua mới.');
      onClose();
    } catch (failure) {
      const unknown = commandResultUncertain(failure);
      setUncertain(unknown);
      if (!unknown) pending.current = null;
      setError(commandErrorMessage(failure));
    }
  };

  const locked = isLoading || uncertain;
  return (
    <Dialog
      open
      title={`Hủy PO ${order.documentNo}`}
      onClose={() => { if (!locked) onClose(); }}
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="outline" disabled={locked} onClick={onClose}>Quay lại</Button>
          <Button variant="danger" loading={isLoading} onClick={() => void submit()}>
            {uncertain ? 'Thử hủy lại cùng yêu cầu' : 'Hủy PO'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-4">
        <p>
          Nhà cung cấp: <strong>{order.supplier?.name ?? '—'}</strong> · Kho nhận:{' '}
          <strong>{order.warehouse?.name ?? '—'}</strong> · {order.lines.length} dòng hàng.
        </p>
        <p>
          PO chuyển sang Đã hủy và không thể khôi phục. Yêu cầu bổ sung gốc được giải phóng để lập đơn mua mới.
          {order.workflowStatus === 'OPEN' && ' PO đã gửi nhà cung cấp: hãy báo nhà cung cấp về việc hủy.'}
        </p>
        <div>
          <label htmlFor="po-cancel-reason" className="mb-1 block text-sm font-medium text-text-secondary">
            Lý do hủy <span aria-hidden>*</span>
          </label>
          <Input.TextArea
            id="po-cancel-reason"
            rows={3}
            maxLength={2000}
            showCount
            value={reason}
            disabled={locked}
            onChange={(event) => { setReason(event.target.value); setError(''); }}
          />
        </div>
        {error && <Alert type="error" showIcon message={error} />}
        {uncertain && (
          <Alert type="warning" showIcon message="Chưa xác định kết quả hủy. Thử lại cùng yêu cầu trước khi đóng hộp thoại." />
        )}
      </div>
    </Dialog>
  );
}
