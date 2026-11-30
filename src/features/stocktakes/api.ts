import { baseApi } from '@shared/lib';

// Contracts mirror building-material-management/src/modules/stocktake-closure.
type Envelope<T> = { data: T };

export type OwnerType = 'STORE' | 'SUPPLIER' | 'CUSTOMER';

export type Snapshot = {
  id: string;
  locationId: string;
  batchId: string;
  ownerType: OwnerType;
  ownerId?: string | null;
  qualityStatus: string;
  /** Frozen book quantity; visible to every authorized reader from activation on (no blind count since 22/11/2026). */
  bookQtyBase?: string;
  baseUnitSnapshot?: string;
  uomCode?: string | null;
  uomName?: string | null;
  sourceBalanceId?: string | null;
  origin: 'BOOK' | 'DISCOVERED';
  cutoffAt?: string;
  capturedAt?: string;
};

export type Count = {
  id: string;
  snapshotId?: string | null;
  attemptNo: number;
  countedQtyBase: string;
  uomCode?: string | null;
  uomName?: string | null;
  targetType: 'STOCK' | 'EMPTY_LOCATION';
  locationId: string;
  recountReason?: string;
  conditionNote?: string;
  evidenceIds?: string[];
  correctsEmptyCountId?: string;
  correctionReason?: string;
  countedAt?: string;
};

export type SelectedCount = { snapshotId: string; countId: string };

export type LineStatus = 'NOT_COUNTED' | 'MATCHED' | 'DIFFERENCE' | 'RECOUNT_REQUESTED' | 'SETTLED';

export type ReasonCode = 'DAMAGED' | 'LOST' | 'MISPLACED' | 'FOUND' | 'RECORD_ERROR' | 'OTHER';

export type LineAttempt = {
  countId: string;
  attemptNo: number;
  countedQtyBase: string;
  uomCode?: string | null;
  uomName?: string | null;
  countedBy?: string | null;
  countedAt?: string | null;
  recountReason?: string | null;
};

export type LineSettlement = {
  outcome: 'POSTED' | 'MATCHED';
  deltaQtyBase: string;
  uomCode?: string | null;
  uomName?: string | null;
  reasonCode?: ReasonCode | null;
  reasonNote?: string | null;
  adjustmentId?: string | null;
  settledBy?: string | null;
  settledAt?: string | null;
};

/** Counter's reason for the newest attempt of a differing line (23 Nov 2026); the Owner only reads it. */
export type CountReason = { reasonCode: ReasonCode; reasonNote?: string | null; setBy?: string | null; setAt?: string | null };

/** One reconciliation line of `GET /stocktakes/:id` (`lines[]`), built by the server from snapshot, attempts and header. */
export type StocktakeLine = {
  snapshotId: string;
  origin: 'BOOK' | 'DISCOVERED';
  locationId: string;
  batchId: string;
  productId: string;
  sku?: string | null;
  productName?: string | null;
  manufacturerLot?: string | null;
  qualityStatus: string;
  ownerType: OwnerType;
  ownerId?: string | null;
  uomCode?: string | null;
  uomName?: string | null;
  bookQtyBase: string;
  countedQtyBase: string | null;
  differenceBase: string | null;
  latestCountId?: string | null;
  attemptCount: number;
  status: LineStatus;
  attempts: LineAttempt[];
  settlement: LineSettlement | null;
  /** Absent on servers before 23 Nov 2026 and on lines without a reason for their newest attempt. */
  countReason?: CountReason | null;
  recount: { afterAttemptNo: number; requestedBy?: string | null; requestedAt?: string | null; note?: string | null } | null;
};

export type SettledLineHeader = { snapshotId: string; outcome: 'POSTED' | 'MATCHED'; deltaQtyBase: string };
export type RecountLineHeader = { snapshotId: string; afterAttemptNo: number; requestedAt?: string; note?: string | null };

