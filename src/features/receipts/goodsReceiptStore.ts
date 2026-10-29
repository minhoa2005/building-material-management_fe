import { receiptDraftStore } from './receiptDraftStore';
import { purchaseOrderStore } from '@features/purchase-orders/purchaseOrderStore';
import { inventoryStore } from '@features/inventory/inventoryStore';
import { movementStore } from '@features/inventory/movementStore';
import { defectiveGoodStore } from '@features/defective-goods/defectiveGoodStore';
import type { DefectType } from '@features/defective-goods/defectiveGoodTypes';
import type {
  GoodsReceipt,
  GoodsReceiptItem,
  GoodsReceiptStatus,
} from './goodsReceiptTypes';

const STORAGE_KEY = 'tile_erp_goods_receipts';

export const DEFAULT_GOODS_RECEIPTS: GoodsReceipt[] = [
  {
    id: 'rec-01',
    code: 'PN-2026-0088',
    purchaseOrderId: 'po-demo-01',
    purchaseOrderCode: 'PO-2026-0082',
    supplierId: 'sup-01',
    supplierCode: 'NCC-PR',
    supplierName: 'Công ty Cổ phần Prime Group',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    receivedAt: '2026-10-10',
    supplierDocumentNumber: 'PGH-2026-8821',
    deliveredBy: 'Lê Văn Thắng (Tài xế xe tải 29C-882.14)',
    createdBy: 'Nguyễn Văn Hùng (Thủ kho)',
    status: 'inspecting',
    items: [
      {
        id: 'rec-01-item-01',
        purchaseOrderItemId: 'po-demo-01-line',
        productId: 'prod-01',
        productSku: 'GK-PRI-8080-A1',
        productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
        brand: 'Prime Evolution',
        category: 'Gạch lát nền 80x80',
        dimensions: { length: 800, width: 800, thickness: 10 },
        grade: 'A1',
        sqmPerBox: 1.44,
        piecesPerBox: 4,
        unitPrice: 215000,
        expectedBoxes: 100,
        expectedSqm: 144,
        expectedTone: 'Tone A1 (Trắng Khói)',
        expectedCalibre: 'C1',
        receivedBoxes: 100,
        receivedSqm: 144,
        piecesPerBoxActual: 4,
        lotId: 'lot-01',
        lotNumber: 'LOT-PR-202604-A01',
        colorTone: 'B08',
        calibre: 'C2',
        inspectionResult: 'partial',
        passedBoxes: 82,
        passedSqm: 118.08,
        storageLocationId: 'loc-01',
        storageLocationCode: 'K1-A-01-02',
        storageLocationName: 'Kệ Pallet A1-02',
        defectBoxes: 18,
        defectSqm: 25.92,
        defectType: 'broken_cracked',
        defectSeverity: 'critical',
        defectResolution: 'quarantine_storage',
        defectLocationId: 'loc-k1-hl',
        defectLocationCode: 'K1-HL-01',
        defectLocationName: 'Khu cách ly K2 (Bãi D)',
        defectPhotos: [
          'https://images.unsplash.com/photo-1590490360182-c33d57733427?w=800&auto=format&fit=crop&q=80',
        ],
        defectDescription:
          'Vỡ mẻ góc và nứt bề mặt 18 hộp do va chạm khi bốc dỡ từ xe tải. Đã chuyển khu cách ly.',
      },
    ],
    attachments: [
      {
        id: 'att-01',
        name: 'Phieu_Giao_Hang_PGH_8821.pdf',
        size: 1420500,
        uploadedBy: 'Nguyễn Văn Hùng',
        uploadedAt: '10/10/2026 09:15',
      },
      {
        id: 'att-02',
        name: 'Bien_Ban_Dong_Kiem_Xe_Tai.jpg',
        size: 890200,
        uploadedBy: 'Nguyễn Văn Hùng',
        uploadedAt: '10/10/2026 09:20',
      },
    ],
    history: [
      {
        id: 'hist-01',
        timestamp: '10/10/2026 08:30',
        actor: 'Nguyễn Văn Hùng',
        role: 'warehouse',
        action: 'Tạo phiếu nhập kho',
        description: 'Tạo phiếu nhập từ đơn mua hàng PO-2026-0082.',
      },
      {
        id: 'hist-02',
        timestamp: '10/10/2026 09:00',
        actor: 'Nguyễn Văn Hùng',
        role: 'warehouse',
        action: 'Bắt đầu kiểm hàng',
        description: 'Chuyển trạng thái sang Đang kiểm hàng (UC-36).',
      },
      {
        id: 'hist-03',
        timestamp: '10/10/2026 09:45',
        actor: 'Nguyễn Văn Hùng',
        role: 'warehouse',
        action: 'Ghi nhận kiểm hàng & lỗi',
        description:
          'Đạt 82 hộp cất vị trí K1-A-01-02; Lỗi vỡ 18 hộp chuyển khu cách ly K1-HL-01 (UC-38).',
      },
    ],
    notes: 'Kiểm tra kỹ tình trạng đóng thùng gạch Prime xuất xưởng.',
  },
  {
    id: 'rec-02',
    code: 'PN-2026-0012',
    purchaseOrderId: 'po-demo-02',
    purchaseOrderCode: 'PO-2026-0083',
    supplierId: 'sup-02',
    supplierCode: 'NCC-VG',
    supplierName: 'Tổng công ty Viglacera - CTCP',
    warehouseId: 'wh-02',
    warehouseName: 'Kho Đà Nẵng',
    receivedAt: '2026-10-08',
    supplierDocumentNumber: 'HĐ-VIG-9042',
    deliveredBy: 'Trần Văn Mạnh (Viglacera Logistics)',
    createdBy: 'Trần Đình Trọng (Thủ kho)',
    status: 'completed',
    completedAt: '08/10/2026 16:30',
    completedBy: 'Trần Đình Trọng',
    items: [
      {
        id: 'rec-02-item-01',
        purchaseOrderItemId: 'po-demo-02-line',
        productId: 'prod-06',
        productSku: 'GK-VIG-3060-A1',
        productName: 'Gạch Ốp Tường Viglacera Men Bóng Trắng Vân Khói',
        brand: 'Viglacera Platinum',
        category: 'Gạch ốp tường 30x60',
        dimensions: { length: 300, width: 600, thickness: 9 },
        grade: 'A1',
        sqmPerBox: 1.44,
        piecesPerBox: 8,
        unitPrice: 200000,
        expectedBoxes: 180,
        expectedSqm: 259.2,
        expectedTone: 'Tone W1 (Trắng Sữa)',
        expectedCalibre: 'C0',
        receivedBoxes: 180,
        receivedSqm: 259.2,
        piecesPerBoxActual: 8,
        lotId: 'lot-02',
        lotNumber: 'LOT-VG-202604-B02',
        colorTone: 'Tone W1 (Trắng Sữa)',
        calibre: 'C0',
        inspectionResult: 'passed',
        passedBoxes: 180,
        passedSqm: 259.2,
        storageLocationId: 'loc-03',
        storageLocationCode: 'K1-B-01-01',
        storageLocationName: 'Kệ Pallet B1-01',
        defectBoxes: 0,
        defectSqm: 0,
      },
    ],
    attachments: [
      {
        id: 'att-03',
        name: 'Hoa_Don_Viglacera_9042.pdf',
        size: 2100400,
        uploadedBy: 'Trần Đình Trọng',
        uploadedAt: '08/10/2026 15:00',
      },
    ],
    history: [
      {
        id: 'hist-04',
        timestamp: '08/10/2026 14:00',
        actor: 'Trần Đình Trọng',
        role: 'warehouse',
        action: 'Tạo phiếu nhập kho',
        description: 'Tạo phiếu nhập từ PO-2026-0083.',
      },
      {
        id: 'hist-05',
        timestamp: '08/10/2026 16:30',
        actor: 'Trần Đình Trọng',
        role: 'warehouse',
        action: 'Hoàn tất phiếu nhập',
        description: 'Kiểm đạt 180/180 hộp, đã lưu vào vị trí K1-B-01-01 (UC-40).',
      },
    ],
    notes: 'Đã hoàn tất nhập kho đợt 1.',
  },
  {
    id: 'rec-03',
    code: 'PN-2026-0090',
    purchaseOrderId: 'po-demo-03',
    purchaseOrderCode: 'PO-2026-0084',
    supplierId: 'sup-03',
    supplierCode: 'NCC-TC',
    supplierName: 'Công ty Taicera Enterprise Việt Nam',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    receivedAt: '2026-10-10',
    supplierDocumentNumber: 'PGH-TAI-114',
    deliveredBy: 'Vũ Quốc Tuấn',
    createdBy: 'Nguyễn Văn Hùng',
    status: 'draft',
    items: [
      {
        id: 'rec-03-item-01',
        purchaseOrderItemId: 'po-demo-03-line',
        productId: 'prod-04',
        productSku: 'GK-TAI-3060-A1',
        productName: 'Gạch Ốp Tường Taicera Men Matt Xám Xi Măng',
        brand: 'Taicera Ceramic',
        category: 'Gạch ốp tường 30x60',
        dimensions: { length: 300, width: 600, thickness: 9 },
        grade: 'A1',
        sqmPerBox: 1.44,
        piecesPerBox: 8,
        unitPrice: 185000,
        expectedBoxes: 100,
        expectedSqm: 144,
        expectedTone: 'Tone G3 (Xám Xi Măng)',
        expectedCalibre: 'C1',
        receivedBoxes: 100,
        receivedSqm: 144,
        piecesPerBoxActual: 8,
        lotId: 'lot-03',
        lotNumber: 'LOT-TC-202605-C03',
        colorTone: 'Tone G3 (Xám Xi Măng)',
        calibre: 'C1',
        inspectionResult: 'pending',
        passedBoxes: 0,
        passedSqm: 0,
        defectBoxes: 0,
        defectSqm: 0,
      },
    ],
    attachments: [],
    history: [
      {
        id: 'hist-06',
        timestamp: '10/10/2026 10:00',
        actor: 'Nguyễn Văn Hùng',
        role: 'warehouse',
        action: 'Tạo phiếu nhập nháp',
        description: 'Tạo phiếu nhập từ PO-2026-0084 chờ kiểm hàng.',
      },
    ],
  },
  {
    id: 'rec-04',
    code: 'PN-2026-0091',
    purchaseOrderId: 'po-demo-01',
    purchaseOrderCode: 'PO-2026-0082',
    supplierId: 'sup-01',
    supplierCode: 'NCC-PR',
    supplierName: 'Công ty Cổ phần Prime Group',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    receivedAt: '2026-10-09',
    supplierDocumentNumber: 'PGH-PR-901',
    deliveredBy: 'Trần Văn Ba',
    createdBy: 'Nguyễn Văn Hùng',
    status: 'discrepancy_pending',
    items: [
      {
        id: 'rec-04-item-01',
        purchaseOrderItemId: 'po-demo-01-line',
        productId: 'prod-01',
        productSku: 'GK-PRI-8080-A1',
        productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
        brand: 'Prime Evolution',
        category: 'Gạch lát nền 80x80',
        dimensions: { length: 800, width: 800, thickness: 10 },
        grade: 'A1',
        sqmPerBox: 1.44,
        piecesPerBox: 4,
        unitPrice: 215000,
        expectedBoxes: 100,
        expectedSqm: 144,
        expectedTone: 'Tone A1 (Trắng Khói)',
        expectedCalibre: 'C1',
        receivedBoxes: 80,
        receivedSqm: 115.2,
        piecesPerBoxActual: 4,
        lotId: 'lot-01',
        lotNumber: 'LOT-PR-202604-A01',
        colorTone: 'Tone A1 (Trắng Khói)',
        calibre: 'C1',
        inspectionResult: 'passed',
        passedBoxes: 80,
        passedSqm: 115.2,
        storageLocationId: 'loc-01',
        storageLocationCode: 'K1-A-01-02',
        storageLocationName: 'Kệ Pallet A1-02',
        defectBoxes: 0,
        defectSqm: 0,
        discrepancyBoxes: -20,
        discrepancyType: 'shortage',
        discrepancyReason: 'supplier_shortage',
        discrepancyResolution: 'accept_keep_po_open',
        discrepancyNotes:
          'Xe tải nhà máy chở thiếu 20 hộp so với PO, NCC cam kết giao tiếp đợt 2 trong 3 ngày tới.',
      },
    ],
    attachments: [],
    history: [
      {
        id: 'hist-07',
        timestamp: '09/10/2026 11:00',
        actor: 'Nguyễn Văn Hùng',
        role: 'warehouse',
        action: 'Tạo phiếu nhập kho',
        description: 'Tạo phiếu nhập từ đơn PO-2026-0082.',
      },
      {
        id: 'hist-08',
        timestamp: '09/10/2026 11:30',
        actor: 'Nguyễn Văn Hùng',
        role: 'warehouse',
        action: 'Phát hiện chênh lệch (UC-39)',
        description: 'Thực nhận 80 hộp (thiếu 20 hộp so với đơn 100 hộp).',
      },
    ],
    notes: 'Chờ giao bổ sung đợt 2.',
  },
];

