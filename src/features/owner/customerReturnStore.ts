import { getCurrentUser } from '@shared/hooks';
import type { CustomerReturn } from './customerReturnTypes';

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
      },
    ],
    totalBoxes: 3,
    totalLoosePieces: 0,
    totalSqm: 4.32,
    totalAmount: 855360,
    totalWeightKg: 96,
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
}

export const customerReturnStore = new CustomerReturnStore();
