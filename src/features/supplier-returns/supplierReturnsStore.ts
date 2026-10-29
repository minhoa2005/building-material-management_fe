import { mockStore } from '@shared/lib';

export const supplierReturnsStore = {
  getSupplierReturns: () => mockStore.getSupplierReturns(),
  getSupplierReturnById: (id: string) => mockStore.getSupplierReturnById(id),
  createSupplierReturn: (...args: Parameters<typeof mockStore.createSupplierReturn>) =>
    mockStore.createSupplierReturn(...args),
  submitSupplierReturn: (...args: Parameters<typeof mockStore.submitSupplierReturn>) =>
    mockStore.submitSupplierReturn(...args),
  approveSupplierReturn: (...args: Parameters<typeof mockStore.approveSupplierReturn>) =>
    mockStore.approveSupplierReturn(...args),
  batchApproveSupplierReturns: (...args: Parameters<typeof mockStore.batchApproveSupplierReturns>) =>
    mockStore.batchApproveSupplierReturns(...args),
  rejectSupplierReturn: (...args: Parameters<typeof mockStore.rejectSupplierReturn>) =>
    mockStore.rejectSupplierReturn(...args),
  shipSupplierReturn: (...args: Parameters<typeof mockStore.shipSupplierReturn>) =>
    mockStore.shipSupplierReturn(...args),
  resetSupplierReturns: () => mockStore.resetSupplierReturns(),
};
