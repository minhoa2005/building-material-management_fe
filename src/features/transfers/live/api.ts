import type { ProductDimensions, SlotDimensions } from '@shared/lib/rackFit';
import type { MovementListData, MovementQuery } from '@shared/hooks/useMovementFilters';
import type { CommandReceipt } from '@shared/lib/commandReceipt';
import { presentTransfer,presentTransferSummary } from './presentation';
import { baseApi } from '@shared/lib';

type Envelope<T> = { success: boolean; message: string; data: T };
export type TransferSourceLocation = { sourceBalanceId: string; locationCode: string; qtyBase: string };
export type TransferLine = { id: string; lineNo: number; productId: string; productName: string; lotId: string | null;
  lotLabel?: string; sourceLocations?: TransferSourceLocation[]; enteredUnit:string; enteredQty: string; baseUnit?: string; baseUnitsPerUnit?: string; qtyBase: string; approvedQtyBase: string | null; requestLineId?: string;
  sourceBalanceId?: string; stagingLocationId?: string; dispatchLineId?: string; destinationBalanceId?: string;
  receivingLocationId?: string; qualityCode?: 'GOOD' | 'DAMAGED' };
export type PickPlanBin = { sourceBalanceId: string; locationCode: string; availableQtyBase: string; lockedByStocktake: boolean };
export type PickPlanGroup = { requestLineId: string; productName: string; lotLabel?: string; baseUnit?: string; plannedQtyBase: string;
  rows: { taskLineId: string; sourceBalanceId: string; qtyBase: string }[]; bins: PickPlanBin[] };
/** Handover of a posted dispatch to the carrier ("Bàn giao"), shown as "Thông tin người giao" on the detail page (01/12/2026). */
export type TransferHandover = { id: string; documentNo?: string; recipientName?: string; vehiclePlate?: string; driverName?: string; driverPhone?: string; note?: string; handedOverAt?: string };
export type TransferDoc = { id: string; documentNo: string; status: string; version: number; dispatchId?: string; dispatchedBy?: string; lines: TransferLine[]; handovers?: TransferHandover[] };
export type TransferDifferenceItem = { _id: string; qtyBase: string; productNameSnapshot?: string; lotLabelSnapshot?: string; baseUnitSnapshot?: string; details: { sourceLineId: string; resolutionStatus?: string } };
export type TransferDifference = { id: string; documentNo: string; workflowStatus: string; version: number; note?: string; createdAt?: string;
  header: { sourceRef: { documentId: string }; reportedAt?: string; resolutionMode?: 'RECEIVED' | 'WRITE_OFF'; liableParty?: string };
  items?: TransferDifferenceItem[]; resolutionEvents?: { quantityBase: string; note?: string; performedAt?: string }[] };
export type TransferApproval = { id: string; decision: 'APPROVE' | 'REJECT' | 'REVISE'; reason?: string; decidedAt?: string; decisionScope?: string };
export type TransferStockCheck = { lineId: string; sourceFreeQtyBase: string; destinationQtyBase: string; sourceLots: { lotId: string; lotLabel: string; freeQtyBase: string }[] };
export type TransferDetail = { stockCheck?: TransferStockCheck[]; neededOn?: string | null; approvals?: TransferApproval[]; lineProgress?:{lineId:string;dispatchedQtyBase:string;receivedGoodQtyBase:string;receivedDamagedQtyBase:string;transitQtyBase:string;unresolvedQtyBase:string;writtenOffQtyBase?:string}[]; progress?: { dispatchId:string;lines:{lineId:string;piecesPerCarton?:string;dispatchedQtyBase:string;receivedQtyBase:string;remainingQtyBase:string}[] }[]; differences?: TransferDifference[]; createdAt?: string; createdBy: string; id: string; documentNo: string; status: string; version: number;
  reason: string | null; sourceWarehouseId: string; destinationWarehouseId: string; sourceWarehouseName: string; destinationWarehouseName: string; lines: TransferLine[];
  dispatches: TransferDoc[]; receipts: TransferDoc[];
  internalRequirements: { id: string; sourceDocumentId: string; taskKind: 'PICK' | 'PUTAWAY'; status: string }[];
  tasks: { id: string; documentNo: string; version: number; taskKind: 'PICK' | 'PUTAWAY'; status: string; warehouseId: string; pickerName?: string; lines?: TransferLine[]; pickPlan?: PickPlanGroup[] }[] };
