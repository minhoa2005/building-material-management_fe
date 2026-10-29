import { defectiveGoodStore } from '@features/defective-goods/defectiveGoodStore';
import type {
  ChangeStockStatusInput,
  InventoryBalance,
  InventoryFilterOptions,
  InventoryStockStatus,
} from './inventoryTypes';
import { movementStore } from '@features/inventory/movementStore';
import type { StockMovement } from './movementTypes';

const STORAGE_KEY = 'tile_erp_inventory_balances';

export const DEFAULT_INVENTORY_BALANCES: InventoryBalance[] = [
  // 0. Prime Khắc Kim 80x80 - Vị trí K1-A-01-02 (loc-01)
  {
    id: 'bal-loc-01',
    productId: 'prod-01',
    productSku: 'GK-PRI-8080-A1',
    productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
    brand: 'Prime Evolution',
    category: 'Gạch lát nền 80x80',
    dimensions: { length: 800, width: 800, thickness: 10 },
    nominalSize: '800x800',
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 4,
    lotId: 'lot-01',
    lotNumber: 'LOT-PR-202604-A01',
    colorTone: 'B08',
    calibre: 'C2',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    locationId: 'loc-01',
    locationCode: 'K1-A-01-02',
    locationName: 'Khu K1 - Dãy A - Tầng 1 - Ô 2',
    status: 'available',
    boxes: 650,
    sqm: 936,
    oddPieces: 0,
    unitCost: 240000,
    totalValue: 156000000,
    firstImportDate: '10/08/2026',
    agingDays: 62,
    isOddLot: false,
    minStockBoxes: 30,
    isBelowMinStock: false,
    lastUpdatedAt: '10/10/2026 14:30',
  },
  // 1. Prime Khắc Kim 80x80 - Kho Hà Nội
  {
    id: 'bal-01',
    productId: 'prod-01',
    productSku: 'GK-PRI-8080-A1',
    productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
    brand: 'Prime Evolution',
    category: 'Gạch lát nền 80x80',
    dimensions: { length: 800, width: 800, thickness: 10 },
    nominalSize: '800x800',
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 4,
    lotId: 'lot-01',
    lotNumber: 'LOT-PR-202604-A01',
    colorTone: 'B08',
    calibre: 'C2',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    locationId: 'loc-k1-a-01',
    locationCode: 'K1-A-01-05',
    locationName: 'Khu A - Dãy 1 - Ô 5',
    status: 'available',
    boxes: 150,
    sqm: 216,
    oddPieces: 0,
    unitCost: 240000,
    totalValue: 51840000,
    firstImportDate: '10/08/2026',
    agingDays: 62,
    isOddLot: false,
    minStockBoxes: 30,
    isBelowMinStock: false,
    lastUpdatedAt: '10/10/2026 14:30',
  },
  {
    id: 'bal-02',
    productId: 'prod-01',
    productSku: 'GK-PRI-8080-A1',
    productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
    brand: 'Prime Evolution',
    category: 'Gạch lát nền 80x80',
    dimensions: { length: 800, width: 800, thickness: 10 },
    nominalSize: '800x800',
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 4,
    lotId: 'lot-01',
    lotNumber: 'LOT-PR-202604-A01',
    colorTone: 'B08',
    calibre: 'C2',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    locationId: 'loc-k1-a-01',
    locationCode: 'K1-A-01-05',
    locationName: 'Khu A - Dãy 1 - Ô 5',
    status: 'reserved',
    boxes: 40,
    sqm: 57.6,
    oddPieces: 0,
    unitCost: 240000,
    totalValue: 13824000,
    firstImportDate: '10/08/2026',
    agingDays: 62,
    isOddLot: false,
    minStockBoxes: 30,
    isBelowMinStock: false,
    lastUpdatedAt: '09/10/2026 10:15',
  },
  {
    id: 'bal-03',
    productId: 'prod-01',
    productSku: 'GK-PRI-8080-A1',
    productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
    brand: 'Prime Evolution',
    category: 'Gạch lát nền 80x80',
    dimensions: { length: 800, width: 800, thickness: 10 },
    nominalSize: '800x800',
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 4,
    lotId: 'lot-01',
    lotNumber: 'LOT-PR-202604-A01',
    colorTone: 'B08',
    calibre: 'C2',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    locationId: 'loc-k1-hl',
    locationCode: 'K1-HL-01',
    locationName: 'Khu cách ly K2 (Bãi D)',
    status: 'damaged',
    boxes: 18,
    sqm: 25.92,
    oddPieces: 0,
    unitCost: 240000,
    totalValue: 6220800,
    firstImportDate: '10/08/2026',
    agingDays: 62,
    isOddLot: false,
    minStockBoxes: 30,
    isBelowMinStock: false,
    lastUpdatedAt: '06/10/2026 10:15',
  },
  {
    id: 'bal-04',
    productId: 'prod-01',
    productSku: 'GK-PRI-8080-A1',
    productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
    brand: 'Prime Evolution',
    category: 'Gạch lát nền 80x80',
    dimensions: { length: 800, width: 800, thickness: 10 },
    nominalSize: '800x800',
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 4,
    lotId: 'lot-01',
    lotNumber: 'LOT-PR-202604-A01',
    colorTone: 'B08',
    calibre: 'C2',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    locationId: 'loc-dock-01',
    locationCode: 'DOCK-01',
    locationName: 'Cửa dỡ hàng số 1',
    status: 'pending',
    boxes: 20,
    sqm: 28.8,
    oddPieces: 0,
    unitCost: 240000,
    totalValue: 6912000,
    firstImportDate: '08/10/2026',
    agingDays: 3,
    isOddLot: false,
    minStockBoxes: 30,
    isBelowMinStock: false,
    lastUpdatedAt: '08/10/2026 09:00',
  },

  // 2. Viglacera Platinum 60x60 - Kho Đông Anh
  {
    id: 'bal-05',
    productId: 'prod-02',
    productSku: 'GK-VIG-6060-A1',
    productName: 'Gạch Lát Nền Viglacera Calacatta Marble',
    brand: 'Viglacera Platinum',
    category: 'Gạch lát nền 60x60',
    dimensions: { length: 600, width: 600, thickness: 9.5 },
    nominalSize: '600x600',
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 4,
    lotId: 'lot-02',
    lotNumber: 'LOT-VG-202603-B02',
    colorTone: 'A02',
    calibre: 'C1',
    warehouseId: 'wh-02',
    warehouseName: 'Kho Đông Anh',
    locationId: 'loc-da-c-04',
    locationCode: 'DA-C-04-01',
    locationName: 'Kho C - Khu trung chuyển',
    status: 'available',
    boxes: 80,
    sqm: 115.2,
    oddPieces: 0,
    unitCost: 215000,
    totalValue: 24768000,
    firstImportDate: '15/06/2026',
    agingDays: 118,
    isOddLot: false,
    minStockBoxes: 25,
    isBelowMinStock: false,
    lastUpdatedAt: '05/10/2026 15:20',
  },
  {
    id: 'bal-06',
    productId: 'prod-02',
    productSku: 'GK-VIG-6060-A1',
    productName: 'Gạch Lát Nền Viglacera Calacatta Marble',
    brand: 'Viglacera Platinum',
    category: 'Gạch lát nền 60x60',
    dimensions: { length: 600, width: 600, thickness: 9.5 },
    nominalSize: '600x600',
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 4,
    lotId: 'lot-02',
    lotNumber: 'LOT-VG-202603-B02',
    colorTone: 'A02',
    calibre: 'C1',
    warehouseId: 'wh-02',
    warehouseName: 'Kho Đông Anh',
    locationId: 'loc-da-b-01',
    locationCode: 'DA-B-01-02',
    locationName: 'Kho B - Kệ 1',
    status: 'reserved',
    boxes: 15,
    sqm: 21.6,
    oddPieces: 0,
    unitCost: 215000,
    totalValue: 4644000,
    firstImportDate: '15/06/2026',
    agingDays: 118,
    isOddLot: false,
    minStockBoxes: 25,
    isBelowMinStock: false,
    lastUpdatedAt: '05/10/2026 11:00',
  },
  {
    id: 'bal-07',
    productId: 'prod-02',
    productSku: 'GK-VIG-6060-A1',
    productName: 'Gạch Lát Nền Viglacera Calacatta Marble',
    brand: 'Viglacera Platinum',
    category: 'Gạch lát nền 60x60',
    dimensions: { length: 600, width: 600, thickness: 9.5 },
    nominalSize: '600x600',
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 4,
    lotId: 'lot-02',
    lotNumber: 'LOT-VG-202603-B02',
    colorTone: 'A02',
    calibre: 'C1',
    warehouseId: 'wh-02',
    warehouseName: 'Kho Đông Anh',
    locationId: 'loc-da-hl',
    locationCode: 'DA-HL-01',
    locationName: 'Khu hàng lỗi Đông Anh',
    status: 'damaged',
    boxes: 4,
    sqm: 5.76,
    oddPieces: 0,
    unitCost: 215000,
    totalValue: 1238400,
    firstImportDate: '15/06/2026',
    agingDays: 118,
    isOddLot: false,
    minStockBoxes: 25,
    isBelowMinStock: false,
    lastUpdatedAt: '25/09/2026 14:10',
  },

  // 3. Taicera Men Matt 30x60 - Kho Hà Nội (Tồn lâu >180 ngày và lô phong toả)
  {
    id: 'bal-08',
    productId: 'prod-03',
    productSku: 'GK-TAI-3060-A1',
    productName: 'Gạch Ốp Tường Taicera Men Matt Xám',
    brand: 'Taicera Ceramics',
    category: 'Gạch ốp tường 30x60',
    dimensions: { length: 600, width: 300, thickness: 9 },
    nominalSize: '300x600',
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 8,
    lotId: 'lot-03',
    lotNumber: 'LOT-TC-202602-C01',
    colorTone: 'G05',
    calibre: 'C3',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    locationId: 'loc-k1-c-02',
    locationCode: 'K1-C-02-08',
    locationName: 'Khu C - Kệ 2',
    status: 'available',
    boxes: 120,
    sqm: 172.8,
    oddPieces: 0,
    unitCost: 195000,
    totalValue: 33696000,
    firstImportDate: '10/02/2026',
    agingDays: 243, // Tồn lâu hơn ngưỡng 180 ngày!
    isOddLot: false,
    minStockBoxes: 40,
    isBelowMinStock: false,
    lastUpdatedAt: '02/10/2026 16:45',
  },
  {
    id: 'bal-09',
    productId: 'prod-03',
    productSku: 'GK-TAI-3060-A1',
    productName: 'Gạch Ốp Tường Taicera Men Matt Xám',
    brand: 'Taicera Ceramics',
    category: 'Gạch ốp tường 30x60',
    dimensions: { length: 600, width: 300, thickness: 9 },
    nominalSize: '300x600',
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 8,
    lotId: 'lot-03',
    lotNumber: 'LOT-TC-202602-C01',
    colorTone: 'G05',
    calibre: 'C3',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    locationId: 'loc-k1-hl-03',
    locationCode: 'K1-HL-03',
    locationName: 'Khu cách ly K2',
    status: 'damaged',
    boxes: 8,
    sqm: 11.52,
    oddPieces: 0,
    unitCost: 195000,
    totalValue: 2246400,
    firstImportDate: '10/02/2026',
    agingDays: 243,
    isOddLot: false,
    minStockBoxes: 40,
    isBelowMinStock: false,
    lastUpdatedAt: '28/09/2026 16:30',
  },
  {
    id: 'bal-10',
    productId: 'prod-03',
    productSku: 'GK-TAI-3060-A1',
    productName: 'Gạch Ốp Tường Taicera Men Matt Xám',
    brand: 'Taicera Ceramics',
    category: 'Gạch ốp tường 30x60',
    dimensions: { length: 600, width: 300, thickness: 9 },
    nominalSize: '300x600',
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 8,
    lotId: 'lot-03',
    lotNumber: 'LOT-TC-202602-C01',
    colorTone: 'G05',
    calibre: 'C3',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    locationId: 'loc-k1-c-02',
    locationCode: 'K1-C-02-08',
    locationName: 'Khu C - Kệ 2',
    status: 'pending',
    boxes: 10,
    sqm: 14.4,
    oddPieces: 0,
    unitCost: 195000,
    totalValue: 2808000,
    firstImportDate: '10/02/2026',
    agingDays: 243,
    isOddLot: false,
    minStockBoxes: 40,
    isBelowMinStock: false,
    isQuarantined: true, // Phong toả kiểm định
    lastUpdatedAt: '01/10/2026 10:00',
  },

  // 4. Đồng Tâm Platinum 60x60 - Lô lẻ & Dưới mức tồn tối thiểu
  {
    id: 'bal-11',
    productId: 'prod-04',
    productSku: 'GK-DONG-6060-A1',
    productName: 'Gạch Lát Nền Đồng Tâm Platinum Khắc Kim',
    brand: 'Đồng Tâm Luxury',
    category: 'Gạch lát nền 60x60',
    dimensions: { length: 600, width: 600, thickness: 10 },
    nominalSize: '600x600',
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 4,
    lotId: 'lot-04',
    lotNumber: 'LOT-DT-202601-D01',
    colorTone: 'T01',
    calibre: 'C2',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    locationId: 'loc-k1-b-02',
    locationCode: 'K1-B-02-01',
    locationName: 'Khu B - Dãy 2 - Ô 1',
    status: 'available',
    boxes: 6, // Lô lẻ < 10 hộp
    sqm: 8.64,
    oddPieces: 2,
    unitCost: 260000,
    totalValue: 2246400,
    firstImportDate: '05/01/2026',
    agingDays: 279,
    isOddLot: true, // Ô tick Chỉ lô lẻ
    minStockBoxes: 20,
    isBelowMinStock: true, // Ô tick Dưới mức tồn tối thiểu
    lastUpdatedAt: '20/09/2026 08:30',
  },
  {
    id: 'bal-12',
    productId: 'prod-04',
    productSku: 'GK-DONG-6060-A1',
    productName: 'Gạch Lát Nền Đồng Tâm Platinum Khắc Kim',
    brand: 'Đồng Tâm Luxury',
    category: 'Gạch lát nền 60x60',
    dimensions: { length: 600, width: 600, thickness: 10 },
    nominalSize: '600x600',
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 4,
    lotId: 'lot-05',
    lotNumber: 'LOT-DT-202605-E01',
    colorTone: 'T02',
    calibre: 'C2',
    warehouseId: 'wh-02',
    warehouseName: 'Kho Đông Anh',
    locationId: 'loc-da-a-01',
    locationCode: 'DA-A-01-03',
    locationName: 'Khu A - Pallet 3',
    status: 'available',
    boxes: 200, // Lô lớn > 250 m2 cho sales
    sqm: 288,
    oddPieces: 0,
    unitCost: 260000,
    totalValue: 74880000,
    firstImportDate: '01/09/2026',
    agingDays: 40,
    isOddLot: false,
    minStockBoxes: 50,
    isBelowMinStock: false,
    lastUpdatedAt: '01/09/2026 14:00',
  },
];

