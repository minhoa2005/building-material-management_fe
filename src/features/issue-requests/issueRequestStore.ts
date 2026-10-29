import { getCurrentUser } from '@shared/hooks';
import { inventoryStore } from '@features/inventory/inventoryStore';
import type {
  CustomerPreset,
  IssueRequest,
  IssueRequestLineItem,
  IssueRequestStatus,
} from './issueRequestTypes';

const ISSUE_REQUESTS_STORAGE_KEY = 'tile_erp_issue_requests_data';

export const CUSTOMER_PRESETS: CustomerPreset[] = [
  {
    id: 'cust-01',
    name: 'Công ty CP Xây Dựng Hòa Bình (Dự án Ecopark)',
    phone: '0912345678',
    address: 'Khu đô thị Ecopark, Xã Xuân Quan, Huyện Văn Giang, Tỉnh Hưng Yên',
  },
  {
    id: 'cust-02',
    name: 'Anh Trần Hữu Tuấn (Biệt thự Ciputra)',
    phone: '0988123456',
    address: 'Lô Q2 KĐT Nam Thăng Long Ciputra, Phường Phú Thượng, Quận Tây Hồ, Hà Nội',
  },
  {
    id: 'cust-03',
    name: 'Chị Lê Thị Bích Ngọc (Vinhomes Ocean Park)',
    phone: '0904555888',
    address: 'Biệt thự Sao Biển SB-18, Vinhomes Ocean Park, Huyện Gia Lâm, Hà Nội',
  },
  {
    id: 'cust-04',
    name: 'Xây dựng Phục Hưng Holdings (Dự án Mỹ Đình)',
    phone: '0977222333',
    address: 'Tòa nhà Phục Hưng, KĐT Mỹ Đình 1, Quận Nam Từ Liêm, Hà Nội',
  },
  {
    id: 'cust-05',
    name: 'Anh Nguyễn Minh Đức (Nhà phố Tây Hồ)',
    phone: '0936888999',
    address: 'Số 45 ngõ 124 Âu Cơ, Phường Tứ Liên, Quận Tây Hồ, Hà Nội',
  },
];

