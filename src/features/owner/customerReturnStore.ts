import { getCurrentUser } from '@shared/hooks';
import type { CustomerReturn, CustomerReturnLineItem } from './customerReturnTypes';
import { ownerStore } from './ownerStore';

const CUSTOMER_RETURNS_STORAGE_KEY = 'tile_erp_customer_returns_data';

const DEFAULT_CUSTOMER_RETURNS: CustomerReturn[] = [
  {
    id: 'ret-01',
    code: 'PTH-2026-0001',
    status: 'received',
    customerId: 'cust-02',
    customerName: 'Anh Trần Hữu Tuấn (Biệt thự Ciputra)',
    customerPhone: '0988123456',
    customerAddress: 'Lô Q2 KĐT Nam Thăng Long Ciputra, Phường Phú Thượng, Quận Tây Hồ, Hà Nội',
    sourceIssueRequestId: 'req-122',
    sourceIssueRequestCode: 'YCXK-2026-0122',
    sourceIssueDate: '2026-10-06',
    returnDate: '2026-10-08',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    mainReason: 'excess_purchase',
    notes: 'Khách thừa gạch sau khi hoàn thiện lát sàn phòng khách',
    photos: [],
    items: [
      {
        id: 'ret-line-01',
        sourceLineId: 'line-122-1',
        productId: 'prod-02',
        productSku: 'VG-VIG-6060-M2',
        productName: 'Gạch Lát Nền Viglacera Men Matt Chống Trơn',
        brand: 'Viglacera Platinum',
        lotId: 'lot-02',
        lotNumber: 'LOT-VIG-202609-C12',
        lotTone: 'Tone B1 (Xám Tro)',
        issuedBoxes: 40,
        previouslyReturnedBoxes: 0,
        piecesPerBox: 4,
        sqmPerBox: 1.44,
        returnBoxes: 3,
        returnLoosePieces: 0,
        totalReturnBoxes: 3,
        totalReturnSqm: 4.32,
        reason: 'excess_purchase',
        condition: 'intact_unopened',
        proposedHandling: 'restock',
        unitPrice: 198000,
        totalAmount: 855360,
        lineNotes: 'Hộp nguyên tem niêm phong',
        receivedBoxes: 3,
        receivedLoosePieces: 0,
        totalReceivedBoxes: 3,
        totalReceivedSqm: 4.32,
        actualCondition: 'intact_unopened',
        finalHandling: 'restock',
        locationId: 'loc-01',
        locationName: 'K1-A-01-02 (Khu K1)',
        differenceBoxes: 0,
        actualTotalAmount: 855360,
        warehouseNotes: 'Đã kiểm đếm đầy đủ 3 hộp nguyên vẹn',
      },
    ],
    totalBoxes: 3,
    totalLoosePieces: 0,
    totalSqm: 4.32,
    totalAmount: 855360,
    totalWeightKg: 96,
    totalReceivedBoxes: 3,
    totalReceivedSqm: 4.32,
    totalReceivedAmount: 855360,
    createdAt: '2026-10-08 09:30',
    createdBy: 'Trần Thị Thu Trang (Sales)',
    confirmedBy: 'Vũ Quốc Dũng (Thủ kho)',
    confirmedAt: '2026-10-08 15:00',
    history: [
      {
        id: 'hist-ret-01-1',
        timestamp: '2026-10-08 09:30',
        actor: 'Trần Thị Thu Trang (Sales)',
        action: 'Tạo phiếu và gửi kho tiếp nhận',
        toStatus: 'pending_confirmation',
      },
      {
        id: 'hist-ret-01-2',
        timestamp: '2026-10-08 15:00',
        actor: 'Vũ Quốc Dũng (Thủ kho)',
        action: 'Xác nhận nhập lại kho đúng lô cũ',
        fromStatus: 'pending_confirmation',
        toStatus: 'received',
        note: 'Đã nhập 3 hộp nguyên vẹn vào lô LOT-VIG-202609-C12',
      },
    ],
  },
  {
    id: 'ret-02',
    code: 'PTH-2026-0002',
    status: 'pending_confirmation',
    customerId: 'cust-01',
    customerName: 'Chị Mai Hoa (Khách lẻ Cầu Giấy)',
    customerPhone: '0912345678',
    customerAddress: 'Số 45 Ngõ 120 Hoàng Quốc Việt, Cầu Giấy, Hà Nội',
    sourceIssueRequestId: 'req-120',
    sourceIssueRequestCode: 'YCXK-2026-0120',
    sourceIssueDate: '2026-10-05',
    returnDate: '2026-10-10',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    mainReason: 'broken',
    notes: 'Kiểm tra khi giao phát hiện 2 hộp bị nứt vỡ góc do va quẹt, khách yêu cầu trả lại',
    photos: [
      'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=500&auto=format&fit=crop&q=60',
      'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=500&auto=format&fit=crop&q=60',
    ],
    items: [
      {
        id: 'ret-line-02',
        sourceLineId: 'line-120-1',
        productId: 'prod-01',
        productSku: 'PR-VIG-8080-M1',
        productName: 'Gạch Lát Nền Viglacera Platinum Khổ Lớn 80x80',
        brand: 'Viglacera Platinum',
        lotId: 'lot-01',
        lotNumber: 'LOT-VIG-202610-A01',
        lotTone: 'Tone A1 (Trắng Sữa)',
        issuedBoxes: 50,
        previouslyReturnedBoxes: 0,
        piecesPerBox: 3,
        sqmPerBox: 1.92,
        returnBoxes: 2,
        returnLoosePieces: 0,
        totalReturnBoxes: 2,
        totalReturnSqm: 3.84,
        reason: 'broken',
        condition: 'damaged',
        proposedHandling: 'scrap',
        unitPrice: 245000,
        totalAmount: 940800,
        lineNotes: 'Vỡ cạnh hộp và nứt bề mặt men do va đập vận chuyển',
        receivedBoxes: 2,
        receivedLoosePieces: 0,
        totalReceivedBoxes: 2,
        totalReceivedSqm: 3.84,
        actualCondition: 'damaged',
        finalHandling: 'scrap',
        locationId: 'loc-13',
        locationName: 'KL-HN-01 (Khu hàng lỗi)',
      },
    ],
    totalBoxes: 2,
    totalLoosePieces: 0,
    totalSqm: 3.84,
    totalAmount: 940800,
    totalWeightKg: 88,
    createdAt: '2026-10-10 14:15',
    createdBy: 'Trần Thị Thu Trang (Sales)',
    history: [
      {
        id: 'hist-ret-02-1',
        timestamp: '2026-10-10 14:15',
        actor: 'Trần Thị Thu Trang (Sales)',
        action: 'Tạo phiếu và gửi kho tiếp nhận',
        toStatus: 'pending_confirmation',
      },
    ],
  },
  {
    id: 'ret-03',
    code: 'PTH-2026-0003',
    status: 'draft',
    customerId: 'cust-03',
    customerName: 'Công ty CP Xây Dựng Nam Thăng Long',
    customerPhone: '0903456789',
    customerAddress: 'Tòa nhà Landmark 72, Nam Từ Liêm, Hà Nội',
    sourceIssueRequestId: 'req-121',
    sourceIssueRequestCode: 'YCXK-2026-0121',
    sourceIssueDate: '2026-10-07',
    returnDate: '2026-10-10',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    mainReason: 'excess_purchase',
    notes: 'Đang gom hàng dư từ tầng 5 về kho',
    photos: [],
    items: [
      {
        id: 'ret-line-03',
        sourceLineId: 'line-121-1',
        productId: 'prod-03',
        productSku: 'PR-PRI-60120-P1',
        productName: 'Gạch Ốp Tường Prime Vân Đá Marble Calacatta',
        brand: 'Prime Digit',
        lotId: 'lot-03',
        lotNumber: 'LOT-PRI-202609-P03',
        lotTone: 'Tone P2 (Trắng Mây)',
        issuedBoxes: 80,
        previouslyReturnedBoxes: 0,
        piecesPerBox: 2,
        sqmPerBox: 1.44,
        returnBoxes: 5,
        returnLoosePieces: 1,
        totalReturnBoxes: 5.5,
        totalReturnSqm: 7.92,
        reason: 'excess_purchase',
        condition: 'intact_opened',
        proposedHandling: 'pending_inspection',
        unitPrice: 310000,
        totalAmount: 2455200,
        lineNotes: '5 hộp còn nguyên đai, 1 hộp đã bóc xem mẫu',
      },
    ],
    totalBoxes: 5,
    totalLoosePieces: 1,
    totalSqm: 7.92,
    totalAmount: 2455200,
    totalWeightKg: 176,
    createdAt: '2026-10-10 16:00',
    createdBy: 'Trần Thị Thu Trang (Sales)',
    history: [
      {
        id: 'hist-ret-03-1',
        timestamp: '2026-10-10 16:00',
        actor: 'Trần Thị Thu Trang (Sales)',
        action: 'Lưu nháp phiếu hàng khách trả',
        toStatus: 'draft',
      },
    ],
  },
];

