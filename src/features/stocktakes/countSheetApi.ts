import { baseApi } from '@shared/lib';

// Contract: building-material-management git_doc/docs/08_api/STOCKTAKE_LIFECYCLE.md (count sheet read, UC-121).
// Since 22/11/2026 rows carry the frozen book quantity and the unit; the sheet still has no counts or variance.
type Envelope<T> = { data: T };

export type CountSheetRow = {
  snapshotId: string;
  productId: string;
  sku: string | null;
  productName: string | null;
  batchId: string;
  manufacturerLot: string | null;
  qualityStatus: string;
  ownerType: string;
  ownerId?: string | null;
  owner: { code: string | null; name: string | null } | null;
  baseUnit: string | null;
  uomCode?: string | null;
  uomName?: string | null;
  bookQtyBase?: string | null;
};

export type CountSheetLocation = {
  locationId: string;
  code: string | null;
  name: string | null;
  emptyConfirmation: boolean;
  rows: CountSheetRow[];
};

export type CountSheet = {
  stocktake: { id: string; documentNo: string; workflowStatus: string; scopeVersion: number; cutoffAt: string | null; activatedAt: string | null };
  warehouse: { id: string; code: string; name: string };
  counters: { id: string; username?: string | null; fullName?: string | null }[];
  locations: CountSheetLocation[];
};

export const countSheetApi = baseApi.injectEndpoints({
  endpoints: b => ({
    // A read: producing or printing the sheet never changes the session, so it provides and invalidates no tags.
    stocktakeCountSheet: b.query<CountSheet, string>({
      query: id => `/stocktakes/${id}/count-sheet`,
      transformResponse: (r: Envelope<CountSheet>) => r.data,
    }),
  }),
});

export const { useLazyStocktakeCountSheetQuery } = countSheetApi;
