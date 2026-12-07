import type { LotSpecInfo, ProductSpecInfo } from '@shared/components';
import type { ReceivingContext, ReceivingDocument } from '@shared/types/receiving/receiving.types';

export interface InspectionLineItem {
  id?: string;
  _id?: string;
  poLineId: string;
  lotId: string;
  enteredQty: string;
  enteredUnit?: string;
  qtyBase?: string;
  qualityCode: 'GOOD' | 'DAMAGED' | 'PENDING' | 'BLOCKED';
  ownershipDecision: 'ACCEPT' | 'CUSTODY' | 'REJECT';
  packagingCondition: 'SEALED' | 'OPENED' | 'TORN' | 'UNKNOWN' | 'LOOSE';
  destinationLocationId?: string;
  handlingNote?: string;
  productSkuSnapshot?: string;
  productNameSnapshot?: string;
  productSpec?: ProductSpecInfo | null;
  lotSpec?: LotSpecInfo | null;
  packagingSnapshot?: { packageUnit?: string; baseUnitsPerPackage?: string } | null;
  baseUnitSnapshot?: string;
  enteredUomCodeSnapshot?: string;
  lotLabelSnapshot?: string;
}

export type InspectionDocument = ReceivingDocument;

export interface InspectionListParams {
  page?: number;
  limit?: number;
  status?: string;
  purchaseOrderId?: string;
  warehouseId?: string;
  q?: string;
}

export type InspectionContextResponse = ReceivingContext;

export interface CorrectionBlocker {
  documentType: string;
  documentId: string;
  documentNo: string;
  workflowStatus: string;
  action: string | null;
  message: string;
}

export interface CorrectionPreflight {
  eligible: boolean;
  blockers: CorrectionBlocker[];
  inspectionVersion: number;
  reason?: string;
}

export interface InspectionCommandLinePayload {
  id?: string;
  poLineId: string;
  lotId: string;
  enteredQty: string;
  enteredUnit?: string;
  qualityCode: 'GOOD' | 'DAMAGED' | 'PENDING' | 'BLOCKED';
  ownershipDecision: 'ACCEPT' | 'CUSTODY' | 'REJECT';
  packagingCondition: 'SEALED' | 'OPENED' | 'TORN' | 'UNKNOWN' | 'LOOSE';
  handlingNote?: string;
  receivingLocationId?: string;
}

export type InspectionDraftLine = InspectionLineItem & {
  quantityTouched?: boolean;
  savedConversion?: {
    poLineId?: string;
    lotId: string;
    enteredUnit?: string;
    baseUnit?: string;
    baseUnitsPerUnit: string;
    piecesPerCarton?: string;
    packageUnit?: string;
  };
  uiKey?: string;
};

export interface CorrectionFormSnapshot {
  expectedPoVersion: number;
  arrivedAt: string;
  deliveryReference?: string;
  deliveredBy?: string;
  lines: Array<Omit<InspectionCommandLinePayload, 'id'>>;
}

export type InspectionRowErrors = Record<
  string,
  {
    poLineId?: string;
    handlingNote?: string;
    lotId?: string;
    enteredUnit?: string;
    destinationLocationId?: string;
    ownershipDecision?: string;
  }
>;
