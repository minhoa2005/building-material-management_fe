import { baseApi } from '@shared/lib';

export type DocumentSummary = { id: string; documentNo: string; documentKind: string; status: string; version: number; createdAt?: string };
export type OutboundLine = { id: string; productId: string; productName: string; qtyBase: string; grossIssuedQtyBase: string;
  returnedFailedDeliveryQtyBase: string; netIssuedQtyBase: string; deliveredQtyBase: string; issueRequestLineId: string; salesOrderLineId: string };
export type OutboundDetail = DocumentSummary & { warehouseId: string; plannedOn?: string; issueRequest: DocumentSummary;
  salesOrder: DocumentSummary; lines: OutboundLine[]; goodsIssues: DocumentSummary[]; deliveryConfirmations: DocumentSummary[];
  failedDeliveryReceipts: DocumentSummary[]; tasks: DocumentSummary[];
  reservations: { id: string; executionLineId: string; qtyBase: string; status: string }[];
  commitmentTransfers: { id: string; qtyBase: string; fromOdLineId: string; toOdLineId: string }[] };
export type OutboundListItem = DocumentSummary & { warehouseId: string; salesOrderId: string; issueRequestId: string;
  lines: Pick<OutboundLine, 'id' | 'productId' | 'qtyBase' | 'grossIssuedQtyBase' | 'netIssuedQtyBase' | 'deliveredQtyBase'>[] };
export type SalesOrderDetail = DocumentSummary & { customerId: string; neededOn: string; deliveryAddress: string;
  lines: { id: string; productName: string; qtyBase: string; enteredQty: string; conversionSnapshot: string; requiredTone: string | null; requiredCalibre: string | null }[];
  issueRequests: DocumentSummary[]; outboundDeliveries: OutboundDetail[] };
type Envelope<T> = { success: boolean; data: T; message: string };
export type OutboundFilters = { page?: number; limit?: number; q?: string; status?: string; warehouseId?: string; salesOrderId?: string; issueRequestId?: string };
export const warehouseOutboundApi = baseApi.injectEndpoints({ endpoints: (build) => ({
  getWarehouseOutboundList: build.query<{ items: OutboundListItem[]; total: number; page: number; limit: number }, OutboundFilters | void>({
    query: (filters) => {
      const raw = filters || {};
      const params: Record<string, unknown> = {
        page: raw.page || 1,
        limit: raw.limit || 20,
      };
      if (raw.q && raw.q.trim()) {
        params.q = raw.q.trim();
      }
      if (raw.status && raw.status !== 'ALL') {
        params.status = raw.status;
      }
      if (raw.warehouseId) params.warehouseId = raw.warehouseId;
      if (raw.salesOrderId) params.salesOrderId = raw.salesOrderId;
      if (raw.issueRequestId) params.issueRequestId = raw.issueRequestId;
      return { url: '/outbound-deliveries', params };
    },
    transformResponse: (response: Envelope<{ items: OutboundListItem[]; total: number; page: number; limit: number }>) => response.data,
  }),
  getWarehouseOutboundDetail: build.query<OutboundDetail, string>({
    query: (id) => `/outbound-deliveries/${id}`,
    transformResponse: (response: Envelope<OutboundDetail>) => response.data,
  }),
  getWarehouseSalesOrderDetail: build.query<SalesOrderDetail, string>({
    query: (id) => `/sales-orders/${id}`,
    transformResponse: (response: Envelope<SalesOrderDetail>) => response.data,
  }),
}) });
export const { useGetWarehouseOutboundListQuery, useGetWarehouseOutboundDetailQuery, useGetWarehouseSalesOrderDetailQuery } = warehouseOutboundApi;
