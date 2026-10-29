import { useCallback, useMemo, useState } from 'react';
import { message } from '@shared/ui';
import { useCurrentRole } from '@shared/hooks';
import { customerReturnStore } from '@features/customer-returns/customerReturnStore';
import type {
  CustomerReturn,
  CustomerReturnCondition,
  CustomerReturnLineItem,
  ProposedHandling,
} from '@features/customer-returns/customerReturnTypes';
import { ownerStore } from '@shared/lib';
import type { WarehouseLocation } from '@features/warehouses/types';

export interface UseCustomerReturnDetailReturn {
  returnData: CustomerReturn | null;
  loading: boolean;
  role: string;
  isWarehouse: boolean;
  isAccountant: boolean;
  isSales: boolean;
  isOwner: boolean;
  warehouseDraftItems: CustomerReturnLineItem[];
  warehouseGeneralNotes: string;
  setWarehouseGeneralNotes: (notes: string) => void;
  availableLocations: WarehouseLocation[];
  defectLocations: WarehouseLocation[];
  // Validation
  hasDiscrepancies: boolean;
  validationError: string | null;
  // Modals
  confirmModalOpen: boolean;
  setConfirmModalOpen: (open: boolean) => void;
  rejectModalOpen: boolean;
  setRejectModalOpen: (open: boolean) => void;
  accountingModalOpen: boolean;
  setAccountingModalOpen: (open: boolean) => void;
  rejectReasonInput: string;
  setRejectReasonInput: (val: string) => void;
  // Item edit actions
  updateItemReceivedBoxes: (lineId: string, boxes: number) => void;
  updateItemReceivedLoosePieces: (lineId: string, loose: number) => void;
  updateItemCondition: (lineId: string, condition: CustomerReturnCondition) => void;
  updateItemFinalHandling: (lineId: string, handling: ProposedHandling) => void;
  updateItemLocation: (lineId: string, locationId: string, locationName: string) => void;
  updateItemWarehouseNotes: (lineId: string, notes: string) => void;
  // Handlers
  handleOpenConfirmModal: () => void;
  handleConfirmSubmit: () => void;
  handleOpenRejectModal: () => void;
  handleRejectSubmit: () => void;
  handlePostAccounting: () => void;
  handlePrint: () => void;
  reload: () => void;
}

