import { mockStore } from '@shared/lib';
import type { StocktakeAudit } from './types';

export const stocktakesStore = {
  getStocktakes(): StocktakeAudit[] {
    return mockStore.getStocktakes();
  },
  getStocktakeById(id: string): StocktakeAudit | undefined {
    return mockStore.getStocktakeById(id);
  },
  saveStocktake(audit: StocktakeAudit): void {
    mockStore.saveStocktake(audit);
  },
};
