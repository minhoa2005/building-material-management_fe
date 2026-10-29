import { HttpResponse, http, type HttpHandler } from 'msw';
import { handlers as orderHandlers } from '../../../mocks/handlers';

export const mockReplenishmentItem = {
  id: '671e00000000000000000001',
  documentNo: 'RR-20261027-0001',
  workflowStatus: 'SUBMITTED',
  version: 1,
  warehouse: {
    id: '671e00000000000000000011',
    code: 'WH-HN',
    name: 'Kho Hà Nội (Kho Tổng)',
  },
  createdBy: {
    id: '671e00000000000000000021',
    fullName: 'Nguyễn Văn Kinh Doanh',
  },
  createdAt: '2026-10-27T10:00:00.000Z',
  neededOn: '2026-10-30T00:00:00.000Z',
  lineCount: 1,
  linePreview: [
    {
      id: '671e00000000000000000031',
      lineNo: 1,
      product: {
        id: '671e00000000000000000041',
        sku: 'TILE-PRIM-80',
        name: 'Gạch Prime Khắc Kim 80x80',
        isActive: true,
      },
      enteredQty: '50',
      enteredUom: { id: 'uom-1', code: 'BOX', name: 'Thùng' },
      conversionId: 'conv-1',
      conversionVersion: 1,
      conversionSnapshot: '1.44',
      qtyBase: '72',
      baseUom: { id: 'uom-2', code: 'M2', name: 'Mét vuông' },
    },
  ],
  latestDecision: null,
};

export const mockReplenishmentDetail = {
  ...mockReplenishmentItem,
  updatedAt: '2026-10-27T10:05:00.000Z',
  submittedBy: {
    id: '671e00000000000000000021',
    fullName: 'Nguyễn Văn Kinh Doanh',
  },
  submittedAt: '2026-10-27T10:05:00.000Z',
  triggerReason: 'Thiếu hàng giao đợt 1 đơn DH-2026-001',
  note: 'Cần ưu tiên chuyển hàng trước ngày 30/10',
  lines: [
    {
      ...mockReplenishmentItem.linePreview[0],
      approvedQtyBase: null,
      reasonNote: 'Cung cấp cho công trình Gamuda',
      quantityAdjustmentReason: null,
      source: {
        triggerType: 'SALES_SHORTAGE',
        sourceSalesOrderLineId: '671e00000000000000000051',
        sourceSalesOrderVersion: 1,
        references: [
          {
            lineId: '671e00000000000000000051',
            documentKind: 'SALES_ORDER',
            access: 'READABLE',
            document: {
              id: '671e00000000000000000061',
              documentKind: 'SALES_ORDER',
              access: 'READABLE',
              documentNo: 'SO-202610-001',
              workflowStatus: 'CONFIRMED',
              version: 1,
            },
          },
        ],
      },
      evaluationSnapshot: {
        evaluationKey: 'eval-101',
        evaluatedAt: '2026-10-27T10:00:00.000Z',
        suggestedQtyBase: '72',
        availableQtyBase: '10',
        otherWarehouseCoverageQtyBase: '0',
        remainingDemandQtyBase: '72',
        reservedForDemandQtyBase: '0',
        onHandCoverageQtyBase: '10',
        incomingCoverageQtyBase: '0',
        pendingRequestCoverageQtyBase: '0',
        minimumQtyBase: '20',
        targetQtyBase: '100',
      },
      currentStock: {
        warehouseId: '671e00000000000000000011',
        productId: '671e00000000000000000041',
        scope: 'PRODUCT_WAREHOUSE',
        baseUom: { id: 'uom-2', code: 'M2', name: 'Mét vuông' },
        availableQtyBase: '15.5',
        computedAt: '2026-10-28T09:00:00.000Z',
      },
    },
  ],
  latestDecision: null,
  approvalHistory: [
    {
      id: 'app-01',
      documentVersion: 1,
      isForCurrentVersion: true,
      decisionKind: 'REPLENISHMENT_APPROVAL',
      decision: 'APPROVE',
      requestedBy: { id: 'user-01', fullName: 'Nguyễn Văn Kinh Doanh' },
      decidedBy: { id: 'owner-01', fullName: 'Chủ Cửa Hàng' },
      decidedAt: '2026-10-27T11:00:00.000Z',
      reason: 'Đã duyệt theo yêu cầu tiến độ',
      lines: [
        {
          lineId: '671e00000000000000000031',
          approvedQtyBase: '72',
          outcome: 'APPROVE',
        },
      ],
    },
  ],
  reservations: [],
  allocations: [],
  purchaseReferences: [
    {
      id: 'po-101',
      documentKind: 'PO',
      access: 'READABLE',
      documentNo: 'PO-202610-001',
      workflowStatus: 'SUBMITTED',
      version: 1,
    },
  ],
  sourceLineLinks: [],
  purchaseLineLinks: [],
  sourceDocumentLinks: [],
};

export const handlers: HttpHandler[] = [
  ...orderHandlers,
  http.post('http://localhost:8080/api/v1/notifications/new-cases', () =>
    HttpResponse.json({ result: { items: [], totalCount: 0, unreadCount: 0 } }),
  ),
  http.post('http://localhost:8080/api/v1/notifications/messages', () =>
    HttpResponse.json({ result: { items: [], totalCount: 0, unreadCount: 0 } }),
  ),
  http.get('*/replenishments', () => {
    return HttpResponse.json({
      success: true,
      data: {
        items: [mockReplenishmentItem],
        total: 1,
        page: 1,
        limit: 10,
      },
    });
  }),
  http.get('*/replenishments/:id', ({ params }) => {
    const { id } = params;
    if (typeof id === 'string' && id.startsWith('rep-')) {
      return HttpResponse.json({ success: false, message: 'Not found in API' }, { status: 404 });
    }
    return HttpResponse.json({
      success: true,
      data: {
        ...mockReplenishmentDetail,
        id: String(id),
      },
    });
  }),
];
