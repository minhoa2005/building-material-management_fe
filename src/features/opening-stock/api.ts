import { baseApi } from '@shared/lib';
import type { OpeningRow } from './file';
export type ImportBody = { warehouseId: string; openingAt: string; cutoverKey: string; sourceDescription: string; confirmEmpty: boolean; rows: OpeningRow[] };
export type Preview = { valid: boolean; errors: { rowNumber: number; message: string }[]; rows: { rowNumber: number; sku: string; product: string; batch: string; tone: string | null; calibre: string | null; location: string; quantityBase: string; unit: string; newProduct: boolean; newBatch: boolean }[] };
export type OpeningDocument = { id: string; documentNo: string; workflowStatus: string; version: number; createdBy: string; postedAt?: string; header: { warehouseId: string; warehouseName?: string; openingAt: string; cutoverKey: string; sourceDescription: string; verifiedBy?: string; verificationNote?: string }; items: Record<string, unknown>[] };
type Options = { warehouses: { id: string; code: string; name: string; initialized: boolean }[]; categories: { code: string; name: string }[]; units: { code: string; name: string }[] };
const unwrap = <T,>(r: { data: T }) => r.data;
export const openingApi = baseApi.injectEndpoints({ endpoints: b => ({
  openingOptions: b.query<Options, void>({ query: () => '/opening-stocks/options', transformResponse: unwrap, providesTags: ['NativeStock'] }),
  openingList: b.query<{ items: OpeningDocument[]; total: number }, void>({ query: () => '/opening-stocks', transformResponse: unwrap, providesTags: ['NativeStock'] }),
  openingDocument: b.query<OpeningDocument, string>({ query: id => '/opening-stocks/' + encodeURIComponent(id), transformResponse: unwrap, providesTags: ['NativeStock'] }),
  openingPreview: b.mutation<Preview, ImportBody>({ query: body => ({ url: '/opening-stocks/preview', method: 'POST', body }), transformResponse: unwrap }),
  openingCommand: b.mutation<{ id: string }, { path: string; body: unknown }>({ query: ({ path, body }) => ({ url: '/opening-stocks' + path, method: 'POST', body }), transformResponse: unwrap, invalidatesTags: ['NativeStock', 'Products', 'Lots'] }),
}) });
