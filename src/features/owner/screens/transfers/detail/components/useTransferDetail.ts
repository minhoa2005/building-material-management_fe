import { useState, useCallback, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { useCurrentRole, getCurrentUser } from '@shared/hooks';
import { ownerStore } from '@features/owner/ownerStore';
import type { StockTransfer } from '@features/owner/ownerTypes';
import type {
  ResolutionChoice,
  ReceiveLineInput,
  DiscrepancyInput,
  TransferDetailPermissions,
  TransferStats,
} from './types';

export function useTransferDetail() {
  const { id } = useParams<{ id: string }>();
  const currentRole = useCurrentRole();
  const currentUser = getCurrentUser();

  const [transfer, setTransfer] = useState<StockTransfer | undefined>(() =>
    id ? ownerStore.getTransferById(id) : undefined,
  );

  // Modals state
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [receiveModalOpen, setReceiveModalOpen] = useState(false);
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [evidenceModalOpen, setEvidenceModalOpen] = useState(false);
  const [selectedEvidenceIndex, setSelectedEvidenceIndex] = useState(0);

  // Approval state
  const [resolutionChoice, setResolutionChoice] =
    useState<ResolutionChoice>('transit_damage');
  const [approvalNotes, setApprovalNotes] = useState('');
  const [rejectReason, setRejectReason] = useState('');

  // Warehouse scoping
  const isOwner = currentRole === 'owner';
  const isWarehouse = currentRole === 'warehouse';

  const assignedWarehouseName = useMemo(() => {
    if (!isWarehouse) return '';
    const wh = ownerStore
      .getWarehouses()
      .find((w) => w.id === currentUser?.warehouseId);
    return wh?.name || 'Kho Hà Nội (Kho Tổng)';
  }, [isWarehouse, currentUser?.warehouseId]);

  const permissions: TransferDetailPermissions = useMemo(() => {
    if (!transfer) {
      return {
        isOwner,
        isWarehouse,
        isSourceWarehouse: false,
        isDestWarehouse: false,
        canExport: false,
        canReceive: false,
        canApprove: false,
        canReject: false,
        isAuthorized: false,
      };
    }

    if (isOwner) {
      return {
        isOwner: true,
        isWarehouse: false,
        isSourceWarehouse: true,
        isDestWarehouse: true,
        canExport: transfer.status === 'draft',
        canReceive:
          transfer.status === 'in_transit' ||
          transfer.status === 'shipped' ||
          transfer.status === 'rejected',
        canApprove: transfer.status === 'discrepancy_pending',
        canReject: transfer.status === 'discrepancy_pending',
        isAuthorized: true,
      };
    }

    if (isWarehouse) {
      const matchSource =
        transfer.fromWarehouse
          .toLowerCase()
          .includes(assignedWarehouseName.toLowerCase()) ||
        assignedWarehouseName
          .toLowerCase()
          .includes(transfer.fromWarehouse.toLowerCase());

      const matchDest =
        transfer.toWarehouse
          .toLowerCase()
          .includes(assignedWarehouseName.toLowerCase()) ||
        assignedWarehouseName
          .toLowerCase()
          .includes(transfer.toWarehouse.toLowerCase());

      const isAuthorized = matchSource || matchDest;

      return {
        isOwner: false,
        isWarehouse: true,
        isSourceWarehouse: matchSource,
        isDestWarehouse: matchDest,
        canExport: matchSource && transfer.status === 'draft',
        canReceive:
          matchDest &&
          (transfer.status === 'in_transit' ||
            transfer.status === 'shipped' ||
            transfer.status === 'rejected'),
        canApprove: false,
        canReject: false,
        isAuthorized,
      };
    }

    return {
      isOwner: false,
      isWarehouse: false,
      isSourceWarehouse: false,
      isDestWarehouse: false,
      canExport: false,
      canReceive: false,
      canApprove: false,
      canReject: false,
      isAuthorized: false,
    };
  }, [transfer, isOwner, isWarehouse, assignedWarehouseName]);

  // Aggregate stats
  const stats: TransferStats = useMemo(() => {
    if (!transfer || !transfer.items) {
      return {
        totalBoxes: transfer?.totalBoxes || 0,
        totalSqm: transfer?.totalSqm || 0,
        receivedBoxes: 0,
        receivedSqm: 0,
        diffBoxes: transfer?.discrepancy?.diffQty || 0,
        diffSqm: 0,
        diffValue: transfer?.discrepancy?.diffValue || 0,
      };
    }

    let totalBoxes = 0;
    let totalSqm = 0;
    let receivedBoxes = 0;
    let receivedSqm = 0;
    let diffBoxes = 0;
    let diffSqm = 0;
    let diffValue = 0;

    transfer.items.forEach((item) => {
      const sqm = item.sqmPerBox || 1.44;
      totalBoxes += item.exportBoxes;
      totalSqm += Number((item.exportBoxes * sqm).toFixed(2));
      receivedBoxes += item.importBoxes;
      receivedSqm += Number((item.importBoxes * sqm).toFixed(2));
      diffBoxes += item.diffBoxes;
      diffSqm += Number((item.diffBoxes * sqm).toFixed(2));
      diffValue += Math.abs(item.diffValue);
    });

    return {
      totalBoxes,
      totalSqm,
      receivedBoxes,
      receivedSqm,
      diffBoxes,
      diffSqm,
      diffValue,
    };
  }, [transfer]);

  // Actions
  const handleConfirmExport = useCallback(
    (senderName?: string) => {
      if (!transfer) return;
      ownerStore.confirmTransferExport(transfer.id, senderName);
      const updated = ownerStore.getTransferById(transfer.id);
      setTransfer(updated);
      setExportModalOpen(false);
    },
    [transfer],
  );

  const handleConfirmReceive = useCallback(
    (
      lines: ReceiveLineInput[],
      discrepancyInfo?: DiscrepancyInput,
      receiverName?: string,
    ) => {
      if (!transfer) return;
      ownerStore.receiveTransfer(
        transfer.id,
        lines,
        discrepancyInfo,
        receiverName,
      );
      const updated = ownerStore.getTransferById(transfer.id);
      setTransfer(updated);
      setReceiveModalOpen(false);
    },
    [transfer],
  );

  const handleConfirmApproval = useCallback(() => {
    if (!transfer) return;
    ownerStore.approveTransferDiscrepancy(
      transfer.id,
      resolutionChoice,
      approvalNotes.trim() || undefined,
    );
    const updated = ownerStore.getTransferById(transfer.id);
    setTransfer(updated);
    setApproveModalOpen(false);
  }, [transfer, resolutionChoice, approvalNotes]);

  const handleConfirmReject = useCallback(() => {
    if (!transfer || !rejectReason.trim()) return;
    ownerStore.rejectTransferDiscrepancy(transfer.id, rejectReason.trim());
    const updated = ownerStore.getTransferById(transfer.id);
    setTransfer(updated);
    setRejectModalOpen(false);
  }, [transfer, rejectReason]);

  const refreshTransfer = useCallback(() => {
    if (id) {
      setTransfer(ownerStore.getTransferById(id));
    }
  }, [id]);

  return {
    transfer,
    permissions,
    stats,
    assignedWarehouseName,
    exportModalOpen,
    setExportModalOpen,
    receiveModalOpen,
    setReceiveModalOpen,
    approveModalOpen,
    setApproveModalOpen,
    rejectModalOpen,
    setRejectModalOpen,
    evidenceModalOpen,
    setEvidenceModalOpen,
    selectedEvidenceIndex,
    setSelectedEvidenceIndex,
    resolutionChoice,
    setResolutionChoice,
    approvalNotes,
    setApprovalNotes,
    rejectReason,
    setRejectReason,
    handleConfirmExport,
    handleConfirmReceive,
    handleConfirmApproval,
    handleConfirmReject,
    refreshTransfer,
  };
}
