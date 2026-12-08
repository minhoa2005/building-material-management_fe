import { http, HttpResponse } from 'msw';

// Mock API data for the Phase 5 tests (PLAN 07/12/2026 bản 16, 5.B, 5.C). Shapes follow the BE contract of
// GET /purchase-orders/:id (sourceMode, canManage, draftEdit.products) and the new option endpoints.
export const wrap = (data: unknown) => HttpResponse.json({ success: true, data });

export const PERMS_DIRECT = ['purchase_order:read', 'purchase_order:direct', 'supplier:read'];
export const PERMS_ACCOUNTANT = ['purchase_order:read', 'purchase_order:create', 'purchase_order:update', 'purchase_order:direct', 'supplier:read', 'replenishment_request:read'];
export const PERMS_WAREHOUSE = ['purchase_order:read', 'goods_receipt_inspection:read', 'goods_receipt_inspection:create'];

// Distinctive price so the formatted value (123.456) is easy to find.
export const PRICE = '123456';

const item = {
  _id: 'line-1', lineNo: 1, productId: 'p1', productNameSnapshot: 'Gạch 60x60', productSkuSnapshot: 'SKU-1',
  enteredUnit: 'BOX', enteredQty: '2', baseUnitSnapshot: 'PIECE', baseUnitsPerUnit: '4', qtyBase: '8',
  priceUnit: 'PIECE', priceUnitsPerBase: '1', unitPurchasePrice: PRICE, lineAmount: String(Number(PRICE) * 8),
};

export function order(overrides: Record<string, unknown> = {}) {
  return {
    _id: 'po-d', id: 'po-d', documentNo: 'PO-WH1-261208-001', version: 3, workflowStatus: 'DRAFT',
    sourceMode: 'DIRECT', canManage: true, cancellable: true, returnableToDraft: false, reopenable: false,
    header: { warehouseId: 'wh1', supplierId: 'sup1', supplierSnapshot: { code: 'NCC1', name: 'NCC Một' }, expectedOn: '2026-12-20T00:00:00.000Z' },
    warehouse: { id: 'wh1', code: 'WH1', name: 'Kho Một' },
    items: [item],
    quantities: [{ lineId: 'line-1', orderedQtyBase: '8', receivedQtyBase: '0', cancelledQtyBase: '0', outstandingQtyBase: '8', openDraftCommitmentQtyBase: '0', quantityState: 'KNOWN' }],
    totalAmount: item.lineAmount,
    draftEdit: {
      lines: [{ id: 'line-1', productId: 'p1', enteredQty: '2', enteredUomCode: 'BOX', baseUnitsPerUnit: '4', baseUnitSnapshot: 'PIECE', enteredUomIsCarton: true, priceUnit: 'PIECE', unitPurchasePrice: PRICE, note: null }],
      products: [productDetail],
    },
    createdAt: '2026-12-08T03:00:00.000Z',
    ...overrides,
  };
}

/** A PO raised from an RR (sourceMode RR). Owner reads it but cannot manage it (D16). */
export const rrOrder = (overrides: Record<string, unknown> = {}) => order({
  _id: 'po-rr', id: 'po-rr', documentNo: 'PO-WH1-261208-002', sourceMode: 'RR', replenishmentRequestId: 'rr1',
  workflowStatus: 'OPEN', canManage: false, cancellable: true, returnableToDraft: true, draftEdit: null, ...overrides,
});

export const summary = (po: ReturnType<typeof order>) => ({
  purchaseOrder: { id: po.id, documentNo: po.documentNo, workflowStatus: po.workflowStatus, version: po.version },
  poVersion: po.version,
  quantities: (po.quantities as Array<Record<string, unknown>>).map((q) => ({ ...q, snapshot: (po.items as unknown[])[0] })),
  documents: [], tripCount: 0, openWork: { draftInspections: 0, draftReceipts: 0 },
});

export const uoms = { items: [
  { code: 'BOX', name: 'Hộp', isCarton: true, isActive: true },
  { code: 'PIECE', name: 'Viên', isCarton: false, isActive: true },
] };

export const productDetail = {
  id: 'p1', sku: 'SKU-1', name: 'Gạch 60x60', baseUnit: 'PIECE', wholeBaseUnits: true, lengthMm: '600', widthMm: '600',
  units: [
    { code: 'BOX', name: 'Hộp', isCarton: true, baseUnitsPerUnit: '4' },
    { code: 'PIECE', name: 'Viên', isCarton: false, baseUnitsPerUnit: '1' },
  ],
  priceUnits: [{ code: 'PIECE', name: 'Viên', priceUnitsPerBase: '1' }],
  defaultPriceUnit: 'PIECE',
};

/** Handlers for the PO detail page of one order. */
export const detailHandlers = (po: ReturnType<typeof order>) => [
  http.get(`*/purchase-orders/${po.id}`, () => wrap(po)),
  http.get(`*/purchase-orders/${po.id}/receiving-summary`, () => wrap(summary(po))),
  http.get('*/uoms/lookup', () => wrap(uoms)),
];

export const directOptionHandlers = () => [
  http.get('*/purchase-orders/warehouse-options', () => wrap({ warehouses: [{ id: 'wh1', code: 'WH1', name: 'Kho Một' }] })),
  http.get('*/purchase-orders/product-options', () => wrap({ items: [{ id: 'p1', sku: 'SKU-1', name: 'Gạch 60x60' }] })),
  http.get('*/purchase-orders/product-options/p1', () => wrap(productDetail)),
  http.get('*/suppliers/names', () => wrap([{ id: 'sup1', name: 'NCC Một' }])),
  http.get('*/uoms/lookup', () => wrap(uoms)),
];
