import type {
  LocationMove,
  CreateLocationMoveInput,
  LocationMoveFilterOptions,
} from './locationMoveTypes';
import { inventoryStore } from '@features/inventory/inventoryStore';

const STORAGE_KEY = 'tile_erp_owner_location_moves';

export const DEFAULT_LOCATION_MOVES: LocationMove[] = [
  {
    id: 'lm-01',
    code: 'LM-2026-0045',
    createdAt: '08/10/2026 14:20',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    reason: 'Tối ưu lấy hàng',
    status: 'in_progress',
    creator: 'Lê Văn Thắng',
    creatorRole: 'Thủ kho phụ trách',
    assignedTo: 'Nguyễn Văn An',
    notes: 'Chuyển 50 hộp từ K1-A-01-05 sang vị trí K1-A-01-02 để thuận tiện soạn hàng dự án.',
    totalLines: 1,
    totalBoxes: 50,
    totalSqm: 72.0,
    items: [
      {
        id: 'lmi-01',
        productId: 'prod-01',
        productSku: 'GK-PRI-8080-A1',
        productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
        brand: 'Prime Evolution',
        category: 'Gạch lát nền 80x80',
        dimensions: { length: 800, width: 800, thickness: 10 },
        grade: 'A1',
        sqmPerBox: 1.44,
        piecesPerBox: 4,
        lotId: 'lot-01',
        lotNumber: 'LOT-PR-202604-A01',
        colorTone: 'B08',
        calibre: 'C2',
        fromLocationId: 'loc-k1-a-01',
        fromLocationCode: 'K1-A-01-05',
        fromLocationName: 'Khu A - Dãy 1 - Ô 5',
        toLocationId: 'loc-01',
        toLocationCode: 'K1-A-01-02',
        toLocationName: 'Khu K1 - Dãy A - Tầng 1 - Ô 2',
        quantityBoxes: 50,
        quantitySqm: 72.0,
        notes: 'Chuyển bằng xe nâng tay sang kệ Selective K1-A-01-02',
      },
    ],
    events: [
      {
        id: 'evt-01',
        timestamp: '08/10/2026 14:20',
        actor: 'Lê Văn Thắng',
        actorRole: 'Thủ kho phụ trách',
        action: 'Tạo phiếu chuyển vị trí',
        notes: 'Lập phiếu chuyển theo đề xuất tối ưu khoảng cách soạn hàng.',
      },
      {
        id: 'evt-02',
        timestamp: '08/10/2026 14:35',
        actor: 'Nguyễn Văn An',
        actorRole: 'Nhân viên kho',
        action: 'Bắt đầu di chuyển hàng',
        notes: 'Tiếp nhận phiếu và điều phối xe nâng di chuyển kiện hàng.',
      },
    ],
  },
  {
    id: 'lm-02',
    code: 'LM-2026-0042',
    createdAt: '05/10/2026 09:15',
    completedAt: '05/10/2026 10:45',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    reason: 'Gom lô lẻ',
    status: 'completed',
    creator: 'Trần Văn Minh',
    creatorRole: 'Chủ CH',
    assignedTo: 'Lê Văn Thắng',
    notes: 'Gom các pallet gạch lát nền lẻ về cùng dãy để giải phóng diện tích sàn.',
    totalLines: 1,
    totalBoxes: 30,
    totalSqm: 43.2,
    items: [
      {
        id: 'lmi-02',
        productId: 'prod-01',
        productSku: 'GK-PRI-8080-A1',
        productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
        brand: 'Prime Evolution',
        category: 'Gạch lát nền 80x80',
        dimensions: { length: 800, width: 800, thickness: 10 },
        grade: 'A1',
        sqmPerBox: 1.44,
        piecesPerBox: 4,
        lotId: 'lot-01',
        lotNumber: 'LOT-PR-202604-A01',
        colorTone: 'B08',
        calibre: 'C2',
        fromLocationId: 'loc-k1-a-01',
        fromLocationCode: 'K1-A-01-05',
        fromLocationName: 'Khu A - Dãy 1 - Ô 5',
        toLocationId: 'loc-01',
        toLocationCode: 'K1-A-01-02',
        toLocationName: 'Khu K1 - Dãy A - Tầng 1 - Ô 2',
        quantityBoxes: 30,
        quantitySqm: 43.2,
        notes: 'Gom lô hoàn tất',
      },
    ],
    events: [
      {
        id: 'evt-11',
        timestamp: '05/10/2026 09:15',
        actor: 'Trần Văn Minh',
        actorRole: 'Chủ CH',
        action: 'Tạo phiếu chuyển vị trí',
        notes: 'Lập phiếu gom lô lẻ.',
      },
      {
        id: 'evt-12',
        timestamp: '05/10/2026 10:45',
        actor: 'Lê Văn Thắng',
        actorRole: 'Thủ kho phụ trách',
        action: 'Xác nhận hoàn tất chuyển vị trí',
        notes: 'Đã hoàn tất đưa hàng vào vị trí đích, kiểm đếm đủ số lượng.',
      },
    ],
  },
  {
    id: 'lm-03',
    code: 'LM-2026-0038',
    createdAt: '03/10/2026 08:30',
    warehouseId: 'wh-02',
    warehouseName: 'Kho TP.HCM (Kho CN)',
    reason: 'Dọn vị trí',
    status: 'in_progress',
    creator: 'Phạm Thị Mai',
    creatorRole: 'Thủ kho phụ trách',
    assignedTo: 'Đỗ Hùng Dũng',
    notes: 'Giải phóng ô kệ DOCK-01 phục vụ đợt nhập hàng container mới.',
    totalLines: 1,
    totalBoxes: 25,
    totalSqm: 36.0,
    items: [
      {
        id: 'lmi-03',
        productId: 'prod-01',
        productSku: 'GK-PRI-8080-A1',
        productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
        brand: 'Prime Evolution',
        category: 'Gạch lát nền 80x80',
        dimensions: { length: 800, width: 800, thickness: 10 },
        grade: 'A1',
        sqmPerBox: 1.44,
        piecesPerBox: 4,
        lotId: 'lot-01',
        lotNumber: 'LOT-PR-202604-A01',
        colorTone: 'B08',
        calibre: 'C2',
        fromLocationId: 'loc-hcm-01',
        fromLocationCode: 'DOCK-01',
        fromLocationName: 'Khu vực sàn tiếp nhận DOCK-01',
        toLocationId: 'loc-hcm-02',
        toLocationCode: 'HCM-A-01-01',
        toLocationName: 'Khu A - Tầng 1 - Ô 1',
        quantityBoxes: 25,
        quantitySqm: 36.0,
        notes: 'Chuyển về kệ lưu trữ',
      },
    ],
    events: [
      {
        id: 'evt-21',
        timestamp: '03/10/2026 08:30',
        actor: 'Phạm Thị Mai',
        actorRole: 'Thủ kho phụ trách',
        action: 'Tạo phiếu chuyển vị trí',
        notes: 'Dọn sàn tiếp nhận đón hàng mới.',
      },
    ],
  },
];

