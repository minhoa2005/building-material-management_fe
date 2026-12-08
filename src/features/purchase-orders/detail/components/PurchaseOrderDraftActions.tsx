import { useRef, useState, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftOutlined, CalendarOutlined, CheckOutlined, CloseCircleOutlined, EditOutlined, ReloadOutlined, RollbackOutlined, StopOutlined } from '@ant-design/icons';
import { useHasPermission } from '@shared/hooks';
import { Alert, Button, Dialog, message } from '@shared/ui';
import { useConfirmPurchaseOrderMutation } from '../../api/purchaseOrdersApi';
import type {
  PurchaseOrderCommandInput,
  PurchaseOrderDetail,
} from '@shared/types/purchase-orders/purchase-order.types';
import { EditPurchaseOrderDraftModal } from './EditPurchaseOrderDraftModal';
import { RescheduleExpectedOnModal } from './RescheduleExpectedOnModal';
import { CancelPurchaseOrderModal } from './CancelPurchaseOrderModal';
import { ClosePurchaseOrderRemainderModal } from './ClosePurchaseOrderRemainderModal';
import { ReopenPurchaseOrderModal } from './ReopenPurchaseOrderModal';
import { ReturnPurchaseOrderToDraftModal } from './ReturnPurchaseOrderToDraftModal';
import { commandResultUncertain } from './purchaseOrderCommandErrors';

