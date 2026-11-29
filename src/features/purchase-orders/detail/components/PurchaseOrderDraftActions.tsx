import { useRef, useState, type MouseEvent } from 'react';
import { ArrowLeftOutlined, CalendarOutlined, CheckOutlined, CloseCircleOutlined, EditOutlined, ReloadOutlined, StopOutlined } from '@ant-design/icons';
import { getCurrentUser, useCurrentRole, useHasPermission } from '@shared/hooks';
import { Alert, Button, Dialog, message } from '@shared/ui';
import { useConfirmPurchaseOrderMutation, type PurchaseOrderCommandInput, type PurchaseOrderDetail } from '../../api/purchaseOrdersApi';
import { EditPurchaseOrderDraftModal } from './EditPurchaseOrderDraftModal';
import { RescheduleExpectedOnModal } from './RescheduleExpectedOnModal';
import { CancelPurchaseOrderModal } from './CancelPurchaseOrderModal';
import { ClosePurchaseOrderRemainderModal } from './ClosePurchaseOrderRemainderModal';
import { ReopenPurchaseOrderModal } from './ReopenPurchaseOrderModal';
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
  const [reopening, setReopening] = useState(false);
  const [confirm, { isLoading }] = useConfirmPurchaseOrderMutation();
  const [error, setError] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const pending = useRef<PurchaseOrderCommandInput | null>(null);
  const submitting = useRef(false);
  const confirmTrigger = useRef<HTMLElement | null>(null);
  const canManage = role === 'accountant' && hasUpdate && order.workflowStatus === 'DRAFT'
    && !!order.warehouse && !!order.supplier;
  const canReschedule = hasUpdate && ['OPEN', 'PARTIAL'].includes(order.workflowStatus);
  const isAccountant = role === 'accountant' && hasUpdate;
  const canCancel = isAccountant && order.cancellable === true;
  const canClose = isAccountant && ['OPEN', 'PARTIAL'].includes(order.workflowStatus);
  const canReopen = isAccountant && order.reopenable === true;

  const openConfirm = (event: MouseEvent<HTMLElement>) => {
    confirmTrigger.current = event.currentTarget;
    if (pending.current?.expectedVersion !== order.version) {
      pending.current = null;
      setUncertain(false);
    }
    setError('');
    setConfirming(order);
  };

  const closeConfirm = () => {
    if (submitting.current) return;
    setConfirming(null);
    requestAnimationFrame(() => confirmTrigger.current?.focus());
  };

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
      message.success('Đã mở đơn mua. Nhân viên kho có thể tiếp nhận hàng.');
    } catch (failure) {
      const unknown = commandResultUncertain(failure);
      setUncertain(unknown);
      if (!unknown) pending.current = null;
      setError(commandErrorMessage(failure));
    } finally { submitting.current = false; }
  };

  return <>
    {canManage && <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row">
      {canReadSuppliers && !!order.draftEdit && <Button className="w-full md:w-auto" variant="outline" leftIcon={<EditOutlined aria-hidden />} disabled={!!confirming} onClick={() => setEditing(order)}>Sửa nháp</Button>}
      <Button className="w-full md:w-auto" type="primary" leftIcon={<CheckOutlined aria-hidden />} disabled={!!editing} onClick={openConfirm}>Mở đơn</Button>
    </div>}
    {canReschedule && (
      <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row">
        <Button
          className="w-full md:w-auto"
          variant="outline"
          leftIcon={<CalendarOutlined aria-hidden />}
          onClick={() => setRescheduling(true)}
        >
          Đổi ngày
        </Button>
      </div>
    )}
    {(canCancel || canClose || canReopen) && (
      <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row">
        {canReopen && <Button className="w-full md:w-auto" variant="outline" leftIcon={<ReloadOutlined aria-hidden />} onClick={() => setReopening(true)}>Mở lại đơn</Button>}
        {canClose && <Button className="w-full md:w-auto" variant="danger-outline" leftIcon={<StopOutlined aria-hidden />} onClick={() => setClosing(true)}>Chốt thiếu</Button>}
        {canCancel && <Button className="w-full md:w-auto" variant="danger-outline" leftIcon={<CloseCircleOutlined aria-hidden />} disabled={!!editing || !!confirming} onClick={() => setCancelling(true)}>Hủy đơn</Button>}
      </div>
    )}
    {canCancel && cancelling && <CancelPurchaseOrderModal order={order} onClose={() => setCancelling(false)} />}
    {canClose && closing && <ClosePurchaseOrderRemainderModal order={order} onClose={() => setClosing(false)} />}
    {canReopen && reopening && <ReopenPurchaseOrderModal order={order} onClose={() => setReopening(false)} />}
    {hasUpdate && canReadSuppliers && editing && <EditPurchaseOrderDraftModal order={editing} onClose={() => setEditing(null)} />}
    {hasUpdate && rescheduling && (
      <RescheduleExpectedOnModal
        order={order}
        onClose={() => setRescheduling(false)}
      />
    )}
    {hasUpdate && confirming && <Dialog open title={`Mở đơn mua ${confirming.documentNo}`}
      onClose={closeConfirm}
      footer={<div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="outline" leftIcon={<ArrowLeftOutlined aria-hidden />} disabled={isLoading} onClick={closeConfirm}>Quay lại</Button>
        <Button type="primary" leftIcon={uncertain ? <ReloadOutlined aria-hidden /> : <CheckOutlined aria-hidden />} loading={isLoading}
          aria-label={uncertain ? 'Thử lại' : 'Mở đơn'} onClick={() => void handleConfirm()}>
          {uncertain ? 'Thử lại' : 'Mở đơn'}
        </Button>
      </div>}>
      <div className="space-y-4 py-4">
        <p>Nhà cung cấp: <strong>{confirming.supplier?.name}</strong></p>
        <p>Kho nhận: <strong>{confirming.warehouse?.name}</strong>, {confirming.lines.length} mặt hàng.</p>
        <p>Đơn mua sẽ chuyển từ Nháp sang Chờ nhận để kho tiếp nhận hàng. Sau khi mở đơn, mọi thay đổi phải theo quy trình điều chỉnh. Thao tác này chưa tăng tồn kho.</p>
        {error && <Alert type="error" showIcon message={error} />}
        {uncertain && <Alert type="warning" showIcon message="Chưa xác định kết quả mở đơn. Bạn có thể thử lại hoặc quay lại chi tiết đơn." />}
      </div>
    </Dialog>}
  </>;
}