function loadFromStorage(): GoodsReceipt[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_GOODS_RECEIPTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return DEFAULT_GOODS_RECEIPTS;
  } catch {
    return DEFAULT_GOODS_RECEIPTS;
  }
}

function saveToStorage(list: GoodsReceipt[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export const goodsReceiptStore = {
  getReceipts(): GoodsReceipt[] {
    const receipts = loadFromStorage();

    // Dynamically bridge any drafts from receiptDraftStore that aren't yet in storage
    const drafts = receiptDraftStore.getDrafts();
    for (const draft of drafts) {
      const exists = receipts.some(
        (r) => r.id === draft.id || r.code === draft.code,
      );
      if (!exists) {
        const po = purchaseOrderStore.getOrderById(draft.purchaseOrderId);
        const receiptFromDraft: GoodsReceipt = {
          id: draft.id,
          code: draft.code,
          purchaseOrderId: draft.purchaseOrderId,
          purchaseOrderCode: draft.purchaseOrderCode,
          supplierId: draft.supplierId,
          supplierName: draft.supplierName,
          warehouseId: po?.sourceRequestId ? 'wh-01' : 'wh-01',
          warehouseName: draft.warehouseName,
          receivedAt: draft.receivedAt,
          supplierDocumentNumber: draft.supplierDocumentNumber,
          deliveredBy: draft.deliveredBy,
          createdBy: draft.createdBy,
          status: 'draft',
          items: draft.items.map((item, idx) => ({
            id: `item-${draft.id}-${idx}`,
            purchaseOrderItemId: item.purchaseOrderItemId,
            productId: item.productId,
            productSku: item.productSku,
            productName: item.productName,
            brand: 'Prime Evolution',
            category: 'Gạch lát',
            dimensions: { length: 800, width: 800, thickness: 10 },
            grade: 'A1',
            sqmPerBox: item.sqmPerBox,
            piecesPerBox: 4,
            unitPrice: item.unitPrice,
            expectedBoxes: item.qtyBoxes,
            expectedSqm: Number((item.qtyBoxes * item.sqmPerBox).toFixed(2)),
            expectedTone: item.colorTone,
            receivedBoxes: item.qtyBoxes,
            receivedSqm: Number((item.qtyBoxes * item.sqmPerBox).toFixed(2)),
            piecesPerBoxActual: 4,
            lotId: '',
            lotNumber: '',
            colorTone: item.colorTone || '',
            calibre: 'C0',
            inspectionResult: 'pending',
            passedBoxes: 0,
            passedSqm: 0,
            defectBoxes: 0,
            defectSqm: 0,
          })),
          attachments: [],
          history: [
            {
              id: `hist-draft-${Date.now()}`,
              timestamp: new Date().toLocaleString('vi-VN'),
              actor: draft.createdBy,
              role: 'warehouse',
              action: 'Lập phiếu nhập kho nháp (UC-35)',
              description: `Khởi tạo phiếu nhập từ đơn ${draft.purchaseOrderCode}.`,
            },
          ],
        };
        receipts.push(receiptFromDraft);
      }
    }

    return receipts;
  },

  getReceiptById(idOrCode: string): GoodsReceipt | undefined {
    const list = this.getReceipts();
    return list.find((r) => r.id === idOrCode || r.code === idOrCode);
  },

  saveReceipt(receipt: GoodsReceipt): GoodsReceipt {
    const list = this.getReceipts();
    const idx = list.findIndex((r) => r.id === receipt.id);
    if (idx >= 0) {
      list[idx] = receipt;
    } else {
      list.unshift(receipt);
    }
    saveToStorage(list);
    return receipt;
  },

  startInspection(id: string, actor: string): GoodsReceipt {
    const receipt = this.getReceiptById(id);
    if (!receipt) throw new Error('Không tìm thấy phiếu nhập.');
    if (receipt.status !== 'draft') {
      throw new Error('Chỉ có thể bắt đầu kiểm hàng từ trạng thái Nháp.');
    }

    const updated: GoodsReceipt = {
      ...receipt,
      status: 'inspecting',
      history: [
        ...receipt.history,
        {
          id: `hist-${Date.now()}`,
          timestamp: new Date().toLocaleString('vi-VN'),
          actor,
          role: 'warehouse',
          action: 'Bắt đầu kiểm hàng (UC-36)',
          description: 'Chuyển trạng thái phiếu nhập sang Đang kiểm hàng.',
        },
      ],
    };

    return this.saveReceipt(updated);
  },

  updateItem(
    receiptId: string,
    itemId: string,
    updates: Partial<GoodsReceiptItem>,
    _actor: string,
  ): GoodsReceipt {
    const receipt = this.getReceiptById(receiptId);
    if (!receipt) throw new Error('Không tìm thấy phiếu nhập.');
    if (receipt.status === 'completed' || receipt.status === 'cancelled') {
      throw new Error('Không thể chỉnh sửa phiếu nhập đã hoàn tất hoặc đã huỷ.');
    }

    const newItems = receipt.items.map((item) => {
      if (item.id !== itemId) return item;

      const merged = { ...item, ...updates };

      // Auto compute sqm
      merged.receivedSqm = Number((merged.receivedBoxes * merged.sqmPerBox).toFixed(2));
      merged.passedSqm = Number((merged.passedBoxes * merged.sqmPerBox).toFixed(2));
      merged.defectBoxes = Math.max(0, merged.receivedBoxes - merged.passedBoxes);
      merged.defectSqm = Number((merged.defectBoxes * merged.sqmPerBox).toFixed(2));

      // UC-39: Check discrepancy
      const diff = merged.receivedBoxes - merged.expectedBoxes;
      if (diff !== 0) {
        merged.discrepancyBoxes = diff;
        merged.discrepancyType = diff < 0 ? 'shortage' : 'excess';
      } else {
        merged.discrepancyBoxes = 0;
        merged.discrepancyType = undefined;
      }

      return merged;
    });

    // Check overall status: if any line has unresolved discrepancy
    const hasUnresolvedDiscrepancy = newItems.some(
      (item) => item.discrepancyBoxes !== 0 && !item.discrepancyResolution,
    );

    let nextStatus: GoodsReceiptStatus = receipt.status;
    if (receipt.status === 'inspecting' || receipt.status === 'discrepancy_pending') {
      nextStatus = hasUnresolvedDiscrepancy ? 'discrepancy_pending' : 'inspecting';
    }

    const updated: GoodsReceipt = {
      ...receipt,
      status: nextStatus,
      items: newItems,
    };

    return this.saveReceipt(updated);
  },

  splitLineByLot(receiptId: string, itemId: string, actor: string): GoodsReceipt {
    const receipt = this.getReceiptById(receiptId);
    if (!receipt) throw new Error('Không tìm thấy phiếu nhập.');
    if (receipt.status === 'completed' || receipt.status === 'cancelled') {
      throw new Error('Phiếu đã khoá.');
    }

    const targetIdx = receipt.items.findIndex((item) => item.id === itemId);
    if (targetIdx === -1) throw new Error('Không tìm thấy dòng hàng.');

    const target = receipt.items[targetIdx];
    const halfReceived = Math.floor(target.receivedBoxes / 2);
    const restReceived = target.receivedBoxes - halfReceived;

    // Adjust original line
    target.receivedBoxes = halfReceived;
    target.receivedSqm = Number((halfReceived * target.sqmPerBox).toFixed(2));
    target.passedBoxes = target.inspectionResult === 'passed' ? halfReceived : 0;
    target.passedSqm = Number((target.passedBoxes * target.sqmPerBox).toFixed(2));
    target.defectBoxes = Math.max(0, target.receivedBoxes - target.passedBoxes);
    target.defectSqm = Number((target.defectBoxes * target.sqmPerBox).toFixed(2));

    // Create split child line
    const splitLine: GoodsReceiptItem = {
      ...target,
      id: `split-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      isSplitLine: true,
      originalLineId: target.id,
      lotId: '',
      lotNumber: '',
      colorTone: '',
      calibre: '',
      receivedBoxes: restReceived,
      receivedSqm: Number((restReceived * target.sqmPerBox).toFixed(2)),
      inspectionResult: 'pending',
      passedBoxes: 0,
      passedSqm: 0,
      storageLocationId: undefined,
      storageLocationCode: undefined,
      storageLocationName: undefined,
      defectBoxes: 0,
      defectSqm: 0,
      defectType: undefined,
      defectSeverity: undefined,
      defectResolution: undefined,
      defectLocationId: undefined,
      defectLocationCode: undefined,
      defectLocationName: undefined,
      defectPhotos: [],
      defectDescription: undefined,
      discrepancyBoxes: 0,
      discrepancyType: undefined,
      discrepancyReason: undefined,
      discrepancyResolution: undefined,
      discrepancyNotes: undefined,
    };

    receipt.items.splice(targetIdx + 1, 0, splitLine);

    receipt.history.push({
      id: `hist-${Date.now()}`,
      timestamp: new Date().toLocaleString('vi-VN'),
      actor,
      role: 'warehouse',
      action: 'Tách dòng theo lô (UC-36)',
      description: `Tách dòng ${target.productName} thành 2 dòng riêng để nhập nhiều lô khác nhau.`,
    });

    return this.saveReceipt(receipt);
  },

  deleteSplitLine(receiptId: string, itemId: string, actor: string): GoodsReceipt {
    const receipt = this.getReceiptById(receiptId);
    if (!receipt) throw new Error('Không tìm thấy phiếu nhập.');
    const splitItem = receipt.items.find((i) => i.id === itemId);
    if (!splitItem || !splitItem.isSplitLine) {
      throw new Error('Chỉ có thể xoá dòng được tách.');
    }

    // Return quantity back to original line if exists
    if (splitItem.originalLineId) {
      const orig = receipt.items.find((i) => i.id === splitItem.originalLineId);
      if (orig) {
        orig.receivedBoxes += splitItem.receivedBoxes;
        orig.receivedSqm = Number((orig.receivedBoxes * orig.sqmPerBox).toFixed(2));
      }
    }

    receipt.items = receipt.items.filter((i) => i.id !== itemId);
    receipt.history.push({
      id: `hist-${Date.now()}`,
      timestamp: new Date().toLocaleString('vi-VN'),
      actor,
      role: 'warehouse',
      action: 'Gộp dòng tách',
      description: `Gộp dòng tách trở lại dòng chính của ${splitItem.productName}.`,
    });

    return this.saveReceipt(receipt);
  },

  addAttachment(
    receiptId: string,
    file: { name: string; size: number; url?: string },
    actor: string,
  ): GoodsReceipt {
    const receipt = this.getReceiptById(receiptId);
    if (!receipt) throw new Error('Không tìm thấy phiếu nhập.');
    if (receipt.status === 'completed' || receipt.status === 'cancelled') {
      throw new Error('Không thể thêm chứng từ khi phiếu đã hoàn tất hoặc đã huỷ.');
    }

    const newAtt = {
      id: `att-${Date.now()}`,
      name: file.name,
      size: file.size,
      uploadedBy: actor,
      uploadedAt: new Date().toLocaleString('vi-VN'),
      url: file.url,
    };

    receipt.attachments.push(newAtt);
    receipt.history.push({
      id: `hist-${Date.now()}`,
      timestamp: new Date().toLocaleString('vi-VN'),
      actor,
      role: 'warehouse',
      action: 'Đính kèm chứng từ',
      description: `Tải lên chứng từ: ${file.name}.`,
    });

    return this.saveReceipt(receipt);
  },

  removeAttachment(receiptId: string, attachmentId: string, actor: string): GoodsReceipt {
    const receipt = this.getReceiptById(receiptId);
    if (!receipt) throw new Error('Không tìm thấy phiếu nhập.');
    if (receipt.status === 'completed' || receipt.status === 'cancelled') {
      throw new Error('Không thể xoá chứng từ khi phiếu đã hoàn tất.');
    }

    const att = receipt.attachments.find((a) => a.id === attachmentId);
    receipt.attachments = receipt.attachments.filter((a) => a.id !== attachmentId);

    if (att) {
      receipt.history.push({
        id: `hist-${Date.now()}`,
        timestamp: new Date().toLocaleString('vi-VN'),
        actor,
        role: 'warehouse',
        action: 'Xoá chứng từ đính kèm',
        description: `Đã xoá tệp: ${att.name}.`,
      });
    }

    return this.saveReceipt(receipt);
  },

  cancelReceipt(receiptId: string, reason: string, actor: string): GoodsReceipt {
    const receipt = this.getReceiptById(receiptId);
    if (!receipt) throw new Error('Không tìm thấy phiếu nhập.');
    if (receipt.status === 'completed') {
      throw new Error('Không thể huỷ phiếu đã hoàn tất.');
    }

    const now = new Date().toLocaleString('vi-VN');
    const updated: GoodsReceipt = {
      ...receipt,
      status: 'cancelled',
      cancelReason: reason,
      cancelledAt: now,
      cancelledBy: actor,
      history: [
        ...receipt.history,
        {
          id: `hist-${Date.now()}`,
          timestamp: now,
          actor,
          role: 'warehouse',
          action: 'Huỷ phiếu nhập',
          description: `Huỷ phiếu nhập kho. Lý do: ${reason}`,
          note: reason,
        },
      ],
    };

    return this.saveReceipt(updated);
  },

  completeReceipt(
    receiptId: string,
    actor: string,
    actorRole: string,
  ): GoodsReceipt {
    const receipt = this.getReceiptById(receiptId);
    if (!receipt) throw new Error('Không tìm thấy phiếu nhập.');
    if (receipt.status === 'completed') {
      throw new Error('Phiếu nhập đã hoàn tất trước đó.');
    }
    if (receipt.status === 'cancelled') {
      throw new Error('Không thể hoàn tất phiếu nhập đã huỷ.');
    }

    // 1. Validation checks
    for (const item of receipt.items) {
      if (item.inspectionResult === 'pending') {
        throw new Error(`Dòng "${item.productName}" chưa có kết quả kiểm hàng.`);
      }
      if (!item.lotNumber) {
        throw new Error(`Dòng "${item.productName}" chưa được gắn mã lô hàng.`);
      }
      if (item.passedBoxes > 0 && !item.storageLocationId) {
        throw new Error(
          `Dòng "${item.productName}" có ${item.passedBoxes} hộp đạt nhưng chưa chỉ định vị trí cất.`,
        );
      }
      if (item.inspectionResult !== 'passed') {
        if (!item.defectType || !item.defectSeverity || !item.defectResolution) {
          throw new Error(`Dòng "${item.productName}" chưa điền đầy đủ thông tin hàng lỗi.`);
        }
        if (
          item.defectResolution === 'quarantine_storage' &&
          !item.defectLocationId
        ) {
          throw new Error(
            `Dòng "${item.productName}" chọn "Nhận vào kho hư hỏng" nhưng chưa chọn vị trí lưu hàng lỗi.`,
          );
        }
      }
      if (item.discrepancyBoxes !== 0 && !item.discrepancyResolution) {
        throw new Error(
          `Dòng "${item.productName}" có chênh lệch (${item.discrepancyBoxes} hộp) chưa chọn hướng xử lý.`,
        );
      }
    }

    const now = new Date().toLocaleString('vi-VN');

    // 2. Add available stock to lot + location in inventoryStore
    for (const item of receipt.items) {
      if (item.passedBoxes > 0 && item.storageLocationId) {
        inventoryStore.addReceivedStock({
          productId: item.productId,
          productSku: item.productSku,
          productName: item.productName,
          brand: item.brand,
          category: item.category,
          dimensions: item.dimensions,
          grade: item.grade,
          sqmPerBox: item.sqmPerBox,
          piecesPerBox: item.piecesPerBox,
          unitCost: item.unitPrice,
          lotId: item.lotId || `lot-${Date.now()}`,
          lotNumber: item.lotNumber,
          colorTone: item.colorTone,
          calibre: item.calibre,
          warehouseId: receipt.warehouseId,
          warehouseName: receipt.warehouseName,
          locationId: item.storageLocationId,
          locationCode: item.storageLocationCode || 'K1-A-01-02',
          locationName: item.storageLocationName || 'Kệ Pallet A1-02',
          status: 'available',
          boxes: item.passedBoxes,
        });

        // Append movement
        movementStore.appendMovement({
          docType: 'receipt',
          docId: receipt.id,
          docCode: receipt.code,
          docLink: `/receipts/${receipt.id}`,
          productId: item.productId,
          productSku: item.productSku,
          productName: item.productName,
          brand: item.brand,
          category: item.category,
          dimensions: item.dimensions,
          grade: item.grade,
          sqmPerBox: item.sqmPerBox,
          piecesPerBox: item.piecesPerBox,
          lotId: item.lotId,
          lotNumber: item.lotNumber,
          colorTone: item.colorTone,
          calibre: item.calibre,
          warehouseId: receipt.warehouseId,
          warehouseName: receipt.warehouseName,
          toLocationId: item.storageLocationId,
          toLocationCode: item.storageLocationCode,
          toLocationName: item.storageLocationName,
          qtyInBoxes: item.passedBoxes,
          qtyInSqm: item.passedSqm,
          balanceAfterBoxes: item.passedBoxes,
          balanceAfterSqm: item.passedSqm,
          statusBefore: 'pending',
          statusAfter: 'available',
          unitCost: item.unitPrice,
          totalValueImpact: item.passedBoxes * item.sqmPerBox * item.unitPrice,
          actor,
          actorRole,
          notes: `Nhập kho theo phiếu ${receipt.code} (Hàng đạt KCS)`,
        });
      }

      // 3. Add damaged stock if quarantine_storage
      if (
        item.defectBoxes > 0 &&
        item.defectResolution === 'quarantine_storage' &&
        item.defectLocationId
      ) {
        inventoryStore.addReceivedStock({
          productId: item.productId,
          productSku: item.productSku,
          productName: item.productName,
          brand: item.brand,
          category: item.category,
          dimensions: item.dimensions,
          grade: item.grade,
          sqmPerBox: item.sqmPerBox,
          piecesPerBox: item.piecesPerBox,
          unitCost: item.unitPrice,
          lotId: item.lotId || `lot-${Date.now()}`,
          lotNumber: item.lotNumber,
          colorTone: item.colorTone,
          calibre: item.calibre,
          warehouseId: receipt.warehouseId,
          warehouseName: receipt.warehouseName,
          locationId: item.defectLocationId,
          locationCode: item.defectLocationCode || 'K1-HL-01',
          locationName: item.defectLocationName || 'Khu cách ly K2',
          status: 'damaged',
          boxes: item.defectBoxes,
        });

        // Add to defectiveGoodStore
        defectiveGoodStore.appendDefectiveGood({
          productId: item.productId,
          productSku: item.productSku,
          productName: item.productName,
          brand: item.brand,
          category: item.category,
          dimensions: item.dimensions,
          grade: item.grade,
          sqmPerBox: item.sqmPerBox,
          piecesPerBox: item.piecesPerBox,
          unitPrice: item.unitPrice,
          lotId: item.lotId,
          lotNumber: item.lotNumber,
          colorTone: item.colorTone,
          calibre: item.calibre,
          warehouseId: receipt.warehouseId,
          warehouseName: receipt.warehouseName,
          locationId: item.defectLocationId,
          locationCode: item.defectLocationCode || 'K1-HL-01',
          locationName: item.defectLocationName || 'Khu cách ly K2',
          boxes: item.defectBoxes,
          sqm: item.defectSqm,
          loosePieces: 0,
          estimatedLossValue: item.defectSqm * item.unitPrice,
          defectType: (item.defectType === 'missing_label' ? 'other' : (item.defectType || 'other')) as DefectType,
          defectSeverity: item.defectSeverity || 'major',
          description: item.defectDescription || 'Hàng lỗi phát hiện khi kiểm hàng nhập',
          sourceType: 'receipt',
          sourceDocId: receipt.id,
          sourceDocCode: receipt.code,
          sourceDocDate: receipt.receivedAt,
          sourceDocLink: `/receipts/${receipt.id}`,
          supplierId: receipt.supplierId,
          supplierCode: receipt.supplierCode || 'NCC-01',
          supplierName: receipt.supplierName,
          inspectorName: actor,
          resolution: 'quarantine_storage',
          status: 'pending',
          photos: (item.defectPhotos || []).map((url, i) => ({
            id: `p-${Date.now()}-${i}`,
            title: `Ảnh lỗi ${i + 1}`,
            description: item.defectDescription || 'Ảnh minh chứng lỗi hàng nhập',
            url,
            capturedAt: now,
            capturedBy: actor,
          })),
        });

        // Append damaged movement
        movementStore.appendMovement({
          docType: 'receipt',
          docId: receipt.id,
          docCode: receipt.code,
          docLink: `/receipts/${receipt.id}`,
          productId: item.productId,
          productSku: item.productSku,
          productName: item.productName,
          brand: item.brand,
          category: item.category,
          dimensions: item.dimensions,
          grade: item.grade,
          sqmPerBox: item.sqmPerBox,
          piecesPerBox: item.piecesPerBox,
          lotId: item.lotId,
          lotNumber: item.lotNumber,
          colorTone: item.colorTone,
          calibre: item.calibre,
          warehouseId: receipt.warehouseId,
          warehouseName: receipt.warehouseName,
          toLocationId: item.defectLocationId,
          toLocationCode: item.defectLocationCode,
          toLocationName: item.defectLocationName,
          qtyInBoxes: item.defectBoxes,
          qtyInSqm: item.defectSqm,
          balanceAfterBoxes: item.defectBoxes,
          balanceAfterSqm: item.defectSqm,
          statusBefore: 'pending',
          statusAfter: 'damaged',
          unitCost: item.unitPrice,
          totalValueImpact: item.defectBoxes * item.sqmPerBox * item.unitPrice,
          actor,
          actorRole,
          notes: `Nhập kho theo phiếu ${receipt.code} (Hàng lỗi cách ly)`,
        });
      }
    }

    // 4. Update PO in purchaseOrderStore
    const po = purchaseOrderStore.getOrderById(receipt.purchaseOrderId);
    if (po) {
      const updatedLines = po.items.map((line) => {
        const matchingReceiptItems = receipt.items.filter(
          (i) => i.purchaseOrderItemId === line.id,
        );
        const totalReceived = matchingReceiptItems.reduce(
          (sum, i) => sum + i.receivedBoxes,
          0,
        );
        return {
          ...line,
          receivedBoxes: (line.receivedBoxes || 0) + totalReceived,
        };
      });

      const allFulfilled = updatedLines.every(
        (l) => (l.receivedBoxes || 0) >= l.qtyBoxes,
      );
      const closePoRequested = receipt.items.some(
        (i) => i.discrepancyResolution === 'accept_close_po',
      );

      const nextPoStatus =
        allFulfilled || closePoRequested ? 'completed' : 'partially_received';

      purchaseOrderStore.updateOrder(po.id, {
        items: updatedLines,
        status: nextPoStatus,
        history: [
          ...(po.history || []),
          {
            id: `po-hist-${Date.now()}`,
            timestamp: now,
            actor,
            role: 'warehouse',
            action: `Nhập kho theo phiếu ${receipt.code}`,
            fromStatus: po.status,
            toStatus: nextPoStatus,
            note: `Cập nhật số lượng nhập kho từ phiếu ${receipt.code} (UC-40).`,
          },
        ],
      });
    }

    // 5. Finalize receipt
    const updated: GoodsReceipt = {
      ...receipt,
      status: 'completed',
      completedAt: now,
      completedBy: actor,
      history: [
        ...receipt.history,
        {
          id: `hist-${Date.now()}`,
          timestamp: now,
          actor,
          role: actorRole,
          action: 'Hoàn tất phiếu nhập (UC-40)',
          description:
            'Đã kiểm hàng, cộng tồn khả dụng, ghi nhận hàng lỗi và khoá phiếu nhập.',
        },
      ],
    };

    return this.saveReceipt(updated);
  },

  resetReceipts(): GoodsReceipt[] {
    saveToStorage(DEFAULT_GOODS_RECEIPTS);
    return DEFAULT_GOODS_RECEIPTS;
  },
};

