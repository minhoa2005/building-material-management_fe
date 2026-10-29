export interface TileLot {
  id: string;
  lotNumber: string;
  productId: string;
  productSku: string;
  productName: string;
  colorTone: string;
  calibre: string;
  manufactureDate: string;
  firstImportDate: string;
  initialImportBoxes: number;
  remainingBoxes: number;
  remainingSqm: number;
  isOddLot: boolean;
  qualityStatus: 'normal' | 'monitoring' | 'quarantine';
  supplierName: string;
  importDocNumber: string;
  warehouseName: string;
  locationName: string;
  notes?: string;
  quarantineReason?: string;
  toneChangeReason?: string;
  reservedBoxes?: number;
  factoryBatchCode?: string;
  shadeVariation?: 'V1' | 'V2' | 'V3' | 'V4';
  hexColor?: string;
  nominalSize?: string;
  actualSizeMm?: string;
  dimensionToleranceMm?: number;
  grade?: 'A1' | 'A2' | 'B';
  surface?: string;
  material?: string;
  sqmPerBox?: number;
  weightKgPerBox?: number;
  palletsCount?: number;
  boxesPerPallet?: number;
  agingDays?: number;
  fifoPriority?: number;
  inspectorName?: string;
  inspectionDate?: string;
  salesDiscountSuggested?: number;
  historyLogs?: {
    id: string;
    timestamp: string;
    type: 'import' | 'export' | 'quarantine' | 'transfer' | 'adjust';
    docCode: string;
    description: string;
    boxChange: number;
    actor: string;
  }[];
}

export interface LotTraceRecord {
  id: string;
  timestamp: string;
  type: 'import' | 'export' | 'transfer' | 'adjust' | 'quarantine' | 'return';
  docCode: string;
  docTitle: string;
  fromLocation?: string;
  toLocation?: string;
  boxesDelta: number;
  sqmDelta: number;
  remainingBoxesAfter: number;
  operator: string;
  notes?: string;
}
