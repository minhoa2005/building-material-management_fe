export type StocktakeStatus =
  | 'draft'
  | 'locked_book'
  | 'in_progress'
  | 'counted'
  | 'adjustment_created'
  | 'completed';

export interface StocktakeItem {
  id: string;
  productSku: string;
  productName: string;
  lotNumber: string;
  colorTone?: string;
  calibre?: string;
  locationCode?: string;
  sqmPerBox?: number;
  piecesPerBox?: number;
  bookBoxes: number;
  count1Boxes?: number;
  count1Pieces?: number;
  count2Boxes?: number;
  count2Pieces?: number;
  finalActualBoxes: number;
  finalActualPieces?: number;
  diffBoxes: number;
  diffSqm: number;
  costPrice: number;
  diffValue: number;
  status: 'matched' | 'over' | 'short';
  defectReason?: string;
  countedBy?: string;
  countedAt?: string;
}

export interface StocktakeAudit {
  id: string;
  code: string;
  title: string;
  warehouseName: string;
  type: 'all' | 'zone' | 'category' | 'product' | 'cycle';
  scope: string;
  cutOffTime: string;
  countStartDate: string;
  managerName: string;
  participants: string[];
  blindCount: boolean;
  countTimes: number;
  lockTransactions: boolean;
  totalLines: number;
  totalProducts: number;
  estValue: number;
  accuracyRatePercent?: number;
  discrepancyLinesCount?: number;
  totalDiffValue?: number;
  status: StocktakeStatus;
  bookLockedAt?: string;
  bookLockedBy?: string;
  adjustmentCreated?: boolean;
  adjustmentCode?: string;
  items?: StocktakeItem[];
}