export type PlanItem = {
  _id: string;
  productNameSnapshot: string;
  qtyBase: string;
  details: {
    actionKind: 'DELTA' | 'RECLASS' | 'RELOCATE';
    countId?: string;
    deltaQty?: string;
    fromBalanceId?: string;
    toBalanceId?: string;
    reasonCode?: string;
    reasonNote?: string;
  };
};

export type ExecutionRecord = { itemId: string; quantityBase: string; performedBy?: string; evidenceIds?: string[] };

export type ReviewDecision = { decision: string; reason?: string; reviewedBy?: string; reviewedAt?: string; revision?: number };

export type Plan = {
  _id: string;
  documentNo: string;
  workflowStatus: string;
  version: number;
  createdBy?: string;
  header: { planVersion: number; scopeVersion: number; reason?: string };
  items: PlanItem[];
  selectedCounts: SelectedCount[];
  executionRecords: ExecutionRecord[];
  reviewDecisions: ReviewDecision[];
};

export type Stocktake = {
  id: string;
  _id: string;
  documentNo: string;
  workflowStatus: string;
  version: number;
  createdAt: string;
  note?: string;
  header: {
    warehouseId: string;
    plannedAt?: string;
    cutoffAt?: string | null;
    completedAt?: string | null;
    reason?: string;
    scopeVersion: number;
    scopeLocationIds: string[];
    /** Optional filters inside the scoped locations. */
    scope?: { productIds?: string[]; batchIds?: string[] };
    assignedCounterIds: string[];
    selectedCounts?: SelectedCount[];
    lastReconciledAt?: string | null;
    /** Set when the slip was generated from a stocktake plan. */
    planId?: string | null;
    planPeriodNo?: number | null;
    planPeriodDueAt?: string | null;
    settledLines?: SettledLineHeader[];
    recountLines?: RecountLineHeader[];
  };
  /** Owner cancellation (status CANCELLED). */
  cancelledAt?: string | null;
  cancelledBy?: string | null;
  cancelReason?: string;
  lookups?: Lookups;
  /** Read-only history of resolution plans created before 22/11/2026. */
  resolutionPlans: Plan[];
  lines: StocktakeLine[];
  snapshots: Snapshot[];
  counts: Count[];
  locks: { id: string; status: string; locationId: string }[];
};

export type StocktakeSummary = {
  id: string;
  documentNo: string;
  workflowStatus: string;
  createdAt: string;
  version?: number;
  header?: {
    warehouseId?: string;
    plannedAt?: string;
    cutoffAt?: string | null;
    reason?: string;
    scopeLocationIds?: string[];
    assignedCounterIds?: string[];
    lastReconciledAt?: string | null;
    planId?: string | null;
    planPeriodNo?: number | null;
  };
};

/** Query of `GET /stocktakes`; `from`/`to` are ISO instants bounding the activation cutoff. */
export type StocktakeListParams = {
  page: number;
  q?: string;
  warehouseId?: string;
  locationId?: string;
  status?: string;
  from?: string;
  to?: string;
  /** Slips generated from one stocktake plan. */
  planId?: string;
};

export type PlanningOptions = {
  warehouses: { id: string; code: string; name: string }[];
  locations: { id: string; warehouseId: string; code: string; name: string; areaCode?: string; locationType?: string }[];
  /** Locations frozen by another session; activation would be refused. */
  lockedLocationIds?: string[];
  /** Active products for the optional product filter of the scope. */
  products?: { id: string; sku: string; name: string }[];
  /** Product ids that already have stock rows at each location; lets the product filter follow the chosen scope. */
  stockedProductIdsByLocation?: Record<string, string[]>;
  counters: { id: string; fullName?: string; warehouseIds: string[] }[];
};

export type Lookups = {
  warehouses?: { id: string; code: string; name: string }[];
  locations?: { id: string; warehouseId: string; code: string; name: string }[];
  products?: { id: string; sku: string; name: string; uomCode?: string | null; uomName?: string | null }[];
  batches?: { id: string; productId: string; manufacturerLot: string }[];
  units?: { code: string; name: string }[];
  /** Current conversion factors of the counted products (detail read only). */
  conversions?: { productId: string; productBatchId: string | null; unit: { code: string; name?: string }; basePerUnit: string }[];
};

