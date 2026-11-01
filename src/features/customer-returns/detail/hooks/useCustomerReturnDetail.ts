import { useCallback, useMemo, useState } from 'react';
import { message } from '@shared/ui';
import { useCurrentRole } from '@shared/hooks';
import { customerReturnStore } from '@features/customer-returns/customerReturnStore';
import type {
  CustomerReturn,
  CustomerReturnCondition,
  CustomerReturnLineItem,
} from '@features/customer-returns/customerReturnTypes';

export interface UseCustomerReturnDetailReturn {
  returnData: CustomerReturn | null;
  loading: boolean;
  role: string;
  isWarehouse: boolean;
  isSales: boolean;
  isOwner: boolean;
  warehouseDraftItems: CustomerReturnLineItem[];
  warehouseGeneralNotes: string;
  setWarehouseGeneralNotes: (notes: string) => void;
  // Validation
  hasDiscrepancies: boolean;
  validationError: string | null;
  // Modals
  confirmModalOpen: boolean;
  setConfirmModalOpen: (open: boolean) => void;
  rejectModalOpen: boolean;
  setRejectModalOpen: (open: boolean) => void;
  rejectReasonInput: string;
  setRejectReasonInput: (val: string) => void;
  // Item edit actions
  updateItemReceivedBoxes: (lineId: string, boxes: number) => void;
  updateItemReceivedLoosePieces: (lineId: string, loose: number) => void;
  updateItemCondition: (lineId: string, condition: CustomerReturnCondition) => void;
  updateItemAssessment: (lineId: string, updates: Partial<CustomerReturnLineItem>) => void;
  updateItemWarehouseNotes: (lineId: string, notes: string) => void;
  // Handlers
  handleOpenConfirmModal: () => void;
  handleConfirmSubmit: () => void;
  handleOpenRejectModal: () => void;
  handleRejectSubmit: () => void;
  handlePrint: () => void;
  reload: () => void;
}

function initDraftItems(item: CustomerReturn): CustomerReturnLineItem[] {
  return item.items.map((it) => {
    const receivedBoxes = it.receivedBoxes ?? 0;
    const receivedLoosePieces = it.receivedLoosePieces ?? 0;
    const actualCondition = it.actualCondition ?? 'needs_inspection';
    const finalHandling = it.finalHandling ?? it.proposedHandling;
    const totalReceivedBoxes = Number(
      (receivedBoxes + receivedLoosePieces / (it.piecesPerBox || 1)).toFixed(2),
    );
    const totalReceivedSqm = Number(
      (totalReceivedBoxes * (it.sqmPerBox || 1.44)).toFixed(2),
    );
    const actualTotalAmount = Math.round(totalReceivedSqm * it.unitPrice);
    const differenceBoxes = Number((totalReceivedBoxes - it.totalReturnBoxes).toFixed(2));

    return {
      ...it,
      receivedBoxes,
      receivedLoosePieces,
      actualCondition,
      finalHandling,
      warehouseNotes: it.warehouseNotes || '',
      installationStatus: it.installationStatus ?? 'UNKNOWN',
      damageCause: it.damageCause ?? 'UNKNOWN',
      deadlineStatus: it.deadlineStatus ?? 'UNKNOWN',
      deadlineReference: it.deadlineReference || '',
      assessmentReason: it.assessmentReason || '',
      totalReceivedBoxes,
      totalReceivedSqm,
      actualTotalAmount,
      differenceBoxes,
    };
  });
}

