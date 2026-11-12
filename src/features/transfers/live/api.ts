import type { CommandReceipt } from '@shared/lib/commandReceipt';
import { baseApi } from '@shared/lib';

type Envelope<T> = { success: boolean; message: string; data: T };

export type TransferLine = {
  id: string;
  lineNo: number;
  productId: string;
  productName: string;
  lotId: string | null;
  enteredQty: string;
  qtyBase: string;
  approvedQtyBase: string | null;
  requestLineId?: string;
  sourceBalanceId?: string;
  stagingLocationId?: string;
  dispatchLineId?: string;
  qualityCode?: string;
};

export type TransferDoc = {
  id: string;
  documentNo: string;
  status: string;
  dispatchedBy?: string;
  version: number;
  lines: TransferLine[];
};

export type TransferDetail = {
  id: string;
  documentNo: string;
  status: string;
  version: number;
  reason: string | null;
  sourceWarehouseId: string;
  destinationWarehouseId: string;
  lines: TransferLine[];
  dispatches: TransferDoc[];
  receipts: TransferDoc[];
  progress?: { dispatchId: string; lines: { lineId: string; remainingQtyBase: string }[] }[];
  internalRequirements: {
    id: string;
    sourceDocumentId: string;
    taskKind: 'PICK' | 'PUTAWAY';
    status: string;
  }[];
  tasks: {
    id: string;
    documentNo: string;
    version: number;
    taskKind: 'PICK' | 'PUTAWAY';
    status: string;
    warehouseId: string;
  }[];
};

type NativeTransferLine = { _id: string; lineNo: number; productId: string; productNameSnapshot?: string; lotId?: string;
  enteredQty: string; qtyBase: string; details?: Record<string, string>; baseUnitSnapshot?: string; lotLabelSnapshot?: string };
type NativeTransferDoc = { _id: string; id?: string; documentNo: string; workflowStatus: string; version: number;
  header?: Record<string, string>; items?: NativeTransferLine[] };
type NativeTransferDetail = NativeTransferDoc & {
  dispatches?: NativeTransferDoc[]; receipts?: NativeTransferDoc[]; internalRequirements?: NativeTransferDoc[];
  tasks?: NativeTransferDoc[]; progress?: TransferDetail['progress'];
};
export type DispatchReceiptSource = NativeTransferDoc & {
  sourceWarehouse?: { name: string }; destinationWarehouse?: { name: string };
  receivableLines?: { lineId: string; remainingQtyBase: string }[];
};

function mapTransferDoc(doc: NativeTransferDoc): TransferDoc {
  return {
    id: doc._id ?? doc.id ?? '', documentNo: doc.documentNo, status: doc.workflowStatus, version: doc.version,
    dispatchedBy: doc.header?.dispatchedBy, lines: (doc.items ?? []).map(row => ({
      id: row._id, lineNo: row.lineNo, productId: row.productId, productName: row.productNameSnapshot ?? row.productId,
      lotId: row.lotId ?? null, enteredQty: row.enteredQty, qtyBase: row.qtyBase, approvedQtyBase: row.details?.approvedQtyBase ?? null,
      requestLineId: row.details?.requestLineId, sourceBalanceId: row.details?.sourceBalanceId,
      stagingLocationId: row.details?.stagingLocationId, dispatchLineId: row.details?.dispatchLineId, qualityCode: row.details?.qualityCode,
    })),
  };
}

function mapTransfer(doc: NativeTransferDetail): TransferDetail {
  return {
    ...mapTransferDoc(doc), sourceWarehouseId: doc.header?.sourceWarehouseId ?? '',
    destinationWarehouseId: doc.header?.destinationWarehouseId ?? '', reason: doc.header?.reason ?? null,
    dispatches: (doc.dispatches ?? []).map(mapTransferDoc), receipts: (doc.receipts ?? []).map(mapTransferDoc),
    progress: doc.progress,
    internalRequirements: (doc.internalRequirements ?? []).map(row => ({ ...mapTransferDoc(row),
      sourceDocumentId: row.header?.sourceDocumentId ?? '', taskKind: row.header?.taskKind === 'PICK' ? 'PICK' : 'PUTAWAY' })),
    tasks: (doc.tasks ?? []).map(row => ({ ...mapTransferDoc(row), warehouseId: row.header?.warehouseId ?? '',
      taskKind: row.header?.taskKind === 'PICK' ? 'PICK' : 'PUTAWAY' })),
  };
}

