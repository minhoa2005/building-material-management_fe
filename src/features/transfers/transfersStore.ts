import { mockStore } from '@shared/lib';

export const transfersStore = {
  getTransfers: () => mockStore.getTransfers(),
  getTransferById: (id: string) => mockStore.getTransferById(id),
  saveTransfer: (...args: Parameters<typeof mockStore.saveTransfer>) =>
    mockStore.saveTransfer(...args),
  approveTransferDiscrepancy: (...args: Parameters<typeof mockStore.approveTransferDiscrepancy>) =>
    mockStore.approveTransferDiscrepancy(...args),
  confirmTransferExport: (...args: Parameters<typeof mockStore.confirmTransferExport>) =>
    mockStore.confirmTransferExport(...args),
  receiveTransfer: (...args: Parameters<typeof mockStore.receiveTransfer>) =>
    mockStore.receiveTransfer(...args),
  batchApproveTransferDiscrepancies: (...args: Parameters<typeof mockStore.batchApproveTransferDiscrepancies>) =>
    mockStore.batchApproveTransferDiscrepancies(...args),
  rejectTransferDiscrepancy: (...args: Parameters<typeof mockStore.rejectTransferDiscrepancy>) =>
    mockStore.rejectTransferDiscrepancy(...args),
  resetTransfers: () => mockStore.resetTransfers(),
};
