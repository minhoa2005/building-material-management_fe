import { focusFirstFieldError } from '@shared/components/FieldError';
import { uncertainCommand } from '@shared/lib/commandReceipt';
import { message } from '@shared/ui';
import { useRef, useState } from 'react';
import { useHasPermission } from '@shared/hooks';
import { useGetPurchaseOrderQuery } from '@features/purchase-orders/api/purchaseOrdersApi';
import {
  useReceivingCommandMutation,
} from '@features/receiving/api/receivingApi';
import type { ReceivingDocument } from '@shared/types/receiving/receiving.types';

export function useReceiptActions(
  receipt?: ReceivingDocument,
  onReload?: () => void
) {
  const hasPost = useHasPermission('goods_receipt_inspection:post');
  const hasUpdate = useHasPermission('goods_receipt_inspection:update');
  const hasReverse = useHasPermission('goods_receipt_inspection:reverse');
  const canReadPO = useHasPermission('purchase_order:read');

  const canPost = Boolean(receipt && hasPost && canReadPO && receipt.capabilities?.post !== false);
  const canCancel = Boolean(receipt && hasUpdate && canReadPO && receipt.capabilities?.cancel !== false);
  const canReverse = Boolean(
    receipt && hasPost && canReadPO && hasReverse && receipt.capabilities?.reversePreflight !== false
  );

  const source = useGetPurchaseOrderQuery(receipt?.header?.purchaseOrderId ?? '', {
    skip: !canReadPO || !receipt?.header?.purchaseOrderId,
  });

  const [command, state] = useReceivingCommandMutation();
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const [reverseModalOpen, setReverseModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [postModalOpen, setPostModalOpen] = useState(false);

  const busy = useRef(false);
  const pending = useRef<{ action: 'post' | 'cancel'; body: Record<string, unknown> } | null>(null);

  const run = async (action: 'post' | 'cancel'): Promise<boolean> => {
    if (!receipt || busy.current) return false;
    if (pending.current && pending.current.action !== action) return false;
    if (!pending.current) {
      if (action === 'post' ? !canPost : !canCancel) return false;
      if (source.isFetching || source.isError || !Number.isInteger(source.currentData?.data.version)) return false;
      const length = reason.trim().length;
      if (action === 'cancel' && (!length || length > 2000)) {
        setReasonError(!length ? 'Vui lòng nhập lý do hủy phiếu nháp.' : 'Lý do tối đa 2.000 ký tự.');
        focusFirstFieldError();
        return false;
      }
    }
    setReasonError('');
    const payload = pending.current ?? {
      action,
      body: {
        expectedVersion: receipt.version,
        expectedPoVersion: source.currentData?.data.version,
        operationKey: crypto.randomUUID(),
        ...(action === 'cancel' ? { reason: reason.trim() } : {}),
      },
    };
    pending.current = payload;
    busy.current = true;
    try {
      const response = await command({
        url: `/goods-receipts/purchase/${receipt._id}/${action}`,
        method: 'POST',
        body: payload.body,
      }).unwrap();
      if (!response?.data?.id) throw new Error("Chưa nhận được kết quả thao tác. Hãy thử lại.");
      pending.current = null;
      setUncertain(false);
      onReload?.();
      return true;
    } catch (error) {
      const uncertain = uncertainCommand(error);
      if (!uncertain) pending.current = null;
      setUncertain(uncertain);
      if ((error as { status?: number })?.status === 409) {
        onReload?.();
        if (!source.isFetching) void source.refetch();
      }
      if (error instanceof Error) message.error(error.message);
      return false;
    } finally {
      busy.current = false;
    }
  };

  return {
    canPost,
    canCancel,
    canReverse,
    canReadPO,
    hasPost,
    hasUpdate,
    hasReverse,
    source,
    isLoading: state.isLoading,
    error: state.error,
    uncertain,
    pending,
    run,
    reason,
    setReason,
    reasonError,
    setReasonError,
    cancelModalOpen,
    setCancelModalOpen,
    postModalOpen,
    setPostModalOpen,
    reverseModalOpen,
    setReverseModalOpen,
  };
}

export type UseReceiptActionsReturn = ReturnType<typeof useReceiptActions>;
