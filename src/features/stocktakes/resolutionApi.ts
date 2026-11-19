import { baseApi } from '@shared/lib';

// Read-only contract of building-material-management/src/modules/stocktake-closure/stocktake-resolution.service.js.
// Quantities are decimal strings and must stay strings (use ./decimal for arithmetic).
type Envelope<T> = { data: T };

export type ResolutionStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'EXECUTED' | 'CLOSED' | 'CANCELLED';

export type CodeName = { id: string; code: string; name: string };
export type UserLabel = { id: string; username?: string; fullName?: string };

/** Query of `GET /stocktakes/resolution-plans`; every filter is optional and combined by the server. */
export type ResolutionListParams = {
  page: number;
  q?: string;
  warehouseId?: string;
  stocktakeId?: string;
  lotId?: string;
  locationId?: string;
  status?: string;
  limit?: number;
};

export type ResolutionSummary = {
  id: string;
  documentNo: string;
  planVersion: number;
  workflowStatus: string;
  reason?: string;
  proposedBy?: string | null;
  proposedAt?: string | null;
  scopeVersion?: number;
  lineCount: number;
  stocktakeId: string;
  stocktakeNo: string;
  stocktakeStatus: string;
  warehouseId: string;
};

export type ResolutionList = {
  items: ResolutionSummary[];
  total: number;
  page: number;
  limit: number;
  lookups: { warehouses: CodeName[]; users: UserLabel[] };
};

/** Exact decimals from the frozen snapshot and the selected count. */
export type ResolutionVariance = {
  locationId: string;
  qualityStatus: string;
  baseUnit?: string | null;
  bookQtyBase: string;
  countedQtyBase: string;
  differenceBase: string;
};

export type ResolutionLine = {
  id: string;
  lineNo?: number | null;
  productId?: string | null;
  lotId: string | null;
  productNameSnapshot: string;
  baseUnitSnapshot?: string | null;
  qtyBase: string;
  executedQtyBase: string;
  details: {
    actionKind: 'DELTA' | 'RECLASS' | 'RELOCATE';
    deltaQty: string | null;
    countId: string | null;
    fromBalanceId: string | null;
    toBalanceId: string | null;
    holdId: string | null;
    reasonCode: string | null;
    reasonNote: string | null;
  };
  snapshotId: string | null;
  fromSnapshotId: string | null;
  toSnapshotId: string | null;
  variance: ResolutionVariance | null;
};

export type ResolutionDecision = {
  decisionId?: string | null;
  revision?: number | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  decision: string;
  reason?: string | null;
};

export type EvidenceRef =
  | { id: string; available: true; status?: string; originalName?: string; mediaType?: string }
  | { id: string; available: false };

export type ResolutionExecution = {
  itemId: string;
  performedBy?: string | null;
  performedAt?: string | null;
  quantityBase: string;
  transactionId?: string | null;
  note?: string | null;
  evidence: EvidenceRef[];
};

export type ResolutionPlanDetail = {
  id: string;
  documentNo: string;
  workflowStatus: string;
  version: number;
  planVersion: number;
  scopeVersion: number;
  previousPlanId: string | null;
  reason: string | null;
  note: string | null;
  createdBy?: string | null;
  proposedBy?: string | null;
  proposedAt?: string | null;
  approvalId: string | null;
  closureBatchId: string | null;
  closedBy: string | null;
  closedAt: string | null;
  items: ResolutionLine[];
  selectedCounts: { snapshotId: string | null; countId: string | null }[];
  reviewDecisions: ResolutionDecision[];
  executionRecords: ResolutionExecution[];
};

export type ResolutionSnapshot = {
  id: string;
  locationId: string | null;
  batchId: string | null;
  sourceBalanceId: string | null;
  ownerType: string | null;
  ownerId: string | null;
  qualityStatus: string | null;
  bookQtyBase: string | null;
  baseUnitSnapshot: string | null;
  origin: string | null;
};

export type ResolutionCount = {
  id: string;
  snapshotId: string | null;
  locationId: string | null;
  targetType: string | null;
  attemptNo: number | null;
  countedQtyBase: string | null;
  baseUnitSnapshot: string | null;
  countedBy: string | null;
  countedAt: string | null;
};

export type ResolutionVersion = { id: string; documentNo: string; planVersion: number; workflowStatus: string };

export type ResolutionLookups = {
  warehouses: CodeName[];
  locations: (CodeName & { warehouseId: string })[];
  batches: { id: string; productId: string; manufacturerLot: string }[];
  products: { id: string; sku: string; name: string }[];
  users: UserLabel[];
};

export type ResolutionDetail = {
  plan: ResolutionPlanDetail;
  stocktake: {
    id: string;
    documentNo: string;
    workflowStatus: string;
    version: number;
    header: {
      warehouseId: string | null;
      scopeVersion: number | null;
      scopeLocationIds: string[] | null;
      plannedAt: string | null;
      cutoffAt: string | null;
      activatedAt: string | null;
      completedAt: string | null;
    };
  };
  versions: ResolutionVersion[];
  snapshots: ResolutionSnapshot[];
  counts: ResolutionCount[];
  lookups: ResolutionLookups;
};

const data = <T,>(r: Envelope<T>) => r.data;

export const resolutionApi = baseApi.injectEndpoints({
  endpoints: b => ({
    resolutionPlanList: b.query<ResolutionList, ResolutionListParams>({
      query: params => ({ url: '/stocktakes/resolution-plans', params: { limit: 20, ...params } }),
      transformResponse: data,
      providesTags: ['Orders'],
    }),
    resolutionPlanDetail: b.query<ResolutionDetail, string>({
      query: planId => `/stocktakes/resolution-plans/${planId}`,
      transformResponse: data,
      providesTags: ['Orders'],
    }),
  }),
});

export const { useResolutionPlanListQuery, useResolutionPlanDetailQuery } = resolutionApi;
