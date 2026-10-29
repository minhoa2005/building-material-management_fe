export interface TransferItem {
  id: string;
  productSku: string;
  productName: string;
  lotNumber: string;
  colorTone?: string;
  calibre?: string;
  sqmPerBox?: number;
  exportBoxes: number;
  importBoxes: number;
  diffBoxes: number;
  totalSqm?: number;
  unitPrice: number;
  diffValue: number;
  palletNo?: string;
  reason?: string;
  sourceLocation?: string;
  destLocation?: string;
  note?: string;
}

export interface TransferEvidence {
  id: string;
  title: string;
  description: string;
  tag: string;
  imageUrl?: string;
}

export interface TransferDiscrepancy {
  productSku: string;
  productName: string;
  lotNumber: string;
  colorTone?: string;
  calibre?: string;
  exportQty: number;
  importQty: number;
  diffQty: number; // số hộp chênh lệch
  diffValue: number;
  reason: string;
  proposal: string;
  resolvedType?: 'source_loss' | 'dest_excess' | 'transit_damage' | 'tone_calibre_mismatch' | 'recount';
  notes?: string;
  faultParty?: 'transporter' | 'source_warehouse' | 'dest_warehouse';
}

export type TransferStatus =
  | 'draft'
  | 'shipped'
  | 'in_transit'
  | 'received'
  | 'discrepancy_pending'
  | 'completed'
  | 'rejected';

export interface StockTransfer {
  id: string;
  code: string;
  fromWarehouse: string;
  toWarehouse: string;
  transferDate: string;
  senderName?: string;
  receiverName?: string;
  exportDate?: string;
  receiveDate?: string;
  driverName?: string;
  driverPhone?: string;
  vehiclePlate?: string;
  vehicleType?: string;
  distanceKm?: number;
  departureTime?: string;
  arrivalTime?: string;
  totalBoxes?: number;
  totalSqm?: number;
  totalValue?: number;
  status: TransferStatus;
  discrepancy?: TransferDiscrepancy;
  items?: TransferItem[];
  evidencePhotos?: TransferEvidence[];
  discrepancyHistoryCount90d: number;
  cumulativeDiscrepancyValue: number;
  rejectionReason?: string;
  approvalNotes?: string;
  createdAdjustmentCode?: string;
}