const DEFAULT_ISSUE_REQUESTS: IssueRequest[] = [
  {
    id: 'req-122',
    code: 'YCXK-2026-0122',
    customerId: 'cust-02',
    customerName: 'Anh Trần Hữu Tuấn (Biệt thự Ciputra)',
    customerPhone: '0988123456',
    deliveryAddress: 'Lô Q2 KĐT Nam Thăng Long Ciputra, Phường Phú Thượng, Quận Tây Hồ, Hà Nội',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    deliveryDate: '2026-10-07',
    priority: 'normal',
    deliveryMethod: 'delivery',
    notes: 'Giao trực tiếp cho ban quản lý biệt thự',
    status: 'delivered',
    createdAt: '2026-10-06 09:00',
    createdBy: 'Trần Thị Thu Trang (Sales)',
    pickerName: 'Vũ Quốc Dũng (Thủ kho)',
    pickingStartedAt: '2026-10-06 14:00',
    pickingCompletedAt: '2026-10-06 16:30',
    items: [
      {
        id: 'line-122-1',
        productId: 'prod-03',
        productSku: 'GK-VIG-6060-A1',
        productName: 'Gạch Lát Nền Viglacera Calacatta Marble',
        brand: 'Viglacera',
        unit: 'box',
        requiredQty: 40,
        lossRate: 0,
        issueQtyBoxes: 40,
        actualSqm: 57.6,
        assignedLotId: 'lot-03',
        assignedLotNumber: 'LOT-VIG-202607-V12',
        assignedLotTone: 'Tone W1 (Trắng Mây Nhạt)',
        allocatedLots: [
          {
            lotId: 'lot-03',
            lotNumber: 'LOT-VIG-202607-V12',
            tone: 'Tone W1 (Trắng Mây Nhạt)',
            boxes: 40,
          },
        ],
        actualPickedBoxes: 40,
        differenceBoxes: 0,
        unitPrice: 198000,
        totalAmount: 11404800,
        weightKg: 1280,
        notes: 'Ốp sàn phòng ngủ chính',
      },
    ],
    totalBoxes: 40,
    totalSqm: 57.6,
    totalWeightKg: 1280,
    totalAmount: 11404800,
    history: [
      {
        id: 'hist-122-1',
        timestamp: '2026-10-06 09:00',
        actor: 'Trần Thị Thu Trang (Sales)',
        action: 'Tạo và gửi yêu cầu xuất kho',
        toStatus: 'pending',
      },
      {
        id: 'hist-122-2',
        timestamp: '2026-10-06 14:00',
        actor: 'Vũ Quốc Dũng (Thủ kho)',
        action: 'Tiếp nhận soạn hàng',
        fromStatus: 'pending',
        toStatus: 'picking',
      },
      {
        id: 'hist-122-3',
        timestamp: '2026-10-06 16:30',
        actor: 'Vũ Quốc Dũng (Thủ kho)',
        action: 'Xác nhận xuất kho bàn giao vận chuyển',
        fromStatus: 'picking',
        toStatus: 'dispatched',
      },
      {
        id: 'hist-122-4',
        timestamp: '2026-10-07 10:15',
        actor: 'Trần Thị Thu Trang (Sales)',
        action: 'Xác nhận khách hàng đã nhận hàng thành công',
        fromStatus: 'dispatched',
        toStatus: 'delivered',
      },
    ],
  },
  {
    id: 'req-121',
    code: 'YCXK-2026-0121',
    customerId: 'cust-05',
    customerName: 'Anh Nguyễn Minh Đức (Nhà phố Tây Hồ)',
    customerPhone: '0936888999',
    deliveryAddress: 'Số 45 ngõ 124 Âu Cơ, Phường Tứ Liên, Quận Tây Hồ, Hà Nội',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    deliveryDate: '2026-10-15',
    priority: 'normal',
    deliveryMethod: 'delivery',
    notes: 'Đường hẻm nhỏ, yêu cầu dùng xe ba gác hoặc tải 1.25 tấn',
    status: 'draft',
    createdAt: '2026-10-10 11:00',
    createdBy: 'Trần Thị Thu Trang (Sales)',
    returnToSalesReason: 'Kho Tổng kiểm đếm phát hiện lô yêu cầu đang tạm giữ để bàn giao đơn dự án. Sales đề xuất chuyển sang Kho Đông Anh.',
    items: [
      {
        id: 'line-121-1',
        productId: 'prod-01',
        productSku: 'GK-PRI-8080-A1',
        productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
        brand: 'Prime',
        unit: 'sqm',
        requiredQty: 45,
        lossRate: 5,
        issueQtyBoxes: 25,
        actualSqm: 48,
        unitPrice: 285000,
        totalAmount: 13680000,
        weightKg: 1162,
        notes: 'Chờ khách chốt lại số lượng lát sân thượng',
      },
    ],
    totalBoxes: 25,
    totalSqm: 48,
    totalWeightKg: 1162,
    totalAmount: 13680000,
    history: [
      {
        id: 'hist-121-1',
        timestamp: '2026-10-10 11:00',
        actor: 'Trần Thị Thu Trang (Sales)',
        action: 'Lưu nháp yêu cầu xuất kho',
        toStatus: 'draft',
        note: 'Bản thảo ban đầu',
      },
      {
        id: 'hist-121-2',
        timestamp: '2026-10-10 11:30',
        actor: 'Vũ Quốc Dũng (Thủ kho)',
        action: 'Kho trả yêu cầu về Sales',
        fromStatus: 'pending',
        toStatus: 'draft',
        note: 'Kho Tổng kiểm đếm phát hiện lô yêu cầu đang tạm giữ để bàn giao đơn dự án. Sales đề xuất chuyển sang Kho Đông Anh.',
      },
    ],
  },
  {
    id: 'req-120',
    code: 'YCXK-2026-0120',
    customerId: 'cust-01',
    customerName: 'Công ty CP Xây Dựng Hòa Bình (Dự án Ecopark)',
    customerPhone: '0912345678',
    deliveryAddress: 'Khu đô thị Ecopark, Xã Xuân Quan, Huyện Văn Giang, Tỉnh Hưng Yên',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    deliveryDate: '2026-10-12',
    priority: 'urgent',
    deliveryMethod: 'delivery',
    notes: 'Giao buổi sáng, xe tải 5 tấn vào được công trường cổng số 2.',
    status: 'pending',
    createdAt: '2026-10-10 14:30',
    createdBy: 'Trần Thị Thu Trang (Sales)',
    items: [
      {
        id: 'line-120-1',
        productId: 'prod-01',
        productSku: 'GK-PRI-8080-A1',
        productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
        brand: 'Prime Evolution',
        unit: 'sqm',
        requiredQty: 100,
        lossRate: 5,
        issueQtyBoxes: 55,
        actualSqm: 105.6,
        assignedLotId: 'lot-01',
        assignedLotNumber: 'LOT-PRI-202608-B08',
        assignedLotTone: 'Tone A2 (Vàng Kem)',
        acceptMultiLot: false,
        unitPrice: 285000,
        totalAmount: 30096000,
        weightKg: 1375,
        notes: 'Ốp phòng khách chính, yêu cầu kiểm tra kỹ góc cạnh',
      },
    ],
    totalBoxes: 55,
    totalSqm: 105.6,
    totalWeightKg: 1375,
    totalAmount: 30096000,
    history: [
      {
        id: 'hist-120-1',
        timestamp: '2026-10-10 14:30',
        actor: 'Trần Thị Thu Trang (Sales)',
        action: 'Tạo và gửi yêu cầu xuất kho',
        toStatus: 'pending',
        note: 'Gửi yêu cầu xuất kho sang bộ phận kho vận tiếp nhận soạn hàng',
      },
    ],
  },
  {
    id: 'req-119',
    code: 'YCXK-2026-0119',
    customerId: 'cust-02',
    customerName: 'Anh Trần Hữu Tuấn (Biệt thự Ciputra)',
    customerPhone: '0988123456',
    deliveryAddress: 'Lô Q2 KĐT Nam Thăng Long Ciputra, Phường Phú Thượng, Quận Tây Hồ, Hà Nội',
    warehouseId: 'wh-02',
    warehouseName: 'Kho Đông Anh',
    deliveryDate: '2026-10-11',
    priority: 'normal',
    deliveryMethod: 'delivery',
    notes: 'Khu đô thị cấm xe tải trên 3.5 tấn sau 18h',
    status: 'picking',
    createdAt: '2026-10-09 10:15',
    createdBy: 'Nguyễn Văn Nam (Sales)',
    pickerName: 'Vũ Quốc Dũng (Thủ kho)',
    pickingStartedAt: '2026-10-09 10:30',
    items: [
      {
        id: 'line-119-1',
        productId: 'prod-04',
        productSku: 'GK-TAI-3060-A1',
        productName: 'Gạch Ốp Tường Taicera Men Matt Xám Xi Măng',
        brand: 'Taicera',
        unit: 'box',
        requiredQty: 40,
        lossRate: 0,
        issueQtyBoxes: 40,
        actualSqm: 57.6,
        assignedLotId: 'lot-04',
        assignedLotNumber: 'LOT-TAI-202606-T04',
        assignedLotTone: 'Tone G3 (Xám Xi Măng Sẫm)',
        allocatedLots: [
          {
            lotId: 'lot-04',
            lotNumber: 'LOT-TAI-202606-T04',
            tone: 'Tone G3 (Xám Xi Măng Sẫm)',
            boxes: 40,
          },
        ],
        actualPickedBoxes: 38,
        differenceBoxes: -2,
        acceptMultiLot: false,
        unitPrice: 245000,
        totalAmount: 14112000,
        weightKg: 980,
      },
    ],
    totalBoxes: 40,
    totalSqm: 57.6,
    totalWeightKg: 980,
    totalAmount: 14112000,
    history: [
      {
        id: 'hist-119-1',
        timestamp: '2026-10-09 10:15',
        actor: 'Nguyễn Văn Nam (Sales)',
        action: 'Tạo và gửi yêu cầu xuất kho',
        toStatus: 'pending',
      },
      {
        id: 'hist-119-2',
        timestamp: '2026-10-09 10:30',
        actor: 'Vũ Quốc Dũng (Thủ kho)',
        action: 'Kho tiếp nhận và đang soạn hàng',
        fromStatus: 'pending',
        toStatus: 'picking',
      },
    ],
  },
  {
    id: 'req-118',
    code: 'YCXK-2026-0118',
    customerId: 'cust-03',
    customerName: 'Chị Lê Thị Bích Ngọc (Vinhomes Ocean Park)',
    customerPhone: '0904555888',
    deliveryAddress: 'Biệt thự Sao Biển SB-18, Vinhomes Ocean Park, Huyện Gia Lâm, Hà Nội',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    deliveryDate: '2026-10-10',
    priority: 'normal',
    deliveryMethod: 'pickup',
    notes: 'Khách hàng tự điều xe tải riêng tới nhận tại kho',
    status: 'dispatched',
    createdAt: '2026-10-08 16:00',
    createdBy: 'Trần Thị Thu Trang (Sales)',
    pickerName: 'Đỗ Hùng Cường (Thủ kho)',
    pickingStartedAt: '2026-10-08 16:30',
    pickingCompletedAt: '2026-10-08 17:15',
    items: [
      {
        id: 'line-118-1',
        productId: 'prod-01',
        productSku: 'GK-PRI-8080-A1',
        productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
        brand: 'Prime Evolution',
        unit: 'sqm',
        requiredQty: 80,
        lossRate: 5,
        issueQtyBoxes: 44,
        actualSqm: 84.48,
        assignedLotId: 'lot-01',
        assignedLotNumber: 'LOT-PRI-202608-B08',
        assignedLotTone: 'Tone A2 (Vàng Kem)',
        allocatedLots: [
          {
            lotId: 'lot-01',
            lotNumber: 'LOT-PRI-202608-B08',
            tone: 'Tone A2 (Vàng Kem)',
            boxes: 30,
          },
          {
            lotId: 'lot-02',
            lotNumber: 'LOT-PRI-202608-B09',
            tone: 'Tone A1 (Vàng Sáng)',
            boxes: 14,
          },
        ],
        actualPickedBoxes: 44,
        differenceBoxes: 0,
        unitPrice: 285000,
        totalAmount: 24076800,
        weightKg: 1100,
      },
    ],
    totalBoxes: 44,
    totalSqm: 84.48,
    totalWeightKg: 1100,
    totalAmount: 24076800,
    history: [
      {
        id: 'hist-118-1',
        timestamp: '2026-10-08 16:00',
        actor: 'Trần Thị Thu Trang (Sales)',
        action: 'Tạo và gửi yêu cầu xuất kho',
        toStatus: 'pending',
      },
      {
        id: 'hist-118-2',
        timestamp: '2026-10-08 16:30',
        actor: 'Đỗ Hùng Cường (Thủ kho)',
        action: 'Tiếp nhận soạn hàng',
        fromStatus: 'pending',
        toStatus: 'picking',
      },
      {
        id: 'hist-118-3',
        timestamp: '2026-10-08 17:15',
        actor: 'Đỗ Hùng Cường (Thủ kho)',
        action: 'Xác nhận xuất kho cho xe khách nhận',
        fromStatus: 'picking',
        toStatus: 'dispatched',
      },
    ],
  },
];

