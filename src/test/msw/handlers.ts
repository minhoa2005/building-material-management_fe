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
  hasPurchaseOrder: false,
  poCreated: false,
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

export const mockApprovedReplenishmentItem = {
  id: '671e00000000000000000002',
  documentNo: 'RR-20261027-0002',
  workflowStatus: 'APPROVED',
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
  hasPurchaseOrder: false,
  poCreated: false,
  linePreview: [
    {
      id: '671e00000000000000000032',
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
  latestDecision: {
    id: '671e00000000000000000071',
    documentVersion: 1,
    isForCurrentVersion: true,
    decisionKind: 'REPLENISHMENT_APPROVAL',
    decision: 'APPROVE',
    requestedBy: null,
    decidedBy: null,
    decidedAt: '2026-10-27T11:00:00.000Z',
    reason: 'Duyệt mua hàng demo',
  },
};

export const mockApprovedReplenishmentDetail = {
  ...mockApprovedReplenishmentItem,
  updatedAt: '2026-10-27T11:00:00.000Z',
  submittedBy: {
    id: '671e00000000000000000021',
    fullName: 'Nguyễn Văn Kinh Doanh',
  },
  submittedAt: '2026-10-27T10:05:00.000Z',
  triggerReason: 'Thiếu hàng đơn bán',
  note: 'Cần bổ sung',
  lines: [
    {
      ...mockApprovedReplenishmentItem.linePreview[0],
      approvedQtyBase: '72',
      reasonNote: 'Cần bổ sung cho dự án',
      quantityAdjustmentReason: null,
      source: {
        triggerType: 'MANUAL_OTHER',
        references: [],
      },
      evaluationSnapshot: {},
      currentStock: {},
    },
  ],
  approvalHistory: [mockApprovedReplenishmentItem.latestDecision],
  purchaseReferences: [],
  sourceLineLinks: [],
  purchaseLineLinks: [],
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
  http.get('*/custody-receipts', () => HttpResponse.json({ success: true, data: { items: [], total: 0, page: 1, limit: 10 } })),
  http.get('*/putaway-tasks', () => HttpResponse.json({ success: true, data: { items: [], total: 0, page: 1, limit: 10 } })),
  http.get('*/goods-receipts', () => HttpResponse.json({ success: true, data: { items: [], total: 0, page: 1, limit: 10 } })),
  http.get('*/warehouses', () => HttpResponse.json({ success: true, data: { warehouses: [] } })),
  http.get('*/warehouse-locations', () => HttpResponse.json({ success: true, data: { items: [], total: 0, page: 1, limit: 10 } })),
  ...orderHandlers,
  http.post('http://localhost:8080/api/v1/notifications/new-cases', () =>
    HttpResponse.json({ result: { items: [], totalCount: 0, unreadCount: 0 } }),
  ),
  http.post('http://localhost:8080/api/v1/notifications/messages', () =>
    HttpResponse.json({ result: { items: [], totalCount: 0, unreadCount: 0 } }),
  ),
  http.get('*/replenishments', ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const items =
      status === 'APPROVED'
        ? [mockApprovedReplenishmentItem]
        : [mockReplenishmentItem, mockApprovedReplenishmentItem];
    return HttpResponse.json({
      success: true,
      data: {
        items,
        total: items.length,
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
    if (id === mockApprovedReplenishmentItem.id) {
      return HttpResponse.json({
        success: true,
        data: mockApprovedReplenishmentDetail,
      });
    }
    return HttpResponse.json({
      success: true,
      data: {
        ...mockReplenishmentDetail,
        id: String(id),
      },
    });
  }),
  http.post('*/replenishments/evaluate', async ({ request }) => {
    const body = (await request.json()) as { lines?: Array<{ productId?: string; source?: Record<string, unknown> }> };
    const lines = body?.lines || [];
    return HttpResponse.json({
      success: true,
      data: lines.map((l, index: number) => ({
        lineNo: index + 1,
        productId: l.productId,
        source: l.source || { triggerType: 'MANUAL_OTHER' },
        availableQtyBase: '10',
        minimumQtyBase: '20',
        targetQtyBase: '100',
        pendingRequestQtyBase: '0',
        relatedRequests: [],
        incomingQtyBase: '0',
        incomingPurchaseOrders: [],
        otherWarehouseAvailableQtyBase: '0',
        restrictedOtherWarehouseQtyBase: '0',
        otherWarehouseOptions: [],
        warnings: [],
        warningRequired: false,
        evaluatedAt: new Date().toISOString(),
      })),
    });
  }),
  http.get('*/replenishments/options', () => {
    return HttpResponse.json({
      success: true,
      data: {
        warehouses: [
          { id: '671e00000000000000000011', code: 'WH-HN', name: 'Kho Hà Nội (Kho Tổng)', isActive: true },
        ],
        products: [
          {
            id: '671e00000000000000000041',
            sku: 'TILE-PRIM-80',
            name: 'Gạch Prime Khắc Kim 80x80',
            isActive: true,
            baseUom: { id: 'uom-2', code: 'M2', name: 'Mét vuông' },
            conversions: [
              {
                id: 'conv-1',
                version: 1,
                uom: { id: 'uom-1', code: 'BOX', name: 'Thùng' },
                factor: '1.44',
                isCurrent: true,
              },
            ],
          },
        ],
      },
    });
  }),
  http.get('*/products', () => {
    return HttpResponse.json({
      success: true,
      data: {
        items: [
          {
            id: '671e00000000000000000041',
            sku: 'TILE-PRIM-80',
            name: 'Gạch Prime Khắc Kim 80x80',
            category: 'FLOOR',
            brand: 'PRIME',
            material: 'PORCELAIN',
            surface: 'GLOSSY',
            lengthMm: 800,
            widthMm: 800,
            thicknessMm: 9,
            isActive: true,
            version: 1,
            baseUom: { id: 'uom-2', code: 'M2', name: 'Mét vuông' },
          },
        ],
        total: 1,
        page: 1,
        limit: 10,
      },
    });
  }),
  http.get('*/products/:id', ({ params }) => {
    return HttpResponse.json({
      success: true,
      data: {
        id: String(params.id),
        sku: 'TILE-PRIM-80',
        name: 'Gạch Prime Khắc Kim 80x80',
        category: 'FLOOR',
        brand: 'PRIME',
        material: 'PORCELAIN',
        surface: 'GLOSSY',
        lengthMm: 800,
        widthMm: 800,
        thicknessMm: 9,
        origin: 'VIETNAM',
        description: 'Gạch lát sàn cao cấp',
        isActive: true,
        version: 1,
        baseUom: { id: 'uom-2', code: 'M2', name: 'Mét vuông' },
        currentConversion: {
          id: 'conv-1',
          version: 1,
          uom: { id: 'uom-1', code: 'BOX', name: 'Thùng' },
          factor: '1.44',
          effectiveFrom: '2026-01-01T00:00:00.000Z',
        },
        policies: [],
      },
    });
  }),
  http.get('*/products/:id/conversions', () => {
    return HttpResponse.json({
      success: true,
      data: [
        {
          id: 'conv-1',
          version: 1,
          uom: { id: 'uom-1', code: 'BOX', name: 'Thùng' },
          factor: '1.44',
          effectiveFrom: '2026-01-01T00:00:00.000Z',
          effectiveTo: null,
          isCurrent: true,
          verificationRef: 'REF-VERIFY-01',
        },
      ],
    });
  }),
  http.get('*/products/:id/warehouse-policies', () => {
    return HttpResponse.json({
      success: true,
      data: [
        {
          id: 'pol-1',
          warehouseId: '671e00000000000000000011',
          warehouse: { id: '671e00000000000000000011', code: 'WH-HN', name: 'Kho Hà Nội' },
          minimumStockBase: '50',
          targetStockBase: '100',
          version: 1,
          updatedAt: '2026-10-27T10:00:00.000Z',
        },
      ],
    });
  }),
  http.get('*/lots', () => {
    return HttpResponse.json({
      success: true,
      data: {
        items: [
          {
            id: 'lot-01',
            lotNumber: 'LOT-202610-001',
            supplierLotNumber: 'SUP-LOT-99',
            productId: '671e00000000000000000041',
            product: { id: '671e00000000000000000041', sku: 'TILE-PRIM-80', name: 'Gạch Prime 80x80' },
            colorTone: 'TONE-01',
            calibre: 'CAL-A',
            verificationStatus: 'VERIFIED',
            version: 1,
            createdAt: '2026-10-27T10:00:00.000Z',
            hasStockInAssignedWarehouse: true,
          },
        ],
        total: 1,
        page: 1,
        limit: 10,
      },
    });
  }),
  http.get('*/lots/:id/movements', () => {
    return HttpResponse.json({
      success: true,
      data: {
        items: [
          {
            id: 'mov-01',
            occurredAt: '2026-10-27T10:00:00.000Z',
            documentType: 'RECEIPT',
            documentNo: 'PN-202610-001',
            quantity: 50,
            warehouseName: 'Kho Tổng',
            notes: 'Nhập kho đợt 1',
          },
        ],
        total: 1,
        page: 1,
        limit: 50,
      },
    });
  }),
  http.get('*/lots/:id', ({ params }) => {
    if (params.id === 'non-existent-lot-999') {
      return new HttpResponse(
        JSON.stringify({ success: false, message: 'Không tìm thấy lô hàng' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return HttpResponse.json({
      success: true,
      data: {
        id: params.id || 'lot-01',
        lotNumber: 'LOT-202610-001',
        manufacturerLot: 'L2611-A01',
        tone: 'TONE-01',
        calibre: 'CAL-A',
        identificationStatus: 'VERIFIED',
        version: 1,
        identityLocked: false,
        product: {
          id: '671e00000000000000000041',
          sku: 'TILE-PRIM-80',
          name: 'Gạch Prime 80x80',
        },
        manufacturedOn: '2026-10-01T00:00:00.000Z',
        verifiedBy: { fullName: 'Nguyễn Kiểm Định' },
        verifiedAt: '2026-10-02T00:00:00.000Z',
        verificationReference: 'BB-KCS-01',
        notes: 'Lô đạt chuẩn mẻ nung',
      },
    });
  }),
  http.get('*/suppliers/names', () => {
    return HttpResponse.json({
      success: true,
      data: [
        { id: 'sup-01', name: 'Công ty Cổ phần Prime Group' },
        { id: 'sup-02', name: 'Công ty Viglacera' },
        { id: 'sup-03', name: 'Công ty Taicera Enterprise Việt Nam' },
      ],
    });
  }),
  http.get('*/suppliers', () => {
    return HttpResponse.json({
      success: true,
      data: {
        items: [
          {
            id: 'sup-01',
            code: 'SUP-PRIME',
            name: 'Công ty Cổ phần Prime Group',
            cooperationStatus: 'ACTIVE',
            isActive: true,
            version: 1,
            phone: '02431234567',
            email: 'contact@prime.vn',
            address: 'Vĩnh Phúc, Việt Nam',
            taxCode: '2500123456',
            contactPerson: 'Trần Đại Diện',
            notes: 'Đối tác chiến lược',
            statusReason: null,
            createdAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        total: 1,
        page: 1,
        limit: 10,
      },
    });
  }),
  http.get('*/suppliers/:id/documents', () => {
    return HttpResponse.json({
      success: true,
      data: {
        items: [
          {
            id: 'doc-01',
            documentNo: 'PO-202610-001',
            documentKind: 'PO',
            date: '2026-10-20T00:00:00.000Z',
            status: 'SUBMITTED',
            warehouse: { id: 'wh-01', code: 'WH-HN', name: 'Kho Hà Nội' },
            lineCount: 3,
          },
        ],
        total: 1,
        page: 1,
        limit: 10,
      },
    });
  }),
  http.get('*/suppliers/:id/history', () => {
    return HttpResponse.json({
      success: true,
      data: {
        items: [
          {
            id: 'hist-01',
            action: 'CREATE_SUPPLIER',
            actor: { id: 'usr-01', fullName: 'Kế toán viên' },
            occurredAt: '2026-01-01T10:00:00.000Z',
            details: { code: 'SUP-PRIME' },
          },
        ],
        total: 1,
        page: 1,
        limit: 10,
      },
    });
  }),
  http.get('*/suppliers/:id', ({ params }) => {
    if (params.id === 'sup-not-exist') {
      return new HttpResponse(
        JSON.stringify({ success: false, message: 'Không tìm thấy nhà cung cấp' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return HttpResponse.json({
      success: true,
      data: {
        id: params.id || 'sup-01',
        code: 'SUP-PRIME',
        name: 'Công ty Cổ phần Prime Group',
        cooperationStatus: 'ACTIVE',
        isActive: true,
        version: 1,
        phone: '02431234567',
        email: 'contact@prime.vn',
        address: 'Vĩnh Phúc, Việt Nam',
        taxCode: '2500123456',
        contactPerson: 'Trần Đại Diện',
        notes: 'Đối tác chiến lược',
        statusReason: null,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    });
  }),
  http.post('*/suppliers', async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    if (body?.code === 'SUP-DUPLICATE') {
      return new HttpResponse(
        JSON.stringify({
          success: false,
          code: 'ERR-CORE-409-002',
          message: 'Mã nhà cung cấp đã tồn tại',
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return HttpResponse.json({
      success: true,
      data: {
        id: 'sup-new',
        code: (body.code as string) || 'SUP-NEW',
        name: (body.name as string) || 'Nhà Cung Cấp Mới',
        cooperationStatus: 'ACTIVE',
        isActive: true,
        version: 1,
        phone: body.phone as string | undefined,
        email: body.email as string | undefined,
        address: body.address as string | undefined,
        taxCode: body.taxCode as string | undefined,
        contactPerson: body.contactPerson as string | undefined,
        notes: body.notes as string | undefined,
        createdAt: '2026-11-03T10:00:00.000Z',
      },
    });
  }),
  http.put('*/suppliers/:id', async ({ request, params }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({
      success: true,
      data: {
        id: params.id,
        code: 'SUP-PRIME',
        name: (body.name as string) || 'Công ty Cổ phần Prime Group',
        cooperationStatus: 'ACTIVE',
        isActive: true,
        version: 2,
        phone: body.phone as string | undefined,
        email: body.email as string | undefined,
        address: body.address as string | undefined,
        taxCode: body.taxCode as string | undefined,
        contactPerson: body.contactPerson as string | undefined,
        notes: body.notes as string | undefined,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    });
  }),
  http.patch('*/suppliers/:id/status', async ({ request, params }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({
      success: true,
      data: {
        id: params.id,
        code: 'SUP-PRIME',
        name: 'Công ty Cổ phần Prime Group',
        cooperationStatus: body.cooperationStatus || 'SUSPENDED',
        isActive: body.cooperationStatus === 'ACTIVE',
        version: 2,
        statusReason: body.reason,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    });
  }),
  http.get('*/purchase-orders', () => {
    return HttpResponse.json({
      success: true,
      data: {
        items: [
          {
            id: 'po-01',
            documentNo: 'PO-202610-001',
            supplier: { id: 'sup-01', code: 'SUP-PRIME', name: 'Công ty Cổ phần Prime Group' },
            createdAt: '2026-10-20T00:00:00.000Z',
            expectedOn: '2026-10-30T00:00:00.000Z',
            workflowStatus: 'SUBMITTED',
            version: 1,
            lineCount: 2,
            linePreview: [],
            warehouse: { id: 'wh-01', code: 'WH-HN', name: 'Kho Hà Nội' },
          },
        ],
        total: 1,
        page: 1,
        limit: 10,
      },
    });
  }),
  http.post('*/purchase-orders', async () => {
    return HttpResponse.json({
      success: true,
      message: 'Tạo đơn mua hàng thành công',
      data: {
        id: 'po-new-001',
        version: 1,
        workflowStatus: 'DRAFT',
        operationId: 'op-create-po-01',
        replayed: false,
      },
    });
  }),
  http.get('*/products/:id', ({ params }) => {
    const { id } = params;
    return HttpResponse.json({
      success: true,
      data: {
        id: String(id),
        sku: 'TILE-PRIM-80',
        name: 'Gạch Prime Khắc Kim 80x80',
        version: 1,
        isActive: true,
        baseUom: { id: 'uom-2', code: 'M2', name: 'Mét vuông' },
        wholeBaseUnits: false,
        nominalSize: '800x800',
        lengthMm: 800,
        widthMm: 800,
        thicknessMm: 10,
        category: 'Gạch lát nền',
        brand: 'Prime',
        material: 'Porcelain',
        surface: 'Bóng kiếng',
        origin: 'Việt Nam',
        description: 'Gạch lát nền cao cấp Prime',
        createdAt: '2026-10-20T00:00:00.000Z',
        currentConversions: [
          {
            id: 'conv-1',
            version: 1,
            uom: { id: 'uom-1', code: 'BOX', name: 'Thùng' },
            factor: '1.44',
            isCurrent: true,
          },
        ],
      },
    });
  }),
  http.get('*/products', () => {
    return HttpResponse.json({
      success: true,
      data: {
        items: [
          {
            id: 'prod-01',
            sku: 'TILE-PRIM-80',
            name: 'Gạch Prime Khắc Kim 80x80',
            version: 1,
            isActive: true,
            baseUom: { id: 'uom-2', code: 'M2', name: 'Mét vuông' },
            wholeBaseUnits: false,
            nominalSize: '800x800',
            lengthMm: 800,
            widthMm: 800,
            thicknessMm: 10,
            category: 'Gạch lát nền',
            brand: 'Prime',
            material: 'Porcelain',
            surface: 'Bóng kiếng',
            origin: 'Việt Nam',
            description: 'Gạch lát nền cao cấp Prime',
            createdAt: '2026-10-20T00:00:00.000Z',
          },
        ],
        total: 1,
        page: 1,
        limit: 10,
      },
    });
  }),
  http.get('*/suppliers/:id', ({ params }) => {
    const { id } = params;
    if (id === 'sup-not-exist') {
      return HttpResponse.json({ success: false, message: 'Supplier not found' }, { status: 404 });
    }
    return HttpResponse.json({
      success: true,
      data: {
        id: String(id),
        code: 'SUP-01',
        name: 'Công ty Cổ phần Prime Group',
        phone: '0243123456',
        email: 'contact@prime.vn',
        taxCode: '0101234567',
        contactPerson: 'Nguyễn Văn Prime',
        cooperationStatus: 'ACTIVE',
        isActive: true,
        version: 1,
        address: 'Hà Nội',
        notes: 'Nhà cung cấp uy tín',
        createdAt: '2026-10-20T00:00:00.000Z',
      },
    });
  }),
  http.get('*/suppliers', () => {
    return HttpResponse.json({
      success: true,
      data: {
        items: [
          {
            id: 'sup-01',
            code: 'SUP-01',
            name: 'Công ty Cổ phần Prime Group',
            phone: '0243123456',
            email: 'contact@prime.vn',
            taxCode: '0101234567',
            contactPerson: 'Nguyễn Văn Prime',
            cooperationStatus: 'ACTIVE',
            isActive: true,
            version: 1,
            createdAt: '2026-10-20T00:00:00.000Z',
          },
        ],
        total: 1,
        page: 1,
        limit: 10,
      },
    });
  }),
  http.post('*/suppliers', async ({ request }) => {
    const body = (await request.json()) as Record<string, string | undefined>;
    if (body.code === 'SUP-EXIST' || body.code === 'NCC-0001') {
      return HttpResponse.json(
        { success: false, message: 'Mã nhà cung cấp đã tồn tại' },
        { status: 400 },
      );
    }
    return HttpResponse.json({
      success: true,
      data: {
        id: 'sup-new',
        code: body.code || 'SUP-NEW',
        name: body.name || 'New Supplier',
        version: 1,
        isActive: true,
        cooperationStatus: 'ACTIVE',
        createdAt: new Date().toISOString(),
      },
    });
  }),
  http.put('*/suppliers/:id', async ({ request, params }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({
      success: true,
      data: {
        id: String(params.id),
        ...body,
        version: (Number(body.expectedVersion) || 1) + 1,
      },
    });
  }),
  http.patch('*/suppliers/:id/status', async ({ request, params }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({
      success: true,
      data: {
        id: String(params.id),
        cooperationStatus: body.cooperationStatus || 'SUSPENDED',
        version: (Number(body.expectedVersion) || 1) + 1,
      },
    });
  }),
  http.get('*/suppliers/:id/history', () => {
    return HttpResponse.json({ success: true, data: [] });
  }),
  http.get('*/suppliers/:id/documents', () => {
    return HttpResponse.json({ success: true, data: [] });
  }),
];
