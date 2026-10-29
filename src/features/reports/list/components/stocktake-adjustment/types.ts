import type { StocktakeItem } from '@features/stocktakes/types';

export interface StocktakeAdjustmentFilterParams {
  dateFrom: string;
  dateTo: string;
  warehouseId: string;
  stocktakeId: string;
  reason: string;
}

export interface StocktakeReportRow {
  id: string;
  code: string;
  title: string;
  warehouseName: string;
  date: string;
  totalLines: number;
  discrepancyLinesCount: number;
  accuracyRatePercent: number;
  increaseBoxes: number;
  increaseSqm: number;
  decreaseBoxes: number;
  decreaseSqm: number;
  totalDiffValue: number;
  primaryReason: string;
  adjustmentCode?: string;
  items: StocktakeItem[];
}

export interface StocktakeAdjustmentMetrics {
  totalStocktakes: number;
  avgAccuracyPercent: number;
  totalLinesCount: number;
  totalDiscrepancyLinesCount: number;
  totalIncreaseBoxes: number;
  totalDecreaseBoxes: number;
  totalNetDiffValue: number;
}

