import type {
  AppendMovementParams,
  MovementFilterOptions,
  StockMovement,
} from './movementTypes';

const STORAGE_KEY = 'tile_erp_stock_movements';

export const DEFAULT_STOCK_MOVEMENTS: StockMovement[] = [
  {
    id: 'mov-01',
    code: 'MV-2026-0128',
    timestamp: '10/10/2026 14:30',
    docType: 'receipt',
    docId: 'rec-01',
    docCode: 'PN-2026-0088',
    docLink: '/receipts/rec-01',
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
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    fromLocationId: 'loc-dock-01',
    fromLocationCode: 'DOCK-01',
    fromLocationName: 'Cửa dỡ hàng số 1',
    toLocationId: 'loc-k1-a-01',
    toLocationCode: 'K1-A-01-05',
    toLocationName: 'Khu A - Dãy 1 - Ô 5',
    qtyInBoxes: 100,
    qtyInSqm: 144,
    qtyOutBoxes: 0,
    qtyOutSqm: 0,
    balanceAfterBoxes: 150,
    balanceAfterSqm: 216,
    statusBefore: 'pending',
    statusAfter: 'available',
    unitCost: 240000,
    totalValueImpact: 34560000,
    actor: 'Nguyễn Văn Hùng',
    actorRole: 'Thủ kho kiểm định',
    department: 'Kho Tổng Hà Nội',
    notes: 'Nhập kho lô hàng từ Công ty CP Đồng Tâm theo phiếu nhập PN-2026-0088, kiểm tra ngoại quan đạt chuẩn A1.',
  },
  {
    id: 'mov-02',
    code: 'MV-2026-0125',
    timestamp: '09/10/2026 10:15',
    docType: 'issue',
    docId: 'req-120',
    docCode: 'YCXK-2026-0120',
    docLink: '/issue-requests/req-120',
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
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    fromLocationId: 'loc-k1-a-01',
    fromLocationCode: 'K1-A-01-05',
    fromLocationName: 'Khu A - Dãy 1 - Ô 5',
    toLocationId: 'loc-xk-02',
    toLocationCode: 'K1-XK-02',
    toLocationName: 'Cửa xuất hàng xe tải số 2',
    qtyInBoxes: 0,
    qtyInSqm: 0,
    qtyOutBoxes: 40,
    qtyOutSqm: 57.6,
    balanceAfterBoxes: 50,
    balanceAfterSqm: 72,
    statusBefore: 'available',
    statusAfter: 'available',
    unitCost: 240000,
    totalValueImpact: -13824000,
    actor: 'Hoàng Văn Nam',
    actorRole: 'Nhân viên xuất kho',
    department: 'Tổ Xuất Hàng Dự Án',
    notes: 'Soạn hàng xuất cho dự án Ecopark Hưng Yên theo lệnh xuất YCXK-2026-0120.',
  },
  {
    id: 'mov-03',
    code: 'MV-2026-0122',
    timestamp: '06/10/2026 10:30',
    docType: 'status_change',
    docId: 'dg-01',
    docCode: 'HL-2026-0042',
    docLink: '/defective-goods/dg-01',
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
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    fromLocationId: 'loc-k1-a-01',
    fromLocationCode: 'K1-A-01-05',
    fromLocationName: 'Khu A - Dãy 1 - Ô 5',
    toLocationId: 'loc-k1-hl',
    toLocationCode: 'K1-HL-01',
    toLocationName: 'Khu cách ly K2 (Bãi D)',
    qtyInBoxes: 0,
    qtyInSqm: 0,
    qtyOutBoxes: 18,
    qtyOutSqm: 25.92,
    balanceAfterBoxes: 90,
    balanceAfterSqm: 129.6,
    statusBefore: 'available',
    statusAfter: 'damaged',
    unitCost: 240000,
    totalValueImpact: -6220800,
    actor: 'Lê Văn Thắng',
    actorRole: 'Thủ kho phụ trách',
    department: 'Tổ Quản Lý Hàng Lỗi',
    notes: 'Chuyển 18 hộp sang trạng thái Hư hỏng do nứt mẻ va quẹt xe nâng, đưa về bãi cách ly K1-HL-01.',
  },
  {
    id: 'mov-04',
    code: 'MV-2026-0118',
    timestamp: '04/10/2026 09:00',
    docType: 'location_move',
    docId: 'lm-01',
    docCode: 'CVT-2026-0015',
    docLink: '/location-moves/lm-01',
    productId: 'prod-02',
    productSku: 'GK-VIG-6060-A1',
    productName: 'Gạch Lát Nền Viglacera Calacatta Marble',
    brand: 'Viglacera Platinum',
    category: 'Gạch lát nền 60x60',
    dimensions: { length: 600, width: 600, thickness: 9.5 },
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 4,
    lotId: 'lot-02',
    lotNumber: 'LOT-VG-202603-B02',
    colorTone: 'A02',
    calibre: 'C1',
    warehouseId: 'wh-02',
    warehouseName: 'Kho Đông Anh',
    fromLocationId: 'loc-da-b-01',
    fromLocationCode: 'DA-B-01-02',
    fromLocationName: 'Kho B - Kệ 1',
    toLocationId: 'loc-da-c-04',
    toLocationCode: 'DA-C-04-01',
    toLocationName: 'Kho C - Khu trung chuyển',
    qtyInBoxes: 30,
    qtyInSqm: 43.2,
    qtyOutBoxes: 30,
    qtyOutSqm: 43.2,
    balanceAfterBoxes: 80,
    balanceAfterSqm: 115.2,
    statusBefore: 'available',
    statusAfter: 'available',
    unitCost: 215000,
    totalValueImpact: 0,
    actor: 'Phạm Minh Đức',
    actorRole: 'Nhân viên vận hành',
    department: 'Kho Đông Anh',
    notes: 'Đảo vị trí pallet nhằm tối ưu hoá lối đi cho xe nâng điện.',
  },
  {
    id: 'mov-05',
    code: 'MV-2026-0115',
    timestamp: '02/10/2026 16:45',
    docType: 'transfer',
    docId: 'tr-01',
    docCode: 'CK-2026-0005',
    docLink: '/transfers/tr-01',
    productId: 'prod-03',
    productSku: 'GK-TAI-3060-A1',
    productName: 'Gạch Ốp Tường Taicera Men Matt Xám',
    brand: 'Taicera Ceramics',
    category: 'Gạch ốp tường 30x60',
    dimensions: { length: 600, width: 300, thickness: 9 },
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 8,
    lotId: 'lot-03',
    lotNumber: 'LOT-TC-202602-C01',
    colorTone: 'G05',
    calibre: 'C3',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    fromLocationId: 'loc-da-trans',
    fromLocationCode: 'DA-TRANSFER',
    fromLocationName: 'Kho xuất chuyển: Kho Đông Anh',
    toLocationId: 'loc-k1-c-02',
    toLocationCode: 'K1-C-02-08',
    toLocationName: 'Kho nhận: Kho Hà Nội',
    qtyInBoxes: 50,
    qtyInSqm: 72,
    qtyOutBoxes: 0,
    qtyOutSqm: 0,
    balanceAfterBoxes: 120,
    balanceAfterSqm: 172.8,
    statusBefore: 'available',
    statusAfter: 'available',
    unitCost: 195000,
    totalValueImpact: 14040000,
    actor: 'Trần Đình Trọng',
    actorRole: 'Thủ kho nhận',
    department: 'Kho Hà Nội',
    notes: 'Tiếp nhận xe trung chuyển gạch ốp tường bổ sung tồn kho cho showroom Nguyễn Trãi.',
  },
  {
    id: 'mov-06',
    code: 'MV-2026-0110',
    timestamp: '29/09/2026 11:30',
    docType: 'adjustment',
    docId: 'adj-01',
    docCode: 'ĐC-2026-0012',
    docLink: '/adjustments/adj-01',
    productId: 'prod-03',
    productSku: 'GK-TAI-3060-A1',
    productName: 'Gạch Ốp Tường Taicera Men Matt Xám',
    brand: 'Taicera Ceramics',
    category: 'Gạch ốp tường 30x60',
    dimensions: { length: 600, width: 300, thickness: 9 },
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 8,
    lotId: 'lot-03',
    lotNumber: 'LOT-TC-202602-C01',
    colorTone: 'G05',
    calibre: 'C3',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    fromLocationId: 'loc-k1-hl',
    fromLocationCode: 'K1-HL-03',
    fromLocationName: 'Khu cách ly K2',
    toLocationId: undefined,
    toLocationCode: 'XUAT-HUY',
    toLocationName: 'Tiêu huỷ hao hụt',
    qtyInBoxes: 0,
    qtyInSqm: 0,
    qtyOutBoxes: 8,
    qtyOutSqm: 11.52,
    balanceAfterBoxes: 70,
    balanceAfterSqm: 100.8,
    statusBefore: 'damaged',
    statusAfter: 'damaged',
    unitCost: 195000,
    totalValueImpact: -2246400,
    actor: 'Chủ cửa hàng (Admin)',
    actorRole: 'Chủ cửa hàng',
    department: 'Ban Giám Đốc',
    notes: 'Phê duyệt tiêu huỷ 8 hộp nứt vỡ ẩm mốc, hạch toán giảm tài sản vào tài khoản 632 theo biên bản điều chỉnh.',
  },
  {
    id: 'mov-07',
    code: 'MV-2026-0105',
    timestamp: '28/09/2026 16:30',
    docType: 'stocktake',
    docId: 'stk-03',
    docCode: 'KK-2026-0003',
    docLink: '/stocktakes/stk-03',
    productId: 'prod-03',
    productSku: 'GK-TAI-3060-A1',
    productName: 'Gạch Ốp Tường Taicera Men Matt Xám',
    brand: 'Taicera Ceramics',
    category: 'Gạch ốp tường 30x60',
    dimensions: { length: 600, width: 300, thickness: 9 },
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 8,
    lotId: 'lot-03',
    lotNumber: 'LOT-TC-202602-C01',
    colorTone: 'G05',
    calibre: 'C3',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    fromLocationId: 'loc-k1-c-02',
    fromLocationCode: 'K1-C-02-08',
    fromLocationName: 'Kho Hà Nội - Kệ C2',
    toLocationId: 'loc-k1-hl',
    toLocationCode: 'K1-HL-03',
    toLocationName: 'Khu cách ly K2',
    qtyInBoxes: 0,
    qtyInSqm: 0,
    qtyOutBoxes: 8,
    qtyOutSqm: 11.52,
    balanceAfterBoxes: 78,
    balanceAfterSqm: 112.32,
    statusBefore: 'available',
    statusAfter: 'damaged',
    unitCost: 195000,
    totalValueImpact: -2246400,
    actor: 'Trần Đình Trọng',
    actorRole: 'Trưởng ban kiểm kê',
    department: 'Tổ Kiểm Kê Kho Tổng',
    notes: 'Ghi nhận chênh lệch kiểm kê định kỳ cuối quý 3, tách riêng gạch hỏng chờ xử lý.',
  },
  {
    id: 'mov-08',
    code: 'MV-2026-0101',
    timestamp: '25/09/2026 14:10',
    docType: 'customer_return',
    docId: 'cr-01',
    docCode: 'TH-2026-0008',
    docLink: '/returns/cr-01',
    productId: 'prod-02',
    productSku: 'GK-VIG-6060-A1',
    productName: 'Gạch Lát Nền Viglacera Calacatta Marble',
    brand: 'Viglacera Platinum',
    category: 'Gạch lát nền 60x60',
    dimensions: { length: 600, width: 600, thickness: 9.5 },
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 4,
    lotId: 'lot-02',
    lotNumber: 'LOT-VG-202603-B02',
    colorTone: 'A02',
    calibre: 'C1',
    warehouseId: 'wh-02',
    warehouseName: 'Kho Đông Anh',
    fromLocationId: 'loc-cust-tana',
    fromLocationCode: 'KHACH-HANG',
    fromLocationName: 'Khách hàng: Công ty Tân Á',
    toLocationId: 'loc-da-hl',
    toLocationCode: 'DA-HL-01',
    toLocationName: 'Khu hàng lỗi Đông Anh',
    qtyInBoxes: 4,
    qtyInSqm: 5.76,
    qtyOutBoxes: 0,
    qtyOutSqm: 0,
    balanceAfterBoxes: 84,
    balanceAfterSqm: 120.96,
    statusBefore: 'pending',
    statusAfter: 'damaged',
    unitCost: 215000,
    totalValueImpact: 1238400,
    actor: 'Phạm Minh Đức',
    actorRole: 'Thủ kho tiếp nhận',
    department: 'Kho Đông Anh',
    notes: 'Khách hàng trả lại 4 hộp do sứt mép trong lúc vận chuyển xe ba gác của khách.',
  },
  {
    id: 'mov-loc-01',
    code: 'MV-2026-0130',
    timestamp: '01/10/2026 09:00',
    docType: 'receipt',
    docId: 'rec-02',
    docCode: 'PN-2026-0099',
    docLink: '/receipts/rec-02',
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
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    fromLocationId: 'loc-dock-01',
    fromLocationCode: 'DOCK-01',
    fromLocationName: 'Cửa dỡ hàng số 1',
    toLocationId: 'loc-01',
    toLocationCode: 'K1-A-01-02',
    toLocationName: 'Khu K1 - Dãy A - Tầng 1 - Ô 2',
    qtyInBoxes: 650,
    qtyInSqm: 936,
    qtyOutBoxes: 0,
    qtyOutSqm: 0,
    balanceAfterBoxes: 650,
    balanceAfterSqm: 936,
    statusBefore: 'pending',
    statusAfter: 'available',
    unitCost: 240000,
    totalValueImpact: 156000000,
    actor: 'Vũ Quốc Dũng',
    actorRole: 'Thủ kho phụ trách',
    department: 'Kho Tổng Hà Nội',
    notes: 'Nhập kho pallet gạch vào vị trí K1-A-01-02 theo quy trình định vị chuẩn.',
  },
];