export type DispatchReceiptSource = {
  _id: string; documentNo: string; workflowStatus: string; version: number;
  header?: Record<string, string>;
  items?: { _id: string; productId: string; productNameSnapshot?: string; lotId?: string; baseUnitSnapshot?: string; lotLabelSnapshot?: string; lotLabel?: string; piecesPerCarton?: string; wholeBaseUnits?: boolean }[];
  sourceWarehouse?: { name: string }; destinationWarehouse?: { name: string };
  receivableLines?: { lineId: string; remainingQtyBase: string }[];
};
export type TransferOptions = { warehouses: { id: string; code: string; name: string }[]; sourceWarehouseIds: string[];
  locations: (SlotDimensions & { id: string; code: string; warehouseId: string; locationType: string; isActive: boolean; rackOccupied?: boolean; lockedByStocktake?: boolean })[];
  holdingPoints: { id: string; locationId: string; type: string }[];
  balances: { id: string; version: number; availableQtyBase?:string; lockedByStocktake?: boolean; holdingPointId: string; batchId: string; quantityBase: string; qualityStatus: string; ownerType: string; packagingPortions?: { packagingState: 'SEALED'|'OPEN'|'LOOSE' }[] }[];
  batches: { id: string; productId: string; manufacturerLot: string; manufacturedOn?: string | null; piecesPerCarton: number; identificationStatus: string }[];
  products: { id: string; name: string; sku: string; baseUnit: string; isActive: boolean; wholeBaseUnits?: boolean }[];
  conversions?: { id: string; productId: string; productBatchId: string | null; uom: { code: string; name?: string } | null; basePerUnit: string }[];
  units?: { id: string; code: string; name?: string; isCarton?: boolean; areaMm2?: string | null }[] };

type CreateTransferBody = { idempotencyKey: string; sourceWarehouseId: string; destinationWarehouseId: string; reason: string;
  lines: { productId: string; lotId?: string; enteredUnit: string; enteredQty: string;
    sourceLocations?: Pick<TransferSourceLocation, 'sourceBalanceId' | 'qtyBase'>[] }[] };
type Versioned = { idempotencyKey: string; expectedVersion: number };
export type PutawaySummary = { id: string; documentNo: string; requirementNo?: string; status: string; warehouse?: string; receiptNo?: string; sourceKind?: string };
/** 09/12/2026 (Phase 5E): destination space held for a putaway TO after the receiver confirms the plan. */
export type DestinationReservation = { id: string; locationId: string; receiptLineId: string; productId: string; batchId: string | null;
  reservedQtyBase: string; consumedQtyBase: string; status: 'ACTIVE' | 'CONSUMED' | 'RELEASED' | 'EXPIRED'; expiresAt: string; closeReason: string | null;
  releaseReasonCode?: ReservationReleaseReason | null; releaseNote?: string | null };
/** 09/12/2026: reason codes of an explicit release of one reservation (POST .../destination-reservations/:id/release). */
export type ReservationReleaseReason = 'PLAN_CHANGED' | 'LOCATION_UNAVAILABLE' | 'GOODS_NOT_READY' | 'OTHER';
export type TransferPutawayTask = {id:string;destinationReservations?:DestinationReservation[];documentNo:string;status:string;version:number;warehouseId:string;warehouseLabel:string|null;sourceKind?:string;requestId:string|null;requestStatus:string;receiptId:string;receiptNo:string;
  lines:{productDimensions?:ProductDimensions;receiptLineId:string;productId?:string;lotId?:string|null;receivingLocationId?:string|null;placements?:{locationId:string;locationLabel:string|null;qtyBase:string}[];requestedQtyBase?:string;confirmedQtyBase?:string;remainingQtyBase?:string;productName:string;lotLabel:string|null;fromLocationLabel:string|null;qtyBase:string;baseUnit:string;piecesPerCarton?:string|null;toLocationId:string|null;toLocationLabel:string|null}[]};