function initDraftItems(item: CustomerReturn): CustomerReturnLineItem[] {
  return item.items.map((it) => {
    const receivedBoxes = it.receivedBoxes ?? it.returnBoxes;
    const receivedLoosePieces = it.receivedLoosePieces ?? it.returnLoosePieces;
    const actualCondition = it.actualCondition ?? it.condition;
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
      locationId: it.locationId || '',
      locationName: it.locationName || '',
      warehouseNotes: it.warehouseNotes || '',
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
  const isAccountant = role === 'accountant';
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
  const [accountingModalOpen, setAccountingModalOpen] = useState<boolean>(false);
  const [rejectReasonInput, setRejectReasonInput] = useState<string>('');

  // Locations for current warehouse
  const allLocations = useMemo(() => {
    return ownerStore.getLocations();
  }, []);

  const availableLocations = useMemo(() => {
    if (!returnData) return allLocations;
    return allLocations.filter(
      (loc) => loc.warehouseId === returnData.warehouseId && loc.status === 'active',
    );
  }, [allLocations, returnData]);

  const defectLocations = useMemo(() => {
    return availableLocations.filter(
      (loc) => loc.type === 'defect' || loc.zone.toLowerCase().includes('lỗi'),
    );
  }, [availableLocations]);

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

      if (it.finalHandling === 'scrap' && !it.locationId) {
        return `Dòng "${it.productName}": Hàng hư hỏng bắt buộc phải chọn vị trí Khu hàng lỗi.`;
      }

      if (it.finalHandling === 'restock' && it.actualCondition !== 'intact_unopened') {
        return `Dòng "${it.productName}": Nhập lại khả dụng chỉ cho phép gạch còn tốt – nguyên hộp.`;
      }

      if (it.finalHandling === 'restock' && (it.receivedLoosePieces ?? 0) > 0) {
        return `Dòng "${it.productName}": Nhập lại khả dụng không cho phép nhận viên lẻ (chỉ nhận hộp nguyên vẹn).`;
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

          // If receiving loose pieces, cannot restock directly as full boxes
          let finalHandling = it.finalHandling;
          if (validLoose > 0 && finalHandling === 'restock') {
            finalHandling = 'pending_inspection';
          }

          return {
            ...it,
            receivedLoosePieces: validLoose,
            finalHandling,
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
          let finalHandling = it.finalHandling;
          let locationId = it.locationId;
          let locationName = it.locationName;

          if (condition === 'damaged') {
            finalHandling = 'scrap';
            // Auto pick defect location if current location is not defect
            const isCurrDefect = defectLocations.some((l) => l.id === locationId);
            if (!isCurrDefect && defectLocations.length > 0) {
              locationId = defectLocations[0].id;
              locationName = `${defectLocations[0].code} (${defectLocations[0].zone})`;
            }
          } else if (condition !== 'intact_unopened' && finalHandling === 'restock') {
            finalHandling = 'pending_inspection';
          }

          return {
            ...it,
            actualCondition: condition,
            finalHandling,
            locationId,
            locationName,
          };
        }),
      );
    },
    [defectLocations],
  );

  const updateItemFinalHandling = useCallback(
    (lineId: string, handling: ProposedHandling) => {
      setWarehouseDraftItems((prev) =>
        prev.map((it) => {
          if (it.id !== lineId) return it;
          // Constraint: damaged condition is locked to scrap
          if (it.actualCondition === 'damaged' && handling !== 'scrap') {
            message.warning('Gạch hư hỏng bắt buộc phải chuyển hư hỏng (scrap)');
            return it;
          }
          // Constraint: restock only for intact_unopened and 0 loose pieces
          if (handling === 'restock') {
            if (it.actualCondition !== 'intact_unopened' || (it.receivedLoosePieces ?? 0) > 0) {
              message.warning(
                'Nhập lại khả dụng chỉ áp dụng cho gạch còn tốt – nguyên hộp và không có viên lẻ',
              );
              return it;
            }
          }

          let locationId = it.locationId;
          let locationName = it.locationName;

          if (handling === 'scrap') {
            const isCurrDefect = defectLocations.some((l) => l.id === locationId);
            if (!isCurrDefect && defectLocations.length > 0) {
              locationId = defectLocations[0].id;
              locationName = `${defectLocations[0].code} (${defectLocations[0].zone})`;
            }
          }

          return {
            ...it,
            finalHandling: handling,
            locationId,
            locationName,
          };
        }),
      );
    },
    [defectLocations],
  );

  const updateItemLocation = useCallback(
    (lineId: string, locationId: string, locationName: string) => {
      setWarehouseDraftItems((prev) =>
        prev.map((it) => {
          if (it.id !== lineId) return it;
          return {
            ...it,
            locationId,
            locationName,
          };
        }),
      );
    },
    [],
  );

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
    if (validationError) {
      message.error(validationError);
      return;
    }

    const updated = customerReturnStore.confirmCustomerReturn(returnData.id, {
      items: warehouseDraftItems,
      warehouseNotes: warehouseGeneralNotes,
    });

    if (updated) {
      setConfirmModalOpen(false);
      message.success('Xác nhận tiếp nhận và nhập hàng khách trả thành công!');
      reload();
    }
  }, [returnData, validationError, warehouseDraftItems, warehouseGeneralNotes, reload]);

  const handleOpenRejectModal = useCallback(() => {
    setRejectReasonInput('');
    setRejectModalOpen(true);
  }, []);

  const handleRejectSubmit = useCallback(() => {
    if (!returnData) return;
    if (!rejectReasonInput.trim()) {
      message.error('Vui lòng nhập lý do từ chối nhận hàng.');
      return;
    }

    const updated = customerReturnStore.rejectCustomerReturn(
      returnData.id,
      rejectReasonInput.trim(),
    );

    if (updated) {
      setRejectModalOpen(false);
      message.success('Đã từ chối tiếp nhận hàng khách trả.');
      reload();
    }
  }, [returnData, rejectReasonInput, reload]);

  const handlePostAccounting = useCallback(() => {
    if (!returnData) return;
    const updated = customerReturnStore.postAccounting(returnData.id);
    if (updated) {
      setAccountingModalOpen(false);
      message.success('Hạch toán giảm doanh thu và công nợ thành công!');
      reload();
    }
  }, [returnData, reload]);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  return {
    returnData,
    loading,
    role,
    isWarehouse,
    isAccountant,
    isSales,
    isOwner,
    warehouseDraftItems,
    warehouseGeneralNotes,
    setWarehouseGeneralNotes,
    availableLocations,
    defectLocations,
    hasDiscrepancies,
    validationError,
    confirmModalOpen,
    setConfirmModalOpen,
    rejectModalOpen,
    setRejectModalOpen,
    accountingModalOpen,
    setAccountingModalOpen,
    rejectReasonInput,
    setRejectReasonInput,
    updateItemReceivedBoxes,
    updateItemReceivedLoosePieces,
    updateItemCondition,
    updateItemFinalHandling,
    updateItemLocation,
    updateItemWarehouseNotes,
    handleOpenConfirmModal,
    handleConfirmSubmit,
    handleOpenRejectModal,
    handleRejectSubmit,
    handlePostAccounting,
    handlePrint,
    reload,
  };
}


