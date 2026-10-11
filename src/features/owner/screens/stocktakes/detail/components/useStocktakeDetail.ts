import { useCallback, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { message } from '@shared/ui';
import { getCurrentUser, useCurrentRole } from '@shared/hooks';
import { ownerStore } from '@features/owner/ownerStore';
import type { StocktakeAudit, StocktakeItem } from '@features/owner/ownerTypes';
import {
  buildAdjustmentPayload,
  calculateItemCountUpdate,
  calculateStocktakeMetrics,
} from './stocktakeDetailHelpers';
import type {
  StocktakeCountItemUpdate,
  StocktakeDetailMetrics,
  StocktakeFilterTab,
  StocktakeRound,
} from './types';

export function useStocktakeDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const currentRole = useCurrentRole();
  const currentUser = getCurrentUser();

  const isOwner = currentRole === 'owner';
  const isWarehouse = currentRole === 'warehouse';

  const [currentId, setCurrentId] = useState(id);
  const [audit, setAudit] = useState<StocktakeAudit | null>(() => {
    if (!id) return null;
    const found = ownerStore.getStocktakeById(id);
    return found ? JSON.parse(JSON.stringify(found)) : null;
  });
  const loading = false;

  if (currentId !== id) {
    setCurrentId(id);
    const found = id ? ownerStore.getStocktakeById(id) : null;
    setAudit(found ? JSON.parse(JSON.stringify(found)) : null);
  }

  // Filter & interaction state
  const [filterTab, setFilterTab] = useState<StocktakeFilterTab>('all');
  const [activeRound, setActiveRound] = useState<StocktakeRound>('round1');
  const [searchQuery, setSearchQuery] = useState('');
  const [scannedBarcode, setScannedBarcode] = useState('');
  const [highlightedRowId, setHighlightedRowId] = useState<string | null>(null);
  const [revealedBlindCount, setRevealedBlindCount] = useState(false);

  // Modals state
  const [lockModalOpen, setLockModalOpen] = useState(false);
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);

  // Warehouse permission check
  const warehouseMismatch = useMemo(() => {
    if (!isWarehouse || !audit) return false;
    const warehouses = ownerStore.getWarehouses();
    const assignedWh = warehouses.find((w) => w.id === currentUser?.warehouseId);
    if (!assignedWh) return false;
    return !audit.warehouseName.includes(assignedWh.name) && !assignedWh.name.includes(audit.warehouseName);
  }, [isWarehouse, audit, currentUser?.warehouseId]);

  // Real-time Metrics calculation
  const metrics = useMemo<StocktakeDetailMetrics>(() => {
    return calculateStocktakeMetrics(audit);
  }, [audit]);

  // Filtered Items for Count Table
  const filteredItems = useMemo<StocktakeItem[]>(() => {
    if (!audit?.items) return [];

    return audit.items.filter((item) => {
      const isCounted =
        item.count1Boxes !== undefined ||
        item.count2Boxes !== undefined ||
        audit.status === 'completed' ||
        audit.status === 'counted';

      if (filterTab === 'uncounted' && isCounted) return false;
      if (filterTab === 'discrepancy' && (!isCounted || item.diffBoxes === 0)) return false;
      if (filterTab === 'matched' && (!isCounted || item.diffBoxes !== 0)) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchName = item.productName.toLowerCase().includes(q);
        const matchSku = item.productSku.toLowerCase().includes(q);
        const matchLot = item.lotNumber.toLowerCase().includes(q);
        const matchLoc = (item.locationCode || '').toLowerCase().includes(q);
        if (!matchName && !matchSku && !matchLot && !matchLoc) return false;
      }

      return true;
    });
  }, [audit, filterTab, searchQuery]);

  // Barcode quick jump handler
  const handleBarcodeJump = useCallback(
    (codeToFind: string) => {
      const q = codeToFind.trim().toLowerCase();
      if (!q || !audit?.items) return;

      const found = audit.items.find(
        (i) =>
          i.productSku.toLowerCase() === q ||
          i.lotNumber.toLowerCase() === q ||
          (i.locationCode || '').toLowerCase() === q ||
          i.productName.toLowerCase().includes(q),
      );

      if (found) {
        setHighlightedRowId(found.id);
        message.success(`Đã định vị dòng: SKU ${found.productSku} tại kệ ${found.locationCode}`);
        setTimeout(() => setHighlightedRowId(null), 3000);
      } else {
        message.warning(`Không tìm thấy mặt hàng với mã "${codeToFind}" trong đợt kiểm kê này`);
      }
    },
    [audit],
  );

  // UC-73: Chốt số dư sổ sách tại cut-off
  const handleConfirmLockBook = useCallback(() => {
    if (!audit) return;
    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = now.getFullYear();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const timestamp = `${day}/${month}/${year} ${hours}:${minutes}`;

    const updated: StocktakeAudit = {
      ...audit,
      status: 'locked_book',
      bookLockedAt: timestamp,
      bookLockedBy: currentUser?.name || 'Trưởng kho',
    };

    setAudit(updated);
    ownerStore.saveStocktake(updated);
    setLockModalOpen(false);
    message.success('Đã chốt và khóa cứng số dư sổ sách tại thời điểm cut-off thành công!');
  }, [audit, currentUser?.name]);

  // Update item count inline
  const handleUpdateItemCount = useCallback(
    (itemId: string, update: StocktakeCountItemUpdate) => {
      if (!audit?.items) return;

      const userName = currentUser?.name || 'Nhân viên kiểm đếm';
      const updatedItems = audit.items.map((item) =>
        item.id === itemId
          ? calculateItemCountUpdate(item, update, activeRound, userName)
          : item,
      );

      const updatedAudit: StocktakeAudit = {
        ...audit,
        status: audit.status === 'draft' || audit.status === 'locked_book' ? 'in_progress' : audit.status,
        items: updatedItems,
      };

      setAudit(updatedAudit);
      ownerStore.saveStocktake(updatedAudit);
    },
    [audit, activeRound, currentUser?.name],
  );

  // Save Progress
  const handleSaveProgress = useCallback(() => {
    if (!audit) return;
    ownerStore.saveStocktake(audit);
    message.success('Đã lưu tiến độ kiểm đếm vào hệ thống!');
  }, [audit]);

  // Complete Count
  const handleCompleteCount = useCallback(() => {
    if (!audit?.items) return;

    if (metrics.uncountedLines > 0) {
      message.error(`Còn ${metrics.uncountedLines} dòng hàng chưa được đếm. Vui lòng kiểm đếm đủ 100% dòng!`);
      return;
    }

    const missingReasonRow = audit.items.find((i) => i.diffBoxes !== 0 && !i.defectReason?.trim());
    if (missingReasonRow) {
      message.error(
        `Dòng SKU ${missingReasonRow.productSku} bị lệch ${missingReasonRow.diffBoxes} hộp nhưng chưa có nguyên nhân. Bắt buộc nhập nguyên nhân!`,
      );
      setFilterTab('discrepancy');
      return;
    }

    const updated: StocktakeAudit = {
      ...audit,
      status: metrics.discrepancyLines === 0 ? 'completed' : 'counted',
      accuracyRatePercent: metrics.accuracyRatePercent,
      discrepancyLinesCount: metrics.discrepancyLines,
      totalDiffValue: metrics.totalDiffValue,
    };

    setAudit(updated);
    ownerStore.saveStocktake(updated);

    if (metrics.discrepancyLines === 0) {
      message.success('Đợt kiểm kê khớp 100%! Trạng thái cập nhật sang "Hoàn tất".');
    } else {
      message.success(
        `Hoàn tất đếm thành công! Phát hiện ${metrics.discrepancyLines} dòng lệch. Sẵn sàng tạo yêu cầu điều chỉnh.`,
      );
    }
  }, [audit, metrics]);

  // Create adjustment from discrepancy items
  const handleConfirmCreateAdjustment = useCallback(() => {
    if (!audit?.items) return;
    const diffItems = audit.items.filter((i) => i.diffBoxes !== 0);

    if (diffItems.length === 0) {
      message.info('Đợt kiểm kê khớp 100%, không phát sinh chênh lệch để tạo điều chỉnh.');
      return;
    }

    const payload = buildAdjustmentPayload(audit, currentUser?.name || 'Trưởng kho');
    const newAdj = ownerStore.createAdjustment(payload);

    const updatedAudit: StocktakeAudit = {
      ...audit,
      adjustmentCreated: true,
      adjustmentCode: newAdj.code,
      status: 'adjustment_created',
    };

    setAudit(updatedAudit);
    ownerStore.saveStocktake(updatedAudit);
    setAdjustModalOpen(false);

    message.success(`Đã tạo thành công phiếu yêu cầu điều chỉnh ${newAdj.code} từ đợt kiểm kê!`);
    navigate(`/adjustments/${newAdj.id}`);
  }, [audit, currentUser?.name, navigate]);

  return {
    id,
    audit,
    loading,
    isOwner,
    isWarehouse,
    warehouseMismatch,
    metrics,
    filterTab,
    setFilterTab,
    activeRound,
    setActiveRound,
    searchQuery,
    setSearchQuery,
    scannedBarcode,
    setScannedBarcode,
    highlightedRowId,
    revealedBlindCount,
    setRevealedBlindCount,
    lockModalOpen,
    setLockModalOpen,
    adjustModalOpen,
    setAdjustModalOpen,
    filteredItems,
    handleBarcodeJump,
    handleConfirmLockBook,
    handleUpdateItemCount,
    handleSaveProgress,
    handleCompleteCount,
    handleConfirmCreateAdjustment,
  };
}
