import type { StockAdjustment } from '@features/adjustments/types';

export type AccountingAccount = NonNullable<StockAdjustment['accountingAccount']>;

export interface EvidencePhoto {
  id: string;
  title: string;
  description: string;
  tag: string;
  imageUrl?: string;
}

export interface AdjustmentsStats {
  pendingCount: number;
  pendingLossValue: number;
  pendingNetSqm: number;
  appliedCount: number;
  rejectedCount: number;
  lossCount: number;
  stocktakeSourceCount: number;
  transferSourceCount: number;
  forkliftLoss: number;
  moistureLoss: number;
  transitLoss: number;
  countLoss: number;
  toleranceLoss: number;
  totalDamageValue: number;
}

export const formatVND = (num: number): string => {
  return new Intl.NumberFormat('vi-VN').format(Math.round(num)) + ' đ';
};


