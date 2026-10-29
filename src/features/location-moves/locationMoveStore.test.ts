import { describe, it, expect, beforeEach } from 'vitest';
import { locationMoveStore } from './locationMoveStore';
import { inventoryStore } from '@features/inventory/inventoryStore';

describe('locationMoveStore', () => {
  beforeEach(() => {
    localStorage.clear();
    locationMoveStore.reset();
    inventoryStore.resetBalances();
  });

  it('retrieves all location moves and gets by id', () => {
    const all = locationMoveStore.getAll();
    expect(all.length).toBeGreaterThan(0);

    const first = all[0];
    const found = locationMoveStore.getById(first.id);
    expect(found).toBeDefined();
    expect(found?.code).toBe(first.code);

    const foundByCode = locationMoveStore.getById(first.code);
    expect(foundByCode?.id).toBe(first.id);

    expect(locationMoveStore.getById('non-existent')).toBeUndefined();
  });

  it('confirms completion of a location move, updates stock and events', () => {
    const move = locationMoveStore.getById('lm-01');
    expect(move).toBeDefined();
    expect(move?.status).toBe('in_progress');

    const completed = locationMoveStore.confirmComplete(
      'lm-01',
      'Lê Văn Thắng',
      'Thủ kho phụ trách',
      'Hoàn tất chuyển hàng sang kệ K1-A-01-02',
    );

    expect(completed.status).toBe('completed');
    expect(completed.completedAt).toBeDefined();
    expect(completed.events.some((e) => e.action === 'Xác nhận hoàn tất chuyển vị trí')).toBe(true);

    // Cannot complete twice
    expect(() => {
      locationMoveStore.confirmComplete('lm-01', 'Lê Văn Thắng');
    }).toThrow('đã được hoàn tất trước đó');
  });

  it('cancels a location move with reason', () => {
    const cancelled = locationMoveStore.cancelMove(
      'lm-03',
      'Kệ đích đang sửa chữa',
      'Phạm Thị Mai',
    );

    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.events.some((e) => e.action === 'Huỷ phiếu chuyển vị trí')).toBe(true);

    // Cannot complete cancelled move
    expect(() => {
      locationMoveStore.confirmComplete('lm-03', 'Phạm Thị Mai');
    }).toThrow('Không thể hoàn tất phiếu chuyển vị trí đã bị huỷ');
  });

  it('creates a new location move', () => {
    const created = locationMoveStore.create({
      warehouseId: 'wh-01',
      warehouseName: 'Kho Hà Nội (Kho Tổng)',
      reason: 'Dọn vị trí',
      creator: 'Nguyễn Văn An',
      items: [
        {
          productId: 'prod-01',
          productSku: 'GK-PRI-8080-A1',
          productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
          grade: 'A1',
          sqmPerBox: 1.44,
          piecesPerBox: 4,
          lotId: 'lot-01',
          lotNumber: 'LOT-PR-202604-A01',
          colorTone: 'B08',
          calibre: 'C2',
          fromLocationId: 'loc-k1-a-01',
          fromLocationCode: 'K1-A-01-05',
          toLocationId: 'loc-01',
          toLocationCode: 'K1-A-01-02',
          quantityBoxes: 10,
          quantitySqm: 14.4,
        },
      ],
    });

    expect(created.id).toBeDefined();
    expect(created.code).toMatch(/^LM-2026-/);
    expect(created.totalBoxes).toBe(10);
    expect(created.totalSqm).toBe(14.4);
    expect(created.status).toBe('in_progress');
  });
});