/** Receipt of a command; `resultRefs[0]` names a created document (e.g. the slip generated from a plan). */
export type CommandReceipt = { id: string; version: number; workflowStatus?: string; replayed?: boolean; resultRefs?: { documentType: string; documentId: string }[] };

export type UploadedEvidence = { id: string; originalName: string; mediaType: string; sizeBytes: number };

/** Lot option of `GET /lots`; `uomCode/uomName` is the product base unit, the unit a discovered quantity is entered in. */
export type LotChoice = { id: string; manufacturerLot: string; product?: { id: string; sku: string; name: string }; uomCode?: string | null; uomName?: string | null };

const data = <T,>(r: Envelope<T>) => r.data;

export const stocktakeApi = baseApi.injectEndpoints({
  endpoints: b => ({
    stocktakeList: b.query<{ items: StocktakeSummary[]; total: number }, StocktakeListParams>({
      query: params => ({ url: '/stocktakes', params: { limit: 20, ...params } }),
      transformResponse: data,
      providesTags: ['Orders'],
    }),
    stocktakeDetail: b.query<Stocktake, string>({
      query: id => `/stocktakes/${id}`,
      transformResponse: data,
      providesTags: ['Orders'],
    }),
    stocktakePlanningOptions: b.query<PlanningOptions, void>({
      query: () => '/stocktakes/options',
      transformResponse: data,
      providesTags: ['Orders'],
    }),
    stocktakeLookups: b.query<Lookups, void>({
      query: () => '/inventory/options',
      transformResponse: data,
      providesTags: ['Orders'],
    }),
    stocktakeLots: b.query<LotChoice[], string>({
      query: search => ({ url: '/lots', params: { limit: 20, identificationStatus: 'VERIFIED', ...(search ? { manufacturerLot: search } : {}) } }),
      transformResponse: (r: Envelope<{ items: LotChoice[] }>) => r.data.items,
    }),
    // Verified lots inside the session's product/lot filter, for recording found stock.
    stocktakeScopeLots: b.query<LotChoice[], { stocktakeId: string; search: string }>({
      query: ({ stocktakeId, search }) => ({ url: `/stocktakes/${encodeURIComponent(stocktakeId)}/lots`, params: { limit: 20, ...(search ? { manufacturerLot: search } : {}) } }),
      transformResponse: (r: Envelope<{ items: LotChoice[] }>) => r.data.items,
    }),
    // Stocktake commands (count, cancel, ...) refresh the detail and the lists afterwards.
    stocktakeCommand: b.mutation<CommandReceipt, { url: string; body: object }>({
      query: ({ url, body }) => ({ url, method: 'POST', body }),
      transformResponse: data,
      invalidatesTags: ['Orders'],
    }),
    // Creates an ATTACHED evidence file owned by the stocktake; the stocktake version is unchanged.
    uploadStocktakeEvidence: b.mutation<UploadedEvidence, { id: string; file: File }>({
      query: ({ id, file }) => {
        const body = new FormData();
        body.append('file', file);
        return { url: `/stocktakes/${id}/evidence`, method: 'POST', body };
      },
      transformResponse: data,
    }),
    stocktakeEvidenceUrl: b.query<{ url: string; expiresAt: string }, { id: string; evidenceId: string }>({
      query: ({ id, evidenceId }) => `/stocktakes/${id}/evidence/${evidenceId}`,
      transformResponse: data,
      keepUnusedDataFor: 0,
    }),
  }),
});

export const {
  useStocktakeListQuery,
  useStocktakeDetailQuery,
  useStocktakePlanningOptionsQuery,
  useStocktakeLookupsQuery,
  useStocktakeLotsQuery,
  useStocktakeScopeLotsQuery,
  useUploadStocktakeEvidenceMutation,
  useStocktakeCommandMutation,
  useLazyStocktakeEvidenceUrlQuery,
} = stocktakeApi;
