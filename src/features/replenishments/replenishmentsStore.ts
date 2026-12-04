import { mockStore } from '@shared/lib';
import type { ReplenishmentOrder } from '@shared/types/replenishments/replenishment-legacy.types';

export const replenishmentsStore = {
  getReplenishments(): ReplenishmentOrder[] {
    return mockStore.getReplenishments();
  },
  saveReplenishments(list: ReplenishmentOrder[]): void {
    mockStore.saveReplenishments(list);
  },
  getReplenishmentById(id: string): ReplenishmentOrder | undefined {
    return mockStore.getReplenishmentById(id);
  },
  saveReplenishmentDraft(request: ReplenishmentOrder): ReplenishmentOrder {
    return mockStore.saveReplenishmentDraft(request);
  },
  submitReplenishment(id: string): ReplenishmentOrder {
    return mockStore.submitReplenishment(id);
  },
  approveReplenishment(
    id: string,
    notes?: string,
    approvedQuantities?: Record<string, number>,
  ): void {
    mockStore.approveReplenishment(id, notes, approvedQuantities);
  },
  rejectReplenishment(id: string, reason: string): void {
    mockStore.rejectReplenishment(id, reason);
  },
};