class CustomerReturnStore {
  private getStoredReturns(): CustomerReturn[] {
    try {
      const raw = localStorage.getItem(CUSTOMER_RETURNS_STORAGE_KEY);
      if (raw) {
        return JSON.parse(raw) as CustomerReturn[];
      }
    } catch {
      // ignore
    }
    return JSON.parse(JSON.stringify(DEFAULT_CUSTOMER_RETURNS));
  }

  private saveStoredReturns(list: CustomerReturn[]): void {
    try {
      localStorage.setItem(CUSTOMER_RETURNS_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // ignore
    }
  }

  resetToDefaults(): void {
    try {
      localStorage.removeItem(CUSTOMER_RETURNS_STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  getCustomerReturns(): CustomerReturn[] {
    return this.getStoredReturns();
  }

  getCustomerReturnById(id: string): CustomerReturn | undefined {
    return this.getStoredReturns().find((r) => r.id === id);
  }

  // Calculate previously returned boxes for a given issue request and product/line
  getPreviouslyReturnedBoxes(issueRequestId: string, sourceLineId?: string): number {
    const list = this.getStoredReturns().filter(
      (r) => r.sourceIssueRequestId === issueRequestId && r.status !== 'rejected',
    );
    let total = 0;
    for (const ret of list) {
      for (const it of ret.items) {
        if (!sourceLineId || it.sourceLineId === sourceLineId) {
          total += it.totalReturnBoxes;
        }
      }
    }
    return total;
  }

  createCustomerReturn(
    data: Omit<CustomerReturn, 'id' | 'code' | 'createdAt' | 'createdBy'>,
  ): CustomerReturn {
    const list = this.getStoredReturns();
    const currentYear = new Date().getFullYear();
    const nextSeq = list.length + 1;
    const code = `PTH-${currentYear}-${String(nextSeq).padStart(4, '0')}`;
    const id = `ret-${Date.now()}`;
    const user = getCurrentUser();
    const now = new Date().toISOString().replace('T', ' ').substring(0, 16);

    const newReturn: CustomerReturn = {
      ...data,
      id,
      code,
      createdAt: now,
      createdBy: user?.name ? `${user.name} (Sales)` : 'Trần Thị Thu Trang (Sales)',
      history: [
        {
          id: `hist-${Date.now()}`,
          timestamp: now,
          actor: user?.name ? `${user.name} (Sales)` : 'Trần Thị Thu Trang (Sales)',
          action:
            data.status === 'draft'
              ? 'Lưu nháp phiếu hàng khách trả'
              : 'Gửi yêu cầu trả hàng cho thủ kho xác nhận',
          toStatus: data.status,
          note: data.notes,
        },
      ],
    };

    list.unshift(newReturn);
    this.saveStoredReturns(list);
    return newReturn;
  }

  updateCustomerReturn(
    id: string,
    updates: Partial<CustomerReturn>,
  ): CustomerReturn | undefined {
    const list = this.getStoredReturns();
    const index = list.findIndex((r) => r.id === id);
    if (index === -1) return undefined;

    const updated = { ...list[index], ...updates };
    list[index] = updated;
    this.saveStoredReturns(list);
    return updated;
  }

  confirmCustomerReturn(
    id: string,
    data: {
      items: CustomerReturnLineItem[];
      warehouseNotes?: string;
    },
  ): CustomerReturn | undefined {
    const list = this.getStoredReturns();
    const index = list.findIndex((r) => r.id === id);
    if (index === -1) return undefined;

    const current = list[index];
    const user = getCurrentUser();
    const now = new Date().toISOString().replace('T', ' ').substring(0, 16);
    const actorName = user?.name ? `${user.name} (Thủ kho)` : 'Vũ Quốc Dũng (Thủ kho)';

    let totalRecBoxes = 0;
    let totalRecSqm = 0;
    let totalRecAmount = 0;
    const discrepancyNotes: string[] = [];

    const processedItems = data.items.map((it) => {
      const recBoxes = it.receivedBoxes ?? 0;
      const recLoose = it.receivedLoosePieces ?? 0;
      const totalRecBox = Number((recBoxes + recLoose / (it.piecesPerBox || 1)).toFixed(2));
      const totalSqm = Number((totalRecBox * (it.sqmPerBox || 1.44)).toFixed(2));
      const amount = Math.round(totalSqm * it.unitPrice);
      const diff = Number((totalRecBox - it.totalReturnBoxes).toFixed(2));

      if (diff < 0) {
        discrepancyNotes.push(
          `${it.productName}: Sales ghi ${it.totalReturnBoxes} hộp, thực nhận ${totalRecBox} hộp (thiếu ${Math.abs(diff)} hộp)`,
        );
      }

      totalRecBoxes += totalRecBox;
      totalRecSqm += totalSqm;
      totalRecAmount += amount;

      if (it.finalHandling === 'restock' && it.lotId) {
        try {
          const lot = ownerStore.getLotById(it.lotId);
          if (lot) {
            lot.remainingBoxes = (lot.remainingBoxes || 0) + (it.receivedBoxes || 0);
            lot.remainingSqm = Number((lot.remainingBoxes * (it.sqmPerBox || 1.44)).toFixed(2));
            ownerStore.saveLot(lot);
          }
        } catch {
          // ignore
        }
      }

      if (it.locationId) {
        try {
          const locs = ownerStore.getLocations();
          const targetLoc = locs.find((l) => l.id === it.locationId);
          if (targetLoc) {
            targetLoc.currentBoxes = (targetLoc.currentBoxes || 0) + (it.receivedBoxes || 0);
            targetLoc.currentSqm = Number(
              ((targetLoc.currentSqm || 0) + totalSqm).toFixed(2),
            );
            ownerStore.saveLocation(targetLoc);
          }
        } catch {
          // ignore
        }
      }

      return {
        ...it,
        totalReceivedBoxes: totalRecBox,
        totalReceivedSqm: totalSqm,
        actualTotalAmount: amount,
        differenceBoxes: diff,
      };
    });

    const updated: CustomerReturn = {
      ...current,
      status: 'received',
      items: processedItems,
      totalReceivedBoxes: Number(totalRecBoxes.toFixed(2)),
      totalReceivedSqm: Number(totalRecSqm.toFixed(2)),
      totalReceivedAmount: totalRecAmount,
      confirmedBy: actorName,
      confirmedAt: now,
      history: [
        ...(current.history || []),
        {
          id: `hist-${Date.now()}`,
          timestamp: now,
          actor: actorName,
          action: 'Xác nhận kiểm đếm & nhập hàng khách trả',
          fromStatus: current.status,
          toStatus: 'received',
          note:
            data.warehouseNotes ||
            (discrepancyNotes.length > 0
              ? `Có chênh lệch: ${discrepancyNotes.join('; ')}`
              : 'Đã nhận đủ hàng khách trả'),
        },
      ],
    };

    list[index] = updated;
    this.saveStoredReturns(list);
    return updated;
  }

  rejectCustomerReturn(id: string, reason: string): CustomerReturn | undefined {
    const list = this.getStoredReturns();
    const index = list.findIndex((r) => r.id === id);
    if (index === -1) return undefined;

    const current = list[index];
    const user = getCurrentUser();
    const now = new Date().toISOString().replace('T', ' ').substring(0, 16);
    const actorName = user?.name ? `${user.name} (Thủ kho)` : 'Vũ Quốc Dũng (Thủ kho)';

    const updated: CustomerReturn = {
      ...current,
      status: 'rejected',
      rejectReason: reason,
      history: [
        ...(current.history || []),
        {
          id: `hist-${Date.now()}`,
          timestamp: now,
          actor: actorName,
          action: 'Từ chối tiếp nhận hàng khách trả',
          fromStatus: current.status,
          toStatus: 'rejected',
          note: reason,
        },
      ],
    };

    list[index] = updated;
    this.saveStoredReturns(list);
    return updated;
  }

  postAccounting(id: string): CustomerReturn | undefined {
    const list = this.getStoredReturns();
    const index = list.findIndex((r) => r.id === id);
    if (index === -1) return undefined;

    const current = list[index];
    const user = getCurrentUser();
    const now = new Date().toISOString().replace('T', ' ').substring(0, 16);
    const actorName = user?.name ? `${user.name} (Kế toán)` : 'Nguyễn Thị Lan (Kế toán)';

    const updated: CustomerReturn = {
      ...current,
      accountingPosted: true,
      accountingPostedAt: now,
      accountingPostedBy: actorName,
      history: [
        ...(current.history || []),
        {
          id: `hist-${Date.now()}`,
          timestamp: now,
          actor: actorName,
          action: 'Hạch toán giảm doanh thu và công nợ',
          note: `Đã ghi nhận giảm trừ doanh thu ${((current.totalReceivedAmount ?? current.totalAmount) || 0).toLocaleString('vi-VN')} đ`,
        },
      ],
    };

    list[index] = updated;
    this.saveStoredReturns(list);
    return updated;
  }
}

export const customerReturnStore = new CustomerReturnStore();