export function PurchaseOrderDraftActions({ order }: { order: PurchaseOrderDetail }) {
  const navigate = useNavigate();
  const canReadSuppliers = useHasPermission('supplier:read');
  const [editing, setEditing] = useState<PurchaseOrderDetail | null>(null);
  const [confirming, setConfirming] = useState<PurchaseOrderDetail | null>(null);
  const [rescheduling, setRescheduling] = useState<boolean>(false);
  const [cancelling, setCancelling] = useState(false);
  const [closing, setClosing] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [returning, setReturning] = useState(false);
  const [confirm, { isLoading }] = useConfirmPurchaseOrderMutation();
  const [uncertain, setUncertain] = useState(false);
  const pending = useRef<PurchaseOrderCommandInput | null>(null);
  const submitting = useRef(false);
  const confirmTrigger = useRef<HTMLElement | null>(null);
  const canManageOrder = order.canManage === true;
  const canManage = canManageOrder && order.workflowStatus === 'DRAFT'
    && !!order.warehouse && !!order.supplier;
  const canEditDraft = canManage && canReadSuppliers && (order.sourceMode === 'DIRECT' || Boolean(order.draftEdit));
  const canReschedule = canManageOrder && ['OPEN', 'PARTIAL'].includes(order.workflowStatus);
  const canCancel = canManageOrder && order.cancellable === true;
  const canClose = canManageOrder && ['OPEN', 'PARTIAL'].includes(order.workflowStatus);
  const canReopen = canManageOrder && order.reopenable === true;
  const canReturnToDraft = canManageOrder && order.returnableToDraft === true;

  const openConfirm = (event: MouseEvent<HTMLElement>) => {
    confirmTrigger.current = event.currentTarget;
    setConfirming(order);
  };

  const closeConfirm = () => {
    if (submitting.current) return;
    setConfirming(null);
    requestAnimationFrame(() => confirmTrigger.current?.focus());
  };

  const handleConfirm = async () => {
    if (!canManageOrder || !confirming || submitting.current) return;
    submitting.current = true;
    const payload = pending.current ?? { id: confirming.id, expectedVersion: confirming.version, operationKey: crypto.randomUUID() };
    pending.current = payload;
    try {
      await confirm(payload).unwrap();
      pending.current = null;
      setUncertain(false);
      setConfirming(null);
      message.success('Đã xác nhận đơn mua. Nhân viên kho có thể tiếp nhận hàng.');
    } catch (failure) {
      const unknown = commandResultUncertain(failure);
      setUncertain(unknown);
      if (!unknown) pending.current = null;
      if (failure instanceof Error) message.error(failure.message);
    } finally { submitting.current = false; }
  };

  return <>
    {canManage && <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row">
      {canEditDraft && (
        <Button
          className="w-full md:w-auto"
          variant="outline"
          leftIcon={<EditOutlined aria-hidden />}
          disabled={!!confirming || uncertain}
          onClick={() => {
            if (order.sourceMode === 'DIRECT') {
              navigate(`/purchase-orders/${encodeURIComponent(order.id)}/edit`);
            } else {
              setEditing(order);
            }
          }}
        >
          Sửa nháp
        </Button>
      )}
      <Button className="w-full md:w-auto" type="primary" leftIcon={<CheckOutlined aria-hidden />} disabled={!!editing} onClick={openConfirm}>Xác nhận</Button>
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
    {(canCancel || canClose || canReopen || canReturnToDraft) && (
      <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row">
        {canReopen && <Button className="w-full md:w-auto" variant="outline" leftIcon={<ReloadOutlined aria-hidden />} onClick={() => setReopening(true)}>Mở lại đơn</Button>}
        {canReturnToDraft && <Button className="w-full md:w-auto" variant="outline" leftIcon={<RollbackOutlined aria-hidden />} onClick={() => setReturning(true)}>Thu hồi đơn</Button>}
        {canClose && <Button className="w-full md:w-auto" variant="danger-outline" leftIcon={<StopOutlined aria-hidden />} onClick={() => setClosing(true)}>Chốt thiếu</Button>}
        {canCancel && <Button className="w-full md:w-auto" variant="danger-outline" leftIcon={<CloseCircleOutlined aria-hidden />} disabled={!!editing || !!confirming || uncertain} onClick={() => setCancelling(true)}>Hủy đơn</Button>}
      </div>
    )}
    {canCancel && cancelling && <CancelPurchaseOrderModal order={order} onClose={() => setCancelling(false)} />}
    {canReturnToDraft && returning && <ReturnPurchaseOrderToDraftModal order={order} onClose={() => setReturning(false)} />}
    {canClose && closing && <ClosePurchaseOrderRemainderModal order={order} onClose={() => setClosing(false)} />}
    {canReopen && reopening && <ReopenPurchaseOrderModal order={order} onClose={() => setReopening(false)} />}
    {canManageOrder && canReadSuppliers && order.sourceMode !== 'DIRECT' && editing && <EditPurchaseOrderDraftModal order={editing} onClose={() => setEditing(null)} />}
    {canReschedule && rescheduling && (
      <RescheduleExpectedOnModal
        order={order}
        onClose={() => setRescheduling(false)}
      />
    )}
    {canManage && confirming && <Dialog open title={`Xác nhận đơn mua ${confirming.documentNo}`}
      onClose={closeConfirm}
      footer={<div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="outline" leftIcon={<ArrowLeftOutlined aria-hidden />} disabled={isLoading} onClick={closeConfirm}>Quay lại</Button>
        <Button type="primary" leftIcon={uncertain ? <ReloadOutlined aria-hidden /> : <CheckOutlined aria-hidden />} loading={isLoading}
          aria-label={uncertain ? 'Thử lại' : 'Xác nhận'} onClick={() => void handleConfirm()}>
          {uncertain ? 'Thử lại' : 'Xác nhận'}
        </Button>
      </div>}>
      <div className="space-y-4 py-4">
        <p>Nhà cung cấp: <strong>{confirming.supplier?.name}</strong></p>
        <p>Kho nhận: <strong>{confirming.warehouse?.name}</strong>, {confirming.lines.length} mặt hàng.</p>
        <p>Đơn mua sẽ chuyển từ Nháp sang Chờ nhận để kho tiếp nhận hàng. Sau khi xác nhận, chỉ thu hồi đơn về nháp để sửa được khi chưa có hàng đến. Thao tác này chưa tăng tồn kho.</p>
        {uncertain && <Alert type="warning" showIcon message="Chưa xác định kết quả xác nhận đơn. Hãy thử lại cùng yêu cầu." />}
      </div>
    </Dialog>}
  </>;
}
