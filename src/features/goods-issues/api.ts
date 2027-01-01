import { baseApi } from '@shared/lib';
import type { ProductSpecInfo } from '@shared/components';

export type IssueItem = { _id: string; productId: string; productNameSnapshot: string; baseUnitSnapshot: string; qtyBase: string; note?: string;
  productSpec?: ProductSpecInfo;
  lotSpec?: { piecesPerCarton?: number | null } | null;
  packagingSnapshot?: { baseUnitsPerPackage?: string };
  enteredQty: string; enteredUnit: string; enteredUnitName?: string; baseUnitsPerUnit: string; baseUnitName?: string; lotLabel: string; sourceLocations: string[]; stagingLocations: string[]; preparedQtyBase: string | null; issuedQtyBase: string;
  /** Direct sales issue: quantity the customer takes, editable after handover until completion. */
  deliveredQtyBase?: string | null };
type DocumentRef = { id: string; documentNo: string };
export type IssueTask = DocumentRef & { workflowStatus: string; version: number; canConfirm: boolean;
  items: { _id: string; productNameSnapshot: string; lotLabel: string; sourceLocation: string; stagingLocation: string; qtyBase: string; actualQtyBase: string; baseUnitSnapshot: string }[] };
export type GoodsIssue = DocumentRef & { workflowStatus: string; version: number; createdAt: string; occurredAt?: string; postedAt?: string; note?: string; cancelReason?: string;
  header: { issueKind: 'SALE' | 'OTHER' | 'SUPPLIER_RETURN' | 'SUPPLIER_CUSTODY_RELEASE' | 'TRANSFER'; referenceNo?: string; reasonText?: string; customerName?: string; customerPhone?: string; fulfillmentMode?: 'DIRECT'; issuedToName?: string; completedAt?: string; recipientName?: string; plannedDeliveryOn?: string | null }; manualReference?: boolean;
  customerRequest?: (DocumentRef & { customerName?: string }) | null;
  supplierReturn?: DocumentRef; supplierName?: string;
  warehouse: { id: string; code: string; name: string }; deliveryOrder: DocumentRef | null; issueRequest: DocumentRef | null; salesOrder: DocumentRef | null;
  stockSources?: { id: string; productId: string; lotLabel: string; location: string; availableQtyBase: string }[];
  items: IssueItem[]; tasks: IssueTask[]; stagingLocations: { id: string; code: string }[];
  capabilities: { canEdit: boolean; canCancel: boolean; canApprove?: boolean; canCreatePicking: boolean; canPost: boolean; canConfirmCustomer?: boolean; canReceiveUndelivered?: boolean; canSetDelivered?: boolean; canComplete?: boolean };
  customerReceipts?: { _id: string; issueLineId: string; quantityBase: string; recipientName: string; receivedAt: string }[];
  undeliveredReceipts?: DocumentRef[];
  handovers?: { documentNo: string; header: { recipientName: string; vehiclePlate?: string; handedOverAt: string } }[] };
export type IssueOptions = { deliveries?: DocumentRef[]; delivery?: DocumentRef & { version: number };
  salesOnly?: boolean; availableByProduct?: Record<string, string>; warehouses?: { id: string; code: string; name: string }[]; products?: { id: string; sku: string; name: string; baseUnit: string; baseUnitName?: string; wholeBaseUnits: boolean }[];
  conversions?: { id: string; productId: string; unit: string; basePerUnit: string; isArea?: boolean }[];
  lines: { reservationId: string; productName: string; lotLabel: string; sourceLocation: string; baseUnit: string; remainingQtyBase: string }[] };