function loadFromStorage(): InventoryBalance[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_INVENTORY_BALANCES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return DEFAULT_INVENTORY_BALANCES;
  } catch {
    return DEFAULT_INVENTORY_BALANCES;
  }
}

function saveToStorage(data: InventoryBalance[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

export const inventoryStore = {
  getBalances(filter?: InventoryFilterOptions | string, role?: string): InventoryBalance[] {
    const all = loadFromStorage();
    const filterObj: InventoryFilterOptions & { warehouseId?: string } =
      typeof filter === 'string'
        ? { warehouseId: filter }
        : filter || {};

    return all.filter((b) => {
      // Role Sales scoping: only available & reserved, hide quarantined/pending/damaged
      if (role === 'sales') {
        if (b.status !== 'available' && b.status !== 'reserved') return false;
        if (b.isQuarantined) return false;
      }

      // Warehouse filter (by warehouseId or warehouseName)
      if (filterObj.warehouseId && filterObj.warehouseId !== 'all') {
        if (b.warehouseId !== filterObj.warehouseId) return false;
      }
      if (filterObj.warehouseName && filterObj.warehouseName !== 'all') {
        if (b.warehouseName !== filterObj.warehouseName) return false;
      }

      // Status filter
      if (filterObj.status && filterObj.status !== 'all') {
        if (b.status !== filterObj.status) return false;
      }

      // Product SKU / Name
      if (filterObj.productSku && typeof filterObj.productSku === 'string' && filterObj.productSku.trim()) {
        const q = filterObj.productSku.toLowerCase().trim();
        if (
          !b.productSku.toLowerCase().includes(q) &&
          !b.productName.toLowerCase().includes(q)
        ) {
          return false;
        }
      }

      // Nominal size
      if (filterObj.nominalSize && typeof filterObj.nominalSize === 'string' && filterObj.nominalSize.trim()) {
        const q = filterObj.nominalSize.toLowerCase().trim();
        if (!b.nominalSize.toLowerCase().includes(q)) return false;
      }

      // Lot number
      if (filterObj.lotNumber && typeof filterObj.lotNumber === 'string' && filterObj.lotNumber.trim()) {
        if (!b.lotNumber.toLowerCase().includes(filterObj.lotNumber.toLowerCase().trim())) {
          return false;
        }
      }

      // Color Tone
      if (filterObj.colorTone && typeof filterObj.colorTone === 'string' && filterObj.colorTone.trim()) {
        if (!b.colorTone.toLowerCase().includes(filterObj.colorTone.toLowerCase().trim())) {
          return false;
        }
      }

      // Location Code / Name
      if (filterObj.locationCode && typeof filterObj.locationCode === 'string' && filterObj.locationCode.trim()) {
        const locQ = filterObj.locationCode.toLowerCase().trim();
        if (
          !b.locationCode.toLowerCase().includes(locQ) &&
          !b.locationName.toLowerCase().includes(locQ)
        ) {
          return false;
        }
      }

      // Text search
      if (typeof filterObj.search === 'string' && filterObj.search.trim()) {
        const q = filterObj.search.toLowerCase().trim();
        const matchSku = b.productSku.toLowerCase().includes(q);
        const matchName = b.productName.toLowerCase().includes(q);
        const matchLot = b.lotNumber.toLowerCase().includes(q);
        const matchTone = b.colorTone.toLowerCase().includes(q);
        const matchLoc =
          b.locationCode.toLowerCase().includes(q) ||
          b.locationName.toLowerCase().includes(q);
        const matchWh = b.warehouseName.toLowerCase().includes(q);

        if (!matchSku && !matchName && !matchLot && !matchTone && !matchLoc && !matchWh) {
          return false;
        }
      }

      // Only positive quantity
      if (filterObj.onlyPositiveQty && b.boxes <= 0 && b.oddPieces <= 0) {
        return false;
      }

      // Only odd lot
      if (filterObj.onlyOddLot && !b.isOddLot) {
        return false;
      }

      // Only below minimum stock
      if (filterObj.onlyBelowMinStock && !b.isBelowMinStock) {
        return false;
      }

      // Accountant: Aging longer than threshold (e.g. 180 days)
      if (filterObj.onlyAgingLongerThanThreshold && b.agingDays < 180) {
        return false;
      }

      // Sales: Lot with minimum total SQM
      if (filterObj.minLotArea && filterObj.minLotArea > 0) {
        if (b.sqm < filterObj.minLotArea) return false;
      }

      return true;
    });
  },

  getBalanceById(id: string): InventoryBalance | undefined {
    const all = loadFromStorage();
    return all.find((b) => b.id === id);
  },

  changeStatus(input: ChangeStockStatusInput): {
    updatedBalance: InventoryBalance;
    movement: StockMovement;
  } {
    const all = loadFromStorage();
    const source = all.find((b) => b.id === input.balanceId);
    if (!source) {
      throw new Error(`Không tìm thấy số dư tồn kho với ID ${input.balanceId}`);
    }

    if (input.quantityBoxes <= 0) {
      throw new Error('Số lượng chuyển trạng thái phải lớn hơn 0.');
    }

    if (input.quantityBoxes > source.boxes) {
      throw new Error(
        `Số lượng chuyển (${input.quantityBoxes} hộp) vượt quá số dư hiện có (${source.boxes} hộp).`,
      );
    }

    if (!input.notes || !input.notes.trim()) {
      throw new Error('Ghi chú là bắt buộc khi chuyển trạng thái tồn kho.');
    }

    if (input.notes.length > 500) {
      throw new Error('Ghi chú không được vượt quá 500 ký tự.');
    }

    const now = new Date().toLocaleString('vi-VN');
    const targetLocationCode = input.targetLocationCode || source.locationCode;

    // Deduct from source balance
    source.boxes -= input.quantityBoxes;
    source.sqm = Number((source.boxes * source.sqmPerBox).toFixed(2));
    source.totalValue = Number((source.sqm * source.unitCost).toFixed(0));
    source.lastUpdatedAt = now;

    // Find or create matching target balance
    let target = all.find(
      (b) =>
        b.lotId === source.lotId &&
        b.warehouseId === source.warehouseId &&
        b.locationCode === targetLocationCode &&
        b.status === input.targetStatus,
    );

    if (target) {
      target.boxes += input.quantityBoxes;
      target.sqm = Number((target.boxes * target.sqmPerBox).toFixed(2));
      target.totalValue = Number((target.sqm * target.unitCost).toFixed(0));
      target.lastUpdatedAt = now;
    } else {
      target = {
        ...source,
        id: `bal-${Date.now().toString().slice(-6)}`,
        status: input.targetStatus,
        locationCode: targetLocationCode,
        locationName:
          targetLocationCode === source.locationCode
            ? source.locationName
            : `Vị trí ${targetLocationCode}`,
        boxes: input.quantityBoxes,
        sqm: Number((input.quantityBoxes * source.sqmPerBox).toFixed(2)),
        oddPieces: 0,
        totalValue: Number(
          (input.quantityBoxes * source.sqmPerBox * source.unitCost).toFixed(0),
        ),
        lastUpdatedAt: now,
      };
      all.push(target);
    }

    saveToStorage(all);

    // Write movement record
    const movement = movementStore.appendMovement({
      docType: 'status_change',
      docId: `SC-${Date.now().toString().slice(-6)}`,
      productId: source.productId,
      productSku: source.productSku,
      productName: source.productName,
      brand: source.brand,
      category: source.category,
      dimensions: source.dimensions,
      grade: source.grade,
      sqmPerBox: source.sqmPerBox,
      piecesPerBox: source.piecesPerBox,
      lotId: source.lotId,
      lotNumber: source.lotNumber,
      colorTone: source.colorTone,
      calibre: source.calibre,
      warehouseId: source.warehouseId,
      warehouseName: source.warehouseName,
      fromLocationCode: source.locationCode,
      toLocationCode: targetLocationCode,
      qtyInBoxes: input.quantityBoxes,
      qtyInSqm: Number((input.quantityBoxes * source.sqmPerBox).toFixed(2)),
      qtyOutBoxes: input.quantityBoxes,
      qtyOutSqm: Number((input.quantityBoxes * source.sqmPerBox).toFixed(2)),
      balanceAfterBoxes: target.boxes,
      balanceAfterSqm: target.sqm,
      statusBefore: input.sourceStatus,
      statusAfter: input.targetStatus,
      unitCost: source.unitCost,
      totalValueImpact: 0,
      actor: input.actor,
      actorRole: input.actorRole || 'Thủ kho phụ trách',
      notes: `[Lý do: ${input.reason}] ${input.notes}`,
    });

    // If moved to 'damaged', also write a defective goods record (M-N11 / M-N12)
    if (input.targetStatus === 'damaged') {
      defectiveGoodStore.appendDefectiveGood({
        productId: source.productId,
        productSku: source.productSku,
        productName: source.productName,
        brand: source.brand,
        category: source.category,
        dimensions: source.dimensions,
        grade: source.grade,
        sqmPerBox: source.sqmPerBox,
        piecesPerBox: source.piecesPerBox,
        unitPrice: source.unitCost,
        lotId: source.lotId,
        lotNumber: source.lotNumber,
        colorTone: source.colorTone,
        calibre: source.calibre,
        warehouseId: source.warehouseId,
        warehouseName: source.warehouseName,
        locationId: source.locationId,
        locationCode: targetLocationCode,
        locationName:
          targetLocationCode === source.locationCode
            ? source.locationName
            : `Vị trí ${targetLocationCode}`,
        boxes: input.quantityBoxes,
        sqm: Number((input.quantityBoxes * source.sqmPerBox).toFixed(2)),
        loosePieces: 0,
        estimatedLossValue: Number(
          (input.quantityBoxes * source.sqmPerBox * source.unitCost).toFixed(0),
        ),
        defectType:
          input.reason === 'Phát hiện vỡ / mẻ'
            ? 'broken_cracked'
            : input.reason === 'Lỗi men / lệch màu'
              ? 'glaze_flaw'
              : 'other',
        defectSeverity: 'critical',
        description: `Chuyển sang hàng lỗi từ tồn kho: [${input.reason}] ${input.notes}`,
        sourceType: 'manual',
        sourceDocId: movement.id,
        sourceDocCode: movement.code,
        sourceDocDate: now,
        sourceDocLink: `/inventory/movements/${movement.id}`,
        supplierId: 'sup-01',
        supplierCode: 'NCC-DT',
        supplierName: 'Công ty Cổ phần Đồng Tâm',
        inspectorName: input.actor,
        notes: input.notes,
        resolution: 'quarantine_storage',
        status: 'pending',
        photos: (input.evidencePhotos || []).map((url, idx) => ({
          id: `photo-${Date.now()}-${idx}`,
          title: `Ảnh minh chứng chuyển hàng lỗi #${idx + 1}`,
          description: `Ảnh chụp kiểm định khi phát hiện sự cố: ${input.reason}`,
          url,
          capturedAt: now,
          capturedBy: input.actor,
          severity: 'critical',
        })),
      });
    }

    return { updatedBalance: source, movement };
  },

  getAvailableLotsForProduct(
    productSku: string,
    warehouseName?: string,
  ): InventoryBalance[] {
    const all = loadFromStorage();
    return all.filter((b) => {
      if (b.productSku !== productSku) return false;
      if (b.status !== 'available') return false;
      if (b.boxes <= 0) return false;
      if (b.isQuarantined) return false;
      if (warehouseName && warehouseName !== 'all' && b.warehouseName !== warehouseName) {
        return false;
      }
      return true;
    });
  },

  reserveStockForPicking(
    warehouseName: string,
    lotNumber: string,
    boxesToReserve: number,
    requestDocCode: string,
    actor: string,
  ): void {
    if (boxesToReserve <= 0) return;
    const all = loadFromStorage();
    const source = all.find(
      (b) =>
        b.warehouseName === warehouseName &&
        b.lotNumber === lotNumber &&
        b.status === 'available',
    );
    if (!source || source.boxes < boxesToReserve) return;

    const now = new Date().toLocaleString('vi-VN');
    source.boxes -= boxesToReserve;
    source.sqm = Number((source.boxes * source.sqmPerBox).toFixed(2));
    source.totalValue = Number((source.sqm * source.unitCost).toFixed(0));
    source.lastUpdatedAt = now;

    let target = all.find(
      (b) =>
        b.warehouseName === warehouseName &&
        b.lotNumber === lotNumber &&
        b.status === 'reserved',
    );

    if (target) {
      target.boxes += boxesToReserve;
      target.sqm = Number((target.boxes * target.sqmPerBox).toFixed(2));
      target.totalValue = Number((target.sqm * target.unitCost).toFixed(0));
      target.lastUpdatedAt = now;
    } else {
      target = {
        ...source,
        id: `bal-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        status: 'reserved',
        boxes: boxesToReserve,
        sqm: Number((boxesToReserve * source.sqmPerBox).toFixed(2)),
        totalValue: Number((boxesToReserve * source.sqmPerBox * source.unitCost).toFixed(0)),
        lastUpdatedAt: now,
      };
      all.push(target);
    }

    saveToStorage(all);

    movementStore.appendMovement({
      docType: 'status_change',
      docId: requestDocCode,
      docCode: requestDocCode,
      productId: source.productId,
      productSku: source.productSku,
      productName: source.productName,
      brand: source.brand,
      lotId: source.lotId,
      lotNumber: source.lotNumber,
      warehouseId: source.warehouseId,
      warehouseName: source.warehouseName,
      fromLocationCode: source.locationCode,
      toLocationCode: target.locationCode,
      qtyInBoxes: boxesToReserve,
      qtyOutBoxes: boxesToReserve,
      balanceAfterBoxes: target.boxes,
      statusBefore: 'available',
      statusAfter: 'reserved',
      actor,
      actorRole: 'Thủ kho phụ trách',
      notes: `Gán lô soạn hàng cho phiếu ${requestDocCode}: Chuyển ${boxesToReserve} hộp sang giữ chỗ.`,
    });
  },

  releaseStockFromReservation(
    warehouseName: string,
    lotNumber: string,
    boxesToRelease: number,
    requestDocCode: string,
    actor: string,
  ): void {
    if (boxesToRelease <= 0) return;
    const all = loadFromStorage();
    const reservedBal = all.find(
      (b) =>
        b.warehouseName === warehouseName &&
        b.lotNumber === lotNumber &&
        b.status === 'reserved',
    );
    if (!reservedBal) return;

    const actualRelease = Math.min(reservedBal.boxes, boxesToRelease);
    const now = new Date().toLocaleString('vi-VN');
    reservedBal.boxes -= actualRelease;
    reservedBal.sqm = Number((reservedBal.boxes * reservedBal.sqmPerBox).toFixed(2));
    reservedBal.totalValue = Number((reservedBal.sqm * reservedBal.unitCost).toFixed(0));
    reservedBal.lastUpdatedAt = now;

    let availBal = all.find(
      (b) =>
        b.warehouseName === warehouseName &&
        b.lotNumber === lotNumber &&
        b.status === 'available',
    );

    if (availBal) {
      availBal.boxes += actualRelease;
      availBal.sqm = Number((availBal.boxes * availBal.sqmPerBox).toFixed(2));
      availBal.totalValue = Number((availBal.sqm * availBal.unitCost).toFixed(0));
      availBal.lastUpdatedAt = now;
    } else {
      availBal = {
        ...reservedBal,
        id: `bal-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        status: 'available',
        boxes: actualRelease,
        sqm: Number((actualRelease * reservedBal.sqmPerBox).toFixed(2)),
        totalValue: Number((actualRelease * reservedBal.sqmPerBox * reservedBal.unitCost).toFixed(0)),
        lastUpdatedAt: now,
      };
      all.push(availBal);
    }

    saveToStorage(all);

    movementStore.appendMovement({
      docType: 'status_change',
      docId: requestDocCode,
      docCode: requestDocCode,
      productId: reservedBal.productId,
      productSku: reservedBal.productSku,
      productName: reservedBal.productName,
      brand: reservedBal.brand,
      lotId: reservedBal.lotId,
      lotNumber: reservedBal.lotNumber,
      warehouseId: reservedBal.warehouseId,
      warehouseName: reservedBal.warehouseName,
      fromLocationCode: reservedBal.locationCode,
      toLocationCode: availBal.locationCode,
      qtyInBoxes: actualRelease,
      qtyOutBoxes: actualRelease,
      balanceAfterBoxes: availBal.boxes,
      statusBefore: 'reserved',
      statusAfter: 'available',
      actor,
      actorRole: 'Thủ kho phụ trách',
      notes: `Huỷ/Trả về Sales phiếu ${requestDocCode}: Giải phóng ${actualRelease} hộp giữ chỗ về khả dụng.`,
    });
  },

  dispatchStock(
    warehouseName: string,
    lotNumber: string,
    pickedBoxes: number,
    reservedBoxes: number,
    requestDocCode: string,
    actor: string,
  ): void {
    const all = loadFromStorage();
    const reservedBal = all.find(
      (b) =>
        b.warehouseName === warehouseName &&
        b.lotNumber === lotNumber &&
        b.status === 'reserved',
    );

    const now = new Date().toLocaleString('vi-VN');

    if (reservedBal) {
      // Deduct reserved by the whole reservedBoxes amount
      reservedBal.boxes = Math.max(0, reservedBal.boxes - reservedBoxes);
      reservedBal.sqm = Number((reservedBal.boxes * reservedBal.sqmPerBox).toFixed(2));
      reservedBal.totalValue = Number((reservedBal.sqm * reservedBal.unitCost).toFixed(0));
      reservedBal.lastUpdatedAt = now;

      // If reservedBoxes > pickedBoxes, return excess to available
      const excessBoxes = reservedBoxes - pickedBoxes;
      if (excessBoxes > 0) {
        const availBal = all.find(
          (b) =>
            b.warehouseName === warehouseName &&
            b.lotNumber === lotNumber &&
            b.status === 'available',
        );
        if (availBal) {
          availBal.boxes += excessBoxes;
          availBal.sqm = Number((availBal.boxes * availBal.sqmPerBox).toFixed(2));
          availBal.totalValue = Number((availBal.sqm * availBal.unitCost).toFixed(0));
          availBal.lastUpdatedAt = now;
        }
      }

      saveToStorage(all);

      // Append issue movement for pickedBoxes
      movementStore.appendMovement({
        docType: 'issue',
        docId: requestDocCode,
        docCode: requestDocCode,
        productId: reservedBal.productId,
        productSku: reservedBal.productSku,
        productName: reservedBal.productName,
        brand: reservedBal.brand,
        lotId: reservedBal.lotId,
        lotNumber: reservedBal.lotNumber,
        warehouseId: reservedBal.warehouseId,
        warehouseName: reservedBal.warehouseName,
        fromLocationCode: reservedBal.locationCode,
        toLocationCode: undefined,
        qtyInBoxes: 0,
        qtyOutBoxes: pickedBoxes,
        balanceAfterBoxes: reservedBal.boxes,
        statusBefore: 'reserved',
        statusAfter: 'available',
        actor,
        actorRole: 'Thủ kho xuất hàng',
        notes: `Xuất kho thành công ${pickedBoxes} hộp theo phiếu ${requestDocCode}.`,
      });
    }
  },

  recordBreakageStock(
    warehouseName: string,
    lotNumber: string,
    brokenBoxes: number,
    requestDocCode: string,
    actor: string,
    reasonNote?: string,
  ): void {
    if (brokenBoxes <= 0) return;
    const all = loadFromStorage();
    const source = all.find(
      (b) =>
        b.warehouseName === warehouseName &&
        b.lotNumber === lotNumber,
    );
    if (!source) return;

    const now = new Date().toLocaleString('vi-VN');

    // Add to damaged stock
    let damagedBal = all.find(
      (b) =>
        b.warehouseName === warehouseName &&
        b.lotNumber === lotNumber &&
        b.status === 'damaged',
    );

    if (damagedBal) {
      damagedBal.boxes += brokenBoxes;
      damagedBal.sqm = Number((damagedBal.boxes * damagedBal.sqmPerBox).toFixed(2));
      damagedBal.totalValue = Number((damagedBal.sqm * damagedBal.unitCost).toFixed(0));
      damagedBal.lastUpdatedAt = now;
    } else {
      damagedBal = {
        ...source,
        id: `bal-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        status: 'damaged',
        boxes: brokenBoxes,
        sqm: Number((brokenBoxes * source.sqmPerBox).toFixed(2)),
        totalValue: Number((brokenBoxes * source.sqmPerBox * source.unitCost).toFixed(0)),
        lastUpdatedAt: now,
      };
      all.push(damagedBal);
    }

    saveToStorage(all);

    // Create defective good record
    defectiveGoodStore.appendDefectiveGood({
      productId: source.productId,
      productSku: source.productSku,
      productName: source.productName,
      brand: source.brand,
      category: source.category,
      dimensions: source.dimensions,
      grade: source.grade,
      sqmPerBox: source.sqmPerBox,
      piecesPerBox: source.piecesPerBox,
      unitPrice: source.unitCost,
      lotId: source.lotId,
      lotNumber: source.lotNumber,
      colorTone: source.colorTone,
      calibre: source.calibre,
      warehouseId: source.warehouseId,
      warehouseName: source.warehouseName,
      locationId: source.locationId,
      locationCode: source.locationCode,
      locationName: source.locationName,
      boxes: brokenBoxes,
      sqm: Number((brokenBoxes * source.sqmPerBox).toFixed(2)),
      loosePieces: 0,
      estimatedLossValue: Number((brokenBoxes * source.sqmPerBox * source.unitCost).toFixed(0)),
      defectType: 'broken_cracked',
      defectSeverity: 'critical',
      description: `Bể vỡ trong quá trình bốc xếp xuất kho phiếu ${requestDocCode}: ${reasonNote || 'Vỡ mẻ khi lấy hàng lên xe'}`,
      sourceType: 'manual',
      sourceDocId: requestDocCode,
      sourceDocCode: requestDocCode,
      sourceDocDate: now,
      supplierId: 'sup-01',
      supplierCode: 'NCC-DT',
      supplierName: 'Công ty Cổ phần Đồng Tâm',
      inspectorName: actor,
      notes: reasonNote || 'Ghi nhận bể vỡ khi soạn hàng',
      resolution: 'quarantine_storage',
      status: 'pending',
      photos: [],
    });
  },

  moveStockLocation(params: {
    productId: string;
    lotId: string;
    warehouseId: string;
    fromLocationId?: string;
    fromLocationCode: string;
    toLocationId?: string;
    toLocationCode: string;
    toLocationName?: string;
    boxes: number;
    docCode: string;
    docId: string;
    actor: string;
    actorRole?: string;
    notes?: string;
  }): {
    sourceBalance: InventoryBalance;
    targetBalance: InventoryBalance;
    movement: StockMovement;
  } {
    const all = loadFromStorage();
    const source = all.find(
      (b) =>
        b.productId === params.productId &&
        b.lotId === params.lotId &&
        b.warehouseId === params.warehouseId &&
        b.locationCode === params.fromLocationCode &&
        b.status === 'available',
    );

    if (!source) {
      throw new Error(
        `Không tìm thấy số dư khả dụng cho SP/Lô tại vị trí nguồn ${params.fromLocationCode}`,
      );
    }

    if (params.boxes <= 0) {
      throw new Error('Số lượng chuyển vị trí phải lớn hơn 0.');
    }

    if (params.boxes > source.boxes) {
      throw new Error(
        `Số lượng chuyển (${params.boxes} hộp) vượt quá số dư khả dụng (${source.boxes} hộp) tại ${params.fromLocationCode}.`,
      );
    }

    const now = new Date().toLocaleString('vi-VN');

    // Deduct from source
    source.boxes -= params.boxes;
    source.sqm = Number((source.boxes * source.sqmPerBox).toFixed(2));
    source.totalValue = Number((source.sqm * source.unitCost).toFixed(0));
    source.lastUpdatedAt = now;

    // Find or create target balance
    let target = all.find(
      (b) =>
        b.productId === params.productId &&
        b.lotId === params.lotId &&
        b.warehouseId === params.warehouseId &&
        b.locationCode === params.toLocationCode &&
        b.status === 'available',
    );

    if (target) {
      target.boxes += params.boxes;
      target.sqm = Number((target.boxes * target.sqmPerBox).toFixed(2));
      target.totalValue = Number((target.sqm * target.unitCost).toFixed(0));
      target.lastUpdatedAt = now;
    } else {
      target = {
        ...source,
        id: `bal-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 1000)}`,
        locationId: params.toLocationId || `loc-${params.toLocationCode.toLowerCase()}`,
        locationCode: params.toLocationCode,
        locationName: params.toLocationName || `Vị trí ${params.toLocationCode}`,
        boxes: params.boxes,
        sqm: Number((params.boxes * source.sqmPerBox).toFixed(2)),
        totalValue: Number((params.boxes * source.sqmPerBox * source.unitCost).toFixed(0)),
        lastUpdatedAt: now,
      };
      all.push(target);
    }

    saveToStorage(all);

    // Append movement record
    const movement = movementStore.appendMovement({
      docType: 'location_move',
      docId: params.docId,
      docCode: params.docCode,
      docLink: `/location-moves/${params.docId}`,
      productId: source.productId,
      productSku: source.productSku,
      productName: source.productName,
      brand: source.brand,
      category: source.category,
      dimensions: source.dimensions,
      grade: source.grade,
      sqmPerBox: source.sqmPerBox,
      piecesPerBox: source.piecesPerBox,
      lotId: source.lotId,
      lotNumber: source.lotNumber,
      colorTone: source.colorTone,
      calibre: source.calibre,
      warehouseId: source.warehouseId,
      warehouseName: source.warehouseName,
      fromLocationId: params.fromLocationId || source.locationId,
      fromLocationCode: params.fromLocationCode,
      fromLocationName: source.locationName,
      toLocationId: params.toLocationId || target.locationId,
      toLocationCode: params.toLocationCode,
      toLocationName: target.locationName,
      qtyInBoxes: params.boxes,
      qtyInSqm: Number((params.boxes * source.sqmPerBox).toFixed(2)),
      qtyOutBoxes: params.boxes,
      qtyOutSqm: Number((params.boxes * source.sqmPerBox).toFixed(2)),
      balanceAfterBoxes: target.boxes,
      balanceAfterSqm: target.sqm,
      statusBefore: 'available',
      statusAfter: 'available',
      actor: params.actor,
      actorRole: params.actorRole || 'Thủ kho phụ trách',
      notes:
        params.notes ||
        `Chuyển vị trí trong kho từ ${params.fromLocationCode} sang ${params.toLocationCode}`,
    });

    return { sourceBalance: source, targetBalance: target, movement };
  },

  updateLotQualityStatus(
    lotId: string,
    qualityStatus: 'normal' | 'monitoring' | 'quarantine',
  ): InventoryBalance[] {
    const list = this.getBalances();
    const updated = list.map((b) => {
      if (b.lotId !== lotId) return b;
      if (qualityStatus === 'quarantine') {
        return {
          ...b,
          isQuarantined: true,
          status: b.status === 'available' ? ('pending' as const) : b.status,
        };
      } else {
        return {
          ...b,
          isQuarantined: false,
          status: b.status === 'pending' ? ('available' as const) : b.status,
        };
      }
    });
    saveToStorage(updated);
    return updated;
  },

  addReceivedStock(input: {
    productId: string;
    productSku: string;
    productName: string;
    brand: string;
    category: string;
    dimensions: { length: number; width: number; thickness?: number };
    grade: 'A1' | 'A2' | 'A3';
    sqmPerBox: number;
    piecesPerBox: number;
    unitCost: number;
    lotId: string;
    lotNumber: string;
    colorTone: string;
    calibre: string;
    warehouseId: string;
    warehouseName: string;
    locationId: string;
    locationCode: string;
    locationName: string;
    status: InventoryStockStatus;
    boxes: number;
  }): InventoryBalance {
    const list = loadFromStorage();
    const existing = list.find(
      (b) =>
        b.productId === input.productId &&
        b.lotNumber === input.lotNumber &&
        b.warehouseId === input.warehouseId &&
        b.locationCode === input.locationCode &&
        b.status === input.status,
    );
    const now = new Date().toLocaleString('vi-VN');
    if (existing) {
      existing.boxes += input.boxes;
      existing.sqm = Number((existing.boxes * existing.sqmPerBox).toFixed(2));
      existing.totalValue = Number((existing.sqm * existing.unitCost).toFixed(0));
      existing.lastUpdatedAt = now;
      saveToStorage(list);
      return existing;
    }
    const newBal: InventoryBalance = {
      id: `bal-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      productId: input.productId,
      productSku: input.productSku,
      productName: input.productName,
      brand: input.brand,
      category: input.category,
      dimensions: input.dimensions,
      nominalSize: `${input.dimensions.length}x${input.dimensions.width}`,
      grade: input.grade,
      sqmPerBox: input.sqmPerBox,
      piecesPerBox: input.piecesPerBox,
      lotId: input.lotId,
      lotNumber: input.lotNumber,
      colorTone: input.colorTone,
      calibre: input.calibre,
      warehouseId: input.warehouseId,
      warehouseName: input.warehouseName,
      locationId: input.locationId,
      locationCode: input.locationCode,
      locationName: input.locationName,
      status: input.status,
      boxes: input.boxes,
      sqm: Number((input.boxes * input.sqmPerBox).toFixed(2)),
      oddPieces: 0,
      unitCost: input.unitCost,
      totalValue: Number((input.boxes * input.sqmPerBox * input.unitCost).toFixed(0)),
      firstImportDate: now,
      agingDays: 0,
      isOddLot: false,
      minStockBoxes: 50,
      isBelowMinStock: false,
      lastUpdatedAt: now,
    };
    list.push(newBal);
    saveToStorage(list);
    return newBal;
  },

  resetBalances(): InventoryBalance[] {
    saveToStorage(DEFAULT_INVENTORY_BALANCES);
    return DEFAULT_INVENTORY_BALANCES;
  },
};

