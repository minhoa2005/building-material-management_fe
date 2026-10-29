import { mockStore } from '@shared/lib';

export const adjustmentsStore = {
  getAdjustments: () => mockStore.getAdjustments(),
  getAdjustmentById: (id: string) => mockStore.getAdjustmentById(id),
  createAdjustment: (...args: Parameters<typeof mockStore.createAdjustment>) =>
    mockStore.createAdjustment(...args),
  approveAdjustment: (...args: Parameters<typeof mockStore.approveAdjustment>) =>
    mockStore.approveAdjustment(...args),
  rejectAdjustment: (...args: Parameters<typeof mockStore.rejectAdjustment>) =>
    mockStore.rejectAdjustment(...args),
  batchApproveAdjustments: (...args: Parameters<typeof mockStore.batchApproveAdjustments>) =>
    mockStore.batchApproveAdjustments(...args),
  resetAdjustments: () => mockStore.resetAdjustments(),
};