const api = baseApi.injectEndpoints({
  endpoints: (b) => ({
    liveTransfers: b.query<
      { items: TransferDetail[]; total: number; page: number; limit: number },
      { page: number; limit: number }
    >({
      query: (params) => ({ url: '/warehouse-transfers', params }),
      transformResponse: (
        r: Envelope<{ items: NativeTransferDetail[]; total: number; page: number; limit: number }>
      ) => ({ ...r.data, items: r.data.items.map(mapTransfer) }),
      providesTags: ['Transfers'],
    }),
    liveTransfer: b.query<TransferDetail, string>({
      query: (id) => `/warehouse-transfers/${id}`,
      transformResponse: (r: Envelope<NativeTransferDetail>) => mapTransfer(r.data),
      providesTags: (_r, _e, id) => [{ type: 'Transfers', id }],
    }),
    receivableDispatches: b.query<{ items: DispatchReceiptSource[]; total: number },
      { page: number; q?: string; destinationWarehouseId?: string }>({
      query: params => ({ url: '/warehouse-transfers/dispatches', params: { ...params, limit: 20, receivable: true } }),
      transformResponse: (response: Envelope<{ items: DispatchReceiptSource[]; total: number }>) => response.data,
      providesTags: ['Transfers'],
    }),
    dispatchReceiptSource: b.query<DispatchReceiptSource, string>({
      query: id => `/warehouse-transfers/dispatches/${encodeURIComponent(id)}`,
      transformResponse: (response: Envelope<DispatchReceiptSource>) => response.data,
      providesTags: ['Transfers'],
    }),
    createTransfer: b.mutation<unknown, Record<string, unknown>>({
      query: (body) => ({ url: '/warehouse-transfers', method: 'POST', body }),
      invalidatesTags: ['Transfers'],
    }),
    reviewTransfer: b.mutation<unknown, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({
        url: `/warehouse-transfers/${id}/review`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_r, _e, { id }) => ['Transfers', { type: 'Transfers', id }],
    }),
    createDispatch: b.mutation<unknown, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({
        url: `/warehouse-transfers/${id}/outbound-deliveries`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_r, _e, { id }) => ['Transfers', { type: 'Transfers', id }],
    }),
    createRequirement: b.mutation<unknown, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({
        url: `/warehouse-transfers/documents/${id}/internal-requirements`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Transfers'],
    }),
    confirmTransferTask: b.mutation<unknown, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({
        url: `/warehouse-transfers/tasks/${id}/confirm`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Transfers'],
    }),
    receiveTransfer: b.mutation<Envelope<CommandReceipt>, { id: string; body: { expectedVersion: number; idempotencyKey: string;
      lines: { dispatchLineId: string; locationId: string; qtyBase: string; qualityCode: 'GOOD' | 'DAMAGED'; damageReason?: string }[] } }>({
      query: ({ id, body }) => ({
        url: `/warehouse-transfers/dispatches/${encodeURIComponent(id)}/receipts`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Transfers', 'PurchaseOrders'],
    }),
    closeTransfer: b.mutation<unknown, { id: string; body?: Record<string, unknown> }>({
      query: ({ id, body }) => ({
        url: `/warehouse-transfers/${id}/close`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Transfers'],
    }),
  }),
});

export const {
  useLiveTransfersQuery,
  useLiveTransferQuery,
  useCreateTransferMutation,
  useReviewTransferMutation,
  useCreateDispatchMutation,
  useCreateRequirementMutation,
  useConfirmTransferTaskMutation,
  useReceiveTransferMutation,
  useReceivableDispatchesQuery,
  useDispatchReceiptSourceQuery,
  useCloseTransferMutation,
} = api;
