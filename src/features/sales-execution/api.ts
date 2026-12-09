import { baseApi } from '@shared/lib';
export type Item = {
    _id: string;
    id?: string;
    productId: string;
    lotId?: string;
    productNameSnapshot: string;
    enteredUnit: string;
    enteredQty: string;
    baseUnitsPerUnit: string;
    qtyBase: string;
    /** Base unit the `*QtyBase` quantities are expressed in (document item snapshot). */
    baseUnitSnapshot?: string;
    unitSellingPrice?: string;
    lineAmount?: string;
    actualQtyBase?: string;
    grossIssuedQtyBase?: string;
    details: Record<string, string>;
};
export type Document = {
    id: string;
    _id: string;
    documentNo: string;
    workflowStatus: string;
    version: number;
    /** Server note, e.g. the shortage recorded when the request was created without enough free stock. */
    note?: string;
    createdAt: string;
    items: Item[];
    header: Record<string, string>;
    /** ISO 4217 code of a sales order; the price fields of its lines are in this currency. */
    currencyCode?: string;
    orderAmount?: string;
    source?: {
        sourceSystem: string;
        referenceNo: string;
        status: string;
    };
    evidence?: {
        id: string;
        originalName: string;
    }[];
    salesOrder?: { id: string; documentNo: string };
    deliverySchedule?: {
        documentNo: string;
        deliveries: { id: string; seq: number; plannedOn: string; warehouseId?: string; warehouseName?: string; status: string; lines?: { soLineId: string; qtyBase: string }[] }[];
    } | null;
    /** Per request line: ordered, delivered through goods issues, still to deliver, free stock of the lot and the shortage (base units). */
    lineProgress?: LineProgress[];
    /** Goods issues, delivery orders and issue requests that reference the request; any of them locks editing. */
    references?: { type: string; label: string; id: string; documentNo: string; workflowStatus: string; path: string }[];
    /** True while the request is open, has a delivery plan, no document references it and the viewer created it. */
    canEdit?: boolean;
    issueRequest?: { id: string; documentNo: string };
    failedDeliveryReceipts?: Document[];
    deliveryConfirmations?: Document[];
    paymentConfirmations?: { id: string; _id: string; workflowStatus: string; confirmedAt?: string; createdAt?: string }[];
    issueRequests?: Document[];
    outboundDeliveries?: Document[];
    goodsIssues?: Document[];
    tasks?: Document[];
    deliveryId?: string;
    reservations?: Reservation[];
    reopenedSources?: {
        id: string;
        receiptLineId: string;
        salesOrderLineId: string;
        issueRequestLineId: string;
        firstReceivedAt?: string | null;
        availableQtyBase: string;
        receiptDocumentNo: string;
    }[];
    cancellations?: {
        salesOrderLineId: string;
        cancelledQtyBase: string;
        reason: string;
    }[];
};
export type LineProgress = {
    lineId: string;
    lineNo: number;
    productId: string;
    lotId: string | null;
    lotCode?: string | null;
    productName: string;
    baseUnit?: string;
    enteredUnit: string;
    baseUnitsPerUnit: string;
    orderedQtyBase: string;
    issuedQtyBase: string;
    returnedUndeliveredQtyBase: string;
    deliveredQtyBase: string;
    cancelledQtyBase: string;
    remainingQtyBase: string;
    reservedQtyBase: string;
    availableQtyBase: string;
    shortageQtyBase: string;
    issues: { id: string; documentNo: string; workflowStatus: string; postedAt?: string | null; qtyBase: string }[];
};
export type Reservation = {
    firstReceivedAt?: string | null;
    _id: string;
    balanceId: string;
    reservedQty: string;
    consumedQty: string;
    releasedQty: string;
    movedQty: string;
    executionRef: {
        documentId: string;
        itemId: string;
    };
};
export type Options = {
    units?: { id: string; code: string; name: string; isCarton: boolean }[];
    conversions?: { productId: string; productBatchId?: string | null; uomId: string; basePerUnit: string }[];
    customers: {
        id: string;
        code: string;
        name: string;
    }[];
    products: {
        id: string;
        name: string;
        sku: string;
        baseUnit: string;
    }[];
    batches: {
        id: string;
        productId: string;
        manufacturerLot: string;
        piecesPerCarton: number;
    }[];
    warehouses: {
        id: string;
        name: string;
        code: string;
    }[];
    locations: {
        id: string;
        warehouseId: string;
        code: string;
        locationType: string;
        lockedByStocktake?: boolean;
    }[];
    holdingPoints: {
        id: string;
        locationId: string;
    }[];
    balances: {
        id: string;
        holdingPointId: string;
        batchId: string;
        version: number;
        availableQtyBase: string;
        /** Stock in a location frozen by a stocktake: `availableQtyBase` is 0 and it must not be offered. */
        lockedByStocktake?: boolean;
        quantityBase: string;
        firstReceivedAt?: string | null;
    }[];
};
export type List = {
    items: Document[];
    total: number;
    page: number;
    limit: number;
};
type Envelope<T> = {
    data: T;
};
export const executionApi = baseApi.injectEndpoints({ endpoints: b => ({
        executionList: b.query<List, {
            resource: string;
            page?: number;
            q?: string;
            status?: string;
        }>({ query: ({ resource, ...params }) => ({ url: resource, params: { limit: 20, ...params } }), transformResponse: (r: Envelope<List>) => r.data, providesTags: ['Orders'] }),
        executionDocument: b.query<Document, {
            resource: string;
            id: string;
        }>({ query: ({ resource, id }) => `${resource}/${id}`, transformResponse: (r: Envelope<Document>) => r.data, providesTags: ['Orders'] }),
        salesExecutionOptions: b.query<Options, void>({ query: () => '/sales-orders/options', transformResponse: (r: Envelope<Options>) => r.data, providesTags: ['Orders'] }),
        salesEvidence: b.query<{
            url: string;
            expiresAt: string;
        }, {
            id: string;
            evidenceId: string;
        }>({ query: ({ id, evidenceId }) => '/sales-orders/' + id + '/evidence/' + evidenceId, transformResponse: (r: Envelope<{
                url: string;
                expiresAt: string;
            }>) => r.data, keepUnusedDataFor: 0 }),
        salesSourceUpload: b.mutation<{
            receipt: string;
        }, FormData>({ query: body => ({ url: '/sales-orders/source-evidence', method: 'POST', body }), transformResponse: (r: Envelope<{
                receipt: string;
            }>) => r.data }),
    }) });
export const { useExecutionListQuery, useExecutionDocumentQuery, useSalesExecutionOptionsQuery, useSalesSourceUploadMutation, useLazySalesEvidenceQuery } = executionApi;
