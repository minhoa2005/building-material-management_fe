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

export interface InspectionCommandLinePayload {
  id?: string;
  poLineId: string;
  lotId: string;
  enteredQty: string;
  enteredUnit?: string;
  handlingNote?: string;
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

export type InspectionRowErrors = Record<
  string,
  {
    poLineId?: string;
    handlingNote?: string;
    lotId?: string;
    enteredUnit?: string;
  }
>;
