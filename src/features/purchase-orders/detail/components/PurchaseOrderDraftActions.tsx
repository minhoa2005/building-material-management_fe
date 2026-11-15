import { useRef, useState } from 'react';
import { CalendarOutlined, CheckOutlined, CloseCircleOutlined, EditOutlined, StopOutlined } from '@ant-design/icons';
import { getCurrentUser, useCurrentRole, useHasPermission } from '@shared/hooks';
import { Alert, Button, Dialog, message } from '@shared/ui';
import { useConfirmPurchaseOrderMutation, type PurchaseOrderCommandInput, type PurchaseOrderDetail } from '../../api/purchaseOrdersApi';
import { EditPurchaseOrderDraftModal } from './EditPurchaseOrderDraftModal';
import { RescheduleExpectedOnModal } from './RescheduleExpectedOnModal';
import { CancelPurchaseOrderModal } from './CancelPurchaseOrderModal';
import { ClosePurchaseOrderRemainderModal } from './ClosePurchaseOrderRemainderModal';
import { commandErrorMessage, commandResultUncertain } from './purchaseOrderCommandErrors';

export function PurchaseOrderDraftActions({ order }: { order: PurchaseOrderDetail }) {
  const role = useCurrentRole();
  const hasUpdate = useHasPermission('purchase_order:update');
  const canReadSuppliers = useHasPermission('supplier:read');
  const [editing, setEditing] = useState<PurchaseOrderDetail | null>(null);
  const [confirming, setConfirming] = useState<PurchaseOrderDetail | null>(null);
  const [rescheduling, setRescheduling] = useState<boolean>(false);
  const [cancelling, setCancelling] = useState(false);
  const [closing, setClosing] = useState(false);
  const [confirm, { isLoading }] = useConfirmPurchaseOrderMutation();
  const [error, setError] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const pending = useRef<PurchaseOrderCommandInput | null>(null);
  const submitting = useRef(false);
  const canManage = role === 'accountant' && hasUpdate && order.workflowStatus === 'DRAFT'
    && !!order.warehouse && !!order.supplier;
  const canReschedule = hasUpdate && ['OPEN', 'PARTIAL'].includes(order.workflowStatus);
  const isAccountant = role === 'accountant' && hasUpdate;
  const canCancel = isAccountant && order.cancellable === true;
  const canClose = isAccountant && ['OPEN', 'PARTIAL'].includes(order.workflowStatus);

  const handleConfirm = async () => {
    if (!hasUpdate || !confirming || submitting.current || getCurrentUser()?.role !== 'accountant') return;
    submitting.current = true;
    setError('');
    const payload = pending.current ?? { id: confirming.id, expectedVersion: confirming.version, operationKey: crypto.randomUUID() };
    pending.current = payload;
    try {
      await confirm(payload).unwrap();
      pending.current = null;
      setUncertain(false);
      setConfirming(null);
      message.success('Đã xác nhận PO. Nhân viên kho có thể tiếp nhận hàng.');
    } catch (failure) {
      const unknown = commandResultUncertain(failure);
      setUncertain(unknown);
      if (!unknown) pending.current = null;
      setError(commandErrorMessage(failure));
    } finally { submitting.current = false; }
  };

  return <>
    {canManage && <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row">
      {canReadSuppliers && !!order.draftEdit && <Button className="w-full md:w-auto" variant="outline" leftIcon={<EditOutlined aria-hidden />} disabled={!!confirming} onClick={() => setEditing(order)}>Sửa PO nháp</Button>}
      <Button className="w-full md:w-auto" type="primary" leftIcon={<CheckOutlined aria-hidden />} disabled={!!editing} onClick={() => { setError(''); setConfirming(order); }}>Xác nhận PO</Button>
    </div>}
    {canReschedule && (
      <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row">
        <Button
          className="w-full md:w-auto"
          variant="outline"
          leftIcon={<CalendarOutlined aria-hidden />}
          onClick={() => setRescheduling(true)}
        >
          Đổi ngày dự kiến
        </Button>
      </div>
    )}
    {(canCancel || canClose) && (
      <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row">
        {canClose && <Button className="w-full md:w-auto" variant="danger-outline" leftIcon={<StopOutlined aria-hidden />} onClick={() => setClosing(true)}>Chốt thiếu</Button>}
        {canCancel && <Button className="w-full md:w-auto" variant="danger-outline" leftIcon={<CloseCircleOutlined aria-hidden />} disabled={!!editing || !!confirming} onClick={() => setCancelling(true)}>Hủy PO</Button>}
      </div>
    )}
    {canCancel && cancelling && <CancelPurchaseOrderModal order={order} onClose={() => setCancelling(false)} />}
    {canClose && closing && <ClosePurchaseOrderRemainderModal order={order} onClose={() => setClosing(false)} />}
    {hasUpdate && canReadSuppliers && editing && <EditPurchaseOrderDraftModal order={editing} onClose={() => setEditing(null)} />}
    {hasUpdate && rescheduling && (
      <RescheduleExpectedOnModal
        order={order}
        onClose={() => setRescheduling(false)}
      />
    )}
    {hasUpdate && confirming && <Dialog open title={`Xác nhận PO ${confirming.documentNo}`}
      onClose={() => { if (!submitting.current && !uncertain) setConfirming(null); }}
      footer={<div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="outline" disabled={isLoading || uncertain} onClick={() => setConfirming(null)}>Quay lại</Button>
        <Button type="primary" loading={isLoading}
          aria-label={uncertain ? 'Thử xác nhận lại cùng yêu cầu' : 'Xác nhận và mở nhận hàng'} onClick={() => void handleConfirm()}>
          {uncertain ? 'Thử xác nhận lại cùng yêu cầu' : 'Xác nhận và mở nhận hàng'}
        </Button>
      </div>}>
      <div className="space-y-4 py-4">
        <p>Nhà cung cấp: <strong>{confirming.supplier?.name}</strong></p>
        <p>Kho nhận: <strong>{confirming.warehouse?.name}</strong> · {confirming.lines.length} dòng hàng.</p>
        <p>PO sẽ chuyển từ Nháp sang Mở để kho tiếp nhận hàng. Sau xác nhận, thay đổi PO phải theo luồng điều chỉnh. Thao tác này chưa tăng tồn kho.</p>
        {error && <Alert type="error" showIcon message={error} />}
        {uncertain && <Alert type="warning" showIcon message="Chưa xác định kết quả xác nhận. Thử lại cùng yêu cầu trước khi đóng hộp thoại." />}
      </div>
    </Dialog>}
  </>;
}
