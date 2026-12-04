import { getCurrentUser } from '@shared/hooks';
import { ownerStore } from '@shared/lib';
import type { PurchaseOrder, PurchaseOrderGroup, PurchaseOrderHistoryEntry, PurchaseOrderSourceLine } from '@shared/types/purchase-orders/purchase-order-legacy.types';

const OVERRIDES_STORAGE_KEY = 'tile_erp_purchase_orders_overrides';

function getStoredOverrides(): Record<string, Partial<PurchaseOrder>> {
  try {
    const raw = localStorage.getItem(OVERRIDES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveStoredOverrides(overrides: Record<string, Partial<PurchaseOrder>>): void {
  localStorage.setItem(OVERRIDES_STORAGE_KEY, JSON.stringify(overrides));
}

const DEFAULT_ORDERS: PurchaseOrder[] = [
  {
    id: 'po-demo-01',
    code: 'PO-2026-0082',
    supplierId: 'sup-01',
    supplierName: 'Công ty Cổ phần Prime Group',
    sourceRequestId: 'rep-02',
    sourceRequestCode: 'YCBS-2026-0039',
    orderedAt: '2026-10-02',
    expectedDeliveryDate: '2026-10-08',
    paymentTerms: 'Net 30',
    status: 'sent',
    vatRate: 10,
    discountAmount: 0,
    items: [{
      id: 'po-demo-01-line', sourceLineId: 'demo-line-01', productId: 'prod-01',
      productSku: 'GK-PRI-8080-A1', productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
      qtyBoxes: 200, sqmPerBox: 1.92, unitPrice: 215000, receivedBoxes: 0,
      colorTone: 'Tone A1 (Trắng Khói)',
    }],
    history: [
      {
        id: 'hist-01-1',
        timestamp: '2026-10-02 08:30',
        actor: 'Nguyễn Văn Kế Toán',
        role: 'accountant',
        action: 'Tạo đơn mua hàng từ yêu cầu YCBS-2026-0039',
        fromStatus: 'draft',
        toStatus: 'draft',
      },
      {
        id: 'hist-01-2',
        timestamp: '2026-10-02 09:15',
        actor: 'Nguyễn Văn Kế Toán',
        role: 'accountant',
        action: 'Gửi đơn mua hàng cho nhà cung cấp',
        fromStatus: 'draft',
        toStatus: 'sent',
        note: 'Đã gửi email đơn hàng qua máy chủ SMTP công ty',
      },
    ],
  },
  {
    id: 'po-demo-02',
    code: 'PO-2026-0083',
    supplierId: 'sup-02',
    supplierName: 'Tổng công ty Viglacera - CTCP',
    sourceRequestId: 'rep-03',
    sourceRequestCode: 'YCBS-2026-0045',
    orderedAt: '2026-10-06',
    expectedDeliveryDate: '2026-10-13',
    paymentTerms: 'Net 15',
    status: 'partially_received',
    vatRate: 10,
    discountAmount: 0,
    confirmedAt: '2026-10-07',
    confirmedDeliveryDate: '2026-10-13',
    items: [{
      id: 'po-demo-02-line', sourceLineId: 'demo-line-02', productId: 'prod-06',
      productSku: 'GK-VIG-3060-A1', productName: 'Gạch Ốp Tường Viglacera Men Bóng Trắng Vân Khói',
      qtyBoxes: 300, sqmPerBox: 1.44, unitPrice: 200000, receivedBoxes: 180, confirmedBoxes: 300,
      colorTone: 'Tone W1 (Trắng Sữa)',
    }],
    history: [
      {
        id: 'hist-02-1',
        timestamp: '2026-10-06 10:00',
        actor: 'Nguyễn Văn Kế Toán',
        role: 'accountant',
        action: 'Tạo đơn mua hàng từ yêu cầu YCBS-2026-0045',
        fromStatus: 'draft',
        toStatus: 'draft',
      },
      {
        id: 'hist-02-2',
        timestamp: '2026-10-06 10:30',
        actor: 'Nguyễn Văn Kế Toán',
        role: 'accountant',
        action: 'Gửi đơn mua hàng cho nhà cung cấp',
        fromStatus: 'draft',
        toStatus: 'sent',
      },
      {
        id: 'hist-02-3',
        timestamp: '2026-10-07 14:00',
        actor: 'Nguyễn Văn Kế Toán',
        role: 'accountant',
        action: 'Ghi nhận xác nhận từ nhà cung cấp',
        fromStatus: 'sent',
        toStatus: 'confirmed',
        note: 'NCC Viglacera cam kết giao đủ 300 hộp trước ngày 13/10',
      },
      {
        id: 'hist-02-4',
        timestamp: '2026-10-08 16:30',
        actor: 'Trần Đình Trọng',
        role: 'warehouse',
        action: 'Nhận hàng đợt 1 (180 hộp)',
        fromStatus: 'confirmed',
        toStatus: 'partially_received',
        note: 'Nhập kho đợt 1 theo phiếu PN-2026-0012',
      },
    ],
  },
  {
    id: 'po-demo-03',
    code: 'PO-2026-0084',
    supplierId: 'sup-03',
    supplierName: 'Công ty Taicera Enterprise Việt Nam',
    sourceRequestId: 'rep-01',
    sourceRequestCode: 'YCBS-2026-0042',
    orderedAt: '2026-10-05',
    expectedDeliveryDate: '2026-10-16',
    paymentTerms: 'Net 30',
    status: 'confirmed',
    vatRate: 10,
    discountAmount: 0,
    confirmedAt: '2026-10-06',
    confirmedDeliveryDate: '2026-10-16',
    items: [{
      id: 'po-demo-03-line', sourceLineId: 'demo-line-03', productId: 'prod-04',
      productSku: 'GK-TAI-3060-A1', productName: 'Gạch Ốp Tường Taicera Men Matt Xám Xi Măng',
      qtyBoxes: 100, sqmPerBox: 1.44, unitPrice: 185000, receivedBoxes: 0, confirmedBoxes: 100,
      colorTone: 'Tone G3 (Xám Xi Măng)',
    }],
    history: [
      {
        id: 'hist-03-1',
        timestamp: '2026-10-05 11:00',
        actor: 'Nguyễn Văn Kế Toán',
        role: 'accountant',
        action: 'Tạo đơn mua hàng từ yêu cầu YCBS-2026-0042',
        fromStatus: 'draft',
        toStatus: 'draft',
      },
      {
        id: 'hist-03-2',
        timestamp: '2026-10-05 11:45',
        actor: 'Nguyễn Văn Kế Toán',
        role: 'accountant',
        action: 'Gửi đơn mua hàng cho nhà cung cấp',
        fromStatus: 'draft',
        toStatus: 'sent',
      },
      {
        id: 'hist-03-3',
        timestamp: '2026-10-06 09:15',
        actor: 'Nguyễn Văn Kế Toán',
        role: 'accountant',
        action: 'Ghi nhận xác nhận từ nhà cung cấp',
        fromStatus: 'sent',
        toStatus: 'confirmed',
        note: 'NCC Taicera cam kết giao 100 hộp đúng hẹn ngày 16/10',
      },
    ],
  },
  {
    id: 'po-demo-04',
    code: 'PO-2026-0085',
    supplierId: 'sup-01',
    supplierName: 'Công ty Cổ phần Prime Group',
    sourceRequestId: 'rep-03',
    sourceRequestCode: 'YCBS-2026-0045',
    orderedAt: '2026-10-08',
    expectedDeliveryDate: '2026-10-18',
    paymentTerms: 'Net 30',
    status: 'draft',
    vatRate: 10,
    discountAmount: 0,
    items: [{
      id: 'po-demo-04-line', sourceLineId: 'demo-line-04', productId: 'prod-03',
      productSku: 'GK-PRI-6060-A1', productName: 'Gạch Lát Nền Prime Men Matt Khắc Kim',
      qtyBoxes: 150, sqmPerBox: 1.44, unitPrice: 195000, receivedBoxes: 0,
      colorTone: 'Tone M1 (Xám Ghi)',
    }],
    history: [
      {
        id: 'hist-04-1',
        timestamp: '2026-10-08 14:00',
        actor: 'Nguyễn Văn Kế Toán',
        role: 'accountant',
        action: 'Lập đơn mua hàng nháp từ yêu cầu YCBS-2026-0045',
        fromStatus: 'draft',
        toStatus: 'draft',
      },
    ],
  },
];

export const purchaseOrderStore = {
  getOrders(): PurchaseOrder[] {
    const baseOrders = [
      ...structuredClone(DEFAULT_ORDERS),
      ...ownerStore.getReplenishments().flatMap((request) => request.purchaseOrders ?? []),
    ];
    const overrides = getStoredOverrides();
    return baseOrders.map((order) => {
      if (overrides[order.id]) {
        const orderOverride = overrides[order.id];
        return {
          ...order,
          ...orderOverride,
          items: order.items.map((item) => {
            const itemOverride = (orderOverride.items ?? []).find((i) => i.id === item.id);
            return itemOverride ? { ...item, ...itemOverride } : item;
          }),
        };
      }
      return order;
    });
  },

  getOrderById(id: string): PurchaseOrder | undefined {
    return this.getOrders().find((order) => order.id === id);
  },

  updateOrder(id: string, updates: Partial<PurchaseOrder>): PurchaseOrder {
    const existing = this.getOrderById(id);
    if (!existing) throw new Error('Không tìm thấy đơn mua hàng.');

    const requests = ownerStore.getReplenishments();
    let updatedReplenishment = false;
    for (const req of requests) {
      if (req.purchaseOrders) {
        const idx = req.purchaseOrders.findIndex((po) => po.id === id);
        if (idx !== -1) {
          req.purchaseOrders[idx] = { ...req.purchaseOrders[idx], ...updates };
          updatedReplenishment = true;
        }
      }
    }
    if (updatedReplenishment) {
      ownerStore.saveReplenishments(requests);
    }

    const overrides = getStoredOverrides();
    overrides[id] = { ...(overrides[id] ?? {}), ...updates };
    saveStoredOverrides(overrides);

    return this.getOrderById(id)!;
  },

  sendToSupplier(id: string, notes?: string): PurchaseOrder {
    const order = this.getOrderById(id);
    if (!order) throw new Error('Không tìm thấy đơn mua hàng.');
    if (order.status !== 'draft') throw new Error('Chỉ có thể gửi đơn mua hàng ở trạng thái Nháp.');

    const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
    const user = getCurrentUser();
    const historyEntry: PurchaseOrderHistoryEntry = {
      id: crypto.randomUUID(),
      timestamp: now,
      actor: user?.name || 'Kế toán',
      role: 'accountant',
      action: 'Gửi đơn mua hàng cho nhà cung cấp',
      fromStatus: 'draft',
      toStatus: 'sent',
      note: notes || 'Gửi email thành công qua hệ thống SMTP',
    };

    return this.updateOrder(id, {
      status: 'sent',
      smtpStatus: 'sent',
      sentAt: now,
      history: [...(order.history ?? []), historyEntry],
    });
  },

  recordSupplierConfirmation(
    id: string,
    data: {
      confirmedAt: string;
      confirmedDeliveryDate: string;
      confirmedQuantities: Record<string, number>;
      notes?: string;
      discrepancyReason?: string;
    },
  ): PurchaseOrder {
    const order = this.getOrderById(id);
    if (!order) throw new Error('Không tìm thấy đơn mua hàng.');
    if (order.status !== 'sent') throw new Error('Chỉ có thể ghi nhận xác nhận cho đơn Đã gửi NCC.');

    const today = new Date().toLocaleDateString('sv-SE');
    if (data.confirmedAt > today) {
      throw new Error('Ngày NCC xác nhận không được sau hôm nay.');
    }
    if (data.confirmedDeliveryDate < data.confirmedAt) {
      throw new Error('Ngày giao cam kết phải từ ngày xác nhận trở đi.');
    }

    let hasDiscrepancy = false;
    const updatedItems = order.items.map((item) => {
      const confirmed = data.confirmedQuantities[item.id] ?? item.qtyBoxes;
      if (!Number.isSafeInteger(confirmed) || confirmed < 0 || confirmed > item.qtyBoxes) {
        throw new Error(`Số lượng xác nhận của ${item.productName} phải từ 0 đến ${item.qtyBoxes} hộp.`);
      }
      if (confirmed < item.qtyBoxes) {
        hasDiscrepancy = true;
      }
      return {
        ...item,
        confirmedBoxes: confirmed,
      };
    });

    if (hasDiscrepancy && !data.discrepancyReason?.trim()) {
      throw new Error('Bắt buộc nhập lý do khi số lượng NCC xác nhận ít hơn số lượng đặt.');
    }

    const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
    const user = getCurrentUser();
    const historyEntry: PurchaseOrderHistoryEntry = {
      id: crypto.randomUUID(),
      timestamp: now,
      actor: user?.name || 'Kế toán',
      role: 'accountant',
      action: 'Ghi nhận xác nhận từ nhà cung cấp',
      fromStatus: 'sent',
      toStatus: 'confirmed',
      note: data.notes || (hasDiscrepancy ? `Lý do giảm số lượng: ${data.discrepancyReason}` : 'NCC đã xác nhận đủ số lượng'),
    };

    return this.updateOrder(id, {
      status: 'confirmed',
      confirmedAt: data.confirmedAt,
      confirmedDeliveryDate: data.confirmedDeliveryDate,
      confirmationNotes: data.notes,
      discrepancyReason: data.discrepancyReason,
      items: updatedItems,
      history: [...(order.history ?? []), historyEntry],
    });
  },

  cancelOrder(id: string, reason: string): PurchaseOrder {
    const order = this.getOrderById(id);
    if (!order) throw new Error('Không tìm thấy đơn mua hàng.');
    if (!['draft', 'sent', 'confirmed'].includes(order.status)) {
      throw new Error('Chỉ có thể huỷ đơn ở trạng thái Nháp, Đã gửi hoặc NCC đã xác nhận.');
    }
    const totalReceived = order.items.reduce((sum, item) => sum + (item.receivedBoxes || 0), 0);
    if (totalReceived > 0) {
      throw new Error('Không thể huỷ đơn mua hàng đã có hàng nhập kho.');
    }
    if (!reason.trim()) {
      throw new Error('Bắt buộc nhập lý do huỷ đơn mua hàng.');
    }

    const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
    const user = getCurrentUser();
    const historyEntry: PurchaseOrderHistoryEntry = {
      id: crypto.randomUUID(),
      timestamp: now,
      actor: user?.name || 'Kế toán',
      role: 'accountant',
      action: 'Huỷ đơn mua hàng',
      fromStatus: order.status,
      toStatus: 'cancelled',
      note: reason.trim(),
    };

    return this.updateOrder(id, {
      status: 'cancelled',
      cancelReason: reason.trim(),
      cancelledAt: now,
      history: [...(order.history ?? []), historyEntry],
    });
  },

  createFromReplenishment(requestId: string, lines: PurchaseOrderSourceLine[], groups: PurchaseOrderGroup[]): PurchaseOrder[] {
    const requests = ownerStore.getReplenishments();
    const request = requests.find((entry) => entry.id === requestId);
    if (!request || (request.status !== 'approved' && request.status !== 'po_created')) {
      throw new Error('Chỉ có thể tạo đơn mua hàng từ yêu cầu đã duyệt.');
    }
    if (lines.length === 0 || new Set(lines.map((line) => line.lineId)).size !== lines.length) {
      throw new Error('Chọn ít nhất một dòng hàng, mỗi dòng chỉ được chọn một lần.');
    }
    const selectedSupplierIds = new Set(lines.map((line) => line.supplierId));
    if (groups.length !== selectedSupplierIds.size || new Set(groups.map((group) => group.supplierId)).size !== groups.length
      || groups.some((group) => !selectedSupplierIds.has(group.supplierId))) {
      throw new Error('Thông tin đơn mua hàng phải đủ và duy nhất cho từng nhà cung cấp đã chọn.');
    }
    const suppliers = ownerStore.getSuppliers();
    const products = ownerStore.getProducts();
    const consumedLines = new Set(request.purchaseOrders?.flatMap((order) => order.items.map((item) => item.sourceLineId)) ?? []);
    const selectedLines = lines.map((line) => {
      const item = request.items.find((entry) => entry.id === line.lineId);
      const supplier = suppliers.find((entry) => entry.id === line.supplierId && entry.status === 'active');
      if (!item || item.purchaseOrderId || consumedLines.has(line.lineId)) {
        throw new Error('Dòng hàng không còn khả dụng hoặc đã được tạo đơn mua hàng.');
      }
      if (!supplier || !products.some((product) => product.id === item.productId)) {
        throw new Error('Chọn sản phẩm hợp lệ và nhà cung cấp đang hợp tác.');
      }
      const qtyBoxes = item.approvedQty === undefined ? item.requestedQty : item.approvedQty;
      if (!Number.isSafeInteger(qtyBoxes) || qtyBoxes <= 0 || !Number.isFinite(item.sqmPerBox) || (item.sqmPerBox ?? 0) <= 0
        || !Number.isFinite(line.unitPrice) || line.unitPrice <= 0) {
        throw new Error('Số lượng duyệt, m² mỗi hộp và đơn giá phải hợp lệ, lớn hơn 0.');
      }
      return { line, item, supplier, qtyBoxes };
    });
    const orderedAt = new Date().toLocaleDateString('sv-SE');
    for (const group of groups) {
      const parsedDate = new Date(`${group.expectedDeliveryDate}T00:00:00Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(group.expectedDeliveryDate) || !Number.isFinite(parsedDate.getTime())
        || parsedDate.toISOString().slice(0, 10) !== group.expectedDeliveryDate || group.expectedDeliveryDate < orderedAt
        || !group.paymentTerms.trim()) {
        throw new Error('Nhập ngày giao hợp lệ từ hôm nay và điều khoản thanh toán cho mỗi đơn.');
      }
    }
    const existingOrders = this.getOrders();
    let sequence = existingOrders.reduce((max, order) => Math.max(max, Number(order.code.match(/(\d+)$/)?.[1] ?? 0)), 0);
    const orders: PurchaseOrder[] = groups.map((group) => {
      const entries = selectedLines.filter((entry) => entry.line.supplierId === group.supplierId);
      const code = `PO-${orderedAt.slice(0, 4)}-${String(++sequence).padStart(4, '0')}`;
      const id = crypto.randomUUID();
      return {
        id, code,
        supplierId: group.supplierId,
        supplierName: entries[0].supplier.name,
        sourceRequestId: request.id,
        sourceRequestCode: request.code,
        orderedAt,
        expectedDeliveryDate: group.expectedDeliveryDate,
        paymentTerms: group.paymentTerms.trim(),
        status: 'draft',
        items: entries.map(({ line, item, qtyBoxes }) => ({
          id: `${id}-${item.id}`,
          sourceLineId: item.id,
          productId: item.productId,
          productSku: item.productSku,
          productName: item.productName,
          qtyBoxes,
          sqmPerBox: item.sqmPerBox!,
          unitPrice: line.unitPrice,
          receivedBoxes: 0,
          colorTone: item.colorTone,
        })),
      };
    });
    for (const order of orders) {
      for (const line of order.items) {
        const source = request.items.find((item) => item.id === line.sourceLineId)!;
        source.supplierId = order.supplierId;
        source.supplierName = order.supplierName;
        source.purchaseOrderId = order.id;
      }
    }
    request.purchaseOrders = [...(request.purchaseOrders ?? []), ...orders];
    request.status = 'po_created';
    request.accountingPOCode = request.purchaseOrders.map((order) => order.code).join(', ');
    // One aggregate write keeps the POs and their consumed source lines atomic.
    ownerStore.saveReplenishments(requests);
    return orders;
  },
};


