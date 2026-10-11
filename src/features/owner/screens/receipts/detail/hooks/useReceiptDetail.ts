import { useState, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { message } from '@shared/ui';
import { useCurrentRole, getCurrentUser } from '@shared/hooks';
import { goodsReceiptStore } from '@features/owner/goodsReceiptStore';
import { ownerStore } from '@features/owner/ownerStore';
import type {
  GoodsReceipt,
  GoodsReceiptItem,
} from '@features/owner/goodsReceiptTypes';
import type { WarehouseLocation } from '@features/owner/ownerTypes';

export const useReceiptDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const userRole = useCurrentRole();
  const currentUser = getCurrentUser();
  const actorName = currentUser?.name || 'Thủ kho Nguyễn Văn A';

  const [reloadKey, setReloadKey] = useState(0);
  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);

  const [activeTab, setActiveTab] = useState<'lines' | 'attachments' | 'history'>('lines');
  const [completeModalOpen, setCompleteModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [createLotModalOpen, setCreateLotModalOpen] = useState(false);
  const [targetItemForLot, setTargetItemForLot] = useState<GoodsReceiptItem | null>(null);

  // Load receipt
  const receipt: GoodsReceipt | undefined = useMemo(() => {
    if (!id) return undefined;
    return goodsReceiptStore.getReceiptById(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, reloadKey]);

  const isAccountant = userRole === 'accountant';
  const isOwner = userRole === 'owner';
  const isWarehouse = userRole === 'warehouse';

  const isCompleted = receipt?.status === 'completed';
  const isCancelled = receipt?.status === 'cancelled';
  const isDraft = receipt?.status === 'draft';
  const isInspecting = receipt?.status === 'inspecting';
  const isDiscrepancyPending = receipt?.status === 'discrepancy_pending';

  // Read only if accountant, owner, or finalized receipt
  const isReadOnly = isAccountant || isOwner || isCompleted || isCancelled;

  // Available locations in the receipt's warehouse with capacity left
  const warehouseLocations: WarehouseLocation[] = useMemo(() => {
    if (!receipt) return [];
    return ownerStore
      .getLocations()
      .filter((loc) => loc.warehouseId === receipt.warehouseId && loc.status === 'active');
  }, [receipt]);

  // Inspection progress: count inspected lines vs total lines
  const inspectionProgress = useMemo(() => {
    if (!receipt || !receipt.items || receipt.items.length === 0) {
      return { inspected: 0, total: 0, percent: 0, passed: 0, defect: 0 };
    }
    const total = receipt.items.length;
    const inspected = receipt.items.filter((i) => i.inspectionResult !== 'pending').length;
    const passed = receipt.items.filter((i) => i.inspectionResult === 'passed').length;
    const defect = receipt.items.filter(
      (i) => i.inspectionResult === 'failed' || i.inspectionResult === 'partial',
    ).length;
    const percent = Math.round((inspected / total) * 100);
    return { inspected, total, percent, passed, defect };
  }, [receipt]);

  // Validation: whether receipt can be completed
  const completionValidation = useMemo(() => {
    if (!receipt) return { canComplete: false, errors: ['Phiếu không tồn tại'] };
    const errors: string[] = [];

    if (receipt.status === 'completed') {
      return { canComplete: false, errors: ['Phiếu đã hoàn tất trước đó'] };
    }
    if (receipt.status === 'cancelled') {
      return { canComplete: false, errors: ['Phiếu đã bị huỷ'] };
    }

    receipt.items.forEach((item, idx) => {
      const lineName = item.productName || `Dòng #${idx + 1}`;
      if (item.inspectionResult === 'pending') {
        errors.push(`"${lineName}" chưa có kết quả kiểm hàng`);
      }
      if (!item.lotNumber) {
        errors.push(`"${lineName}" chưa có mã số lô hàng`);
      }
      if (item.passedBoxes > 0 && !item.storageLocationId) {
        errors.push(`"${lineName}" có ${item.passedBoxes} hộp đạt nhưng chưa chọn vị trí cất`);
      }
      if (item.inspectionResult === 'failed' || item.inspectionResult === 'partial') {
        if (!item.defectType) errors.push(`"${lineName}" chưa chọn loại lỗi`);
        if (!item.defectSeverity) errors.push(`"${lineName}" chưa chọn mức độ lỗi`);
        if (!item.defectResolution) errors.push(`"${lineName}" chưa chọn hướng xử lý lỗi`);
        if (item.defectResolution === 'quarantine_storage' && !item.defectLocationId) {
          errors.push(`"${lineName}" nhận vào kho hư hỏng nhưng chưa chọn vị trí cách ly`);
        }
      }
      if (item.discrepancyBoxes && item.discrepancyBoxes !== 0 && !item.discrepancyResolution) {
        errors.push(`"${lineName}" có chênh lệch chưa chọn hướng xử lý`);
      }
    });

    return {
      canComplete: errors.length === 0,
      errors,
    };
  }, [receipt]);

  // Action handlers
  const handleStartInspection = useCallback(() => {
    if (!id || !receipt) return;
    try {
      goodsReceiptStore.startInspection(id, actorName);
      message.success('Đã bắt đầu kiểm hàng! Chuyển trạng thái sang "Đang kiểm hàng".');
      refresh();
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Lỗi khi bắt đầu kiểm hàng');
    }
  }, [id, receipt, actorName, refresh]);

  const handleUpdateItem = useCallback(
    (itemId: string, updates: Partial<GoodsReceiptItem>) => {
      if (!id || !receipt) return;
      try {
        goodsReceiptStore.updateItem(id, itemId, updates, actorName);
        refresh();
      } catch (err: unknown) {
        message.error(err instanceof Error ? err.message : 'Lỗi cập nhật dòng hàng');
      }
    },
    [id, receipt, actorName, refresh],
  );

  const handleSplitLine = useCallback(
    (itemId: string) => {
      if (!id || !receipt) return;
      try {
        goodsReceiptStore.splitLineByLot(id, itemId, actorName);
        message.success('Đã tách dòng hàng thành 2 lô khác nhau (UC-36).');
        refresh();
      } catch (err: unknown) {
        message.error(err instanceof Error ? err.message : 'Lỗi tách dòng hàng');
      }
    },
    [id, receipt, actorName, refresh],
  );

  const handleDeleteSplitLine = useCallback(
    (itemId: string) => {
      if (!id || !receipt) return;
      try {
        goodsReceiptStore.deleteSplitLine(id, itemId, actorName);
        message.success('Đã gộp số lượng dòng tách về dòng gốc.');
        refresh();
      } catch (err: unknown) {
        message.error(err instanceof Error ? err.message : 'Lỗi gộp dòng');
      }
    },
    [id, receipt, actorName, refresh],
  );

  const handleAddAttachment = useCallback(
    (file: { name: string; size: number; url?: string }) => {
      if (!id || !receipt) return;
      try {
        goodsReceiptStore.addAttachment(id, file, actorName);
        message.success(`Đã thêm chứng từ đính kèm: ${file.name}`);
        refresh();
      } catch (err: unknown) {
        message.error(err instanceof Error ? err.message : 'Lỗi tải lên chứng từ');
      }
    },
    [id, receipt, actorName, refresh],
  );

  const handleRemoveAttachment = useCallback(
    (attachmentId: string) => {
      if (!id || !receipt) return;
      try {
        goodsReceiptStore.removeAttachment(id, attachmentId, actorName);
        message.success('Đã xoá chứng từ đính kèm.');
        refresh();
      } catch (err: unknown) {
        message.error(err instanceof Error ? err.message : 'Lỗi xoá chứng từ');
      }
    },
    [id, receipt, actorName, refresh],
  );

  const handleSaveDraft = useCallback(() => {
    if (!receipt) return;
    try {
      goodsReceiptStore.saveReceipt(receipt);
      message.success('Đã lưu nháp thông tin phiếu nhập kho thành công!');
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Lỗi lưu nháp');
    }
  }, [receipt]);

  const handleConfirmComplete = useCallback(() => {
    if (!id || !receipt) return;
    try {
      goodsReceiptStore.completeReceipt(id, actorName, userRole || 'warehouse');
      message.success('Hoàn tất phiếu nhập thành công! Đã tăng tồn kho và cập nhật đơn mua PO (UC-40).');
      setCompleteModalOpen(false);
      refresh();
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Lỗi hoàn tất phiếu nhập');
    }
  }, [id, receipt, actorName, userRole, refresh]);

  const handleConfirmCancel = useCallback(
    (reason: string) => {
      if (!id || !receipt) return;
      try {
        goodsReceiptStore.cancelReceipt(id, reason, actorName);
        message.warning(`Đã huỷ phiếu nhập ${receipt.code}.`);
        setCancelModalOpen(false);
        refresh();
      } catch (err: unknown) {
        message.error(err instanceof Error ? err.message : 'Lỗi huỷ phiếu');
      }
    },
    [id, receipt, actorName, refresh],
  );

  return {
    id,
    navigate,
    receipt,
    userRole,
    currentUser,
    isAccountant,
    isOwner,
    isWarehouse,
    isReadOnly,
    isCompleted,
    isCancelled,
    isDraft,
    isInspecting,
    isDiscrepancyPending,
    warehouseLocations,
    inspectionProgress,
    completionValidation,
    activeTab,
    setActiveTab,
    completeModalOpen,
    setCompleteModalOpen,
    cancelModalOpen,
    setCancelModalOpen,
    printModalOpen,
    setPrintModalOpen,
    createLotModalOpen,
    setCreateLotModalOpen,
    targetItemForLot,
    setTargetItemForLot,
    handleStartInspection,
    handleUpdateItem,
    handleSplitLine,
    handleDeleteSplitLine,
    handleAddAttachment,
    handleRemoveAttachment,
    handleSaveDraft,
    handleConfirmComplete,
    handleConfirmCancel,
    refresh,
  };
};
