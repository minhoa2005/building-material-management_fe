import { mockStore } from '@shared/lib';
import type { TileLot } from './types';

export const lotsStore = {
  getLots(): TileLot[] {
    return mockStore.getLots();
  },
  getLotById(id: string): TileLot | undefined {
    return mockStore.getLotById(id);
  },
  saveLot(lot: TileLot): void {
    mockStore.saveLot(lot);
  },
};
