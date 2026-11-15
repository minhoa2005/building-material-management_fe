import { useRef, useState } from 'react';
import { useHasPermission } from '@shared/hooks';
import { useGetPurchaseOrderQuery } from '@features/purchase-orders/api/purchaseOrdersApi';
import {
  buildDefaultReceiptPackaging,
  useReceivingCommandMutation,
  type ReceivingDocument,
} from '@features/purchase-orders/api/receivingApi';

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

  const pending = useRef<{ action: 'post' | 'cancel'; body: Record<string, unknown> } | null>(null);

  const run = async (action: 'post' | 'cancel'): Promise<boolean> => {
    if (!receipt) return false;
    if (action === 'post' ? !canPost : !canCancel) return false;
    if (action === 'cancel' && !reason.trim()) {
      setReasonError('Vui lòng nhập lý do hủy phiếu nháp.');
      return false;
    }
    setReasonError('');
    if (pending.current && pending.current.action !== action) return false;
    const packaging = action === 'post' ? buildDefaultReceiptPackaging(receipt) : undefined;
    const payload = pending.current ?? {
      action,
      body: {
        expectedVersion: receipt.version,
        expectedPoVersion: source.data?.data.version,
        operationKey: crypto.randomUUID(),
        ...(action === 'cancel' ? { reason: reason.trim() } : {}),
        ...(packaging ? { packaging } : {}),
      },
    };
    pending.current = payload;
    try {
      await command({
        url: `/goods-receipts/purchase/${receipt._id}/${action}`,
        method: 'POST',
        body: payload.body,
      }).unwrap();
      pending.current = null;
      setUncertain(false);
      onReload?.();
      return true;
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'status' in error &&
        typeof error.status === 'number' &&
        error.status < 500
      ) {
        pending.current = null;
        setUncertain(false);
      } else {
        setUncertain(true);
      }
      return false;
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
    reverseModalOpen,
    setReverseModalOpen,
  };
}

export type UseReceiptActionsReturn = ReturnType<typeof useReceiptActions>;