class IssueRequestStore {
  private getStoredRequests(): IssueRequest[] {
    try {
      const raw = localStorage.getItem(ISSUE_REQUESTS_STORAGE_KEY);
      if (raw) {
        return JSON.parse(raw) as IssueRequest[];
      }
    } catch {
      // ignore
    }
    return JSON.parse(JSON.stringify(DEFAULT_ISSUE_REQUESTS));
  }

  private saveStoredRequests(list: IssueRequest[]): void {
    try {
      localStorage.setItem(ISSUE_REQUESTS_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // ignore
    }
  }

  resetToDefaults(): void {
    try {
      localStorage.removeItem(ISSUE_REQUESTS_STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  getIssueRequests(): IssueRequest[] {
    return this.getStoredRequests();
  }

  getIssueRequestById(id: string): IssueRequest | undefined {
    return this.getStoredRequests().find((r) => r.id === id);
  }

  getCustomerPresets(): CustomerPreset[] {
    return CUSTOMER_PRESETS;
  }

  createIssueRequest(data: Omit<IssueRequest, 'id' | 'code' | 'createdAt' | 'createdBy'>): IssueRequest {
    const list = this.getStoredRequests();
    const currentYear = new Date().getFullYear();
    const nextSeq = list.length + 121;
    const code = `YCXK-${currentYear}-${String(nextSeq).padStart(4, '0')}`;
    const user = getCurrentUser();

    const newRequest: IssueRequest = {
      ...data,
      id: `req-${nextSeq}`,
      code,
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
      createdBy: user?.name ? `${user.name} (Sales)` : 'Nhân viên Bán hàng',
      history: [
        {
          id: `hist-${Date.now()}`,
          timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
          actor: user?.name || 'Nhân viên Bán hàng',
          action: data.status === 'draft' ? 'Lưu nháp yêu cầu xuất kho' : 'Gửi yêu cầu xuất kho',
          note: data.status === 'draft' ? 'Lưu thông tin nháp' : 'Chờ bộ phận kho vận tiếp nhận soạn hàng',
        },
      ],
    };

    const updated = [newRequest, ...list];
    this.saveStoredRequests(updated);
    return newRequest;
  }

  updateIssueRequest(id: string, patch: Partial<IssueRequest>): IssueRequest | undefined {
    const list = this.getStoredRequests();
    const index = list.findIndex((r) => r.id === id);
    if (index === -1) return undefined;

    const updatedItem = { ...list[index], ...patch };
    list[index] = updatedItem;
    this.saveStoredRequests(list);
    return updatedItem;
  }

  sendIssueRequest(id: string): IssueRequest | undefined {
    const current = this.getIssueRequestById(id);
    if (!current) return undefined;

    const user = getCurrentUser();
    const now = new Date().toISOString().replace('T', ' ').substring(0, 16);
    const newHistory = [
      ...(current.history || []),
      {
        id: `hist-${Date.now()}`,
        timestamp: now,
        actor: user?.name ? `${user.name} (Sales)` : 'Nhân viên Bán hàng',
        action: 'Gửi yêu cầu xuất kho',
        fromStatus: current.status,
        toStatus: 'pending' as const,
        note: 'Chuyển trạng thái sang Chờ xuất kho',
      },
    ];

    return this.updateIssueRequest(id, {
      status: 'pending',
      history: newHistory,
      returnToSalesReason: undefined,
    });
  }

  cancelIssueRequest(id: string, reason: string): IssueRequest | undefined {
    const current = this.getIssueRequestById(id);
    if (!current) return undefined;

    const user = getCurrentUser();
    const now = new Date().toISOString().replace('T', ' ').substring(0, 16);
    const newHistory = [
      ...(current.history || []),
      {
        id: `hist-${Date.now()}`,
        timestamp: now,
        actor: user?.name ? `${user.name} (Sales)` : 'Nhân viên Bán hàng',
        action: 'Huỷ yêu cầu xuất kho',
        fromStatus: current.status,
        toStatus: 'cancelled' as const,
        note: `Lý do huỷ: ${reason}`,
      },
    ];

    return this.updateIssueRequest(id, {
      status: 'cancelled',
      cancelReason: reason,
      history: newHistory,
    });
  }

  claimPicking(id: string, pickerName?: string): IssueRequest | undefined {
    const current = this.getIssueRequestById(id);
    if (!current) return undefined;

    const user = getCurrentUser();
    const actualPicker = pickerName || (user?.name ? `${user.name} (Thủ kho)` : 'Thủ kho');
    const now = new Date().toISOString().replace('T', ' ').substring(0, 16);
    const newHistory = [
      ...(current.history || []),
      {
        id: `hist-${Date.now()}`,
        timestamp: now,
        actor: actualPicker,
        action: 'Tiếp nhận soạn hàng',
        fromStatus: current.status,
        toStatus: 'picking' as const,
        note: `Thủ kho ${actualPicker} tiếp nhận soạn hàng`,
      },
    ];

    return this.updateIssueRequest(id, {
      status: 'picking',
      pickerName: actualPicker,
      pickingStartedAt: now,
      history: newHistory,
    });
  }

  savePickingAllocation(
    id: string,
    items: IssueRequestLineItem[],
    pickerName?: string,
  ): IssueRequest | undefined {
    const current = this.getIssueRequestById(id);
    if (!current) return undefined;

    const user = getCurrentUser();
    const actualPicker = pickerName || current.pickerName || (user?.name ? `${user.name} (Thủ kho)` : 'Thủ kho');
    const now = new Date().toISOString().replace('T', ' ').substring(0, 16);

    // Reserve stock for each allocated lot
    for (const item of items) {
      if (item.allocatedLots && item.allocatedLots.length > 0) {
        for (const lot of item.allocatedLots) {
          inventoryStore.reserveStockForPicking(
            current.warehouseName,
            lot.lotNumber,
            lot.boxes,
            current.code,
            actualPicker,
          );
        }
      }
    }

    const nextStatus = current.status === 'pending' ? 'picking' : current.status;
    const newHistory = [
      ...(current.history || []),
      {
        id: `hist-${Date.now()}`,
        timestamp: now,
        actor: actualPicker,
        action: 'Lưu gán lô soạn hàng',
        fromStatus: current.status,
        toStatus: nextStatus,
        note: `Thủ kho ${actualPicker} cập nhật phân bổ lô soạn hàng (chuyển sang giữ chỗ)`,
      },
    ];

    return this.updateIssueRequest(id, {
      items,
      status: nextStatus,
      pickerName: actualPicker,
      pickingStartedAt: current.pickingStartedAt || now,
      history: newHistory,
    });
  }

  returnToSales(id: string, reason: string): IssueRequest | undefined {
    const current = this.getIssueRequestById(id);
    if (!current) return undefined;

    const user = getCurrentUser();
    const actor = user?.name ? `${user.name} (Thủ kho)` : 'Thủ kho';
    const now = new Date().toISOString().replace('T', ' ').substring(0, 16);

    // Release all reserved stock
    for (const item of current.items) {
      if (item.allocatedLots && item.allocatedLots.length > 0) {
        for (const lot of item.allocatedLots) {
          inventoryStore.releaseStockFromReservation(
            current.warehouseName,
            lot.lotNumber,
            lot.boxes,
            current.code,
            actor,
          );
        }
      }
    }

    const newHistory = [
      ...(current.history || []),
      {
        id: `hist-${Date.now()}`,
        timestamp: now,
        actor,
        action: 'Kho trả yêu cầu về Sales',
        fromStatus: current.status,
        toStatus: 'draft' as const,
        note: `Lý do trả về Sales: ${reason}`,
      },
    ];

    return this.updateIssueRequest(id, {
      status: 'draft',
      returnToSalesReason: reason,
      history: newHistory,
    });
  }

  confirmDispatch(
    id: string,
    items: IssueRequestLineItem[],
    pickerName?: string,
    _deliveryPhotoUrl?: string,
  ): IssueRequest | undefined {
    const current = this.getIssueRequestById(id);
    if (!current) return undefined;

    const user = getCurrentUser();
    const actualPicker = pickerName || current.pickerName || (user?.name ? `${user.name} (Thủ kho)` : 'Thủ kho');
    const now = new Date().toISOString().replace('T', ' ').substring(0, 16);

    // Dispatch each allocated lot
    for (const item of items) {
      if (item.allocatedLots && item.allocatedLots.length > 0) {
        for (const lot of item.allocatedLots) {
          const pickedBoxes = lot.actualPickedBoxes ?? lot.boxes;
          inventoryStore.dispatchStock(
            current.warehouseName,
            lot.lotNumber,
            pickedBoxes,
            lot.boxes,
            current.code,
            actualPicker,
          );

          // If breakage occurred, record breakage
          const brokenBoxes = lot.boxes - pickedBoxes;
          if (brokenBoxes > 0 && lot.discrepancyReason === 'Vỡ khi bốc xếp') {
            inventoryStore.recordBreakageStock(
              current.warehouseName,
              lot.lotNumber,
              brokenBoxes,
              current.code,
              actualPicker,
              lot.discrepancyNote || 'Vỡ mẻ trong quá trình bốc hàng lên xe',
            );
          }
        }
      }
    }

    const nextStatus: IssueRequestStatus =
      current.deliveryMethod === 'pickup' ? 'delivered' : 'dispatched';
    const newHistory = [
      ...(current.history || []),
      {
        id: `hist-${Date.now()}`,
        timestamp: now,
        actor: actualPicker,
        action:
          nextStatus === 'delivered'
            ? 'Xác nhận khách đã nhận hàng tại kho'
            : 'Xác nhận xuất kho bàn giao vận chuyển',
        fromStatus: current.status,
        toStatus: nextStatus,
        note: `Hoàn tất xuất kho ${current.code}. Trừ tồn giữ chỗ, ghi nhận biến động xuất kho.`,
      },
    ];

    return this.updateIssueRequest(id, {
      items,
      status: nextStatus,
      pickerName: actualPicker,
      pickingCompletedAt: now,
      history: newHistory,
    });
  }

  confirmDelivered(id: string, deliveryPhotoUrl?: string): IssueRequest | undefined {
    const current = this.getIssueRequestById(id);
    if (!current) return undefined;

    const user = getCurrentUser();
    const actor = user?.name ? `${user.name}` : 'Thủ kho';
    const now = new Date().toISOString().replace('T', ' ').substring(0, 16);

    const newHistory = [
      ...(current.history || []),
      {
        id: `hist-${Date.now()}`,
        timestamp: now,
        actor,
        action: 'Xác nhận giao hàng thành công',
        fromStatus: current.status,
        toStatus: 'delivered' as const,
        note: deliveryPhotoUrl ? 'Đã đính kèm ảnh biên bản giao nhận hàng' : 'Xác nhận giao hàng thành công',
      },
    ];

    return this.updateIssueRequest(id, {
      status: 'delivered',
      history: newHistory,
    });
  }
}

export const issueRequestStore = new IssueRequestStore();