function loadFromStorage(): StockMovement[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STOCK_MOVEMENTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return DEFAULT_STOCK_MOVEMENTS;
  } catch {
    return DEFAULT_STOCK_MOVEMENTS;
  }
}

function parseMovementTime(str?: string): number {
  if (!str) return 0;
  const trimmed = str.trim();
  if (trimmed.includes('/')) {
    const [datePart, timePart] = trimmed.split(' ');
    const [d, m, y] = datePart.split('/').map(Number);
    const [hh, mm] = (timePart || '00:00').split(':').map(Number);
    return new Date(y, m - 1, d, hh || 0, mm || 0).getTime();
  }
  if (trimmed.includes('-')) {
    const [datePart, timePart] = trimmed.split(' ');
    const [y, m, d] = datePart.split('-').map(Number);
    const [hh, mm] = (timePart || '00:00').split(':').map(Number);
    return new Date(y, m - 1, d, hh || 0, mm || 0).getTime();
  }
  return new Date(trimmed).getTime();
}

function saveToStorage(data: StockMovement[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

export const movementStore = {
  getMovements(filter?: MovementFilterOptions): StockMovement[] {
    const all = loadFromStorage();

    // Default sort: newest first (chronological descending)
    const sorted = [...all].sort((a, b) => {
      const timeA = parseMovementTime(a.timestamp);
      const timeB = parseMovementTime(b.timestamp);
      return timeB - timeA;
    });

    if (!filter) return sorted;

    return sorted.filter((m) => {
      if (filter.warehouseName && filter.warehouseName !== 'all') {
        if (m.warehouseName !== filter.warehouseName) return false;
      }
      if (filter.search && filter.search.trim()) {
        const q = filter.search.toLowerCase().trim();
        const matchCode = m.code.toLowerCase().includes(q);
        const matchDocCode = m.docCode.toLowerCase().includes(q);
        const matchSku = m.productSku.toLowerCase().includes(q);
        const matchName = m.productName.toLowerCase().includes(q);
        const matchLot = m.lotNumber.toLowerCase().includes(q);
        const matchActor = m.actor.toLowerCase().includes(q);
        const matchWh = m.warehouseName.toLowerCase().includes(q);
        const matchLoc =
          (m.fromLocationCode?.toLowerCase().includes(q) ?? false) ||
          (m.toLocationCode?.toLowerCase().includes(q) ?? false);
        if (
          !matchCode &&
          !matchDocCode &&
          !matchSku &&
          !matchName &&
          !matchLot &&
          !matchActor &&
          !matchWh &&
          !matchLoc
        ) {
          return false;
        }
      }
      if (filter.productSku && filter.productSku.trim()) {
        const q = filter.productSku.toLowerCase().trim();
        if (
          !m.productSku.toLowerCase().includes(q) &&
          !m.productName.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      if (filter.lotNumber && filter.lotNumber.trim()) {
        if (!m.lotNumber.toLowerCase().includes(filter.lotNumber.toLowerCase().trim())) {
          return false;
        }
      }
      if (filter.docType && filter.docType !== 'all') {
        if (m.docType !== filter.docType) return false;
      }
      if (filter.locationCode && filter.locationCode.trim()) {
        const locQ = filter.locationCode.toLowerCase().trim();
        const fromM = m.fromLocationCode?.toLowerCase().includes(locQ);
        const toM = m.toLocationCode?.toLowerCase().includes(locQ);
        if (!fromM && !toM) return false;
      }
      if (filter.actor && filter.actor.trim()) {
        if (!m.actor.toLowerCase().includes(filter.actor.toLowerCase().trim())) {
          return false;
        }
      }
      if (filter.dateFrom && filter.dateFrom.trim()) {
        const fromTime = parseMovementTime(filter.dateFrom);
        const mTime = parseMovementTime(m.timestamp);
        if (mTime < fromTime) return false;
      }
      if (filter.dateTo && filter.dateTo.trim()) {
        const toTime = filter.dateTo.includes(' ')
          ? parseMovementTime(filter.dateTo)
          : parseMovementTime(`${filter.dateTo} 23:59:59`);
        const mTime = parseMovementTime(m.timestamp);
        if (mTime > toTime) return false;
      }

      return true;
    });
  },

  getMovementById(id: string): StockMovement | undefined {
    const all = loadFromStorage();
    return all.find((m) => m.id === id || m.code === id);
  },

  appendMovement(entry: AppendMovementParams): StockMovement {
    const all = loadFromStorage();
    const id = `mov-${Date.now().toString().slice(-6)}`;
    const now = new Date().toLocaleString('vi-VN');

    const sqmPerBox = entry.sqmPerBox || 1.44;
    const piecesPerBox = entry.piecesPerBox || 4;

    const qtyInBoxes = entry.qtyInBoxes ?? entry.qtyIn ?? 0;
    const qtyInSqm = entry.qtyInSqm ?? Number((qtyInBoxes * sqmPerBox).toFixed(2));

    const qtyOutBoxes = entry.qtyOutBoxes ?? entry.qtyOut ?? 0;
    const qtyOutSqm = entry.qtyOutSqm ?? Number((qtyOutBoxes * sqmPerBox).toFixed(2));

    const balanceAfterBoxes = entry.balanceAfterBoxes ?? entry.balanceAfter ?? 100;
    const balanceAfterSqm =
      entry.balanceAfterSqm ?? Number((balanceAfterBoxes * sqmPerBox).toFixed(2));

    const unitCost = entry.unitCost ?? 220000;
    const netBoxes = qtyInBoxes - qtyOutBoxes;
    const totalValueImpact =
      entry.totalValueImpact ?? Number((netBoxes * sqmPerBox * unitCost).toFixed(0));

    const fromLocCode = entry.fromLocationCode ?? entry.fromLocation;
    const toLocCode = entry.toLocationCode ?? entry.toLocation;

    const newMovement: StockMovement = {
      id,
      code: entry.code || `MV-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      timestamp: entry.timestamp || entry.at || now,
      docType: entry.docType,
      docId: entry.docId,
      docCode: entry.docCode || `CT-${id.toUpperCase()}`,
      docLink: entry.docLink,

      productId: entry.productId,
      productSku: entry.productSku || 'GK-SAMPLE-SKU',
      productName: entry.productName || 'Gạch Ốp Lát Tiêu Chuẩn',
      brand: entry.brand || 'Prime Evolution',
      category: entry.category || 'Gạch lát nền',
      dimensions: entry.dimensions || { length: 800, width: 800, thickness: 10 },
      grade: entry.grade || 'A1',
      sqmPerBox,
      piecesPerBox,

      lotId: entry.lotId || 'lot-default',
      lotNumber: entry.lotNumber || 'LOT-2026-DEFAULT',
      colorTone: entry.colorTone || 'B01',
      calibre: entry.calibre || 'C1',

      warehouseId: entry.warehouseId || 'wh-01',
      warehouseName: entry.warehouseName || 'Kho Hà Nội (Kho Tổng)',

      fromLocationId: entry.fromLocationId,
      fromLocationCode: fromLocCode,
      fromLocationName: entry.fromLocationName || (fromLocCode ? `Vị trí ${fromLocCode}` : undefined),

      toLocationId: entry.toLocationId,
      toLocationCode: toLocCode,
      toLocationName: entry.toLocationName || (toLocCode ? `Vị trí ${toLocCode}` : undefined),

      qtyInBoxes,
      qtyInSqm,
      qtyOutBoxes,
      qtyOutSqm,
      balanceAfterBoxes,
      balanceAfterSqm,

      statusBefore: entry.statusBefore || 'available',
      statusAfter: entry.statusAfter || 'available',

      unitCost,
      totalValueImpact,

      actor: entry.actor || 'Thủ Kho Vận Hành',
      actorRole: entry.actorRole || 'Thủ kho phụ trách',
      department: entry.department || 'Bộ Phận Kho Vận',
      notes: entry.notes || 'Biến động phát sinh từ hệ thống quản lý kho.',
    };

    all.unshift(newMovement);
    saveToStorage(all);
    return newMovement;
  },

  resetMovements(): StockMovement[] {
    saveToStorage(DEFAULT_STOCK_MOVEMENTS);
    return DEFAULT_STOCK_MOVEMENTS;
  },
};