export function useCustomerReturnDetail(returnId?: string): UseCustomerReturnDetailReturn {
  const role = useCurrentRole();

  const isWarehouse = role === 'warehouse';
  const isSales = role === 'sales';
  const isOwner = role === 'owner';

  const [reloadKey, setReloadKey] = useState<number>(0);
  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  const returnData = useMemo(() => {
    if (!returnId) return null;
    return customerReturnStore.getCustomerReturnById(returnId) ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returnId, reloadKey]);

  const [prevSyncKey, setPrevSyncKey] = useState<string>(() => `${returnId}_${reloadKey}`);
  const [warehouseDraftItems, setWarehouseDraftItems] = useState<CustomerReturnLineItem[]>(() => {
    return returnData ? initDraftItems(returnData) : [];
  });

  const currentSyncKey = `${returnId}_${reloadKey}`;
  if (prevSyncKey !== currentSyncKey) {
    setPrevSyncKey(currentSyncKey);
    setWarehouseDraftItems(returnData ? initDraftItems(returnData) : []);
  }

  const loading = false;
  const [warehouseGeneralNotes, setWarehouseGeneralNotes] = useState<string>('');

  const [confirmModalOpen, setConfirmModalOpen] = useState<boolean>(false);
  const [rejectModalOpen, setRejectModalOpen] = useState<boolean>(false);
  const [rejectReasonInput, setRejectReasonInput] = useState<string>('');

  // Check discrepancies (any item with received < sales)
  const hasDiscrepancies = useMemo(() => {
    return warehouseDraftItems.some((it) => (it.differenceBoxes || 0) < 0);
  }, [warehouseDraftItems]);

  // Validation
  const validationError = useMemo(() => {
    if (!returnData || returnData.status !== 'pending_confirmation') return null;

    for (let i = 0; i < warehouseDraftItems.length; i++) {
      const it = warehouseDraftItems[i];
      const recBoxes = it.receivedBoxes ?? 0;
      const recLoose = it.receivedLoosePieces ?? 0;
      const totalRec = recBoxes + recLoose / (it.piecesPerBox || 1);

      if (totalRec > it.totalReturnBoxes) {
        return `Dòng "${it.productName}": SL thực nhận (${totalRec.toFixed(2)} hộp) vượt quá SL Sales ghi (${it.totalReturnBoxes} hộp).`;
      }

      if (!it.assessmentReason?.trim()) return `Dòng "${it.productName}": cần ghi lý do kiểm tra.`;
      if (it.deadlineStatus && it.deadlineStatus !== 'UNKNOWN' && !it.deadlineReference?.trim()) {
        return `Dòng "${it.productName}": thời hạn đã xác định cần dẫn chiếu điều khoản hoặc chứng cứ.`;
      }
    }
    return null;
  }, [returnData, warehouseDraftItems]);

  // Updating line item values
  const updateItemReceivedBoxes = useCallback(
    (lineId: string, boxes: number) => {
      setWarehouseDraftItems((prev) =>
        prev.map((it) => {
          if (it.id !== lineId) return it;
          const validBoxes = Math.max(0, boxes);
          const loose = it.receivedLoosePieces ?? 0;
          const totalRecBoxes = Number(
            (validBoxes + loose / (it.piecesPerBox || 1)).toFixed(2),
          );
          const totalRecSqm = Number((totalRecBoxes * (it.sqmPerBox || 1.44)).toFixed(2));
          const actualTotalAmount = Math.round(totalRecSqm * it.unitPrice);
          const differenceBoxes = Number((totalRecBoxes - it.totalReturnBoxes).toFixed(2));

          return {
            ...it,
            receivedBoxes: validBoxes,
            totalReceivedBoxes: totalRecBoxes,
            totalReceivedSqm: totalRecSqm,
            actualTotalAmount,
            differenceBoxes,
          };
        }),
      );
    },
    [],
  );

  const updateItemReceivedLoosePieces = useCallback(
    (lineId: string, loose: number) => {
      setWarehouseDraftItems((prev) =>
        prev.map((it) => {
          if (it.id !== lineId) return it;
          const maxLoose = Math.max(0, (it.piecesPerBox || 1) - 1);
          const validLoose = Math.min(maxLoose, Math.max(0, loose));
          const boxes = it.receivedBoxes ?? 0;
          const totalRecBoxes = Number(
            (boxes + validLoose / (it.piecesPerBox || 1)).toFixed(2),
          );
          const totalRecSqm = Number((totalRecBoxes * (it.sqmPerBox || 1.44)).toFixed(2));
          const actualTotalAmount = Math.round(totalRecSqm * it.unitPrice);
          const differenceBoxes = Number((totalRecBoxes - it.totalReturnBoxes).toFixed(2));

          return {
            ...it,
            receivedLoosePieces: validLoose,
            totalReceivedBoxes: totalRecBoxes,
            totalReceivedSqm: totalRecSqm,
            actualTotalAmount,
            differenceBoxes,
          };
        }),
      );
    },
    [],
  );

  const updateItemCondition = useCallback(
    (lineId: string, condition: CustomerReturnCondition) => {
      setWarehouseDraftItems((prev) =>
        prev.map((it) => {
          if (it.id !== lineId) return it;
          return { ...it, actualCondition: condition };
        }),
      );
    },
    [],
  );

  const updateItemAssessment = useCallback((lineId: string, updates: Partial<CustomerReturnLineItem>) => {
    setWarehouseDraftItems((prev) => prev.map((it) => it.id === lineId ? { ...it, ...updates } : it));
  }, []);

  const updateItemWarehouseNotes = useCallback((lineId: string, notes: string) => {
    setWarehouseDraftItems((prev) =>
      prev.map((it) => {
        if (it.id !== lineId) return it;
        return {
          ...it,
          warehouseNotes: notes,
        };
      }),
    );
  }, []);

  // Handlers
  const handleOpenConfirmModal = useCallback(() => {
    if (validationError) {
      message.error(validationError);
      return;
    }
    setConfirmModalOpen(true);
  }, [validationError]);

  const handleConfirmSubmit = useCallback(() => {
    if (!returnData) return;
    let updated: CustomerReturn | undefined;
    if (isWarehouse) {
      if (validationError) {
        message.error(validationError);
        return;
      }
      updated = customerReturnStore.confirmCustomerReturn(returnData.id, {
        items: warehouseDraftItems,
        warehouseNotes: warehouseGeneralNotes,
      });
    } else {
      if (!warehouseGeneralNotes.trim()) {
        message.error('Vui lòng ghi lý do quyết định.');
        return;
      }
      const decisionKind = isOwner ? 'EXCEPTION_APPROVAL' : 'STANDARD_ACCEPTANCE';
      updated = customerReturnStore.decideCustomerReturn(returnData.id, warehouseGeneralNotes, decisionKind);
    }

    if (updated) {
      setConfirmModalOpen(false);
      message.success(isWarehouse
        ? 'Đã ghi nhận kiểm tra; hàng chưa được nhập vào tồn sở hữu của cửa hàng.'
        : 'Đã ghi nhận quyết định chấp nhận; bước nhập kho sẽ được thực hiện riêng.');
      reload();
    } else if (!isWarehouse) {
      message.error('Không thể chấp nhận: mọi dòng cần đủ điều kiện D6 và đã có số lượng nhận thực tế.');
    }
  }, [returnData, isWarehouse, isOwner, validationError, warehouseDraftItems, warehouseGeneralNotes, reload]);

  const handleOpenRejectModal = useCallback(() => {
    setRejectReasonInput('');
    setRejectModalOpen(true);
  }, []);

  const handleRejectSubmit = useCallback(() => {
    if (!returnData) return;
    if (!rejectReasonInput.trim()) {
      message.error('Vui lòng nhập lý do từ chối yêu cầu trả hàng.');
      return;
    }

    const updated = customerReturnStore.rejectCustomerReturn(
      returnData.id,
      rejectReasonInput.trim(),
    );

    if (updated) {
      setRejectModalOpen(false);
      message.success('Đã ghi nhận Sales từ chối yêu cầu trả hàng.');
      reload();
    }
  }, [returnData, rejectReasonInput, reload]);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  return {
    returnData,
    loading,
    role,
    isWarehouse,
    isSales,
    isOwner,
    warehouseDraftItems,
    warehouseGeneralNotes,
    setWarehouseGeneralNotes,
    hasDiscrepancies,
    validationError,
    confirmModalOpen,
    setConfirmModalOpen,
    rejectModalOpen,
    setRejectModalOpen,
    rejectReasonInput,
    setRejectReasonInput,
    updateItemReceivedBoxes,
    updateItemReceivedLoosePieces,
    updateItemCondition,
    updateItemAssessment,
    updateItemWarehouseNotes,
    handleOpenConfirmModal,
    handleConfirmSubmit,
    handleOpenRejectModal,
    handleRejectSubmit,
    handlePrint,
    reload,
  };
}


