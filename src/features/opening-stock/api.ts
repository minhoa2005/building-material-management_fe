import { baseApi } from '@shared/lib';
import type { RowIssue } from '@shared/components';

export type PreviewBody = {
  warehouseId: string;
  openingAt: string;
  rows: Array<Record<string, unknown>>;
};

export type ImportBody = PreviewBody & {
  sourceDescription: string;
  openingImportSource: 'FILE' | 'MANUAL';
  idempotencyKey: string;
};

export type PreviewRowResult = {
  index: number;
  rowNo: number;
  status: 'OK' | 'WARNING' | 'ERROR';
  errors: RowIssue[];
  warnings?: RowIssue[];
  product?: string;
  sku?: string;
  batch?: string;
  tone?: string | null;
  calibre?: string | null;
  location?: string;
  quantityBase?: string;
  unit?: string;
};

export type Preview = {
  valid: boolean;
  cutoffAt: string;
  fileErrors: string[];
  rows: PreviewRowResult[];
};

export type OpeningDocument = {
  id: string;
  documentNo: string;
  workflowStatus: string;
  version: number;
  createdBy: string;
  postedAt?: string;
  header: {
    warehouseId: string;
    warehouseName?: string;
    openingAt: string;
    cutoverKey: string;
    sourceDescription: string;
    verifiedBy?: string;
    verificationNote?: string;
  };
  items: Record<string, unknown>[];
};

export type WarehouseOption = {
  id: string;
  code: string;
  name: string;
  closed: boolean;
  draftCount: number;
  postedCount: number;
  cutoffAt: string | null;
};

export type OpeningOptions = {
  warehouses: WarehouseOption[];
  units: { code: string; name: string; isCarton: boolean }[];
  locations: { id: string; warehouseId: string; code: string; name: string | null }[];
};

const unwrap = <T,>(r: { data: T }) => r.data;

export const openingApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    openingOptions: b.query<OpeningOptions, void>({
      query: () => '/opening-stocks/options',
      transformResponse: unwrap,
      providesTags: ['NativeStock'],
    }),
    openingList: b.query<{ items: OpeningDocument[]; total: number }, void>({
      query: () => '/opening-stocks',
      transformResponse: unwrap,
      providesTags: ['NativeStock'],
    }),
    openingDocument: b.query<OpeningDocument, string>({
      query: (id) => '/opening-stocks/' + encodeURIComponent(id),
      transformResponse: unwrap,
      providesTags: ['NativeStock'],
    }),
    openingPreview: b.mutation<Preview, PreviewBody>({
      query: (body) => ({ url: '/opening-stocks/preview', method: 'POST', body }),
      transformResponse: unwrap,
    }),
    openingCommand: b.mutation<{ id: string }, { path: string; body: unknown }>({
      query: ({ path, body }) => ({ url: '/opening-stocks' + path, method: 'POST', body }),
      transformResponse: unwrap,
      invalidatesTags: ['NativeStock', 'Products', 'Lots'],
    }),
    openingClose: b.mutation<{ closedAt?: string }, { warehouseId: string; reason: string }>({
      query: ({ warehouseId, reason }) => ({
        url: `/opening-stocks/warehouses/${encodeURIComponent(warehouseId)}/close`,
        method: 'POST',
        body: { reason },
      }),
      transformResponse: unwrap,
      invalidatesTags: ['NativeStock'],
    }),
  }),
});
