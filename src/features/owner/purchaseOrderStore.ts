import { ownerStore } from './ownerStore';
import type { PurchaseOrder, PurchaseOrderGroup, PurchaseOrderSourceLine } from './purchaseOrderTypes';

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
    items: [{
      id: 'po-demo-01-line', sourceLineId: 'demo-line-01', productId: 'prod-01',
      productSku: 'GK-PRI-8080-A1', productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
      qtyBoxes: 200, sqmPerBox: 1.92, unitPrice: 215000, receivedBoxes: 0,
      colorTone: 'Tone A1 (Trắng Khói)',
    }],
  },
  {
    id: 'po-demo-02',
    code: 'PO-2026-0083',
    supplierId: 'sup-02',
    supplierName: 'Tổng công ty Viglacera - CTCP',
    sourceRequestId: 'rep-04',
    sourceRequestCode: 'YCBS-2026-0046',
    orderedAt: '2026-10-06',
    expectedDeliveryDate: '2026-10-13',
    paymentTerms: 'Net 15',
    status: 'partially_received',
    items: [{
      id: 'po-demo-02-line', sourceLineId: 'demo-line-02', productId: 'prod-06',
      productSku: 'GK-VIG-3060-A1', productName: 'Gạch Ốp Tường Viglacera Men Bóng Trắng Vân Khói',
      qtyBoxes: 300, sqmPerBox: 1.44, unitPrice: 200000, receivedBoxes: 180,
      colorTone: 'Tone W1 (Trắng Sữa)',
    }],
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
    items: [{
      id: 'po-demo-03-line', sourceLineId: 'demo-line-03', productId: 'prod-04',
      productSku: 'GK-TAI-3060-A1', productName: 'Gạch Ốp Tường Taicera Men Matt Xám Xi Măng',
      qtyBoxes: 100, sqmPerBox: 1.44, unitPrice: 185000, receivedBoxes: 0,
      colorTone: 'Tone G3 (Xám Xi Măng)',
    }],
  },
];

export const purchaseOrderStore = {
  getOrders(): PurchaseOrder[] {
    // Sample PO lines are separate from the current requests' UC-29 lines.
    return [...structuredClone(DEFAULT_ORDERS), ...ownerStore.getReplenishments().flatMap((request) => request.purchaseOrders ?? [])];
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
