import { useRef, useState } from 'react';
import { ArrowLeftOutlined, CloseCircleOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Dialog, Input, message } from '@shared/ui';
import {
  useCancelPurchaseOrderMutation,
} from '../../api/purchaseOrdersApi';
import type { CancelPurchaseOrderInput, PurchaseOrderDetail } from '@shared/types/purchase-orders/purchase-order.types';
import { FieldError, focusFirstFieldError } from '@shared/components/FieldError';
import { commandResultUncertain } from './purchaseOrderCommandErrors';

export interface CancelPurchaseOrderModalProps {
  order: PurchaseOrderDetail;
  onClose: () => void;
}

export function CancelPurchaseOrderModal({ order, onClose }: CancelPurchaseOrderModalProps) {
  const isDirect = order.sourceMode === 'DIRECT';
  const [cancel, { isLoading }] = useCancelPurchaseOrderMutation();
  const [reason, setReason] = useState('');
  const [validated, setValidated] = useState(false);
  const validateReason = () => !reason.trim() ? 'Vui lòng nhập lý do hủy đơn mua hàng.'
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
      await cancel(payload).unwrap();
      pending.current = null;
      message.success(
        isDirect
          ? 'Đã hủy đơn mua.'
          : 'Đã hủy đơn mua. Đề nghị nhập hàng có thể lập đơn mua mới.',
      );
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
      title={`Hủy đơn mua ${order.documentNo}`}
      onClose={() => { if (!locked) onClose(); }}
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="outline" leftIcon={<ArrowLeftOutlined />} disabled={locked} onClick={onClose}>Quay lại</Button>
          <Button variant="danger" leftIcon={uncertain ? <ReloadOutlined /> : <CloseCircleOutlined />} loading={isLoading} onClick={() => void submit()}>
            {uncertain ? 'Thử lại' : 'Hủy đơn'}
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
          Đơn mua sẽ chuyển sang Đã hủy và không thể khôi phục.
          {!isDirect && ' Đề nghị nhập hàng gốc được mở lại để lập đơn mới.'}
          {order.workflowStatus === 'OPEN' && ' Đơn đã gửi nhà cung cấp: hãy báo nhà cung cấp về việc hủy.'}
        </p>
        <div>
          <label htmlFor="po-cancel-reason" className="mb-1 block text-sm font-medium text-text-secondary">
            Lý do hủy <span aria-hidden>*</span>
          </label>
          <FieldError error={error}>{(aria) => <Input.TextArea
            {...aria}
            id="po-cancel-reason"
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
          <Alert type="warning" showIcon message="Chưa xác định kết quả hủy. Thử lại cùng yêu cầu trước khi đóng hộp thoại." />
        )}
      </div>
    </Dialog>
  );
}
