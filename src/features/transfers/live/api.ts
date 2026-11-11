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

const api = baseApi.injectEndpoints({
  endpoints: (b) => ({
    liveTransfers: b.query<
      { items: TransferDetail[]; total: number; page: number; limit: number },
      { page: number; limit: number }
    >({
      query: (params) => ({ url: '/warehouse-transfers', params }),
      transformResponse: (
        r: Envelope<{ items: TransferDetail[]; total: number; page: number; limit: number }>
      ) => r.data,
      providesTags: ['Transfers'],
    }),
    liveTransfer: b.query<TransferDetail, string>({
      query: (id) => `/warehouse-transfers/${id}`,
      transformResponse: (r: Envelope<TransferDetail>) => r.data,
      providesTags: (_r, _e, id) => [{ type: 'Transfers', id }],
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
    receiveTransfer: b.mutation<unknown, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({
        url: `/warehouse-transfers/dispatches/${id}/receipts`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Transfers'],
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
  useCloseTransferMutation,
} = api;
