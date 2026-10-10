import { useCallback, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { message } from '@shared/ui';
import { getCurrentUser } from '@shared/hooks';
import { ownerStore } from '@features/owner/ownerStore';
import { issueRequestStore } from '@features/owner/issueRequestStore';
import type { IssueRequest, IssueRequestLineItem } from '@features/owner/issueRequestTypes';
import type { TileLot } from '@features/owner/ownerTypes';
import { isWarehouseMatch } from '../../step/hooks/useIssueRequestCreate';

export interface LineStockCheck {
  totalAvailSqm: number;
  isShort: boolean;
  shortDiff: number;
}

export const useIssueRequestDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const currentUser = getCurrentUser();

  // Reload trigger
  const [reloadKey, setReloadKey] = useState(0);
  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);

  // Modals state
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'lines' | 'history'>('lines');

  // Load request
  const request: IssueRequest | undefined = useMemo(() => {
    if (!id) return undefined;
    return issueRequestStore.getIssueRequestById(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, reloadKey]);

  // Master lots from store
  const allLots = useMemo(() => ownerStore.getLots(), []);

  // Compute live available stock for each line in the request warehouse
  const getLineAvailableStock = useCallback(
    (line: IssueRequestLineItem): LineStockCheck => {
      if (!request) {
        return { totalAvailSqm: 0, isShort: false, shortDiff: 0 };
      }

      // Warehouse lots matching warehouse name and product
      const prodLots = allLots.filter(
        (l: TileLot) =>
          l.productId === line.productId &&
          isWarehouseMatch(l.warehouseName, request.warehouseName) &&
          l.qualityStatus !== 'quarantine',
      );

      const totalAvailBoxes = prodLots.reduce((sum, l) => {
        const avail = Math.max(0, l.remainingBoxes - (l.reservedBoxes ?? 0));
        return sum + avail;
      }, 0);

      // Default sqm per box
      const sampleLot = prodLots[0];
      const sqmPerBox = sampleLot?.sqmPerBox ?? 1.44;
      const totalAvailSqm = Math.round(totalAvailBoxes * sqmPerBox * 100) / 100;

      const isShort = totalAvailSqm < line.actualSqm;
      const shortDiff = isShort ? Math.round((line.actualSqm - totalAvailSqm) * 100) / 100 : 0;

      return {
        totalAvailSqm,
        isShort,
        shortDiff,
      };
    },
    [request, allLots],
  );

  // Send request (Draft -> Pending)
  const handleSendRequest = useCallback(() => {
    if (!request) return;
    if (request.status !== 'draft') {
      message.warning('Chỉ yêu cầu ở trạng thái Nháp mới có thể gửi đi!');
      return;
    }

    const updated = issueRequestStore.sendIssueRequest(request.id);
    if (updated) {
      message.success(`Đã gửi yêu cầu xuất kho thành công (Mã: ${updated.code})!`);
      refresh();
    }
  }, [request, refresh]);

  // Cancel request with reason (Draft or Pending -> Cancelled)
  const handleConfirmCancel = useCallback(
    (reason: string) => {
      if (!request) return;
      if (!reason.trim()) {
        message.error('Vui lòng nhập lý do huỷ yêu cầu!');
        return;
      }

      const updated = issueRequestStore.cancelIssueRequest(request.id, reason.trim());
      if (updated) {
        message.success(`Đã huỷ yêu cầu xuất kho ${updated.code} thành công!`);
        setCancelModalOpen(false);
        refresh();
      }
    },
    [request, refresh],
  );

  // Replicate similar request (copies lines without lots)
  const handleReplicate = useCallback(() => {
    if (!request) return;
    navigate('/issue-requests/create', {
      state: {
        replicateFrom: {
          ...request,
          // Strip lots for standard replicate
          items: request.items.map((it) => ({
            ...it,
            assignedLotId: undefined,
            assignedLotNumber: undefined,
            assignedLotTone: undefined,
          })),
        },
      },
    });
  }, [navigate, request]);

  // Buy additional same lot (for dispatched or delivered requests)
  const handleBuyAdditional = useCallback(() => {
    if (!request) return;
    // Keep issued/assigned lots so customer gets exact same tone
    const firstLine = request.items[0];
    const lotIdToKeep =
      firstLine?.allocatedLots?.[0]?.lotId || firstLine?.assignedLotId;

    navigate('/issue-requests/create', {
      state: {
        replicateFrom: request,
        additionalFrom: {
          productId: firstLine?.productId,
          lotId: lotIdToKeep,
          customerName: request.customerName,
          customerPhone: request.customerPhone,
          deliveryAddress: request.deliveryAddress,
        },
      },
    });
  }, [navigate, request]);

  // Create return note (redirects to /returns/create with prefill)
  const handleCreateReturn = useCallback(() => {
    if (!request) return;
    navigate('/returns/create', {
      state: {
        sourceIssueRequest: request,
      },
    });
  }, [navigate, request]);

  // Navigate to warehouse picking screen
  const handleNavigatePicking = useCallback(() => {
    if (!request) return;
    navigate(`/issue-requests/${request.id}/picking`);
  }, [navigate, request]);

  return {
    request,
    currentUser,
    activeTab,
    setActiveTab,
    cancelModalOpen,
    setCancelModalOpen,
    printModalOpen,
    setPrintModalOpen,
    getLineAvailableStock,
    handleSendRequest,
    handleConfirmCancel,
    handleReplicate,
    handleBuyAdditional,
    handleCreateReturn,
    handleNavigatePicking,
  };
};