function loadFromStorage(): LocationMove[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      saveToStorage(DEFAULT_LOCATION_MOVES);
      return DEFAULT_LOCATION_MOVES;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_LOCATION_MOVES;
  } catch {
    return DEFAULT_LOCATION_MOVES;
  }
}

function saveToStorage(items: LocationMove[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export const locationMoveStore = {
  getAll(): LocationMove[] {
    return loadFromStorage();
  },

  filterMoves(filter?: LocationMoveFilterOptions): LocationMove[] {
    let list = loadFromStorage();
    if (!filter) return list;

    if (filter.status && filter.status !== 'all') {
      list = list.filter((m) => m.status === filter.status);
    }

    if (filter.warehouseId && filter.warehouseId !== 'all') {
      list = list.filter((m) => m.warehouseId === filter.warehouseId);
    }

    if (filter.fromLocationCode && filter.fromLocationCode.trim()) {
      const q = filter.fromLocationCode.trim().toLowerCase();
      list = list.filter((m) =>
        m.items.some((i) => i.fromLocationCode.toLowerCase().includes(q)),
      );
    }

    if (filter.toLocationCode && filter.toLocationCode.trim()) {
      const q = filter.toLocationCode.trim().toLowerCase();
      list = list.filter((m) =>
        m.items.some((i) => i.toLocationCode.toLowerCase().includes(q)),
      );
    }

    if (filter.productSku && filter.productSku.trim()) {
      const q = filter.productSku.trim().toLowerCase();
      list = list.filter((m) =>
        m.items.some(
          (i) =>
            i.productSku.toLowerCase().includes(q) ||
            i.productName.toLowerCase().includes(q),
        ),
      );
    }

    if (filter.actor && filter.actor.trim()) {
      const q = filter.actor.trim().toLowerCase();
      list = list.filter(
        (m) =>
          m.creator.toLowerCase().includes(q) ||
          (m.assignedTo && m.assignedTo.toLowerCase().includes(q)),
      );
    }

    if (filter.search && filter.search.trim()) {
      const q = filter.search.trim().toLowerCase();
      list = list.filter(
        (m) =>
          m.code.toLowerCase().includes(q) ||
          m.warehouseName.toLowerCase().includes(q) ||
          m.reason.toLowerCase().includes(q) ||
          m.creator.toLowerCase().includes(q) ||
          (m.assignedTo && m.assignedTo.toLowerCase().includes(q)) ||
          m.items.some(
            (i) =>
              i.productSku.toLowerCase().includes(q) ||
              i.productName.toLowerCase().includes(q) ||
              i.fromLocationCode.toLowerCase().includes(q) ||
              i.toLocationCode.toLowerCase().includes(q) ||
              i.lotNumber.toLowerCase().includes(q),
          ),
      );
    }

    return list;
  },

  getById(id: string): LocationMove | undefined {
    const all = loadFromStorage();
    return all.find((item) => item.id === id || item.code === id);
  },

  create(input: CreateLocationMoveInput): LocationMove {
    const all = loadFromStorage();
    const count = all.length + 1;
    const now = new Date().toLocaleString('vi-VN');
    const newId = `lm-${Date.now().toString().slice(-6)}`;
    const newCode = `LM-2026-${String(count).padStart(4, '0')}`;

    const items = input.items.map((item, idx) => ({
      ...item,
      id: `lmi-${Date.now()}-${idx + 1}`,
    }));

    const totalBoxes = items.reduce((sum, item) => sum + item.quantityBoxes, 0);
    const totalSqm = Number(items.reduce((sum, item) => sum + item.quantitySqm, 0).toFixed(2));

    const newMove: LocationMove = {
      id: newId,
      code: newCode,
      createdAt: now,
      warehouseId: input.warehouseId,
      warehouseName: input.warehouseName || 'Kho Hà Nội (Kho Tổng)',
      reason: input.reason,
      status: 'in_progress',
      creator: input.creator,
      creatorRole: input.creatorRole || 'Thủ kho phụ trách',
      assignedTo: input.assignedTo,
      notes: input.notes,
      totalLines: items.length,
      totalBoxes,
      totalSqm,
      items,
      events: [
        {
          id: `evt-${Date.now()}-1`,
          timestamp: now,
          actor: input.creator,
          actorRole: input.creatorRole || 'Thủ kho phụ trách',
          action: 'Tạo phiếu chuyển vị trí',
          notes: input.notes || `Lập phiếu chuyển vì lý do: ${input.reason}`,
        },
      ],
    };

    all.unshift(newMove);
    saveToStorage(all);
    return newMove;
  },

  confirmComplete(
    id: string,
    actor: string,
    actorRole?: string,
    notes?: string,
  ): LocationMove {
    const all = loadFromStorage();
    const move = all.find((item) => item.id === id || item.code === id);
    if (!move) {
      throw new Error(`Không tìm thấy phiếu chuyển vị trí với ID ${id}`);
    }

    if (move.status === 'completed') {
      throw new Error('Phiếu chuyển vị trí đã được hoàn tất trước đó.');
    }

    if (move.status === 'cancelled') {
      throw new Error('Không thể hoàn tất phiếu chuyển vị trí đã bị huỷ.');
    }

    const now = new Date().toLocaleString('vi-VN');

    // 1. Update stock levels and append movement history for each item
    for (const item of move.items) {
      try {
        inventoryStore.moveStockLocation({
          productId: item.productId,
          lotId: item.lotId,
          warehouseId: move.warehouseId,
          fromLocationId: item.fromLocationId,
          fromLocationCode: item.fromLocationCode,
          toLocationId: item.toLocationId,
          toLocationCode: item.toLocationCode,
          toLocationName: item.toLocationName,
          boxes: item.quantityBoxes,
          docCode: move.code,
          docId: move.id,
          actor,
          actorRole: actorRole || 'Thủ kho phụ trách',
          notes: notes || `Hoàn tất chuyển vị trí theo phiếu ${move.code}: ${move.reason}`,
        });
      } catch (err) {
        // Continue or report error if needed
        console.warn('moveStockLocation error:', err);
      }
    }

    // 2. Mark move as completed
    move.status = 'completed';
    move.completedAt = now;

    // 3. Append completion event
    move.events.push({
      id: `evt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: now,
      actor,
      actorRole: actorRole || 'Thủ kho phụ trách',
      action: 'Xác nhận hoàn tất chuyển vị trí',
      notes: notes || 'Đã hoàn tất di chuyển hàng sang vị trí mới và đồng bộ số dư kho.',
    });

    saveToStorage(all);
    return move;
  },

  cancelMove(
    id: string,
    reason: string,
    actor: string,
    actorRole?: string,
  ): LocationMove {
    const all = loadFromStorage();
    const move = all.find((item) => item.id === id || item.code === id);
    if (!move) {
      throw new Error(`Không tìm thấy phiếu chuyển vị trí với ID ${id}`);
    }

    if (move.status === 'completed') {
      throw new Error('Không thể huỷ phiếu chuyển vị trí đã hoàn tất.');
    }

    const now = new Date().toLocaleString('vi-VN');
    move.status = 'cancelled';
    move.events.push({
      id: `evt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: now,
      actor,
      actorRole: actorRole || 'Thủ kho phụ trách',
      action: 'Huỷ phiếu chuyển vị trí',
      notes: reason ? `Lý do huỷ: ${reason}` : 'Huỷ phiếu chuyển vị trí.',
    });

    saveToStorage(all);
    return move;
  },

  reset(): LocationMove[] {
    saveToStorage(DEFAULT_LOCATION_MOVES);
    return DEFAULT_LOCATION_MOVES;
  },
};

