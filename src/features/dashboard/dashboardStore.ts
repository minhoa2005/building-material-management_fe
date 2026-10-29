import { mockStore } from '@shared/lib';
import type { SalesPolicy } from './types';

export const dashboardStore = {
  getSalesPolicy(): SalesPolicy {
    return mockStore.getSalesPolicy();
  },
  saveSalesPolicy(policy: SalesPolicy): void {
    mockStore.saveSalesPolicy(policy);
  },
  getDashboardMetrics() {
    return mockStore.getDashboardMetrics();
  },
};