/** 09/12/2026: read-only putaway recommendation (GET /warehouse-transfers/tasks/:id/putaway-suggestions). */
export type PutawayPriorityCode = 'SAME_PRODUCT_SAME_LOT' | 'SAME_PRODUCT_OTHER_LOT' | 'OTHER_PRODUCTS' | 'EMPTY';
/** 09/12/2026: load of a location as the suggestions return it (null when the location has no load data). */
export type SuggestionLoad = { status: 'OK' | 'EXCEEDED' | 'WEIGHT_NOT_CONFIGURED'; reason: 'LOCATION_MAX_LOAD_MISSING' | 'PRODUCT_WEIGHT_MISSING' | null;
  maxLoadKg: string | null; occupiedKg: string | null; reservedKg: string | null; remainingKg: string | null } | null;
export type UnavailableReason = 'DIMENSION_MISMATCH' | 'NO_ROOM' | 'SIZE_UNKNOWN' | 'STOCKTAKE_LOCKED' | 'LOCATION_MAX_LOAD_MISSING' | 'PRODUCT_WEIGHT_MISSING' | 'LOAD_EXCEEDED';
export type PutawaySuggestions = { taskId: string; version: number; status: string; generatedAt: string; advisory: boolean;
  weightEnforcement?: 'MONITOR' | 'ENFORCED'; locationLoads?: { locationId: string; load: SuggestionLoad }[];
  excluded: { unknownSize: number; lockedByStocktake: number; loadBlocked?: number };
  lines: { receiptLineId: string; productName: string; lotLabel: string | null; baseUnit: string; unitWeightKg?: string | null; requestedQtyBase: string; confirmedQtyBase: string;
    remainingQtyBase: string; unplacedQtyBase: string; reason?: 'PRODUCT_DIMENSIONS_MISSING'; dimensionMismatchCount: number;
    plan: { locationId: string; locationCode: string; qtyBase: string; priority: number; priorityCode: PutawayPriorityCode }[];
    candidates: { locationId: string; locationCode: string; priority: number; priorityCode: PutawayPriorityCode; remainingQuantityBase: string; fitsWholeRemaining: boolean;
      loadStatus?: 'OK' | 'EXCEEDED' | 'WEIGHT_NOT_CONFIGURED' | null; load?: SuggestionLoad; maxByLoadBase?: string | null }[];
    unavailable?: { locationId: string; locationCode: string; reason: UnavailableReason; load?: SuggestionLoad }[] }[] };

