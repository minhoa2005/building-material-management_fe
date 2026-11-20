import type { MovementListData, MovementQuery } from '@shared/hooks/useMovementFilters';
import type { CommandReceipt } from '@shared/lib/commandReceipt';
import { presentTransfer,presentTransferSummary } from './presentation';
import { baseApi } from '@shared/lib';

type Envelope<T> = { success: boolean; message: string; data: T };
export type TransferLine = { id: string; lineNo: number; productId: string; productName: string; lotId: string | null;
  enteredUnit:string; enteredQty: string; baseUnit?: string; baseUnitsPerUnit?: string; qtyBase: string; approvedQtyBase: string | null; requestLineId?: string;
  sourceBalanceId?: string; stagingLocationId?: string; dispatchLineId?: string; destinationBalanceId?: string;
  receivingLocationId?: string; qualityCode?: 'GOOD' | 'DAMAGED' };
export type TransferDoc = { id: string; documentNo: string; status: string; version: number; dispatchId?: string; dispatchedBy?: string; lines: TransferLine[] };
export type TransferDetail = { lineProgress?:{lineId:string;dispatchedQtyBase:string;receivedGoodQtyBase:string;receivedDamagedQtyBase:string;transitQtyBase:string;unresolvedQtyBase:string}[]; progress?: { dispatchId:string;lines:{lineId:string;piecesPerCarton?:string;dispatchedQtyBase:string;receivedQtyBase:string;remainingQtyBase:string}[] }[]; differences?: {id:string;documentNo:string;workflowStatus:string;version:number;note?:string;header:{sourceRef:{documentId:string}}}[]; createdAt?: string; createdBy: string; id: string; documentNo: string; status: string; version: number;
  reason: string | null; sourceWarehouseId: string; destinationWarehouseId: string; sourceWarehouseName: string; destinationWarehouseName: string; lines: TransferLine[];
  dispatches: TransferDoc[]; receipts: TransferDoc[];
  internalRequirements: { id: string; sourceDocumentId: string; taskKind: 'PICK' | 'PUTAWAY'; status: string }[];
  tasks: { id: string; documentNo: string; version: number; taskKind: 'PICK' | 'PUTAWAY'; status: string; warehouseId: string }[] };
export type DispatchReceiptSource = {
  _id: string; documentNo: string; workflowStatus: string; version: number;
  header?: Record<string, string>;
  items?: { _id: string; productId: string; productNameSnapshot?: string; lotId?: string; baseUnitSnapshot?: string; lotLabelSnapshot?: string }[];
  sourceWarehouse?: { name: string }; destinationWarehouse?: { name: string };
  receivableLines?: { lineId: string; remainingQtyBase: string }[];
};
export type TransferOptions = { warehouses: { id: string; code: string; name: string }[]; sourceWarehouseIds: string[]; /** Locations left out of the source stock while blind counted (non-Owner). */ blindCountedLocations?: number;
  locations: { id: string; code: string; warehouseId: string; locationType: string; isActive: boolean }[];
  holdingPoints: { id: string; locationId: string; type: string }[];
  balances: { id: string; version: number; availableQtyBase?:string; holdingPointId: string; batchId: string; quantityBase: string; qualityStatus: string; ownerType: string; packagingPortions?: { packagingState: 'SEALED'|'OPEN'|'LOOSE' }[] }[];
  batches: { id: string; productId: string; manufacturerLot: string; piecesPerCarton: number; identificationStatus: string }[];
  products: { id: string; name: string; sku: string; baseUnit: string; isActive: boolean }[];
  conversions?: { id: string; productId: string; productBatchId: string | null; uom: { code: string; name?: string } | null; basePerUnit: string }[];
  units?: { id: string; code: string; name?: string; isCarton?: boolean }[] };

type CreateTransferBody = { idempotencyKey: string; sourceWarehouseId: string; destinationWarehouseId: string; reason: string;
  lines: { productId: string; lotId?: string; enteredUnit: string; enteredQty: string }[] };
