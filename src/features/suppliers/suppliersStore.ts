import { mockStore } from '@shared/lib';
import type { SupplierPartner } from './types';

export const suppliersStore = {
  getSuppliers(): SupplierPartner[] {
    return mockStore.getSuppliers();
  },
  getSupplierById(id: string): SupplierPartner | undefined {
    return mockStore.getSupplierById(id);
  },
  createSupplier(data: Parameters<typeof mockStore.createSupplier>[0]): SupplierPartner {
    return mockStore.createSupplier(data);
  },
  updateSupplier(id: string, updates: Partial<SupplierPartner>): SupplierPartner {
    return mockStore.updateSupplier(id, updates);
  },
  toggleSupplierStatus(id: string, reason?: string): void {
    mockStore.toggleSupplierStatus(id, reason);
  },
};