const api = baseApi.injectEndpoints({ endpoints: (b) => ({
  putawaySuggestions: b.query<PutawaySuggestions, string>({ query: id => `/warehouse-transfers/tasks/${encodeURIComponent(id)}/putaway-suggestions`,
    transformResponse: (r: Envelope<PutawaySuggestions>) => r.data, keepUnusedDataFor: 0, providesTags: ['Transfers', 'NativeStock'] }),
  putawayList: b.query<{ items: PutawaySummary[]; total: number }, { status: string; page: number; q?: string }>({
    query: params => ({ url: '/warehouse-transfers/tasks', params }),
    transformResponse: (r: Envelope<{ items: PutawaySummary[]; total: number }>) => r.data,
    providesTags: ['Transfers', 'NativeStock'],
  }),
  // An empty destinations list only releases the TO's active reservations.
  reservePutawayDestinations: b.mutation<TransferDoc, { id: string; body: Versioned & { destinations: { receiptLineId: string; locationId: string; qtyBase: string }[] } }>({
    query: ({ id, body }) => ({ url: '/warehouse-transfers/tasks/' + encodeURIComponent(id) + '/destination-reservations', method: 'POST', body }),
    transformResponse: (r: Envelope<TransferDoc>) => r.data, invalidatesTags: ['Transfers', 'NativeStock'] }),
  /** 09/12/2026: release one reservation by id with a reason code (note required for OTHER). */
  releasePutawayReservation: b.mutation<TransferDoc, { id: string; reservationId: string; body: Versioned & { reasonCode: ReservationReleaseReason; note?: string } }>({
    query: ({ id, reservationId, body }) => ({ url: '/warehouse-transfers/tasks/' + encodeURIComponent(id) + '/destination-reservations/' + encodeURIComponent(reservationId) + '/release', method: 'POST', body }),
    transformResponse: (r: Envelope<TransferDoc>) => r.data, invalidatesTags: ['Transfers', 'NativeStock'] }),
  transferPutawayTask:b.query<TransferPutawayTask,string>({query:id=>'/warehouse-transfers/tasks/'+encodeURIComponent(id),transformResponse:(response:Envelope<TransferPutawayTask>)=>response.data,providesTags:['Transfers','NativeStock']}),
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
  pickAssignees: b.query<{ id: string; fullName: string }[], string>({
    query: (warehouseId) => ({ url: '/warehouse-transfers/pick-assignees', params: { warehouseId } }),
    transformResponse: (r: Envelope<{ id: string; fullName: string }[]>) => r.data,
  }),
  transferOptions: b.query<TransferOptions, string | undefined | {warehouseId:string;mode:'locations'}>({
    query: (input) => ({ url: '/warehouse-transfers/options', params: typeof input==='object'?input:input?{warehouseId:input}:{} }),
    transformResponse: (r: Envelope<TransferOptions>) => r.data,providesTags:['NativeStock'],
  }),
  createTransfer: b.mutation<TransferDoc, CreateTransferBody>({ query: (body) => ({ url: '/warehouse-transfers', method: 'POST', body }), transformResponse: (r: Envelope<TransferDoc>) => r.data, invalidatesTags: ['Transfers','NativeStock'] }),
  updateTransfer: b.mutation<TransferDoc,{id:string;body:CreateTransferBody & Versioned}>({query:({id,body})=>({url:'/warehouse-transfers/'+id,method:'PUT',body}),transformResponse:(r:Envelope<TransferDoc>)=>r.data,invalidatesTags:['Transfers','NativeStock']}),
  proposeTransferDifference:b.mutation<TransferDoc,{id:string;body:Versioned & {reason:string;lines:{dispatchLineId:string;qtyBase:string}[]}}>({query:({id,body})=>({url:'/warehouse-transfers/dispatches/'+id+'/differences',method:'POST',body}),transformResponse:(r:Envelope<TransferDoc>)=>r.data,invalidatesTags:['Transfers']}),
  reviewTransferDifference:b.mutation<TransferDoc,{id:string;body:Versioned & {reason:string;decision:'APPROVE'|'REJECT'|'REVISE';resolution?:'RECEIVED'|'WRITE_OFF';liableParty?:string;receiptId?:string}}>({query:({id,body})=>({url:'/warehouse-transfers/differences/'+id+'/review',method:'POST',body}),transformResponse:(r:Envelope<TransferDoc>)=>r.data,invalidatesTags:['Transfers']}),
  reviewTransfer: b.mutation<TransferDoc, { id: string; body: Versioned & { decision: 'APPROVE' | 'REJECT' | 'REVISE'; reason?: string; lines?: { lineId: string; approvedQtyBase: string }[] } }>({ query: ({ id, body }) => ({ url: `/warehouse-transfers/${id}/review`, method: 'POST', body }), transformResponse: (r: Envelope<TransferDoc>) => r.data, invalidatesTags: (_r, _e, { id }) => ['NativeStock','Transfers', { type: 'Transfers', id }] }),
  createDispatch: b.mutation<TransferDoc, { id: string; body: Versioned & { acceptMixedLots?: boolean; lines: { requestLineId: string; sourceBalanceId: string; stagingLocationId: string; qtyBase: string }[] } }>({ query: ({ id, body }) => ({ url: `/warehouse-transfers/${id}/outbound-deliveries`, method: 'POST', body }), transformResponse: (r: Envelope<TransferDoc>) => r.data, invalidatesTags: (_r, _e, { id }) => ['Transfers', { type: 'Transfers', id }] }),
  createRequirement: b.mutation<TransferDoc, { id: string; body: Versioned & { assigneeId?: string; pickerName?: string; destinations?: { receiptLineId: string; locationId: string }[] } }>({ query: ({ id, body }) => ({ url: `/warehouse-transfers/documents/${id}/internal-requirements`, method: 'POST', body }), transformResponse: (r: Envelope<TransferDoc>) => r.data, invalidatesTags: ['Transfers'] }),
  confirmTransferTask: b.mutation<TransferDoc, { id: string; body: Versioned & { recipientName?: string; vehiclePlate?: string; driverName?: string; driverPhone?: string; note?: string; pickedLines?: { taskLineId: string; pickedQtyBase: string }[]; allocations?: { requestLineId: string; sourceBalanceId: string; qtyBase: string }[]; shortReason?: string; acceptedRackFit?: string; destinations?:{receiptLineId:string;locationId:string}[] } }>({ query: ({ id, body }) => ({ url: `/warehouse-transfers/tasks/${id}/confirm`, method: 'POST', body }), transformResponse: (r: Envelope<TransferDoc>) => r.data, invalidatesTags: ['Transfers','NativeStock'] }),
  cancelDraftDispatch:b.mutation<TransferDoc,{id:string;body:Versioned & {reason:string}}>({query:({id,body})=>({url:'/warehouse-transfers/dispatches/'+id+'/cancel',method:'POST',body}),transformResponse:(r:Envelope<TransferDoc>)=>r.data,invalidatesTags:['Transfers']}),
  // 30/11/2026: change the quantities of a draft dispatch (every line listed; 0 drops a line).
  updateDraftDispatch:b.mutation<TransferDoc,{id:string;body:Versioned & {lines:{lineId:string;qtyBase:string}[]}}>({query:({id,body})=>({url:'/warehouse-transfers/dispatches/'+encodeURIComponent(id),method:'PUT',body}),transformResponse:(r:Envelope<TransferDoc>)=>r.data,invalidatesTags:['Transfers','NativeStock','Orders']}),
  receiveTransfer: b.mutation<Envelope<CommandReceipt>, { id: string; body: Versioned & { lines: { dispatchLineId: string; locationId: string; qtyBase: string; qualityCode: 'GOOD' | 'DAMAGED'; damageReason?: string }[] } }>({ query: ({ id, body }) => ({ url: `/warehouse-transfers/dispatches/${encodeURIComponent(id)}/receipts`, method: 'POST', body }), invalidatesTags: ['Transfers', 'PurchaseOrders', 'NativeStock', 'WarehouseLocations', 'Lots', 'ReturnWorkflows'] }),
  closeTransfer: b.mutation<TransferDoc, { id: string; body: Versioned }>({ query: ({ id, body }) => ({ url: `/warehouse-transfers/${id}/close`, method: 'POST', body }), transformResponse: (r: Envelope<TransferDoc>) => r.data, invalidatesTags: ['Transfers'] }),
  closePartialTransfer: b.mutation<TransferDoc, { id: string; body: Versioned & { reason: string } }>({ query: ({ id, body }) => ({ url: `/warehouse-transfers/${id}/close-partial`, method: 'POST', body }), transformResponse: (r: Envelope<TransferDoc>) => r.data, invalidatesTags: ['Transfers'] }),
  cancelTransfer: b.mutation<TransferDoc, { id: string; body: Versioned & { reason: string } }>({ query: ({ id, body }) => ({ url: `/warehouse-transfers/${id}/cancel`, method: 'POST', body }), transformResponse: (r: Envelope<TransferDoc>) => r.data, invalidatesTags: ['Transfers'] }),
}) });

export const { usePutawayListQuery, usePutawaySuggestionsQuery, useLazyPutawaySuggestionsQuery, useReleasePutawayReservationMutation, usePickAssigneesQuery, useTransferPutawayTaskQuery,useLiveTransfersQuery, useLiveTransferQuery, useTransferOptionsQuery, useCreateTransferMutation,
  useReviewTransferMutation, useUpdateTransferMutation, useProposeTransferDifferenceMutation, useReviewTransferDifferenceMutation, useCreateDispatchMutation, useCreateRequirementMutation, useConfirmTransferTaskMutation, useReservePutawayDestinationsMutation,
  useCancelDraftDispatchMutation, useUpdateDraftDispatchMutation, useReceiveTransferMutation, useReceivableDispatchesQuery, useDispatchReceiptSourceQuery,
  useCloseTransferMutation, useClosePartialTransferMutation, useCancelTransferMutation } = api;
