/** Revision 3.3 transport contracts for future HTTP integration.
 * Legacy ownerTypes/ownerStore fixtures use a separate local demo format.
 * Decimal strings are validated and computed by the backend.
 */
export type DecimalString = string;
export type ReplenishmentSaveAction = 'SAVE_DRAFT' | 'SUBMIT';

export type ReplenishmentSource =
  | ({
      triggerType: 'SALES_SHORTAGE';
      sourceSalesOrderLineId: string;
      sourceSalesOrderVersion: number;
    } & (
      | { sourceIssueRequestLineId?: never; sourceIssueRequestVersion?: never }
      | { sourceIssueRequestLineId: string; sourceIssueRequestVersion: number }
    ))
  | {
      triggerType: 'STOCKTAKE_LOW_STOCK';
      sourceStocktakeId: string;
      sourceStocktakeVersion: number;
      policyId: string;
      policyVersion: number;
    }
  | { triggerType: 'MANUAL_OTHER' };

export interface ReplenishmentEvaluation {
  lineNo: number;
  productId: string;
  source: ReplenishmentSource;
  availableQtyBase: DecimalString;
  minimumQtyBase?: DecimalString | null;
  targetQtyBase?: DecimalString | null;
  pendingRequestQtyBase: DecimalString;
  relatedRequests: Array<{ id: string; documentNo: string; workflowStatus: string; qtyBase: string }>;
  incomingQtyBase: DecimalString;
  incomingPurchaseOrders: Array<{ id: string; documentNo: string; workflowStatus: string; expectedOn: string | null; outstandingQtyBase: string }>;
  otherWarehouseAvailableQtyBase: DecimalString;
  restrictedOtherWarehouseQtyBase: DecimalString;
  otherWarehouseOptions: Array<{ warehouseId: string; qtyBase: string }>;
  warnings: Array<'OPEN_REQUEST' | 'INCOMING_PO' | 'STOCK_SUFFICIENT'>;
  warningRequired: boolean;
  evaluatedAt: string;
}

export type CreateReplenishmentLineInput = {
  productId: string;
  conversionId?: string;
  enteredQty: DecimalString;
  reasonNote?: string;
  independentNeedConfirmed?: boolean;
  independentNeedReason?: string;
  source?: ReplenishmentSource;
};

export interface CreateReplenishmentInput {
  action: ReplenishmentSaveAction;
  creationKey: string;
  warehouseId: string;
  neededOn: string;
  /** Maximum 200 characters; source references remain separate fields. */
  triggerReason: string;
  lines: CreateReplenishmentLineInput[];
}

/** An already saved draft keeps its identity; submitting it is not a new create. */
export interface UpdateReplenishmentInput extends Omit<CreateReplenishmentInput, 'creationKey' | 'lines'> {
  documentVersion: number;
  operationKey: string;
  lines: Array<CreateReplenishmentLineInput & { lineId?: string }>;
}

// createdBy, qtyBase/conversion snapshots and coverage snapshots are server facts.
// Opening/cancelling a prefilled form never persists a draft or pending coverage.
// Extra products need their own source or MANUAL_OTHER reason on the same form.

export type PostSaveReplenishmentAssessment = {
  salesOrderId: string;
  salesOrderVersion: number;
} & (
  | { status: 'PENDING' | 'FAILED'; message: string }
  | {
      status: 'READY';
      evaluatedAt: string;
      lines: Array<ReplenishmentEvaluation & {
        supplyStatus: 'NONE' | 'PARTIAL' | 'COVERED' | 'OPTIONS_AVAILABLE';
      }>;
      existingRequestIds: string[];
    }
);

export interface ReplenishmentReviewRequired {
  requiresReview: true;
  latestEvaluations: ReplenishmentEvaluation[];
  invalidLines: Array<{ lineNo: number; message: string }>;
}

// READY/NONE or PARTIAL with positive uncovered quantity may offer Create request.
// PENDING/FAILED never means zero supply. OPTIONS_AVAILABLE first shows options.
// Review-required responses retain the user's entered form until reconfirmation.