type Versioned = { idempotencyKey: string; expectedVersion: number };
export type TransferPutawayTask = {id:string;documentNo:string;status:string;version:number;warehouseId:string;warehouseLabel:string|null;requestId:string;requestStatus:string;receiptId:string;receiptNo:string;
  lines:{receiptLineId:string;productName:string;lotLabel:string|null;fromLocationLabel:string|null;qtyBase:string;baseUnit:string;toLocationId:string|null;toLocationLabel:string|null}[]};

const api = baseApi.injectEndpoints({ endpoints: (b) => ({
  transferPutawayTask:b.query<TransferPutawayTask,string>({query:id=>'/warehouse-transfers/tasks/'+encodeURIComponent(id),transformResponse:(response:Envelope<TransferPutawayTask>)=>response.data,providesTags:['Transfers']}),
  liveTransfers: b.query<MovementListData<ReturnType<typeof presentTransferSummary>>, MovementQuery>({
    query: (params) => ({ url: '/warehouse-transfers', params:{...params,view:'summary'} }),
    transformResponse: (r: Envelope<MovementListData<Parameters<typeof presentTransferSummary>[0]>>) => ({ ...r.data, items: r.data.items.map(presentTransferSummary) }),
    providesTags: ['Transfers'],
  }),
  receivableDispatches: b.query<{ items: DispatchReceiptSource[]; total: number }, { page: number; q?: string; destinationWarehouseId?: string }>({
    query: params => ({ url: '/warehouse-transfers/dispatches', params: { ...params, limit: 20, receivable: true,view:'summary' } }),
    transformResponse: (response: Envelope<{ items: DispatchReceiptSource[]; total: number }>) => response.data,
    providesTags: ['Transfers'],
  }),
  dispatchReceiptSource: b.query<DispatchReceiptSource, string>({
    query: id => `/warehouse-transfers/dispatches/${encodeURIComponent(id)}`,
    transformResponse: (response: Envelope<DispatchReceiptSource>) => response.data,
    providesTags: ['Transfers'],
  }),
  liveTransfer: b.query<TransferDetail, string>({
    query: (id) => `/warehouse-transfers/${id}`,
    transformResponse: (r: Envelope<Parameters<typeof presentTransfer>[0]>) => presentTransfer(r.data),
    providesTags: (_r, _e, id) => [{ type: 'Transfers', id }],
  }),
  transferOptions: b.query<TransferOptions, string | undefined | {warehouseId:string;mode:'locations'}>({
    query: (input) => ({ url: '/warehouse-transfers/options', params: typeof input==='object'?input:input?{warehouseId:input}:{} }),
    transformResponse: (r: Envelope<TransferOptions>) => r.data,providesTags:['NativeStock'],
  }),
  createTransfer: b.mutation<TransferDoc, CreateTransferBody>({ query: (body) => ({ url: '/warehouse-transfers', method: 'POST', body }), transformResponse: (r: Envelope<TransferDoc>) => r.data, invalidatesTags: ['Transfers','NativeStock'] }),
  updateTransfer: b.mutation<TransferDoc,{id:string;body:CreateTransferBody & Versioned}>({query:({id,body})=>({url:'/warehouse-transfers/'+id,method:'PUT',body}),transformResponse:(r:Envelope<TransferDoc>)=>r.data,invalidatesTags:['Transfers','NativeStock']}),
  proposeTransferDifference:b.mutation<TransferDoc,{id:string;body:Versioned & {reason:string;lines:{dispatchLineId:string;qtyBase:string}[]}}>({query:({id,body})=>({url:'/warehouse-transfers/dispatches/'+id+'/differences',method:'POST',body}),transformResponse:(r:Envelope<TransferDoc>)=>r.data,invalidatesTags:['Transfers']}),
  reviewTransferDifference:b.mutation<TransferDoc,{id:string;body:Versioned & {reason:string;decision:'APPROVE'|'REJECT'|'REVISE';receiptId?:string}}>({query:({id,body})=>({url:'/warehouse-transfers/differences/'+id+'/review',method:'POST',body}),transformResponse:(r:Envelope<TransferDoc>)=>r.data,invalidatesTags:['Transfers']}),
  reviewTransfer: b.mutation<TransferDoc, { id: string; body: Versioned & { decision: 'APPROVE' | 'REJECT' | 'REVISE'; reason: string } }>({ query: ({ id, body }) => ({ url: `/warehouse-transfers/${id}/review`, method: 'POST', body }), transformResponse: (r: Envelope<TransferDoc>) => r.data, invalidatesTags: (_r, _e, { id }) => ['NativeStock','Transfers', { type: 'Transfers', id }] }),
  createDispatch: b.mutation<TransferDoc, { id: string; body: Versioned & { lines: { requestLineId: string; sourceBalanceId: string; stagingLocationId: string; qtyBase: string }[] } }>({ query: ({ id, body }) => ({ url: `/warehouse-transfers/${id}/outbound-deliveries`, method: 'POST', body }), transformResponse: (r: Envelope<TransferDoc>) => r.data, invalidatesTags: (_r, _e, { id }) => ['Transfers', { type: 'Transfers', id }] }),
  createRequirement: b.mutation<TransferDoc, { id: string; body: Versioned & { destinations?: { receiptLineId: string; locationId: string }[] } }>({ query: ({ id, body }) => ({ url: `/warehouse-transfers/documents/${id}/internal-requirements`, method: 'POST', body }), transformResponse: (r: Envelope<TransferDoc>) => r.data, invalidatesTags: ['Transfers'] }),
  confirmTransferTask: b.mutation<TransferDoc, { id: string; body: Versioned & { recipientName?: string; destinations?:{receiptLineId:string;locationId:string}[] } }>({ query: ({ id, body }) => ({ url: `/warehouse-transfers/tasks/${id}/confirm`, method: 'POST', body }), transformResponse: (r: Envelope<TransferDoc>) => r.data, invalidatesTags: ['Transfers','NativeStock'] }),
  cancelDraftDispatch:b.mutation<TransferDoc,{id:string;body:Versioned & {reason:string}}>({query:({id,body})=>({url:'/warehouse-transfers/dispatches/'+id+'/cancel',method:'POST',body}),transformResponse:(r:Envelope<TransferDoc>)=>r.data,invalidatesTags:['Transfers']}),
  receiveTransfer: b.mutation<Envelope<CommandReceipt>, { id: string; body: Versioned & { lines: { dispatchLineId: string; locationId: string; qtyBase: string; qualityCode: 'GOOD' | 'DAMAGED'; damageReason?: string }[] } }>({ query: ({ id, body }) => ({ url: `/warehouse-transfers/dispatches/${encodeURIComponent(id)}/receipts`, method: 'POST', body }), invalidatesTags: ['Transfers', 'PurchaseOrders', 'NativeStock', 'WarehouseLocations', 'Lots', 'ReturnWorkflows'] }),
  closeTransfer: b.mutation<TransferDoc, { id: string; body: Versioned }>({ query: ({ id, body }) => ({ url: `/warehouse-transfers/${id}/close`, method: 'POST', body }), transformResponse: (r: Envelope<TransferDoc>) => r.data, invalidatesTags: ['Transfers'] }),
  closePartialTransfer: b.mutation<TransferDoc, { id: string; body: Versioned & { reason: string } }>({ query: ({ id, body }) => ({ url: `/warehouse-transfers/${id}/close-partial`, method: 'POST', body }), transformResponse: (r: Envelope<TransferDoc>) => r.data, invalidatesTags: ['Transfers'] }),
  cancelTransfer: b.mutation<TransferDoc, { id: string; body: Versioned & { reason: string } }>({ query: ({ id, body }) => ({ url: `/warehouse-transfers/${id}/cancel`, method: 'POST', body }), transformResponse: (r: Envelope<TransferDoc>) => r.data, invalidatesTags: ['Transfers'] }),
}) });

export const { useTransferPutawayTaskQuery,useLiveTransfersQuery, useLiveTransferQuery, useTransferOptionsQuery, useCreateTransferMutation,
  useReviewTransferMutation, useUpdateTransferMutation, useProposeTransferDifferenceMutation, useReviewTransferDifferenceMutation, useCreateDispatchMutation, useCreateRequirementMutation, useConfirmTransferTaskMutation,
  useCancelDraftDispatchMutation, useReceiveTransferMutation, useReceivableDispatchesQuery, useDispatchReceiptSourceQuery,
  useCloseTransferMutation, useClosePartialTransferMutation, useCancelTransferMutation } = api;
