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
  /** Removed from the cache while the session is COUNTING (blind count). */
  bookQtyBase?: string;
  baseUnitSnapshot?: string;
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
  };
  /** Owner cancellation (status CANCELLED). */
  cancelledAt?: string | null;
  cancelledBy?: string | null;
  cancelReason?: string;
  lookups?: Lookups;
  resolutionPlans: Plan[];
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
  products?: { id: string; sku: string; name: string }[];
  batches?: { id: string; productId: string; manufacturerLot: string }[];
  /** Current conversion factors of the counted products (detail read only). */
  conversions?: { productId: string; productBatchId: string | null; unit: { code: string; name?: string }; basePerUnit: string }[];
};

export type UploadedEvidence = { id: string; originalName: string; mediaType: string; sizeBytes: number };

export type LotChoice ={ id: string; manufacturerLot: string; product?: { id: string; sku: string; name: string } };

/**
 * Blind counting: the frozen book quantity must never reach the count-entry
 * screen. While COUNTING it is stripped before the response is cached.
 */
export function redactBookQuantities(doc: Stocktake): Stocktake {
  if (doc.workflowStatus !== 'COUNTING') return doc;
  return { ...doc, snapshots: doc.snapshots.map(({ bookQtyBase: _book, ...rest }) => rest) };
}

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
      transformResponse: (r: Envelope<Stocktake>) => redactBookQuantities(r.data),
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
    // Stocktake commands (count, cancel, ...) refresh the detail and the lists afterwards.
    stocktakeCommand: b.mutation<{ id: string; version: number }, { url: string; body: object }>({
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
  useUploadStocktakeEvidenceMutation,
  useStocktakeCommandMutation,
  useLazyStocktakeEvidenceUrlQuery,
} = stocktakeApi;