export type IssueFilters = { salesOrderId?: string; warehouseId?: string; page: number; limit?: number; q?: string; sourceRequest?: string; status?: string; from?: string; to?: string; deliveryFrom?: string; deliveryTo?: string; issueKind?: string };
export type Versioned = { idempotencyKey: string; expectedVersion: number };
type Envelope<T> = { data: T };
const api = baseApi.injectEndpoints({ endpoints: b => ({
  directIssueOptions: b.query<DirectOptions, void>({ query: () => '/goods-issues/direct-options', transformResponse: (r: Envelope<DirectOptions>) => r.data, providesTags: ['Orders', 'NativeStock'] }),
  goodsIssues: b.query<{ items: GoodsIssue[]; total: number }, IssueFilters>({ query: ({ limit = 20, ...params }) => ({ url: '/goods-issues', params: { ...params, limit } }), transformResponse: (r: Envelope<{ items: GoodsIssue[]; total: number }>) => r.data, providesTags: ['Orders'] }),
  goodsIssue: b.query<GoodsIssue, string>({ query: id => `/goods-issues/${encodeURIComponent(id)}`, transformResponse: (r: Envelope<GoodsIssue>) => r.data, providesTags: ['Orders'] }),
  goodsIssueOptions: b.query<IssueOptions, { warehouseId?: string }>({ query: params => ({ url: '/goods-issues/other-options', params }), transformResponse: (r: Envelope<IssueOptions>) => r.data, providesTags: (_result, _error, { warehouseId }) => warehouseId ? ['NativeStock'] : ['Orders'] }),
  createGoodsIssue: b.mutation<{ id: string }, Versioned & { warehouseId: string; issueKind: 'OTHER'; referenceNo: string; reasonText: string; note?: string; lines: { productId: string; quantity: string; conversionId?: string; note?: string }[] }>({ query: body => ({ url: '/goods-issues', method: 'POST', body }), transformResponse: (r: Envelope<{ id: string }>) => r.data, invalidatesTags: ['Orders', 'NativeStock'] }),
  updateGoodsIssue: b.mutation<{ id: string }, { id: string; body: Versioned & { note: string; lines: { lineId: string; qtyBase: string }[] } }>({ query: ({ id, body }) => ({ url: `/goods-issues/${encodeURIComponent(id)}`, method: 'PUT', body }), transformResponse: (r: Envelope<{ id: string }>) => r.data, invalidatesTags: ['Orders', 'NativeStock'] }),
  goodsIssueCommand: b.mutation<{ id: string }, { id: string; action: 'post' | 'cancel' | 'picking-tasks' | 'approve'; body: Versioned & { recipientName?: string; vehiclePlate?: string; reason?: string; destinations?: { lineId: string; locationId: string }[]; allocations?: { lineId: string; sourceBalanceId: string; locationId: string; qtyBase: string }[] } }>({ query: ({ id, action, body }) => ({ url: `/goods-issues/${encodeURIComponent(id)}/${action}`, method: 'POST', body }), transformResponse: (r: Envelope<{ id: string }>) => r.data, invalidatesTags: ['Orders', 'NativeStock'] }),
  confirmIssuePicking: b.mutation<{ id: string }, { id: string; body: Versioned & { lines: { lineId: string; qtyBase: string }[] } }>({ query: ({ id, body }) => ({ url: `/picking-tasks/${encodeURIComponent(id)}/confirm`, method: 'POST', body }), transformResponse: (r: Envelope<{ id: string }>) => r.data, invalidatesTags: ['Orders', 'NativeStock'] }),
}) });
export const { useGoodsIssuesQuery, useGoodsIssueQuery, useGoodsIssueOptionsQuery, useCreateGoodsIssueMutation, useUpdateGoodsIssueMutation, useGoodsIssueCommandMutation, useConfirmIssuePickingMutation } = api;
export const { useDirectIssueOptionsQuery } = api;
export type DirectOptions = { warehouses: { id: string; code: string; name: string }[]; orders: { id: string; documentNo: string; version: number; customerName?: string | null; lines: { id: string; productId: string; lotId?: string; lotCode?: string | null; name: string; unit: string; enteredUnit?: string; baseUnitsPerUnit?: string; orderedQtyBase?: string; remainingQtyBase: string; heldByBalance?: Record<string, string> }[] }[]; stockSources: { id: string; productId: string; lotId: string; warehouseId: string; label: string; availableQtyBase: string }[] };
