import { http, HttpResponse } from 'msw';

// Mock API data for the Phase 4 receiving tests (PLAN 07/12/2026, 4.D). Shapes follow the BE contract:
// GET /purchase-orders/:id/inspection-context, GET /uoms/lookup, GET /goods-inspections/:id.
export const wrap = (data: unknown) => HttpResponse.json({ success: true, data });

export const PERMS_RECEIVE = [
  'goods_receipt_inspection:read',
  'goods_receipt_inspection:create',
  'goods_receipt_inspection:update',
  'goods_receipt_inspection:post',
  'purchase_order:read',
];

export const purchaseOrder = { id: 'po', _id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'PARTIAL', header: { warehouseId: 'wh1' } };

// PO line: 10 Hộp x 10 Viên = 100 Viên, 30 Viên already received.
export const context = {
  purchaseOrder: {
    ...purchaseOrder,
    items: [{ _id: 'po-line', lineNo: 1, productId: 'product', enteredUnit: 'BOX', enteredQty: '10', baseUnitsPerUnit: '10', qtyBase: '100', piecesPerCarton: 10 }],
  },
  quantities: [{ lineId: 'po-line', orderedQtyBase: '100', receivedQtyBase: '30', cancelledQtyBase: '0', outstandingQtyBase: '70', openDraftCommitmentQtyBase: '0', acceptanceHeadroomQtyBase: '70' }],
  locations: [{ _id: 'yard', id: 'yard', code: 'IN-A', locationType: 'RECEIVING', isActive: true }],
  batches: [{ _id: 'lot', id: 'lot', productId: 'product', manufacturerLot: 'Lô A', piecesPerCarton: 10, identificationStatus: 'VERIFIED' }],
  products: [{ id: 'product', sku: 'SKU-1', name: 'Gạch 60x60', baseUnit: 'PIECE', baseUnitAvailable: true, wholeBaseUnits: true, lengthMm: '600', widthMm: '600', heightMm: '10' }],
  cartonUnits: ['BOX'],
  inactiveCartonUnits: [],
};

export const uoms = { items: [
  { code: 'BOX', name: 'Hộp', isCarton: true, isActive: true },
  { code: 'PIECE', name: 'Viên', isCarton: false, isActive: true },
] };

export function inspectionDoc(overrides: Record<string, unknown> = {}) {
  return {
    _id: 'ins1', id: 'ins1', documentNo: 'INS-1', version: 1, workflowStatus: 'DRAFT', displayStatus: 'DRAFT',
    purchaseOrderId: 'po',
    header: { purchaseOrderId: 'po', warehouseId: 'wh1', arrivedAt: '2026-12-08T03:00:00.000Z', deliveryReference: 'SG-01' },
    items: [{ _id: 'ins-line', lineNo: 1, purchaseOrderItemId: 'po-line', productId: 'product', lotId: 'lot', enteredQty: '2', enteredUnit: 'BOX', qtyBase: '20' }],
    capabilities: { update: true, cancel: true, receive: true },
    receipts: [],
    ...overrides,
  };
}

export const baseHandlers = () => [
  http.get('*/purchase-orders/po', () => wrap(purchaseOrder)),
  http.get('*/purchase-orders/po/inspection-context', () => wrap(context)),
  http.get('*/purchase-orders', () => wrap({ items: [purchaseOrder], total: 1, page: 1, limit: 100 })),
  http.get('*/uoms/lookup', () => wrap(uoms)),
];
