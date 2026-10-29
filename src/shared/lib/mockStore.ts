import type { PackagingLevel, TileProductDetail } from '@features/products/types';
import type { TileLot } from '@features/lots/types';
import type { ReplenishmentOrder } from '@features/replenishments/types';
import type { SupplierReturnOrder, SupplierReturnItem } from '@features/supplier-returns/types';
import type { Warehouse, WarehouseLocation } from '@features/warehouses/types';
import type { StockTransfer, TransferItem } from '@features/transfers/types';
import type { StocktakeAudit } from '@features/stocktakes/types';
import type { StockAdjustment } from '@features/adjustments/types';
import type { SalesPolicy } from '@features/dashboard/types';
import type { SupplierPartner } from '@features/suppliers/types';
import { movementStore } from '@features/inventory/movementStore';

const STORAGE_KEYS = {
  PRODUCTS: 'tile_erp_owner_products',
  LOTS: 'tile_erp_owner_lots',
  REPLENISHMENTS: 'tile_erp_owner_replenishments',
  SUPPLIER_RETURNS: 'tile_erp_owner_supplier_returns',
  WAREHOUSES: 'tile_erp_owner_warehouses',
  LOCATIONS: 'tile_erp_owner_locations',
  TRANSFERS: 'tile_erp_owner_transfers',
  STOCKTAKES: 'tile_erp_owner_stocktakes',
  ADJUSTMENTS: 'tile_erp_owner_adjustments',
  SALES_POLICY: 'tile_erp_owner_sales_policy',
  SUPPLIERS: 'tile_erp_owner_suppliers',
};

const DEFAULT_SALES_POLICY: SalesPolicy = {
  allowOverStockOrder: false,
  suggestedLossRate: 0,
  defaultOddLotThreshold: 10,
  returnDaysWindow: 30,
  agingInventoryThresholdDays: 180,
  changeLog: [
    {
      id: 'log-1',
      changedAt: '01/09/2026 09:00',
      changedBy: 'Trần Văn Minh (Chủ CH)',
      field: 'Ngưỡng lô lẻ mặc định',
      oldValue: '15 m²',
      newValue: '10 m²',
    },
    {
      id: 'log-2',
      changedAt: '15/08/2026 14:20',
      changedBy: 'Trần Văn Minh (Chủ CH)',
      field: 'Thời hạn nhận hàng trả',
      oldValue: '45 ngày',
      newValue: '30 ngày',
    },
  ],
};

const DEFAULT_SUPPLIERS: SupplierPartner[] = [
  {
    id: 'sup-01',
    code: 'NCC-PRI',
    name: 'Công ty Cổ phần Prime Group',
    categories: 'Gạch lát nền, Gạch ốp tường',
    phone: '024 3855 8899',
    email: 'contact@prime.vn',
    defectRate90d: 0.8,
    status: 'active',
    openPoCount: 3,
    paymentTerms: 'Net 30',
    taxCode: '0101567890',
    address: 'KCN Bình Xuyên, Huyện Bình Xuyên, Tỉnh Vĩnh Phúc',
    contactPerson: 'Nguyễn Văn Hùng',
    leadTimeDays: 7,
    notes: 'Đối tác chiến lược cung ứng gạch lát Prime',
  },
  {
    id: 'sup-02',
    code: 'NCC-VIG',
    name: 'Tổng công ty Viglacera - CTCP',
    categories: 'Gạch Granite, Ceramic cao cấp',
    phone: '024 3553 6688',
    email: 'sales@viglacera.com.vn',
    defectRate90d: 1.2,
    status: 'active',
    openPoCount: 2,
    paymentTerms: 'Net 15',
    taxCode: '0100106204',
    address: 'Tòa nhà Viglacera, Số 1 Đại lộ Thăng Long, Mễ Trì, Nam Từ Liêm, Hà Nội',
    contactPerson: 'Trần Thị Thu Trang',
    leadTimeDays: 5,
    notes: 'Nhà cung cấp gạch ốp tường và ceramic Viglacera',
  },
  {
    id: 'sup-03',
    code: 'NCC-TAI',
    name: 'Công ty Taicera Enterprise Việt Nam',
    categories: 'Gạch men Matt chống bám bẩn',
    phone: '0251 356 0124',
    email: 'order@taicera.com',
    defectRate90d: 0.5,
    status: 'active',
    openPoCount: 1,
    paymentTerms: 'Net 30',
    taxCode: '3600245678',
    address: 'KCN Gò Dầu, Xã Phước Thái, Huyện Long Thành, Tỉnh Đồng Nai',
    contactPerson: 'Lê Hoàng Nam',
    leadTimeDays: 10,
    notes: 'Đối tác gạch Taicera men matt xuất khẩu',
  },
  {
    id: 'sup-04',
    code: 'NCC-DT',
    name: 'Công ty Cổ phần Đồng Tâm',
    categories: 'Gạch sân vườn ngoại thất Cotto',
    phone: '0272 387 2233',
    email: 'dongtam@dongtam.com.vn',
    defectRate90d: 3.4,
    status: 'suspended',
    statusReason: 'Tỉ lệ mẻ cạnh khi giao hàng cao, tạm dừng nhập tháng 9',
    openPoCount: 0,
    paymentTerms: 'Trả ngay',
    taxCode: '0300456789',
    address: 'Số 7/3 Đại lộ Bình Dương, Thuận An, Bình Dương',
    contactPerson: 'Võ Minh Trí',
    leadTimeDays: 6,
    notes: 'Thương hiệu gạch Đồng Tâm cao cấp',
  },
];

const DEFAULT_PRODUCTS: TileProductDetail[] = [
  {
    id: 'prod-01',
    sku: 'GK-PRI-8080-A1',
    name: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
    category: 'Gạch lát nền',
    dimensions: { length: 800, width: 800, thickness: 10 },
    surface: 'Bóng',
    material: 'Granite',
    grade: 'A1',
    brand: 'Prime',
    origin: 'Việt Nam',
    baseUnit: 'Viên',
    sqmPerPiece: 0.64,
    isLotManaged: true,
    oddLotThreshold: 10,
    minStockSqm: 500,
    maxStockSqm: 3000,
    refPrice: 245000,
    defaultSupplier: 'Công ty Cổ phần Prime Group',
    status: 'active',
    packaging: [
      { id: 'pkg-1', name: 'Viên', factor: 1, sqm: 0.64, isDefaultImport: false, isDefaultExport: false },
      { id: 'pkg-2', name: 'Hộp', factor: 3, sqm: 1.92, isDefaultImport: false, isDefaultExport: true, weightKg: 42 },
      { id: 'pkg-3', name: 'Pallet', factor: 144, sqm: 92.16, isDefaultImport: true, isDefaultExport: false, weightKg: 2050 },
    ],
    currentStockSqm: 1850,
    currentBoxes: 963,
    createdAt: '10/05/2026',
    priceHistory: [
      { date: '01/09/2026', oldPrice: 235000, newPrice: 245000, changedBy: 'Trần Văn Minh' },
    ],
  },
  {
    id: 'prod-02',
    sku: 'GK-PRI-8080-A2',
    name: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng (Loại 2)',
    category: 'Gạch lát nền',
    dimensions: { length: 800, width: 800, thickness: 10 },
    surface: 'Bóng',
    material: 'Granite',
    grade: 'A2',
    brand: 'Prime',
    origin: 'Việt Nam',
    baseUnit: 'Viên',
    sqmPerPiece: 0.64,
    isLotManaged: true,
    oddLotThreshold: 10,
    minStockSqm: 200,
    maxStockSqm: 1500,
    refPrice: 195000,
    defaultSupplier: 'Công ty Cổ phần Prime Group',
    status: 'active',
    packaging: [
      { id: 'pkg-1', name: 'Viên', factor: 1, sqm: 0.64, isDefaultImport: false, isDefaultExport: false },
      { id: 'pkg-2', name: 'Hộp', factor: 3, sqm: 1.92, isDefaultImport: false, isDefaultExport: true, weightKg: 42 },
      { id: 'pkg-3', name: 'Pallet', factor: 144, sqm: 92.16, isDefaultImport: true, isDefaultExport: false, weightKg: 2050 },
    ],
    currentStockSqm: 420,
    currentBoxes: 218,
    createdAt: '12/05/2026',
  },
  {
    id: 'prod-03',
    sku: 'GK-VIG-6060-A1',
    name: 'Gạch Lát Nền Viglacera Calacatta Marble',
    category: 'Gạch lát nền',
    dimensions: { length: 600, width: 600, thickness: 9 },
    surface: 'Bóng',
    material: 'Porcelain',
    grade: 'A1',
    brand: 'Viglacera',
    origin: 'Việt Nam',
    baseUnit: 'Viên',
    sqmPerPiece: 0.36,
    isLotManaged: true,
    oddLotThreshold: 10,
    minStockSqm: 600,
    maxStockSqm: 2500,
    refPrice: 198000,
    defaultSupplier: 'Tổng công ty Viglacera - CTCP',
    status: 'active',
    packaging: [
      { id: 'pkg-1', name: 'Viên', factor: 1, sqm: 0.36, isDefaultImport: false, isDefaultExport: false },
      { id: 'pkg-2', name: 'Hộp', factor: 4, sqm: 1.44, isDefaultImport: false, isDefaultExport: true, weightKg: 30 },
      { id: 'pkg-3', name: 'Pallet', factor: 160, sqm: 57.6, isDefaultImport: true, isDefaultExport: false, weightKg: 1250 },
    ],
    currentStockSqm: 1200,
    currentBoxes: 833,
    createdAt: '15/06/2026',
  },
  {
    id: 'prod-04',
    sku: 'GK-TAI-3060-A1',
    name: 'Gạch Ốp Tường Taicera Men Matt Xám Xi Măng',
    category: 'Gạch ốp tường',
    dimensions: { length: 300, width: 600, thickness: 8.5 },
    surface: 'Mờ',
    material: 'Ceramic',
    grade: 'A1',
    brand: 'Taicera',
    origin: 'Đài Loan / VN',
    baseUnit: 'Viên',
    sqmPerPiece: 0.18,
    isLotManaged: true,
    oddLotThreshold: 10,
    minStockSqm: 400,
    maxStockSqm: 1800,
    refPrice: 260000,
    defaultSupplier: 'Công ty Taicera Enterprise Việt Nam',
    status: 'active',
    packaging: [
      { id: 'pkg-1', name: 'Viên', factor: 1, sqm: 0.18, isDefaultImport: false, isDefaultExport: false },
      { id: 'pkg-2', name: 'Hộp', factor: 8, sqm: 1.44, isDefaultImport: false, isDefaultExport: true, weightKg: 28 },
    ],
    currentStockSqm: 80, // Dưới tồn tối thiểu (400)
    currentBoxes: 55,
    createdAt: '01/07/2026',
  },
  {
    id: 'prod-05',
    sku: 'GK-DT-6060-A1',
    name: 'Gạch Ngoại Thất Đồng Tâm Chống Trơn Cotto',
    category: 'Gạch ngoại thất',
    dimensions: { length: 600, width: 600, thickness: 12 },
    surface: 'Nhám',
    material: 'Ceramic',
    grade: 'A1',
    brand: 'Đồng Tâm',
    origin: 'Việt Nam',
    baseUnit: 'Viên',
    sqmPerPiece: 0.36,
    isLotManaged: true,
    oddLotThreshold: 10,
    minStockSqm: 300,
    maxStockSqm: 1500,
    refPrice: 175000,
    defaultSupplier: 'Công ty Cổ phần Đồng Tâm',
    status: 'inactive', // Ngừng kinh doanh
    packaging: [
      { id: 'pkg-1', name: 'Viên', factor: 1, sqm: 0.36, isDefaultImport: false, isDefaultExport: false },
      { id: 'pkg-2', name: 'Hộp', factor: 4, sqm: 1.44, isDefaultImport: false, isDefaultExport: true, weightKg: 34 },
    ],
    currentStockSqm: 150,
    currentBoxes: 104,
    createdAt: '20/05/2026',
  },
];

const DEFAULT_LOTS: TileLot[] = [
  {
    id: 'lot-01',
    lotNumber: 'LOT-PRI-202608-B08',
    productId: 'prod-01',
    productSku: 'GK-PRI-8080-A1',
    productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
    colorTone: 'Tone A2 (Vàng Kem)',
    calibre: 'Cỡ 01 (799x799 mm)',
    manufactureDate: '12/08/2026',
    firstImportDate: '15/08/2026',
    initialImportBoxes: 1000,
    remainingBoxes: 650,
    remainingSqm: 1248,
    isOddLot: false,
    qualityStatus: 'normal',
    supplierName: 'Công ty Cổ phần Prime Group',
    importDocNumber: 'PNK-2026-0815',
    warehouseName: 'Kho Hà Nội',
    locationName: 'K1-A-01-02',
    reservedBoxes: 50,
    factoryBatchCode: '#F-PR-9921',
    shadeVariation: 'V2',
    hexColor: '#EADBC8',
    nominalSize: '800x800 mm',
    actualSizeMm: '799x799 mm',
    dimensionToleranceMm: -1.0,
    grade: 'A1',
    surface: 'Men bóng vi tinh',
    material: 'Porcelain xương bán sứ',
    sqmPerBox: 1.92,
    weightKgPerBox: 46.5,
    palletsCount: 16,
    boxesPerPallet: 40,
    agingDays: 54,
    fifoPriority: 1,
    inspectorName: 'Đặng Tuấn Anh (KCS Trưởng)',
    inspectionDate: '15/08/2026',
    historyLogs: [
      { id: 'h-1', timestamp: '15/08/2026 09:30', type: 'import', docCode: 'PNK-2026-0815', description: 'Nhập kho lô mới từ Prime Vĩnh Phúc', boxChange: 1000, actor: 'Thủ kho Vũ Quốc Dũng' },
      { id: 'h-2', timestamp: '20/08/2026 14:15', type: 'export', docCode: 'PXK-2026-0042', description: 'Xuất công trình Biệt thự Vinhomes Riverside', boxChange: -200, actor: 'Thủ kho Đỗ Hùng Cường' },
      { id: 'h-3', timestamp: '05/09/2026 10:00', type: 'export', docCode: 'PXK-2026-0089', description: 'Xuất đơn sỉ đại lý Hà Đông', boxChange: -150, actor: 'Thủ kho Vũ Quốc Dũng' },
    ],
  },
  {
    id: 'lot-02',
    lotNumber: 'LOT-PRI-202608-B09',
    productId: 'prod-01',
    productSku: 'GK-PRI-8080-A1',
    productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
    colorTone: 'Tone A1 (Vàng Sáng)',
    calibre: 'Cỡ 01 (799x799 mm)',
    manufactureDate: '18/08/2026',
    firstImportDate: '22/08/2026',
    initialImportBoxes: 500,
    remainingBoxes: 4,
    remainingSqm: 7.68,
    isOddLot: true,
    qualityStatus: 'normal',
    supplierName: 'Công ty Cổ phần Prime Group',
    importDocNumber: 'PNK-2026-0822',
    warehouseName: 'Kho Hà Nội',
    locationName: 'K1-A-01-03',
    reservedBoxes: 0,
    factoryBatchCode: '#F-PR-9922',
    shadeVariation: 'V1',
    hexColor: '#F5EBE1',
    nominalSize: '800x800 mm',
    actualSizeMm: '799x799 mm',
    dimensionToleranceMm: -1.0,
    grade: 'A1',
    surface: 'Men bóng vi tinh',
    material: 'Porcelain xương bán sứ',
    sqmPerBox: 1.92,
    weightKgPerBox: 46.5,
    palletsCount: 1,
    boxesPerPallet: 40,
    agingDays: 47,
    fifoPriority: 2,
    inspectorName: 'Đặng Tuấn Anh (KCS Trưởng)',
    inspectionDate: '22/08/2026',
    salesDiscountSuggested: 15,
    notes: 'Lô lẻ 4 hộp (7.68 m²) < ngưỡng 10 m². Đề xuất chiết khấu 15% cho khách lát nhà vệ sinh / phòng nhỏ.',
    historyLogs: [
      { id: 'h-1', timestamp: '22/08/2026 08:30', type: 'import', docCode: 'PNK-2026-0822', description: 'Nhập kho từ Prime Vĩnh Phúc', boxChange: 500, actor: 'Thủ kho Vũ Quốc Dũng' },
      { id: 'h-2', timestamp: '12/09/2026 15:40', type: 'export', docCode: 'PXK-2026-0105', description: 'Xuất tòa văn phòng Cầu Giấy', boxChange: -496, actor: 'Thủ kho Vũ Quốc Dũng' },
    ],
  },
  {
    id: 'lot-03',
    lotNumber: 'LOT-VIG-202607-V12',
    productId: 'prod-03',
    productSku: 'GK-VIG-6060-A1',
    productName: 'Gạch Lát Nền Viglacera Calacatta Marble',
    colorTone: 'Tone W1 (Trắng Mây Nhạt)',
    calibre: 'Cỡ 02 (600x600 mm)',
    manufactureDate: '25/07/2026',
    firstImportDate: '30/07/2026',
    initialImportBoxes: 800,
    remainingBoxes: 833,
    remainingSqm: 1200,
    isOddLot: false,
    qualityStatus: 'normal',
    supplierName: 'Tổng công ty Viglacera - CTCP',
    importDocNumber: 'PNK-2026-0730',
    warehouseName: 'Kho Hà Nội',
    locationName: 'K2-B-02-01',
    reservedBoxes: 30,
    factoryBatchCode: '#F-VG-4410',
    shadeVariation: 'V3',
    hexColor: '#F8F9FA',
    nominalSize: '600x600 mm',
    actualSizeMm: '600x600 mm',
    dimensionToleranceMm: 0.0,
    grade: 'A1',
    surface: 'Men Matt chống trơn R10',
    material: 'Granite nhân tạo xương đặc',
    sqmPerBox: 1.44,
    weightKgPerBox: 32.0,
    palletsCount: 21,
    boxesPerPallet: 40,
    agingDays: 70,
    fifoPriority: 3,
    inspectorName: 'Nguyễn Văn Hòa (KCS Kho)',
    inspectionDate: '30/07/2026',
    historyLogs: [
      { id: 'h-1', timestamp: '30/07/2026 10:00', type: 'import', docCode: 'PNK-2026-0730', description: 'Nhập kho từ Viglacera Tiên Sơn', boxChange: 800, actor: 'Thủ kho Vũ Quốc Dũng' },
      { id: 'h-2', timestamp: '15/08/2026 11:20', type: 'adjust', docCode: 'YCĐC-2026-0012', description: 'Điều chỉnh nhập thừa mẻ lô xuất xưởng', boxChange: 33, actor: 'Trần Văn Minh (Owner)' },
    ],
  },
  {
    id: 'lot-04',
    lotNumber: 'LOT-TAI-202606-T04',
    productId: 'prod-04',
    productSku: 'GK-TAI-3060-A1',
    productName: 'Gạch Ốp Tường Taicera Men Matt Xám Xi Măng',
    colorTone: 'Tone G3 (Xám Xi Măng Sẫm)',
    calibre: 'Cỡ 01 (299x599 mm)',
    manufactureDate: '10/01/2026',
    firstImportDate: '15/01/2026',
    initialImportBoxes: 400,
    remainingBoxes: 55,
    remainingSqm: 79.2,
    isOddLot: false,
    qualityStatus: 'monitoring',
    supplierName: 'Công ty Taicera Enterprise Việt Nam',
    importDocNumber: 'PNK-2026-0115',
    warehouseName: 'Kho Đông Anh',
    locationName: 'K1-C-01-01',
    reservedBoxes: 0,
    factoryBatchCode: '#B-TC-1102',
    shadeVariation: 'V2',
    hexColor: '#7E8287',
    nominalSize: '300x600 mm',
    actualSizeMm: '299x599 mm',
    dimensionToleranceMm: -1.0,
    grade: 'A1',
    surface: 'Men Matt xi măng mộc',
    material: 'Ceramic ốp tường cao cấp',
    sqmPerBox: 1.44,
    weightKgPerBox: 24.5,
    palletsCount: 2,
    boxesPerPallet: 32,
    agingDays: 266,
    fifoPriority: 4,
    inspectorName: 'Nguyễn Văn Hòa (KCS Kho)',
    inspectionDate: '15/01/2026',
    notes: 'Lô lưu kho trên 260 ngày (>180d). Bao bì vỏ hộp hơi ố vàng, trước khi xuất bán cần kiểm tra đối chiếu tone thực tế viên gạch.',
    historyLogs: [
      { id: 'h-1', timestamp: '15/01/2026 14:00', type: 'import', docCode: 'PNK-2026-0115', description: 'Nhập kho Taicera Đồng Nai', boxChange: 400, actor: 'Thủ kho Đỗ Hùng Cường' },
      { id: 'h-2', timestamp: '10/04/2026 09:30', type: 'export', docCode: 'PXK-2026-0031', description: 'Xuất công trình chung cư The Zei', boxChange: -345, actor: 'Thủ kho Đỗ Hùng Cường' },
    ],
  },
  {
    id: 'lot-05',
    lotNumber: 'LOT-DT-202605-D02',
    productId: 'prod-05',
    productSku: 'GK-DT-6060-A1',
    productName: 'Gạch Ngoại Thất Đồng Tâm Chống Trơn Cotto',
    colorTone: 'Tone R2 (Đỏ Gạch Trầm)',
    calibre: 'Cỡ 01 (599x599 mm)',
    manufactureDate: '05/05/2026',
    firstImportDate: '10/05/2026',
    initialImportBoxes: 200,
    remainingBoxes: 20,
    remainingSqm: 28.8,
    isOddLot: false,
    qualityStatus: 'quarantine',
    supplierName: 'Công ty Cổ phần Đồng Tâm',
    importDocNumber: 'PNK-2026-0510',
    warehouseName: 'Kho Đông Anh',
    locationName: 'KL-01-01',
    reservedBoxes: 0,
    factoryBatchCode: '#D-DT-8809',
    shadeVariation: 'V4',
    hexColor: '#B85D43',
    nominalSize: '600x600 mm',
    actualSizeMm: '599x599 mm',
    dimensionToleranceMm: -1.0,
    grade: 'A2',
    surface: 'Sần nhám chống trơn định hình',
    material: 'Cotto đất sét nung nhiệt độ cao',
    sqmPerBox: 1.44,
    weightKgPerBox: 30.5,
    palletsCount: 1,
    boxesPerPallet: 36,
    agingDays: 151,
    fifoPriority: 5,
    inspectorName: 'Đặng Tuấn Anh (KCS Trưởng)',
    inspectionDate: '10/05/2026',
    quarantineReason: 'Mẻ cạnh hàng loạt góc trên do lỗi dây đai siết quá căng của xe tải NCC. Đang làm việc hoàn trả NCC.',
    historyLogs: [
      { id: 'h-1', timestamp: '10/05/2026 16:00', type: 'import', docCode: 'PNK-2026-0510', description: 'Nhập kho từ Đồng Tâm Long An', boxChange: 200, actor: 'Thủ kho Đỗ Hùng Cường' },
      { id: 'h-2', timestamp: '12/05/2026 08:30', type: 'quarantine', docCode: 'BB-KCS-004', description: 'Phát hiện nứt vỡ mẻ cạnh, chuyển Phong toả', boxChange: 0, actor: 'Đặng Tuấn Anh (KCS Trưởng)' },
      { id: 'h-3', timestamp: '20/06/2026 14:00', type: 'export', docCode: 'TH-2026-0001', description: 'Xuất trả lại 180 hộp cho NCC Đồng Tâm', boxChange: -180, actor: 'Thủ kho Đỗ Hùng Cường' },
    ],
  },
  {
    id: 'lot-06',
    lotNumber: 'LOT-CTL-202609-C01',
    productId: 'prod-06',
    productSku: 'GK-CTL-6012-A1',
    productName: 'Gạch Khổ Lớn Catalan Vân Đá Trắng Carara',
    colorTone: 'Tone E1 (Trắng Carara Vân Xám)',
    calibre: 'Cỡ 00 (600x1200 mm)',
    manufactureDate: '10/09/2026',
    firstImportDate: '20/09/2026',
    initialImportBoxes: 450,
    remainingBoxes: 420,
    remainingSqm: 604.8,
    isOddLot: false,
    qualityStatus: 'normal',
    supplierName: 'Công ty Cổ phần Catalan',
    importDocNumber: 'PNK-2026-0920',
    warehouseName: 'Kho Hà Nội',
    locationName: 'K1-B-02-01',
    reservedBoxes: 20,
    factoryBatchCode: '#F-CTL-3301',
    shadeVariation: 'V3',
    hexColor: '#F9FAFB',
    nominalSize: '600x1200 mm',
    actualSizeMm: '600x1200 mm',
    dimensionToleranceMm: 0.0,
    grade: 'A1',
    surface: 'Men bóng kim cương Nano',
    material: 'Porcelain xương trắng cao cấp',
    sqmPerBox: 1.44,
    weightKgPerBox: 38.0,
    palletsCount: 14,
    boxesPerPallet: 30,
    agingDays: 18,
    fifoPriority: 6,
    inspectorName: 'Đặng Tuấn Anh (KCS Trưởng)',
    inspectionDate: '20/09/2026',
    historyLogs: [
      { id: 'h-1', timestamp: '20/09/2026 11:00', type: 'import', docCode: 'PNK-2026-0920', description: 'Nhập kho khổ lớn Catalan Bắc Ninh', boxChange: 450, actor: 'Thủ kho Vũ Quốc Dũng' },
      { id: 'h-2', timestamp: '28/09/2026 16:30', type: 'export', docCode: 'PXK-2026-0145', description: 'Xuất sảnh khách sạn Grand Plaza', boxChange: -30, actor: 'Thủ kho Vũ Quốc Dũng' },
    ],
  },
  {
    id: 'lot-07',
    lotNumber: 'LOT-EUR-202609-E05',
    productId: 'prod-07',
    productSku: 'GK-EUR-3090-A1',
    productName: 'Gạch Ốp Nghệ Thuật Eurotile Sa Mạc Men Matt',
    colorTone: 'Tone M4 (Vàng Cát Sa Mạc)',
    calibre: 'Cỡ 01 (299x899 mm)',
    manufactureDate: '02/09/2026',
    firstImportDate: '12/09/2026',
    initialImportBoxes: 350,
    remainingBoxes: 310,
    remainingSqm: 334.8,
    isOddLot: false,
    qualityStatus: 'normal',
    supplierName: 'Tổng công ty Viglacera (Eurotile)',
    importDocNumber: 'PNK-2026-0912',
    warehouseName: 'Kho Đông Anh',
    locationName: 'K2-A-01-04',
    reservedBoxes: 15,
    factoryBatchCode: '#E-EUR-7708',
    shadeVariation: 'V2',
    hexColor: '#DFCEB5',
    nominalSize: '300x900 mm',
    actualSizeMm: '299x899 mm',
    dimensionToleranceMm: -1.0,
    grade: 'A1',
    surface: 'Men Matt nhung mịn phong cách Ý',
    material: 'Porcelain xương bán sứ',
    sqmPerBox: 1.08,
    weightKgPerBox: 23.0,
    palletsCount: 10,
    boxesPerPallet: 32,
    agingDays: 26,
    fifoPriority: 7,
    inspectorName: 'Nguyễn Văn Hòa (KCS Kho)',
    inspectionDate: '12/09/2026',
    historyLogs: [
      { id: 'h-1', timestamp: '12/09/2026 09:15', type: 'import', docCode: 'PNK-2026-0912', description: 'Nhập kho Eurotile Mỹ Đức', boxChange: 350, actor: 'Thủ kho Đỗ Hùng Cường' },
      { id: 'h-2', timestamp: '22/09/2026 14:00', type: 'export', docCode: 'PXK-2026-0130', description: 'Xuất công trình Spa Ecopark', boxChange: -40, actor: 'Thủ kho Đỗ Hùng Cường' },
    ],
  },
  {
    id: 'lot-08',
    lotNumber: 'LOT-DT-202604-W08',
    productId: 'prod-08',
    productSku: 'GK-DT-1580-A1',
    productName: 'Gạch Giả Gỗ Đồng Tâm Nâu Óc Chó Thanh Dài',
    colorTone: 'Tone W2 (Nâu Gỗ Óc Chó)',
    calibre: 'Cỡ 01 (149x799 mm)',
    manufactureDate: '01/04/2026',
    firstImportDate: '05/04/2026',
    initialImportBoxes: 300,
    remainingBoxes: 6,
    remainingSqm: 5.76,
    isOddLot: true,
    qualityStatus: 'normal',
    supplierName: 'Công ty Cổ phần Đồng Tâm',
    importDocNumber: 'PNK-2026-0405',
    warehouseName: 'Kho Hà Nội',
    locationName: 'K1-B-01-05',
    reservedBoxes: 0,
    factoryBatchCode: '#D-DT-5521',
    shadeVariation: 'V4',
    hexColor: '#5C4033',
    nominalSize: '150x800 mm',
    actualSizeMm: '149x799 mm',
    dimensionToleranceMm: -1.0,
    grade: 'A1',
    surface: 'Vân gỗ tự nhiên dập nổi 3D',
    material: 'Granite nhân tạo chống trầy xước',
    sqmPerBox: 0.96,
    weightKgPerBox: 22.0,
    palletsCount: 1,
    boxesPerPallet: 48,
    agingDays: 186,
    fifoPriority: 8,
    inspectorName: 'Đặng Tuấn Anh (KCS Trưởng)',
    inspectionDate: '05/04/2026',
    salesDiscountSuggested: 20,
    notes: 'Lô thanh gỗ lẻ còn 6 hộp (5.76 m²). Đề xuất xả kho giảm 20% dọn kệ.',
    historyLogs: [
      { id: 'h-1', timestamp: '05/04/2026 10:30', type: 'import', docCode: 'PNK-2026-0405', description: 'Nhập kho từ Đồng Tâm Long An', boxChange: 300, actor: 'Thủ kho Vũ Quốc Dũng' },
      { id: 'h-2', timestamp: '18/06/2026 16:00', type: 'export', docCode: 'PXK-2026-0062', description: 'Xuất chuỗi nhà hàng lẩu nướng Phố Cổ', boxChange: -294, actor: 'Thủ kho Vũ Quốc Dũng' },
    ],
  },
];

const DEFAULT_REPLENISHMENTS: ReplenishmentOrder[] = [
  {
    id: 'rep-01',
    code: 'YCBS-2026-0042',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    createdAt: '05/10/2026 08:30',
    daysPending: 3, // Cảnh báo > 2 ngày (Quá hạn 48h)
    status: 'pending',
    priority: 'urgent',
    supplierName: 'Gạch Taicera & Prime',
    estimatedTotalBudget: 114840000,
    createdBy: 'Nguyễn Văn Hùng (Thủ kho)',
    notes: 'Gạch Taicera 30x60 đã chạm đáy tồn an toàn sau công trình Vin Cổ Loa xuất 350 m²',
    expectedDeliveryDate: '10/10/2026',
    items: [
      {
        id: 'rep-item-1',
        productId: 'prod-04',
        productSku: 'GK-TAI-3060-A1',
        productName: 'Gạch Ốp Tường Taicera Men Matt Xám Xi Măng',
        unit: 'Hộp (1.44 m²)',
        sqmPerBox: 1.44,
        supplierName: 'Gạch Taicera',
        supplierId: 'sup-03',
        estUnitPrice: 185000,
        currentStockSqm: 80,
        minStockSqm: 400,
        incomingPOQty: 0,
        avgSale30Days: 450,
        daysUntilStockout: 5,
        urgency: 'critical',
        requestedQty: 300,
        approvedQty: 300,
        colorTone: 'Tone G3 (Xám Xi Măng)',
        calibre: 'Cỡ 01 (299x599 mm)',
        leadTimeDays: 4,
      },
      {
        id: 'rep-item-2',
        productId: 'prod-02',
        productSku: 'GK-PRI-8080-A2',
        productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng (Loại 2)',
        unit: 'Hộp (1.92 m²)',
        sqmPerBox: 1.92,
        supplierName: 'Tập đoàn Prime',
        supplierId: 'sup-01',
        estUnitPrice: 120000,
        currentStockSqm: 420,
        minStockSqm: 500,
        incomingPOQty: 100,
        avgSale30Days: 280,
        daysUntilStockout: 12,
        urgency: 'high',
        requestedQty: 150,
        approvedQty: 150,
        colorTone: 'Tone A2 (Vàng Kem)',
        calibre: 'Cỡ 01 (799x799 mm)',
        leadTimeDays: 3,
      },
    ],
  },
  {
    id: 'rep-03',
    code: 'YCBS-2026-0045',
    warehouseName: 'Kho Đông Anh',
    createdAt: '07/10/2026 09:15',
    daysPending: 1,
    status: 'pending',
    priority: 'urgent',
    supplierName: 'Tập đoàn Prime Group',
    estimatedTotalBudget: 198120000,
    createdBy: 'Trần Đình Trọng (Thủ kho Đông Anh)',
    notes: 'Gạch lát nền Prime 80x80 bán chạy đột biến mùa hoàn thiện nhà phố, tồn thực tế chỉ còn 120 m²',
    expectedDeliveryDate: '12/10/2026',
    items: [
      {
        id: 'rep-item-4',
        productId: 'prod-01',
        productSku: 'GK-PRI-8080-A1',
        productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
        unit: 'Hộp (1.92 m²)',
        sqmPerBox: 1.92,
        supplierName: 'Tập đoàn Prime',
        supplierId: 'sup-01',
        estUnitPrice: 215000,
        currentStockSqm: 120,
        minStockSqm: 600,
        incomingPOQty: 0,
        avgSale30Days: 850,
        daysUntilStockout: 4,
        urgency: 'critical',
        requestedQty: 400,
        approvedQty: 400,
        colorTone: 'Tone A1 (Trắng Khói)',
        calibre: 'Cỡ 02 (800x800 mm)',
        leadTimeDays: 3,
      },
      {
        id: 'rep-item-5',
        productId: 'prod-05',
        productSku: 'GK-PRI-5050-A1',
        productName: 'Gạch Lát Ngoại Thất Prime Chống Trơn Cotto',
        unit: 'Hộp (1.00 m²)',
        sqmPerBox: 1.00,
        supplierName: 'Tập đoàn Prime',
        supplierId: 'sup-01',
        estUnitPrice: 165000,
        currentStockSqm: 180,
        minStockSqm: 350,
        incomingPOQty: 50,
        avgSale30Days: 320,
        daysUntilStockout: 8,
        urgency: 'high',
        requestedQty: 200,
        approvedQty: 200,
        colorTone: 'Tone R2 (Đỏ Gạch Trầm)',
        calibre: 'Cỡ 01 (499x499 mm)',
        leadTimeDays: 3,
      },
    ],
  },
  {
    id: 'rep-04',
    code: 'YCBS-2026-0046',
    warehouseName: 'Kho Phân Phối Cầu Giấy',
    createdAt: '06/10/2026 16:40',
    daysPending: 2,
    status: 'pending',
    priority: 'high',
    supplierName: 'Tổng công ty Viglacera',
    estimatedTotalBudget: 86400000,
    createdBy: 'Phạm Thu Hằng (Điều phối viên)',
    notes: 'Bổ sung định kỳ gạch ốp tường Viglacera 30x60 chuẩn bị cho lô đơn nhà trọ và chung cư mini tháng 10',
    expectedDeliveryDate: '13/10/2026',
    items: [
      {
        id: 'rep-item-6',
        productId: 'prod-06',
        productSku: 'GK-VIG-3060-A1',
        productName: 'Gạch Ốp Tường Viglacera Men Bóng Trắng Vân Khói',
        unit: 'Hộp (1.44 m²)',
        sqmPerBox: 1.44,
        supplierName: 'Tổng công ty Viglacera',
        supplierId: 'sup-02',
        estUnitPrice: 200000,
        currentStockSqm: 210,
        minStockSqm: 500,
        incomingPOQty: 0,
        avgSale30Days: 480,
        daysUntilStockout: 11,
        urgency: 'high',
        requestedQty: 300,
        approvedQty: 300,
        colorTone: 'Tone W1 (Trắng Sữa)',
        calibre: 'Cỡ 01 (299x599 mm)',
        leadTimeDays: 5,
      },
    ],
  },
  {
    id: 'rep-05',
    code: 'YCBS-2026-0047',
    warehouseName: 'Kho Miền Nam (Bình Dương)',
    createdAt: '08/10/2026 07:45',
    daysPending: 0,
    status: 'pending',
    priority: 'normal',
    supplierName: 'Gạch Đồng Tâm',
    estimatedTotalBudget: 72000000,
    createdBy: 'Võ Minh Khôi (Thủ kho Miền Nam)',
    notes: 'Dự trù bổ sung gạch giả gỗ Đồng Tâm 15x80 phục vụ chuỗi nhà hàng cafe phong cách mộc',
    expectedDeliveryDate: '16/10/2026',
    items: [
      {
        id: 'rep-item-7',
        productId: 'prod-03',
        productSku: 'GK-DT-1580-A1',
        productName: 'Gạch Giả Gỗ Đồng Tâm Nâu Óc Chó Thanh Dài',
        unit: 'Hộp (0.96 m²)',
        sqmPerBox: 0.96,
        supplierName: 'Gạch Đồng Tâm',
        supplierId: 'sup-04',
        estUnitPrice: 300000,
        currentStockSqm: 290,
        minStockSqm: 450,
        incomingPOQty: 0,
        avgSale30Days: 390,
        daysUntilStockout: 18,
        urgency: 'normal',
        requestedQty: 250,
        approvedQty: 250,
        colorTone: 'Tone W2 (Nâu Gỗ Óc Chó)',
        calibre: 'Cỡ 01 (149x799 mm)',
        leadTimeDays: 7,
      },
    ],
  },
  {
    id: 'rep-02',
    code: 'YCBS-2026-0039',
    warehouseName: 'Kho Đông Anh',
    createdAt: '01/10/2026 14:15',
    daysPending: 7,
    status: 'approved',
    priority: 'normal',
    supplierName: 'Tập đoàn Prime',
    estimatedTotalBudget: 165120000,
    createdBy: 'Lê Minh Tuấn (NV Kho)',
    notes: 'Đã duyệt chuyển sang kế toán lập PO ngày 02/10',
    approvalNotes: 'Duyệt 400 hộp để gom đủ chuyến xe tải 15 tấn từ nhà máy Prime Vĩnh Phúc.',
    approvedBy: 'Trần Văn Minh (Chủ CH)',
    approvedAt: '2026-10-02T09:00:00+07:00',
    expectedDeliveryDate: '08/10/2026',
    items: [
      {
        id: 'rep-item-3',
        productId: 'prod-01',
        productSku: 'GK-PRI-8080-A1',
        productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
        unit: 'Hộp (1.92 m²)',
        sqmPerBox: 1.92,
        supplierName: 'Tập đoàn Prime',
        supplierId: 'sup-01',
        estUnitPrice: 215000,
        currentStockSqm: 1200,
        minStockSqm: 1000,
        incomingPOQty: 200,
        avgSale30Days: 800,
        daysUntilStockout: 25,
        urgency: 'normal',
        requestedQty: 500,
        approvedQty: 400,
        colorTone: 'Tone A1 (Trắng Khói)',
        calibre: 'Cỡ 02 (800x800 mm)',
        leadTimeDays: 3,
      },
    ],
  },
  {
    id: 'rep-06',
    code: 'YCBS-2026-0036',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    createdAt: '28/09/2026 10:20',
    daysPending: 10,
    status: 'rejected',
    priority: 'normal',
    supplierName: 'Catalan Ceramics',
    estimatedTotalBudget: 47808000,
    createdBy: 'Nguyễn Văn Hùng (Thủ kho)',
    notes: 'Đề xuất bổ sung gạch Catalan 60x60 mờ',
    rejectionReason: 'Dự án Cổ Loa sắp hoàn trả 150 hộp dư sau nghiệm thu, ưu tiên nhận hàng hoàn kho trước khi đặt PO mới từ nhà máy Catalan.',
    items: [
      {
        id: 'rep-item-8',
        productId: 'prod-07',
        productSku: 'GK-CAT-6060-A1',
        productName: 'Gạch Lát Nền Catalan Men Matt Vân Đá Xám',
        unit: 'Hộp (1.44 m²)',
        sqmPerBox: 1.44,
        supplierName: 'Catalan Ceramics',
        estUnitPrice: 166000,
        currentStockSqm: 480,
        minStockSqm: 600,
        incomingPOQty: 0,
        avgSale30Days: 380,
        daysUntilStockout: 22,
        urgency: 'normal',
        requestedQty: 200,
        approvedQty: 0,
        colorTone: 'Tone G2 (Xám Vân Đá)',
        calibre: 'Cỡ 01 (599x599 mm)',
        leadTimeDays: 4,
      },
    ],
  },
];

DEFAULT_REPLENISHMENTS.push({
  ...structuredClone(DEFAULT_REPLENISHMENTS[0]),
  id: 'rep-draft-01',
  code: 'YCBS-2026-0048',
  createdAt: '2026-10-10',
  createdBy: 'Nguyễn Thị Mai (Kế toán)',
  daysPending: 0,
  status: 'draft',
  priority: 'normal',
  notes: 'Bổ sung hai mẫu gạch đang bán cho công trình tháng 10.',
  items: DEFAULT_REPLENISHMENTS[0].items.map((item, index) => ({
    ...item,
    id: `rep-draft-line-${index + 1}`,
    requestedQty: 50,
    approvedQty: undefined,
  })),
});

const DEFAULT_SUPPLIER_RETURNS: SupplierReturnOrder[] = [
  {
    id: 'ret-01',
    code: 'YCTH-2026-0018',
    supplierName: 'Công ty Cổ phần Đồng Tâm',
    supplierCode: 'NCC-DT',
    createdAt: '06/10/2026 10:20',
    warehouseName: 'Kho Đông Anh',
    warehouseZone: 'Khu Hàng Lỗi K2 (Bãi D)',
    status: 'pending',
    compensationType: 'debt_deduction',
    returnTotalValue: 18144000,
    supplierDefectRate90d: 3.4, // Vượt ngưỡng 2.0%
    previousReturnsCount: 4,
    kcsInspector: 'Lê Văn Thắng (KCS Kho Đông Anh)',
    kcsReportCode: 'BBKĐ-2026-0042',
    supplierTotalDebt: 1250000000,
    penaltyApplied: true,
    penaltyRatePercent: 5,
    penaltyAmount: 907200,
    finalSettlementValue: 19051200,
    notes: 'Lô gạch ngoại thất Cotto bị mẻ góc 72 hộp khi bốc dỡ từ xe tải nhà máy.',
    evidencePhotos: [
      {
        id: 'ev-01',
        title: 'Mẻ góc & sứt cạnh viền gạch',
        description: '72 hộp bị sứt mẻ góc 3-5mm do pallet xô lệch khi vận chuyển đường dài từ Long An',
        defectSeverity: 'critical',
        tag: 'Mẻ cạnh',
      },
      {
        id: 'ev-02',
        title: 'Rạn men chân chim bề mặt',
        description: '18 hộp xuất hiện vết rạn chân chim viền góc khi soi đèn kiểm định KCS',
        defectSeverity: 'major',
        tag: 'Rạn men',
      },
      {
        id: 'ev-03',
        title: 'Biên bản đồng kiểm nhận dỡ hàng',
        description: 'Biên bản hiện trường có chữ ký xác nhận của tài xế xe tải nhà máy Đồng Tâm',
        defectSeverity: 'minor',
        tag: 'Biên bản',
      },
    ],
    items: [
      {
        id: 'ret-i-1',
        productId: 'prod-05',
        productSku: 'GK-DT-6060-A1',
        productName: 'Gạch Ngoại Thất Đồng Tâm Chống Trơn Cotto 60x60',
        lotNumber: 'LOT-DT-202605-D02',
        colorTone: 'T02 (Đỏ đất)',
        calibre: 'C2',
        sqmPerBox: 1.44,
        boxesCount: 72,
        totalSqm: 103.68,
        stockQty: 72,
        requestedQty: 72,
        approvedQty: 72,
        unit: 'Hộp (1.44 m²)',
        unitPrice: 252000,
        totalItemValue: 18144000,
        defectType: 'chipping',
        defectTypeLabel: 'Mẻ góc & sứt cạnh viền',
        defectSeverity: 'critical',
        palletNo: 'PL-DT-08',
        reason: 'Mẻ góc vát viền 3-5mm và rạn men bề mặt do va đập thùng không lót mút xốp',
      },
    ],
  },
  {
    id: 'ret-02',
    code: 'YCTH-2026-0019',
    supplierName: 'Tổng Công ty Viglacera - CTCP',
    supplierCode: 'NCC-VGC',
    createdAt: '07/10/2026 09:15',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    warehouseZone: 'Khu Cách Ly Kiểm Định (Ô A-04)',
    status: 'pending',
    compensationType: 'exchange',
    returnTotalValue: 34560000,
    supplierDefectRate90d: 2.8, // Vượt ngưỡng 2.0%
    previousReturnsCount: 3,
    kcsInspector: 'Trần Hoàng Hải (Trưởng ban KCS)',
    kcsReportCode: 'BBKĐ-2026-0048',
    supplierTotalDebt: 2450000000,
    penaltyApplied: false,
    notes: 'Gạch Granite Viglacera Platinum 80x80 cong vênh bề mặt vượt ngưỡng tiêu chuẩn TCVN 7745',
    exchangeRequirement: 'Yêu cầu nhà máy giao bù 90 hộp lô mới đúng Tone V04, Calibre C3 chuẩn phẳng',
    evidencePhotos: [
      {
        id: 'ev-04',
        title: 'Đo độ võng thước căn lá',
        description: 'Độ cong tâm đo bằng dưỡng căn lá đạt 1.85mm (ngưỡng TCVN cho phép <= 0.8mm)',
        defectSeverity: 'critical',
        tag: 'Cong vênh',
      },
      {
        id: 'ev-05',
        title: 'Chênh lệch đường chéo 2 đầu',
        description: 'Sai số đường chéo hai đầu viên gạch lệch 2.2mm không thể khít đường ron 2mm',
        defectSeverity: 'major',
        tag: 'Sai kích thước',
      },
      {
        id: 'ev-06',
        title: 'Thử nghiệm ghép mặt công trình',
        description: 'Thợ ốp công trình Ecopark từ chối nhận hàng vì gờ cạnh bị kênh mặt phẳng',
        defectSeverity: 'critical',
        tag: 'Hiện trường',
      },
    ],
    items: [
      {
        id: 'ret-i-2',
        productId: 'prod-02',
        productSku: 'GK-VGC-8080-A1',
        productName: 'Gạch Granite Viglacera Platinum Kháng Khuẩn 80x80',
        lotNumber: 'LOT-VGC-202607-P01',
        colorTone: 'V04 (Xám khói)',
        calibre: 'C3',
        sqmPerBox: 1.44,
        boxesCount: 90,
        totalSqm: 129.6,
        stockQty: 90,
        requestedQty: 90,
        approvedQty: 90,
        unit: 'Hộp (1.44 m²)',
        unitPrice: 384000,
        totalItemValue: 34560000,
        defectType: 'warpage',
        defectTypeLabel: 'Cong vênh bề mặt quá dung sai',
        defectSeverity: 'critical',
        palletNo: 'PL-VGC-14',
        reason: 'Độ võng mặt cong vênh > 1.8mm, sai lệch đường chéo vượt tiêu chuẩn TCVN',
      },
    ],
  },
  {
    id: 'ret-03',
    code: 'YCTH-2026-0020',
    supplierName: 'Công ty Cổ phần Tập đoàn Prime',
    supplierCode: 'NCC-PRI',
    createdAt: '08/10/2026 08:30',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    warehouseZone: 'Khu Hàng Chờ Xử Lý (Ô C-02)',
    status: 'pending',
    compensationType: 'exchange',
    returnTotalValue: 8820000,
    supplierDefectRate90d: 1.1, // An toàn
    previousReturnsCount: 1,
    kcsInspector: 'Đỗ Mạnh Cường (KCS)',
    kcsReportCode: 'BBKĐ-2026-0051',
    supplierTotalDebt: 890000000,
    penaltyApplied: false,
    notes: 'Sai lệch tone màu: Bao bì in Tone W01 nhưng ruột men thực tế ngả vàng Tone W03',
    exchangeRequirement: 'Đổi 45 hộp lô mới chuẩn Tone W01 trắng vân khói đồng bộ dự án',
    evidencePhotos: [
      {
        id: 'ev-07',
        title: 'So sánh viên mẫu chuẩn vs thực tế',
        description: 'Viên mẫu chuẩn W01 đặt cạnh viên thực tế bị ngả vàng tone W03 rất rõ dưới ánh sáng ban ngày',
        defectSeverity: 'major',
        tag: 'Lệch Tone',
      },
      {
        id: 'ev-08',
        title: 'Nhãn mác dán trên bao bì hộp',
        description: 'Vỏ hộp in sai mã tem dán xuất xưởng từ phân xưởng nung Prime Tiền Phong',
        defectSeverity: 'minor',
        tag: 'Nhãn mác',
      },
    ],
    items: [
      {
        id: 'ret-i-3',
        productId: 'prod-03',
        productSku: 'GO-PRI-3060-B02',
        productName: 'Gạch Ốp Tường Prime Men Bóng Vân Mây 30x60',
        lotNumber: 'LOT-PRI-202606-W04',
        colorTone: 'W01 (Bao bì) / W03 (Ruột men)',
        calibre: 'C1',
        sqmPerBox: 1.44,
        boxesCount: 45,
        totalSqm: 64.8,
        stockQty: 45,
        requestedQty: 45,
        approvedQty: 45,
        unit: 'Hộp (1.44 m²)',
        unitPrice: 196000,
        totalItemValue: 8820000,
        defectType: 'shade_mismatch',
        defectTypeLabel: 'Lệch tone màu men bao bì vs thực tế',
        defectSeverity: 'major',
        palletNo: 'PL-PRI-03',
        reason: 'Men thực tế lệch tone vàng W03, không đồng bộ với lô trước đã giao cho khách dự án',
      },
    ],
  },
  {
    id: 'ret-04',
    code: 'YCTH-2026-0015',
    supplierName: 'Công ty TNHH Gạch Men Taicera',
    supplierCode: 'NCC-TAI',
    createdAt: '03/10/2026 14:10',
    warehouseName: 'Kho Đông Anh',
    warehouseZone: 'Khu Hàng Đã Xử Lý Xuất Trả',
    status: 'approved',
    compensationType: 'debt_deduction',
    returnTotalValue: 26400000,
    supplierDefectRate90d: 0.9,
    previousReturnsCount: 2,
    kcsInspector: 'Vũ Đình Toàn (KCS)',
    kcsReportCode: 'BBKĐ-2026-0038',
    supplierTotalDebt: 1680000000,
    penaltyApplied: false,
    finalSettlementValue: 26400000,
    notes: 'Đã ký biên bản đối soát và trừ trực tiếp vào đợt thanh toán ủy nhiệm chi ngày 05/10.',
    approvalNotes: 'Duyệt trừ công nợ đợt thanh toán kỳ 1 tháng 10. Kho Đông Anh bàn giao gạch cho xe NCC Taicera đến nhận hàng ngày 04/10.',
    evidencePhotos: [
      {
        id: 'ev-09',
        title: 'Bọt khí lỗ kim mặt men thạch anh',
        description: 'Bề mặt bóng kính xuất hiện lỗ kim li ti rải rác > 5 nốt/viên, không đạt chuẩn loại 1',
        defectSeverity: 'minor',
        tag: 'Lỗ kim',
      },
    ],
    items: [
      {
        id: 'ret-i-4',
        productId: 'prod-08',
        productSku: 'GK-TAI-6060-G01',
        productName: 'Gạch Đồng Chất Taicera Thạch Anh Mờ 60x60',
        lotNumber: 'LOT-TAI-202604-T08',
        colorTone: 'T08 (Xám xi măng)',
        calibre: 'C2',
        sqmPerBox: 1.44,
        boxesCount: 80,
        totalSqm: 115.2,
        stockQty: 80,
        requestedQty: 80,
        approvedQty: 80,
        unit: 'Hộp (1.44 m²)',
        unitPrice: 330000,
        totalItemValue: 26400000,
        defectType: 'surface_pinhole',
        defectTypeLabel: 'Lỗ kim bọt men rải rác',
        defectSeverity: 'minor',
        palletNo: 'PL-TAI-11',
        reason: 'Lỗ kim và bọt khí men rải rác mặt bóng kính vượt quá 5 vết/viên',
      },
    ],
  },
  {
    id: 'ret-05',
    code: 'YCTH-2026-0012',
    supplierName: 'Công ty Cổ phần Gạch Catalan',
    supplierCode: 'NCC-CAT',
    createdAt: '29/09/2026 11:45',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    warehouseZone: 'Khu Hàng Đổi Trả Chờ Bù',
    status: 'approved',
    compensationType: 'exchange',
    returnTotalValue: 15600000,
    supplierDefectRate90d: 1.4,
    previousReturnsCount: 2,
    kcsInspector: 'Nguyễn Văn Tuấn (KCS)',
    kcsReportCode: 'BBKĐ-2026-0035',
    supplierTotalDebt: 750000000,
    notes: 'NCC Catalan cam kết giao bù lô mới cùng Tone C02 vào chuyến xe ngày 12/10.',
    approvalNotes: 'Duyệt phương án đổi lô mới cùng quy cách. Yêu cầu kho kiểm tra kỹ Calibre C2 trước khi nhập kho.',
    exchangeRequirement: 'Đổi bù 30 hộp gạch Catalan Porcelain 60x120 Calibre C2 chuẩn',
    evidencePhotos: [
      {
        id: 'ev-10',
        title: 'Rạn nứt men viền khổ lớn 60x120',
        description: 'Vết nứt chân chim góc cạnh do sốc nhiệt làm nứt lớp men bóng kính khi ép phôi',
        defectSeverity: 'major',
        tag: 'Rạn nứt men',
      },
    ],
    items: [
      {
        id: 'ret-i-5',
        productId: 'prod-09',
        productSku: 'GK-CAT-6012-P03',
        productName: 'Gạch Catalan Khổ Lớn Porcelain 60x120',
        lotNumber: 'LOT-CAT-202606-C02',
        colorTone: 'C02 (Vân mây Carrara)',
        calibre: 'C2',
        sqmPerBox: 1.44,
        boxesCount: 30,
        totalSqm: 43.2,
        stockQty: 30,
        requestedQty: 30,
        approvedQty: 30,
        unit: 'Hộp (1.44 m²)',
        unitPrice: 520000,
        totalItemValue: 15600000,
        defectType: 'glaze_crack',
        defectTypeLabel: 'Rạn nứt men sốc nhiệt',
        defectSeverity: 'major',
        palletNo: 'PL-CAT-02',
        reason: 'Rạn nứt men chân chim góc cạnh do sốc nhiệt trong lò nung nhà máy',
      },
    ],
  },
  {
    id: 'ret-06',
    code: 'YCTH-2026-0009',
    supplierName: 'Công ty Cổ phần Tập đoàn Prime',
    supplierCode: 'NCC-PRI',
    createdAt: '25/09/2026 16:30',
    warehouseName: 'Kho Đông Anh',
    warehouseZone: 'Bãi Dỡ Hàng Xe Nâng',
    status: 'rejected',
    returnTotalValue: 6200000,
    supplierDefectRate90d: 1.1,
    previousReturnsCount: 1,
    kcsInspector: 'Lê Văn Thắng (KCS Kho Đông Anh)',
    kcsReportCode: 'BBKĐ-2026-0028',
    supplierTotalDebt: 890000000,
    rejectionReason: 'Biên bản xác định lỗi do xe nâng nội bộ va quệt góc pallet tại bãi dỡ hàng Kho Đông Anh sau khi đã ký nhận đủ với lái xe nhà máy. Kho làm thủ tục xuất hủy nội bộ, không chuyển trả NCC.',
    evidencePhotos: [
      {
        id: 'ev-11',
        title: 'Vết va quệt càng xe nâng kho',
        description: 'Vết rách bao bì và vỡ góc khớp với kích thước bản càng xe nâng Toyota số 2',
        defectSeverity: 'minor',
        tag: 'Lỗi nội bộ',
      },
    ],
    items: [
      {
        id: 'ret-i-6',
        productId: 'prod-01',
        productSku: 'GK-PRI-8080-A1',
        productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng 80x80',
        lotNumber: 'LOT-PRI-202608-B08',
        colorTone: 'B08',
        calibre: 'C2',
        sqmPerBox: 1.92,
        boxesCount: 16,
        totalSqm: 30.72,
        stockQty: 16,
        requestedQty: 16,
        unit: 'Hộp (1.92 m²)',
        unitPrice: 387500,
        totalItemValue: 6200000,
        defectType: 'chipping',
        defectTypeLabel: 'Bể vỡ va quệt càng nâng',
        defectSeverity: 'minor',
        palletNo: 'PL-PRI-09',
        reason: 'Vỡ cạnh hộp do va quệt xe nâng nội bộ kho trong quá trình sắp xếp pallet',
      },
    ],
  },
];

const DEFAULT_TRANSFERS: StockTransfer[] = [
  {
    id: 'tr-01',
    code: 'CK-2026-0105',
    fromWarehouse: 'Kho Hà Nội (Kho Tổng)',
    toWarehouse: 'Kho Đông Anh',
    transferDate: '07/10/2026 08:30',
    senderName: 'Trần Văn Mạnh (Thủ kho xuất)',
    receiverName: 'Phạm Quốc Hưng (Thủ kho nhận)',
    exportDate: '07/10/2026 08:30',
    receiveDate: '07/10/2026 09:45',
    driverName: 'Nguyễn Văn Hùng',
    driverPhone: '0912.834.567',
    vehiclePlate: '29C-842.15',
    vehicleType: 'Xe tải Isuzu 2.5T có bạt thùng lót đệm',
    distanceKm: 24,
    departureTime: '07/10/2026 08:30',
    arrivalTime: '07/10/2026 09:45',
    totalBoxes: 120,
    totalSqm: 216.0,
    totalValue: 56400000,
    status: 'discrepancy_pending',
    discrepancyHistoryCount90d: 2,
    cumulativeDiscrepancyValue: 8450000,
    evidencePhotos: [
      {
        id: 'tev-01',
        title: 'Đổ thùng vỡ góc pallet tại sàn xe',
        description: 'Dây đai chằng pallet số 2 bị đứt khi xe phanh gấp trên cầu Thăng Long, 4 hộp rơi xuống sàn xe vỡ nát',
        tag: 'Vỡ do vận chuyển',
      },
      {
        id: 'tev-02',
        title: 'Biên bản đồng kiểm tài xế & thủ kho',
        description: 'Tài xế Nguyễn Văn Hùng xác nhận sự cố và ký biên bản giao nhận thiếu 4 hộp gạch',
        tag: 'Biên bản hiện trường',
      },
    ],
    discrepancy: {
      productSku: 'GK-PRI-8080-A1',
      productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng 80x80',
      lotNumber: 'LOT-PRI-202608-B08',
      colorTone: 'B08',
      calibre: 'C2',
      exportQty: 100,
      importQty: 96,
      diffQty: -4, // thiếu 4 hộp
      diffValue: 1881600, // 4 hộp x 1.92 m² x 245,000đ
      reason: 'Xe tải phanh gấp tránh xe máy trên cầu Thăng Long làm đứt đai pallet, vỡ 4 hộp gạch',
      proposal: 'Ghi nhận vỡ do vận chuyển (chuyển 4 hộp sang Khu Hàng Hư Hỏng Kho Đông Anh), tài xế hỗ trợ 50%',
      faultParty: 'transporter',
    },
    items: [
      {
        id: 'tri-01',
        productSku: 'GK-PRI-8080-A1',
        productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng 80x80',
        lotNumber: 'LOT-PRI-202608-B08',
        colorTone: 'B08',
        calibre: 'C2',
        sqmPerBox: 1.92,
        exportBoxes: 100,
        importBoxes: 96,
        diffBoxes: -4,
        totalSqm: 192.0,
        unitPrice: 470400,
        diffValue: 1881600,
        palletNo: 'PL-PRI-08',
        sourceLocation: 'K1-A-01-02',
        destLocation: 'K2-B-01-01',
        note: 'Vỡ 4 hộp do đứt đai pallet thùng xe',
        reason: 'Vỡ 4 hộp do đứt đai pallet thùng xe',
      },
      {
        id: 'tri-02',
        productSku: 'GO-PRI-3060-B02',
        productName: 'Gạch Ốp Tường Prime Men Bóng 30x60',
        lotNumber: 'LOT-PRI-202606-W04',
        colorTone: 'W01',
        calibre: 'C1',
        sqmPerBox: 1.44,
        exportBoxes: 20,
        importBoxes: 20,
        diffBoxes: 0,
        totalSqm: 28.8,
        unitPrice: 196000,
        diffValue: 0,
        palletNo: 'PL-PRI-02',
        sourceLocation: 'K1-A-02-03',
        destLocation: 'K2-B-02-05',
        note: 'Đủ số lượng nguyên vẹn',
      },
    ],
  },
  {
    id: 'tr-02',
    code: 'CK-2026-0108',
    fromWarehouse: 'Kho Hà Nội (Kho Tổng)',
    toWarehouse: 'Kho Hà Đông',
    transferDate: '08/10/2026 14:00',
    senderName: 'Trần Văn Mạnh (Thủ kho xuất)',
    receiverName: 'Đặng Tuấn Anh (Thủ kho nhận)',
    exportDate: '08/10/2026 14:00',
    receiveDate: '08/10/2026 14:50',
    driverName: 'Trần Đình Trọng',
    driverPhone: '0988.234.901',
    vehiclePlate: '29H-631.82',
    vehicleType: 'Xe tải Hyundai 3.5T mui bạt',
    distanceKm: 16,
    departureTime: '08/10/2026 14:00',
    arrivalTime: '08/10/2026 14:50',
    totalBoxes: 150,
    totalSqm: 216.0,
    totalValue: 72000000,
    status: 'discrepancy_pending',
    discrepancyHistoryCount90d: 1,
    cumulativeDiscrepancyValue: 1152000,
    evidencePhotos: [
      {
        id: 'tev-03',
        title: 'Camera bốc hàng bãi xuất kho Tổng',
        description: 'Trích xuất camera bãi xuất kho Tổng lúc 13:45 cho thấy xe nâng chỉ đưa lên 78 hộp gạch thay vì 80 hộp',
        tag: 'Camera giám sát',
      },
    ],
    discrepancy: {
      productSku: 'GK-VGC-8080-A1',
      productName: 'Gạch Granite Viglacera Platinum Kháng Khuẩn 80x80',
      lotNumber: 'LOT-VGC-202607-P01',
      colorTone: 'V04',
      calibre: 'C3',
      exportQty: 80,
      importQty: 78,
      diffQty: -2,
      diffValue: 1152000,
      reason: 'Thủ kho Kho Tổng bốc thiếu 2 hộp tại ô kệ K1 lúc mưa giông bốc vội, tài xế không đồng kiểm số lượng',
      proposal: 'Ghi nhận thất thoát tại kho nguồn (Kho Tổng xuất bù 2 hộp vào chuyến xe sáng mai)',
      faultParty: 'source_warehouse',
    },
    items: [
      {
        id: 'tri-03',
        productSku: 'GK-VGC-8080-A1',
        productName: 'Gạch Granite Viglacera Platinum Kháng Khuẩn 80x80',
        lotNumber: 'LOT-VGC-202607-P01',
        colorTone: 'V04',
        calibre: 'C3',
        sqmPerBox: 1.44,
        exportBoxes: 80,
        importBoxes: 78,
        diffBoxes: -2,
        totalSqm: 115.2,
        unitPrice: 576000,
        diffValue: 1152000,
        palletNo: 'PL-VGC-05',
        reason: 'Bốc thiếu 2 hộp tại kệ K1 kho xuất',
      },
    ],
  },
  {
    id: 'tr-03',
    code: 'CK-2026-0110',
    fromWarehouse: 'Kho Đông Anh',
    toWarehouse: 'Kho Long Biên',
    transferDate: '08/10/2026 10:15',
    driverName: 'Lê Văn Cường',
    driverPhone: '0973.541.229',
    vehiclePlate: '29D-445.71',
    vehicleType: 'Xe tải Hino 5T chuyên dụng chở gạch',
    distanceKm: 18,
    departureTime: '08/10/2026 10:15',
    arrivalTime: '08/10/2026 11:10',
    totalBoxes: 90,
    totalSqm: 129.6,
    totalValue: 46800000,
    status: 'discrepancy_pending',
    discrepancyHistoryCount90d: 1,
    cumulativeDiscrepancyValue: 0,
    evidencePhotos: [
      {
        id: 'tev-04',
        title: 'Tem nhãn bao bì sai Calibre C3',
        description: 'Vỏ hộp in Calibre C3 (lệch 2mm so với Calibre C2 của đơn hàng dự án)',
        tag: 'Sai Calibre',
      },
    ],
    discrepancy: {
      productSku: 'GK-CAT-6012-P03',
      productName: 'Gạch Catalan Khổ Lớn Porcelain 60x120',
      lotNumber: 'LOT-CAT-202606-C03',
      colorTone: 'C02',
      calibre: 'C3',
      exportQty: 30,
      importQty: 0,
      diffQty: -30,
      diffValue: 15600000,
      reason: 'Lệnh điều chuyển yêu cầu Calibre C2 chuẩn dự án, kho nguồn xuất nhầm Lô Calibre C3. Kho Long Biên từ chối nhập',
      proposal: 'Yêu cầu chuyển trả ngược lại Kho Đông Anh để xuất đúng lô Calibre C2 chuẩn',
      faultParty: 'source_warehouse',
    },
    items: [
      {
        id: 'tri-04',
        productSku: 'GK-CAT-6012-P03',
        productName: 'Gạch Catalan Khổ Lớn Porcelain 60x120',
        lotNumber: 'LOT-CAT-202606-C03',
        colorTone: 'C02',
        calibre: 'C3',
        sqmPerBox: 1.44,
        exportBoxes: 30,
        importBoxes: 0,
        diffBoxes: -30,
        totalSqm: 43.2,
        unitPrice: 520000,
        diffValue: 15600000,
        palletNo: 'PL-CAT-04',
        reason: 'Nhầm lô Calibre C3 thay vì C2',
      },
    ],
  },
  {
    id: 'tr-04',
    code: 'CK-2026-0098',
    fromWarehouse: 'Kho Đông Anh',
    toWarehouse: 'Kho Hà Nội (Kho Tổng)',
    transferDate: '28/09/2026 09:00',
    driverName: 'Nguyễn Văn Hùng',
    driverPhone: '0912.834.567',
    vehiclePlate: '29C-842.15',
    vehicleType: 'Xe tải Isuzu 2.5T',
    distanceKm: 24,
    departureTime: '28/09/2026 09:00',
    arrivalTime: '28/09/2026 10:15',
    totalBoxes: 80,
    totalSqm: 115.2,
    totalValue: 38400000,
    status: 'completed',
    discrepancyHistoryCount90d: 0,
    cumulativeDiscrepancyValue: 0,
  },
  {
    id: 'tr-05',
    code: 'CK-2026-0095',
    fromWarehouse: 'Kho Hà Nội (Kho Tổng)',
    toWarehouse: 'Kho Long Biên',
    transferDate: '25/09/2026 13:30',
    driverName: 'Trần Đình Trọng',
    driverPhone: '0988.234.901',
    vehiclePlate: '29H-631.82',
    vehicleType: 'Xe tải Hyundai 3.5T',
    distanceKm: 14,
    departureTime: '25/09/2026 13:30',
    arrivalTime: '25/09/2026 14:15',
    totalBoxes: 160,
    totalSqm: 230.4,
    totalValue: 64000000,
    status: 'completed',
    createdAdjustmentCode: 'ĐCK-2026-0088',
    approvalNotes: 'Đã duyệt ghi nhận vỡ 3 hộp trong quá trình vận chuyển. Kế toán đã hạch toán tài khoản Chi phí hư hỏng hàng bán.',
    discrepancy: {
      productSku: 'GO-PRI-3060-B02',
      productName: 'Gạch Ốp Tường Prime Men Bóng 30x60',
      lotNumber: 'LOT-PRI-202606-W04',
      exportQty: 60,
      importQty: 57,
      diffQty: -3,
      diffValue: 588000,
      resolvedType: 'transit_damage',
      reason: 'Đổ thùng khi xe lên dốc cầu Chương Dương',
      proposal: 'Chuyển hàng hư hỏng',
    },
    discrepancyHistoryCount90d: 1,
    cumulativeDiscrepancyValue: 588000,
  },
  {
    id: 'tr-06',
    code: 'CK-2026-0091',
    fromWarehouse: 'Kho Hà Nội (Kho Tổng)',
    toWarehouse: 'Kho Đông Anh',
    transferDate: '20/09/2026 15:45',
    driverName: 'Lê Văn Cường',
    driverPhone: '0973.541.229',
    vehiclePlate: '29D-445.71',
    vehicleType: 'Xe tải Hino 5T',
    distanceKm: 24,
    departureTime: '20/09/2026 15:45',
    arrivalTime: '20/09/2026 17:00',
    totalBoxes: 140,
    totalSqm: 201.6,
    totalValue: 52000000,
    status: 'rejected',
    rejectionReason: 'Báo thiếu 10 hộp gạch nhưng không có biên bản ký xác nhận đồng kiểm của lái xe. Yêu cầu hai đầu kho trích xuất camera bốc dỡ đếm lại lần 2.',
    discrepancyHistoryCount90d: 2,
    cumulativeDiscrepancyValue: 4500000,
    discrepancy: {
      productSku: 'GK-DT-6060-A1',
      productName: 'Gạch Ngoại Thất Đồng Tâm Cotto 60x60',
      lotNumber: 'LOT-DT-202605-D02',
      exportQty: 70,
      importQty: 60,
      diffQty: -10,
      diffValue: 2520000,
      reason: 'Kho nhận đếm thiếu 10 hộp so với phiếu xuất',
      proposal: 'Yêu cầu đếm lại',
    },
    items: [
      {
        id: 'tri-06',
        productSku: 'GK-DT-6060-A1',
        productName: 'Gạch Ngoại Thất Đồng Tâm Cotto 60x60',
        lotNumber: 'LOT-DT-202605-D02',
        colorTone: 'D02',
        calibre: 'C1',
        sqmPerBox: 1.44,
        exportBoxes: 70,
        importBoxes: 60,
        diffBoxes: -10,
        totalSqm: 100.8,
        unitPrice: 252000,
        diffValue: 2520000,
        palletNo: 'PL-DT-01',
        sourceLocation: 'K1-B-01-02',
        destLocation: 'K2-A-01-01',
        note: 'Yêu cầu đếm lại',
        reason: 'Kho nhận đếm thiếu 10 hộp so với phiếu xuất',
      },
    ],
  },
  {
    id: 'tr-07',
    code: 'CK-2026-0112',
    fromWarehouse: 'Kho Hà Nội (Kho Tổng)',
    toWarehouse: 'Kho Đông Anh',
    transferDate: '11/10/2026 09:00',
    senderName: 'Trần Văn Mạnh (Thủ kho xuất)',
    driverName: 'Nguyễn Văn Hùng',
    driverPhone: '0912.834.567',
    vehiclePlate: '29C-842.15',
    vehicleType: 'Xe tải Isuzu 2.5T có bạt thùng lót đệm',
    distanceKm: 24,
    totalBoxes: 50,
    totalSqm: 72.0,
    totalValue: 24000000,
    status: 'draft',
    discrepancyHistoryCount90d: 0,
    cumulativeDiscrepancyValue: 0,
    items: [
      {
        id: 'tri-07',
        productSku: 'GK-PRI-8080-A1',
        productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng 80x80',
        lotNumber: 'LOT-PRI-202608-B08',
        colorTone: 'B08',
        calibre: 'C2',
        sqmPerBox: 1.44,
        exportBoxes: 50,
        importBoxes: 0,
        diffBoxes: 0,
        totalSqm: 72.0,
        unitPrice: 480000,
        diffValue: 0,
        palletNo: 'PL-PRI-12',
        sourceLocation: 'K1-A-01-02',
        destLocation: 'K2-B-01-01',
        note: 'Chuyển hàng bổ sung kho chi nhánh',
      },
    ],
  },
  {
    id: 'tr-08',
    code: 'CK-2026-0114',
    fromWarehouse: 'Kho Hà Nội (Kho Tổng)',
    toWarehouse: 'Kho Đông Anh',
    transferDate: '11/10/2026 10:30',
    senderName: 'Trần Văn Mạnh (Thủ kho xuất)',
    exportDate: '11/10/2026 10:35',
    driverName: 'Trần Đình Trọng',
    driverPhone: '0988.234.901',
    vehiclePlate: '29H-631.82',
    vehicleType: 'Xe tải Hyundai 3.5T',
    distanceKm: 24,
    departureTime: '11/10/2026 10:35',
    totalBoxes: 60,
    totalSqm: 86.4,
    totalValue: 31200000,
    status: 'in_transit',
    discrepancyHistoryCount90d: 0,
    cumulativeDiscrepancyValue: 0,
    items: [
      {
        id: 'tri-08',
        productSku: 'GK-VGC-8080-A1',
        productName: 'Gạch Granite Viglacera Platinum Kháng Khuẩn 80x80',
        lotNumber: 'LOT-VGC-202607-P01',
        colorTone: 'V04',
        calibre: 'C3',
        sqmPerBox: 1.44,
        exportBoxes: 60,
        importBoxes: 0,
        diffBoxes: 0,
        totalSqm: 86.4,
        unitPrice: 520000,
        diffValue: 0,
        palletNo: 'PL-VGC-05',
        sourceLocation: 'K1-B-02-01',
        destLocation: 'K2-A-02-04',
        note: 'Đang vận chuyển trên đường',
      },
    ],
  },
];

const DEFAULT_WAREHOUSES: Warehouse[] = [
  {
    id: 'wh-01',
    code: 'KHO-HN',
    name: 'Kho Hà Nội (Kho Tổng)',
    address: 'Km 12 Đường Ngọc Hồi, Thanh Trì, Hà Nội',
    zones: ['Khu K1 (Gạch lát nền)', 'Khu K2 (Gạch bóng kiếng)', 'Bãi lưu ngoài trời', 'Khu cách ly'],
  },
  {
    id: 'wh-02',
    code: 'KHO-DA',
    name: 'Kho Đông Anh',
    address: 'KCN Thăng Long, Đông Anh, Hà Nội',
    zones: ['Khu A (Gạch ốp tường)', 'Khu B (Gạch ngoại thất)', 'Khu hàng lỗi'],
  },
  {
    id: 'wh-03',
    code: 'KHO-LB',
    name: 'Kho Long Biên',
    address: 'Số 45 Cổ Linh, Long Biên, Hà Nội',
    zones: ['Khu A (Gạch khổ lớn)', 'Khu B (Gạch vi tinh)', 'Bãi B2 (Lát sân)'],
  },
  {
    id: 'wh-04',
    code: 'KHO-HD',
    name: 'Kho Hà Đông',
    address: 'Cụm CN Yên Nghĩa, Hà Đông, Hà Nội',
    zones: ['Khu K1 (Gạch lát sân vườn)', 'Khu K2 (Gạch granite)'],
  },
];

const DEFAULT_LOCATIONS: WarehouseLocation[] = [
  {
    id: 'loc-01',
    code: 'K1-A-01-02',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    zone: 'Khu K1 (Gạch lát nền)',
    type: 'pallet_rack',
    capacityPallets: 8,
    maxWeightKg: 16000,
    pickOrder: 1,
    allowMixProducts: true,
    allowMixLots: false, // Tránh nhầm tone
    currentBoxes: 650,
    currentSqm: 1248,
    fillPercent: 81,
    status: 'active',
  },
  {
    id: 'loc-k1-a-01',
    code: 'K1-A-01-05',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    zone: 'Khu K1 (Gạch lát nền)',
    type: 'pallet_rack',
    capacityPallets: 8,
    maxWeightKg: 16000,
    pickOrder: 1,
    allowMixProducts: true,
    allowMixLots: false,
    currentBoxes: 190,
    currentSqm: 273.6,
    fillPercent: 70,
    status: 'active',
  },
  {
    id: 'loc-02',
    code: 'K1-B-02-01',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    zone: 'Khu K1 (Gạch lát nền)',
    type: 'pallet_rack',
    capacityPallets: 8,
    maxWeightKg: 16000,
    pickOrder: 2,
    allowMixProducts: true,
    allowMixLots: false,
    currentBoxes: 480,
    currentSqm: 921.6,
    fillPercent: 60,
    status: 'active',
  },
  {
    id: 'loc-03',
    code: 'K2-B-02-01',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    zone: 'Khu K2 (Gạch bóng kiếng)',
    type: 'pallet_rack',
    capacityPallets: 10,
    maxWeightKg: 20000,
    pickOrder: 3,
    allowMixProducts: true,
    allowMixLots: false,
    currentBoxes: 833,
    currentSqm: 1200,
    fillPercent: 83,
    status: 'active',
  },
  {
    id: 'loc-04',
    code: 'K2-A-01-04',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    zone: 'Khu K2 (Gạch bóng kiếng)',
    type: 'pallet_rack',
    capacityPallets: 8,
    maxWeightKg: 16000,
    pickOrder: 4,
    allowMixProducts: true,
    allowMixLots: false,
    currentBoxes: 560,
    currentSqm: 806.4,
    fillPercent: 70,
    status: 'active',
  },
  {
    id: 'loc-05',
    code: 'BAI-NT-01',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    zone: 'Bãi lưu ngoài trời',
    type: 'floor',
    capacityPallets: 12,
    maxWeightKg: 24000,
    pickOrder: 5,
    allowMixProducts: true,
    allowMixLots: false,
    currentBoxes: 450,
    currentSqm: 648,
    fillPercent: 45,
    status: 'active',
  },
  {
    id: 'loc-06',
    code: 'CL-01-01',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    zone: 'Khu cách ly',
    type: 'quarantine',
    capacityPallets: 4,
    maxWeightKg: 8000,
    pickOrder: 6,
    allowMixProducts: true,
    allowMixLots: true,
    currentBoxes: 0,
    currentSqm: 0,
    fillPercent: 0,
    status: 'active',
  },
  {
    id: 'loc-07',
    code: 'K1-C-01-01',
    warehouseId: 'wh-02',
    warehouseName: 'Kho Đông Anh',
    zone: 'Khu A (Gạch ốp tường)',
    type: 'pallet_rack',
    capacityPallets: 4,
    maxWeightKg: 8000,
    pickOrder: 7,
    allowMixProducts: true,
    allowMixLots: false,
    currentBoxes: 55,
    currentSqm: 79.2,
    fillPercent: 25,
    status: 'active',
  },
  {
    id: 'loc-08',
    code: 'KHO-DA-B1',
    warehouseId: 'wh-02',
    warehouseName: 'Kho Đông Anh',
    zone: 'Khu B (Gạch ngoại thất)',
    type: 'floor',
    capacityPallets: 8,
    maxWeightKg: 16000,
    pickOrder: 8,
    allowMixProducts: true,
    allowMixLots: false,
    currentBoxes: 320,
    currentSqm: 460.8,
    fillPercent: 40,
    status: 'active',
  },
  {
    id: 'loc-09',
    code: 'KL-01-01',
    warehouseId: 'wh-02',
    warehouseName: 'Kho Đông Anh',
    zone: 'Khu hàng lỗi',
    type: 'defect',
    capacityPallets: 2,
    maxWeightKg: 4000,
    pickOrder: 99,
    allowMixProducts: true,
    allowMixLots: true,
    currentBoxes: 20,
    currentSqm: 28.8,
    fillPercent: 50,
    status: 'active',
  },
  {
    id: 'loc-10',
    code: 'KHO-LB-A-02',
    warehouseId: 'wh-03',
    warehouseName: 'Kho Long Biên',
    zone: 'Khu A (Gạch khổ lớn)',
    type: 'pallet_rack',
    capacityPallets: 8,
    maxWeightKg: 16000,
    pickOrder: 9,
    allowMixProducts: true,
    allowMixLots: false,
    currentBoxes: 400,
    currentSqm: 576,
    fillPercent: 50,
    status: 'active',
  },
  {
    id: 'loc-11',
    code: 'BAI-B2-01',
    warehouseId: 'wh-03',
    warehouseName: 'Kho Long Biên',
    zone: 'Bãi B2 (Lát sân)',
    type: 'yard',
    capacityPallets: 10,
    maxWeightKg: 20000,
    pickOrder: 10,
    allowMixProducts: true,
    allowMixLots: false,
    currentBoxes: 0,
    currentSqm: 0,
    fillPercent: 0,
    status: 'active',
  },
  {
    id: 'loc-12',
    code: 'KHO-HD-K1-01',
    warehouseId: 'wh-04',
    warehouseName: 'Kho Hà Đông',
    zone: 'Khu K1 (Gạch lát sân vườn)',
    type: 'pallet_rack',
    capacityPallets: 8,
    maxWeightKg: 16000,
    pickOrder: 11,
    allowMixProducts: true,
    allowMixLots: false,
    currentBoxes: 520,
    currentSqm: 748.8,
    fillPercent: 65,
    status: 'active',
  },
  {
    id: 'loc-13',
    code: 'KL-HN-01',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    zone: 'Khu hàng lỗi',
    type: 'defect',
    capacityPallets: 4,
    maxWeightKg: 8000,
    pickOrder: 99,
    allowMixProducts: true,
    allowMixLots: true,
    currentBoxes: 15,
    currentSqm: 21.6,
    fillPercent: 25,
    status: 'active',
  },
];

const DEFAULT_STOCKTAKES: StocktakeAudit[] = [
  {
    id: 'st-01',
    code: 'KK-2026-Q3-HN',
    title: 'Kiểm kê toàn diện định kỳ Quý III/2026 – Kho Hà Nội (Kho Tổng)',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    type: 'all',
    scope: 'Toàn bộ 4 phân khu K1, K2, Bãi ngoài trời và Khu cách ly kiểm định',
    cutOffTime: '30/09/2026 18:00',
    countStartDate: '01/10/2026 08:00',
    managerName: 'Nguyễn Văn Hùng (Trưởng kho)',
    participants: ['Lê Tuấn (Tổ 1)', 'Trần Quân (Tổ 2)', 'Vũ Nam (Giám sát KCS)'],
    blindCount: true,
    countTimes: 2,
    lockTransactions: true,
    totalLines: 154,
    totalProducts: 48,
    estValue: 2450000000,
    accuracyRatePercent: 98.4,
    discrepancyLinesCount: 5,
    totalDiffValue: -3074400,
    status: 'completed',
    adjustmentCreated: true,
    adjustmentCode: 'YCĐC-2026-0027',
    items: [
      {
        id: 'ski-01',
        productSku: 'GK-PRI-8080-A1',
        productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng 80x80',
        lotNumber: 'LOT-PRI-202608-B08',
        colorTone: 'B08',
        calibre: 'C2',
        locationCode: 'K1-A-01-02',
        sqmPerBox: 1.92,
        bookBoxes: 50,
        count1Boxes: 48,
        count2Boxes: 48,
        finalActualBoxes: 48,
        diffBoxes: -2,
        diffSqm: -3.84,
        costPrice: 470400,
        diffValue: -940800,
        status: 'short',
        defectReason: 'Vỡ 2 hộp góc pallet khi xe nâng xếp chồng kệ cao',
      },
      {
        id: 'ski-02',
        productSku: 'GK-VGC-8080-A1',
        productName: 'Gạch Granite Viglacera Platinum Kháng Khuẩn 80x80',
        lotNumber: 'LOT-VGC-202607-P01',
        colorTone: 'V04',
        calibre: 'C3',
        locationCode: 'K1-B-02-01',
        sqmPerBox: 1.44,
        bookBoxes: 80,
        count1Boxes: 78,
        count2Boxes: 78,
        finalActualBoxes: 78,
        diffBoxes: -2,
        diffSqm: -2.88,
        costPrice: 552960,
        diffValue: -1105920,
        status: 'short',
        defectReason: 'Rạn nứt chân chim 2 hộp do ngấm nước mái dột bãi K1',
      },
      {
        id: 'ski-03',
        productSku: 'GO-PRI-3060-B02',
        productName: 'Gạch Ốp Tường Prime Men Bóng Vân Mây 30x60',
        lotNumber: 'LOT-PRI-202606-W04',
        colorTone: 'W01',
        calibre: 'C1',
        locationCode: 'K2-A-01-04',
        sqmPerBox: 1.44,
        bookBoxes: 120,
        count1Boxes: 122,
        count2Boxes: 122,
        finalActualBoxes: 122,
        diffBoxes: 2,
        diffSqm: 2.88,
        costPrice: 282240,
        diffValue: 564480,
        status: 'over',
        defectReason: 'Thừa 2 hộp do đợt nhập PO-PRI trước đếm sót ở góc trong',
      },
      {
        id: 'ski-04',
        productSku: 'GK-DT-6060-A1',
        productName: 'Gạch Ngoại Thất Đồng Tâm Chống Trơn Cotto 60x60',
        lotNumber: 'LOT-DT-202605-D02',
        colorTone: 'T02',
        calibre: 'C2',
        locationCode: 'BAI-NT-01',
        sqmPerBox: 1.44,
        bookBoxes: 60,
        count1Boxes: 57,
        count2Boxes: 57,
        finalActualBoxes: 57,
        diffBoxes: -3,
        diffSqm: -4.32,
        costPrice: 362880,
        diffValue: -1088640,
        status: 'short',
        defectReason: 'Mẻ góc khi kéo pallet ngoài trời mưa',
      },
      {
        id: 'ski-01e',
        productSku: 'GK-CAT-6012-A1',
        productName: 'Gạch Catalan Khổ Lớn Porcelain Kháng Khuẩn 60x120',
        lotNumber: 'LOT-CAT-202606-C03',
        colorTone: 'C02',
        calibre: 'C3',
        locationCode: 'K2-B-02-01',
        sqmPerBox: 1.44,
        bookBoxes: 100,
        count1Boxes: 100,
        count2Boxes: 100,
        finalActualBoxes: 100,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 520000,
        diffValue: 0,
        status: 'matched',
      },
      {
        id: 'ski-01f',
        productSku: 'GK-EUR-6060-M01',
        productName: 'Gạch Men Eurotile Mộc Châu Kháng Bám Bẩn 60x60',
        lotNumber: 'LOT-EUR-202607-M01',
        colorTone: 'M01',
        calibre: 'C2',
        locationCode: 'K1-B-02-01',
        sqmPerBox: 1.44,
        bookBoxes: 90,
        count1Boxes: 89,
        count2Boxes: 89,
        finalActualBoxes: 89,
        diffBoxes: -1,
        diffSqm: -1.44,
        costPrice: 252000,
        diffValue: -252000,
        status: 'short',
        defectReason: 'Bể góc bao bì khi dỡ kiện pallet trên xe nâng',
      },
    ],
  },
  {
    id: 'st-02',
    code: 'KK-2026-M10-DA',
    title: 'Kiểm kê xoay vòng Khu Gạch Ngoại Thất & Ốp Tường – Kho Đông Anh',
    warehouseName: 'Kho Đông Anh',
    type: 'category',
    scope: 'Khu A (Gạch ốp tường) và Khu B (Gạch ngoại thất Cotto)',
    cutOffTime: '06/10/2026 17:00',
    countStartDate: '07/10/2026 08:00',
    managerName: 'Lê Minh Tuấn',
    participants: ['Đỗ Hưng (Tổ 1)', 'Vũ Đình Toàn (Tổ 2)'],
    blindCount: true,
    countTimes: 2,
    lockTransactions: true,
    totalLines: 36,
    totalProducts: 14,
    estValue: 480000000,
    accuracyRatePercent: 96.8,
    discrepancyLinesCount: 2,
    totalDiffValue: -864000,
    status: 'in_progress',
    items: [
      {
        id: 'ski-05',
        productSku: 'GK-DT-6060-A1',
        productName: 'Gạch Ngoại Thất Đồng Tâm Chống Trơn Cotto 60x60',
        lotNumber: 'LOT-DT-202605-D02',
        colorTone: 'T02',
        calibre: 'C2',
        locationCode: 'KHO-DA-B1',
        sqmPerBox: 1.44,
        bookBoxes: 40,
        count1Boxes: 38,
        count2Boxes: 38,
        finalActualBoxes: 38,
        diffBoxes: -2,
        diffSqm: -2.88,
        costPrice: 362880,
        diffValue: -725760,
        status: 'short',
        defectReason: 'Thiếu 2 hộp do xe nâng va chạm bục bao bì',
      },
      {
        id: 'ski-05b',
        productSku: 'GO-PRI-3060-B02',
        productName: 'Gạch Ốp Tường Prime Men Bóng Vân Mây 30x60',
        lotNumber: 'LOT-PRI-202606-W04',
        colorTone: 'W01',
        calibre: 'C1',
        locationCode: 'K1-C-01-01',
        sqmPerBox: 1.44,
        bookBoxes: 50,
        count1Boxes: 49,
        count2Boxes: 49,
        finalActualBoxes: 49,
        diffBoxes: -1,
        diffSqm: -1.44,
        costPrice: 138240,
        diffValue: -138240,
        status: 'short',
        defectReason: 'Mẻ góc 1 hộp trong quá trình xếp chồng kệ',
      },
      {
        id: 'ski-05c',
        productSku: 'GK-VGC-8080-A1',
        productName: 'Gạch Granite Viglacera Platinum Kháng Khuẩn 80x80',
        lotNumber: 'LOT-VGC-202607-P01',
        colorTone: 'V04',
        calibre: 'C3',
        locationCode: 'K1-C-01-01',
        sqmPerBox: 1.44,
        bookBoxes: 35,
        count1Boxes: 35,
        count2Boxes: 35,
        finalActualBoxes: 35,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 552960,
        diffValue: 0,
        status: 'matched',
      },
      {
        id: 'ski-05d',
        productSku: 'GO-VGC-3060-M01',
        productName: 'Gạch Ốp Tường Viglacera Men Matt Chống Bám Bẩn 30x60',
        lotNumber: 'LOT-VGC-202608-M02',
        colorTone: 'M02',
        calibre: 'C1',
        locationCode: 'K1-C-01-01',
        sqmPerBox: 1.44,
        bookBoxes: 60,
        count1Boxes: 60,
        count2Boxes: 60,
        finalActualBoxes: 60,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 185000,
        diffValue: 0,
        status: 'matched',
      },
      {
        id: 'ski-05e',
        productSku: 'GK-CAT-6060-T01',
        productName: 'Gạch Lát Nền Catalan Ceramic Chống Trơn 60x60',
        lotNumber: 'LOT-CAT-202607-T01',
        colorTone: 'T01',
        calibre: 'C2',
        locationCode: 'KHO-DA-B1',
        sqmPerBox: 1.44,
        bookBoxes: 45,
        count1Boxes: 45,
        count2Boxes: 45,
        finalActualBoxes: 45,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 220000,
        diffValue: 0,
        status: 'matched',
      },
    ],
  },
  {
    id: 'st-03',
    code: 'KK-2026-Q4-K2',
    title: 'Kiểm kê đột xuất Khu Hàng Cách Ly & Khuyết Tật – Kho Hà Nội',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    type: 'zone',
    scope: 'Khu Cách Ly Kiểm Định (Ô CL-01-01 và phụ cận)',
    cutOffTime: '08/10/2026 12:00',
    countStartDate: '08/10/2026 14:00',
    managerName: 'Trần Hoàng Hải (KCS)',
    participants: ['Lê Tuấn', 'Nguyễn Văn Tuấn'],
    blindCount: true,
    countTimes: 2,
    lockTransactions: true,
    totalLines: 22,
    totalProducts: 10,
    estValue: 185000000,
    accuracyRatePercent: 100.0,
    discrepancyLinesCount: 0,
    totalDiffValue: 0,
    status: 'in_progress',
    items: [
      {
        id: 'ski-03a',
        productSku: 'GK-CAT-6012-P03',
        productName: 'Gạch Catalan Khổ Lớn Porcelain Khuyết Tật Men 60x120',
        lotNumber: 'LOT-CAT-202606-C02',
        colorTone: 'C02',
        calibre: 'C2',
        locationCode: 'CL-01-01',
        sqmPerBox: 1.44,
        bookBoxes: 25,
        count1Boxes: 25,
        count2Boxes: 25,
        finalActualBoxes: 25,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 384000,
        diffValue: 0,
        status: 'matched',
      },
      {
        id: 'ski-03b',
        productSku: 'GK-VGC-8080-DEF',
        productName: 'Gạch Granite Viglacera Platinum Lưu Kho Cách Ly 80x80',
        lotNumber: 'LOT-VGC-202607-P01',
        colorTone: 'V04',
        calibre: 'C3',
        locationCode: 'CL-01-01',
        sqmPerBox: 1.44,
        bookBoxes: 18,
        count1Boxes: 18,
        count2Boxes: 18,
        finalActualBoxes: 18,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 384000,
        diffValue: 0,
        status: 'matched',
      },
      {
        id: 'ski-03c',
        productSku: 'GK-PRI-8080-DEF',
        productName: 'Gạch Lát Nền Prime Nứt Viền Chờ Tiêu Hủy 80x80',
        lotNumber: 'LOT-PRI-202605-DEF',
        colorTone: 'B08',
        calibre: 'C2',
        locationCode: 'CL-01-01',
        sqmPerBox: 1.92,
        bookBoxes: 12,
        count1Boxes: 12,
        count2Boxes: 12,
        finalActualBoxes: 12,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 350000,
        diffValue: 0,
        status: 'matched',
      },
      {
        id: 'ski-03d',
        productSku: 'GO-DT-3060-ISO',
        productName: 'Gạch Ốp Tường Đồng Tâm Sai Lệch Tone Chờ Kiểm Tra KCS 30x60',
        lotNumber: 'LOT-DT-202607-ISO',
        colorTone: 'T99',
        calibre: 'C1',
        locationCode: 'CL-01-01',
        sqmPerBox: 1.44,
        bookBoxes: 30,
        count1Boxes: 30,
        count2Boxes: 30,
        finalActualBoxes: 30,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 195000,
        diffValue: 0,
        status: 'matched',
      },
    ],
  },
  {
    id: 'st-04',
    code: 'KK-2026-OCT-PL',
    title: 'Kế hoạch kiểm kê định kỳ Tháng 10/2026 – Kho Hà Đông',
    warehouseName: 'Kho Hà Đông',
    type: 'all',
    scope: 'Toàn bộ mặt bằng Kho Hà Đông (Khu K1 và K2)',
    cutOffTime: '15/10/2026 18:00',
    countStartDate: '16/10/2026 08:00',
    managerName: 'Phạm Quốc Bảo',
    participants: ['Nguyễn Văn Sơn', 'Đỗ Mạnh Cường'],
    blindCount: true,
    countTimes: 2,
    lockTransactions: true,
    totalLines: 72,
    totalProducts: 25,
    estValue: 890000000,
    status: 'draft',
    items: [
      {
        id: 'ski-04a',
        productSku: 'GK-PRI-8080-A1',
        productName: 'Gạch Lát Nền Prime Khắc Kim 80x80',
        lotNumber: 'LOT-PRI-202608-B08',
        colorTone: 'B08',
        calibre: 'C2',
        locationCode: 'KHO-HD-K1-01',
        sqmPerBox: 1.92,
        bookBoxes: 80,
        count1Boxes: undefined,
        count2Boxes: undefined,
        finalActualBoxes: 80,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 470400,
        diffValue: 0,
        status: 'matched',
      },
      {
        id: 'ski-04b',
        productSku: 'GO-PRI-3060-B02',
        productName: 'Gạch Ốp Tường Prime Men Bóng Vân Mây 30x60',
        lotNumber: 'LOT-PRI-202606-W04',
        colorTone: 'W01',
        calibre: 'C1',
        locationCode: 'KHO-HD-K1-01',
        sqmPerBox: 1.44,
        bookBoxes: 120,
        count1Boxes: undefined,
        count2Boxes: undefined,
        finalActualBoxes: 120,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 282240,
        diffValue: 0,
        status: 'matched',
      },
      {
        id: 'ski-04c',
        productSku: 'GK-VGC-6060-P02',
        productName: 'Gạch Granite Viglacera Vân Đá Marble 60x60',
        lotNumber: 'LOT-VGC-202608-M01',
        colorTone: 'V02',
        calibre: 'C2',
        locationCode: 'KHO-HD-K1-01',
        sqmPerBox: 1.44,
        bookBoxes: 90,
        count1Boxes: undefined,
        count2Boxes: undefined,
        finalActualBoxes: 90,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 260000,
        diffValue: 0,
        status: 'matched',
      },
      {
        id: 'ski-04d',
        productSku: 'GK-DT-6060-SAN',
        productName: 'Gạch Lát Sân Vườn Đồng Tâm Chống Trơn 60x60',
        lotNumber: 'LOT-DT-202608-S01',
        colorTone: 'S01',
        calibre: 'C2',
        locationCode: 'KHO-HD-K1-01',
        sqmPerBox: 1.44,
        bookBoxes: 110,
        count1Boxes: undefined,
        count2Boxes: undefined,
        finalActualBoxes: 110,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 240000,
        diffValue: 0,
        status: 'matched',
      },
      {
        id: 'ski-04e',
        productSku: 'GK-CAT-6012-A1',
        productName: 'Gạch Catalan Porcelain Khổ Lớn 60x120',
        lotNumber: 'LOT-CAT-202607-C01',
        colorTone: 'C01',
        calibre: 'C3',
        locationCode: 'KHO-HD-K1-01',
        sqmPerBox: 1.44,
        bookBoxes: 50,
        count1Boxes: undefined,
        count2Boxes: undefined,
        finalActualBoxes: 50,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 510000,
        diffValue: 0,
        status: 'matched',
      },
    ],
  },
  {
    id: 'st-05',
    code: 'KK-2026-SEP-LB',
    title: 'Kiểm kê định kỳ Tháng 09/2026 – Kho Long Biên',
    warehouseName: 'Kho Long Biên',
    type: 'all',
    scope: 'Toàn bộ mặt bằng Kho Long Biên (Khu A và Khu B)',
    cutOffTime: '25/09/2026 18:00',
    countStartDate: '26/09/2026 08:00',
    managerName: 'Trịnh Thế Vinh',
    participants: ['Trần Quân', 'Lê Hữu Đạt'],
    blindCount: true,
    countTimes: 2,
    lockTransactions: true,
    totalLines: 60,
    totalProducts: 20,
    estValue: 720000000,
    accuracyRatePercent: 99.1,
    discrepancyLinesCount: 1,
    totalDiffValue: -384000,
    status: 'completed',
    adjustmentCreated: true,
    adjustmentCode: 'YCĐC-2026-0024',
    items: [
      {
        id: 'ski-05-lb',
        productSku: 'GK-VGC-8080-A1',
        productName: 'Gạch Granite Viglacera Platinum Kháng Khuẩn 80x80',
        lotNumber: 'LOT-VGC-202607-P01',
        colorTone: 'V04',
        calibre: 'C3',
        locationCode: 'KHO-LB-A-02',
        sqmPerBox: 1.44,
        bookBoxes: 40,
        count1Boxes: 39,
        count2Boxes: 39,
        finalActualBoxes: 39,
        diffBoxes: -1,
        diffSqm: -1.44,
        costPrice: 384000,
        diffValue: -384000,
        status: 'short',
        defectReason: 'Rơi vỡ 1 hộp khi dỡ pallet xe tải hạ xuống nền kho',
      },
      {
        id: 'ski-05-lb2',
        productSku: 'GK-CAT-6012-A1',
        productName: 'Gạch Catalan Khổ Lớn Porcelain Kháng Khuẩn 60x120',
        lotNumber: 'LOT-CAT-202606-C03',
        colorTone: 'C02',
        calibre: 'C3',
        locationCode: 'KHO-LB-A-02',
        sqmPerBox: 1.44,
        bookBoxes: 50,
        count1Boxes: 50,
        count2Boxes: 50,
        finalActualBoxes: 50,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 520000,
        diffValue: 0,
        status: 'matched',
      },
      {
        id: 'ski-05-lb3',
        productSku: 'GK-PRI-8080-A1',
        productName: 'Gạch Lát Nền Prime Khắc Kim 80x80',
        lotNumber: 'LOT-PRI-202608-B08',
        colorTone: 'B08',
        calibre: 'C2',
        locationCode: 'KHO-LB-A-02',
        sqmPerBox: 1.92,
        bookBoxes: 75,
        count1Boxes: 75,
        count2Boxes: 75,
        finalActualBoxes: 75,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 470400,
        diffValue: 0,
        status: 'matched',
      },
      {
        id: 'ski-05-lb4',
        productSku: 'GO-PRI-3060-B02',
        productName: 'Gạch Ốp Tường Prime Men Bóng Vân Mây 30x60',
        lotNumber: 'LOT-PRI-202606-W04',
        colorTone: 'W01',
        calibre: 'C1',
        locationCode: 'KHO-LB-A-02',
        sqmPerBox: 1.44,
        bookBoxes: 85,
        count1Boxes: 85,
        count2Boxes: 85,
        finalActualBoxes: 85,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 282240,
        diffValue: 0,
        status: 'matched',
      },
    ],
  },
  {
    id: 'st-06',
    code: 'KK-2026-M10-HN',
    title: 'Kiểm kê chuyên đề Kệ Gạch Men Vi Tinh & Khổ Lớn 60x120 – Kho Hà Nội',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    type: 'category',
    scope: 'Dãy Kệ K1-B và K1-C (Hàng gạch khổ lớn xuất nhập thường xuyên)',
    cutOffTime: '07/10/2026 18:00',
    countStartDate: '08/10/2026 08:30',
    managerName: 'Nguyễn Văn Hùng (Trưởng kho)',
    participants: ['Trần Quân (Tổ 1)', 'Vũ Nam (Giám sát KCS)'],
    blindCount: true,
    countTimes: 2,
    lockTransactions: true,
    totalLines: 46,
    totalProducts: 18,
    estValue: 860000000,
    accuracyRatePercent: 97.6,
    discrepancyLinesCount: 3,
    totalDiffValue: -2150000,
    status: 'in_progress',
    items: [
      {
        id: 'ski-06',
        productSku: 'GK-CAT-6012-A1',
        productName: 'Gạch Catalan Khổ Lớn Porcelain Kháng Khuẩn 60x120',
        lotNumber: 'LOT-CAT-202606-C03',
        colorTone: 'C02',
        calibre: 'C3',
        locationCode: 'K1-B-02-01',
        sqmPerBox: 1.44,
        bookBoxes: 60,
        count1Boxes: 58,
        count2Boxes: 58,
        finalActualBoxes: 58,
        diffBoxes: -2,
        diffSqm: -2.88,
        costPrice: 520000,
        diffValue: -1040000,
        status: 'short',
        defectReason: 'Mẻ cạnh khi bốc dỡ xe nâng kẹp pallet',
      },
      {
        id: 'ski-07',
        productSku: 'GK-VGC-8080-A1',
        productName: 'Gạch Granite Viglacera Platinum Kháng Khuẩn 80x80',
        lotNumber: 'LOT-VGC-202607-P01',
        colorTone: 'V04',
        calibre: 'C3',
        locationCode: 'K1-B-02-01',
        sqmPerBox: 1.44,
        bookBoxes: 50,
        count1Boxes: 49,
        count2Boxes: 49,
        finalActualBoxes: 49,
        diffBoxes: -1,
        diffSqm: -1.44,
        costPrice: 552960,
        diffValue: -552960,
        status: 'short',
        defectReason: 'Vỡ 1 hộp rơi khỏi pallet khi dịch chuyển vị trí kệ',
      },
      {
        id: 'ski-08',
        productSku: 'GO-PRI-3060-B02',
        productName: 'Gạch Ốp Tường Prime Men Bóng Vân Mây 30x60',
        lotNumber: 'LOT-PRI-202606-W04',
        colorTone: 'W01',
        calibre: 'C1',
        locationCode: 'K1-A-01-02',
        sqmPerBox: 1.44,
        bookBoxes: 70,
        count1Boxes: 68,
        count2Boxes: 68,
        finalActualBoxes: 68,
        diffBoxes: -2,
        diffSqm: -2.88,
        costPrice: 278520,
        diffValue: -557040,
        status: 'short',
        defectReason: 'Sai lệch số lượng bốc hàng đợt xuất kho bán lẻ ngày 06/10',
      },
      {
        id: 'ski-09',
        productSku: 'GK-PRI-6012-V01',
        productName: 'Gạch Prime Khổ Lớn Men Vi Tinh Diamond 60x120',
        lotNumber: 'LOT-PRI-202609-D01',
        colorTone: 'D01',
        calibre: 'C2',
        locationCode: 'K1-B-02-01',
        sqmPerBox: 1.44,
        bookBoxes: 80,
        count1Boxes: 80,
        count2Boxes: 80,
        finalActualBoxes: 80,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 580000,
        diffValue: 0,
        status: 'matched',
      },
      {
        id: 'ski-10',
        productSku: 'GK-EUR-6012-M02',
        productName: 'Gạch Eurotile Khổ Lớn Vân Xi Măng Bê Tông 60x120',
        lotNumber: 'LOT-EUR-202608-X01',
        colorTone: 'X01',
        calibre: 'C3',
        locationCode: 'K1-A-01-02',
        sqmPerBox: 1.44,
        bookBoxes: 65,
        count1Boxes: 65,
        count2Boxes: 65,
        finalActualBoxes: 65,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 540000,
        diffValue: 0,
        status: 'matched',
      },
    ],
  },
  {
    id: 'st-07',
    code: 'KK-2026-OCT-LB',
    title: 'Kế hoạch kiểm kê đột xuất Kho Long Biên – Phân khu gạch lát sân',
    warehouseName: 'Kho Long Biên',
    type: 'zone',
    scope: 'Bãi lưu kho ngoài trời Bãi B2 (Gạch lát sân & vỉa hè)',
    cutOffTime: '18/10/2026 17:00',
    countStartDate: '19/10/2026 08:00',
    managerName: 'Trịnh Thế Vinh',
    participants: ['Trần Quân', 'Lê Hữu Đạt'],
    blindCount: true,
    countTimes: 2,
    lockTransactions: true,
    totalLines: 40,
    totalProducts: 16,
    estValue: 540000000,
    status: 'draft',
    items: [
      {
        id: 'ski-07a',
        productSku: 'GK-DT-6060-A1',
        productName: 'Gạch Ngoại Thất Đồng Tâm Chống Trơn Cotto 60x60',
        lotNumber: 'LOT-DT-202605-D02',
        colorTone: 'T02',
        calibre: 'C2',
        locationCode: 'BAI-B2-01',
        sqmPerBox: 1.44,
        bookBoxes: 150,
        count1Boxes: undefined,
        count2Boxes: undefined,
        finalActualBoxes: 150,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 362880,
        diffValue: 0,
        status: 'matched',
      },
      {
        id: 'ski-07b',
        productSku: 'GK-PRI-8080-A1',
        productName: 'Gạch Lát Sân Vườn Prime Chống Trơn 80x80',
        lotNumber: 'LOT-PRI-202608-B08',
        colorTone: 'B08',
        calibre: 'C2',
        locationCode: 'BAI-B2-01',
        sqmPerBox: 1.92,
        bookBoxes: 80,
        count1Boxes: undefined,
        count2Boxes: undefined,
        finalActualBoxes: 80,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 470400,
        diffValue: 0,
        status: 'matched',
      },
      {
        id: 'ski-07c',
        productSku: 'GK-VGC-5050-SAN',
        productName: 'Gạch Lát Sân Viglacera Chống Trơn Cỏ Đá 50x50',
        lotNumber: 'LOT-VGC-202608-S02',
        colorTone: 'S02',
        calibre: 'C1',
        locationCode: 'BAI-B2-01',
        sqmPerBox: 1.0,
        bookBoxes: 200,
        count1Boxes: undefined,
        count2Boxes: undefined,
        finalActualBoxes: 200,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 165000,
        diffValue: 0,
        status: 'matched',
      },
      {
        id: 'ski-07d',
        productSku: 'GK-DT-4040-COT',
        productName: 'Gạch Cotto Đồng Tâm Chống Rêu Mốc 40x40',
        lotNumber: 'LOT-DT-202607-C04',
        colorTone: 'C04',
        calibre: 'C1',
        locationCode: 'BAI-B2-01',
        sqmPerBox: 0.96,
        bookBoxes: 180,
        count1Boxes: undefined,
        count2Boxes: undefined,
        finalActualBoxes: 180,
        diffBoxes: 0,
        diffSqm: 0,
        costPrice: 145000,
        diffValue: 0,
        status: 'matched',
      },
    ],
  },
];

const DEFAULT_ADJUSTMENTS: StockAdjustment[] = [
  {
    id: 'adj-01',
    code: 'YCĐC-2026-0027',
    sourceDoc: 'KK-2026-Q3-HN',
    sourceDocType: 'stocktake',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    warehouseZone: 'Khu K1 (Gạch lát nền)',
    createdAt: '03/10/2026 11:00',
    status: 'pending',
    createdBy: 'Trần Tuấn Anh (Tổ trưởng kiểm kê)',
    department: 'Tổ Kiểm kê & Giám sát chất lượng',
    reasonCategory: 'forklift_breakage',
    severity: 'critical',
    totalIncreaseQty: 2,
    totalDecreaseQty: 8,
    totalImpactValue: -2822400,
    totalImpactSqm: -7.68,
    notes: 'Chênh lệch phát hiện sau kiểm kê Quý III do vỡ vụn khi xếp dỡ xe nâng và sót góc pallet',
    evidencePhotos: [
      {
        id: 'ev-adj-01',
        title: 'Mẻ cạnh góc hộp gạch Prime 80x80 tại K1-A-01-02',
        description: 'Càng xe nâng va chạm vào mép dưới pallet khiến 2 hộp gạch bị mẻ cạnh nghiêm trọng.',
        tag: 'Vỡ do xe nâng',
      },
      {
        id: 'ev-adj-02',
        title: 'Rạn men gạch Viglacera do ngấm nước bãi K1',
        description: 'Hộp gạch tầng đáy tiếp xúc sàn ngấm nước bão dẫn đến ố vàng men bóng và nứt chân chim.',
        tag: 'Hư hỏng ẩm ướt',
      },
    ],
    items: [
      {
        id: 'adj-i-1',
        productSku: 'GK-PRI-8080-A1',
        productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng 80x80',
        lotNumber: 'LOT-PRI-202608-B08',
        colorTone: 'B08',
        calibre: 'C2',
        locationCode: 'K1-A-01-02',
        sqmPerBox: 1.92,
        bookQty: 50,
        actualQty: 48,
        diffQty: -2,
        diffSqm: -3.84,
        costPrice: 470400,
        impactValue: -940800,
        diffHistory90d: 'Lệch 1 lần (-2 hộp)',
        reason: 'Vỡ 2 hộp góc pallet khi xe nâng xếp chồng kệ cao',
      },
      {
        id: 'adj-i-2',
        productSku: 'GK-VGC-8080-A1',
        productName: 'Gạch Granite Viglacera Platinum Kháng Khuẩn 80x80',
        lotNumber: 'LOT-VGC-202607-P01',
        colorTone: 'V04',
        calibre: 'C3',
        locationCode: 'K1-B-02-01',
        sqmPerBox: 1.44,
        bookQty: 80,
        actualQty: 78,
        diffQty: -2,
        diffSqm: -2.88,
        costPrice: 552960,
        impactValue: -1105920,
        diffHistory90d: 'Không có lệch 90 ngày',
        reason: 'Rạn nứt chân chim 2 hộp do ngấm nước mái dột bãi K1',
      },
      {
        id: 'adj-i-3',
        productSku: 'GO-PRI-3060-B02',
        productName: 'Gạch Ốp Tường Prime Men Bóng Vân Mây 30x60',
        lotNumber: 'LOT-PRI-202606-W04',
        colorTone: 'W01',
        calibre: 'C1',
        locationCode: 'K2-A-01-04',
        sqmPerBox: 1.44,
        bookQty: 120,
        actualQty: 122,
        diffQty: 2,
        diffSqm: 2.88,
        costPrice: 282240,
        impactValue: 564480,
        diffHistory90d: 'Lệch thừa 1 lần (+1 hộp)',
        reason: 'Thừa 2 hộp do đợt nhập PO-PRI trước đếm sót ở góc trong',
      },
      {
        id: 'adj-i-4',
        productSku: 'GK-DT-6060-A1',
        productName: 'Gạch Ngoại Thất Đồng Tâm Chống Trơn Cotto 60x60',
        lotNumber: 'LOT-DT-202605-D02',
        colorTone: 'T02',
        calibre: 'C2',
        locationCode: 'B-01-03',
        sqmPerBox: 1.44,
        bookQty: 60,
        actualQty: 56,
        diffQty: -4,
        diffSqm: -5.76,
        costPrice: 335040,
        impactValue: -1340160,
        diffHistory90d: 'Lệch 2 lần (-5 hộp)',
        reason: 'Mẻ góc khi kéo pallet ngoài trời mưa',
      },
    ],
  },
  {
    id: 'adj-02',
    code: 'YCĐC-2026-0028',
    sourceDoc: 'CK-2026-0105',
    sourceDocType: 'transfer_discrepancy',
    warehouseName: 'Kho Đông Anh',
    warehouseZone: 'Khu Hàng Hư Hỏng',
    createdAt: '07/10/2026 10:15',
    status: 'pending',
    createdBy: 'Lê Văn Đạt (Tài xế xe tải 29H-882.14)',
    department: 'Đội Vận tải & Trung chuyển',
    reasonCategory: 'transit_loss',
    severity: 'medium',
    totalIncreaseQty: 0,
    totalDecreaseQty: 4,
    totalImpactValue: -1881600,
    totalImpactSqm: -7.68,
    notes: 'Vỡ vụn 4 hộp gạch Prime 80x80 trên xe tải chuyển kho CK-2026-0105 do phanh gấp trên cầu Thăng Long',
    evidencePhotos: [
      {
        id: 'ev-adj-03',
        title: 'Hiện trường đổ vỡ thùng xe tải cầu Thăng Long',
        description: 'Dây chằng pallet bị đứt khi xe phanh gấp tránh xe máy, 4 hộp gạch rơi sàn thùng xe vỡ nát.',
        tag: 'Sự cố xe tải',
      },
    ],
    items: [
      {
        id: 'adj-i-5',
        productSku: 'GK-PRI-8080-A1',
        productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng 80x80',
        lotNumber: 'LOT-PRI-202608-B08',
        colorTone: 'B08',
        calibre: 'C2',
        locationCode: 'DA-HH-01',
        sqmPerBox: 1.92,
        bookQty: 100,
        actualQty: 96,
        diffQty: -4,
        diffSqm: -7.68,
        costPrice: 470400,
        impactValue: -1881600,
        diffHistory90d: 'Lệch 1 lần (-4 hộp)',
        reason: 'Xe tải phanh gấp đổ vỡ pallet thùng xe',
      },
    ],
  },
  {
    id: 'adj-03',
    code: 'YCĐC-2026-0029',
    sourceDoc: 'BBHL-2026-1002',
    sourceDocType: 'defect_note',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    warehouseZone: 'Khu K2 (Gạch bóng kiếng)',
    createdAt: '08/10/2026 09:45',
    status: 'pending',
    createdBy: 'Nguyễn Văn Hùng (Thủ kho Hà Nội)',
    department: 'Ban Quản trị Kho Tổng Hà Nội',
    reasonCategory: 'moisture_damage',
    severity: 'medium',
    totalIncreaseQty: 0,
    totalDecreaseQty: 5,
    totalImpactValue: -1920000,
    totalImpactSqm: -7.2,
    notes: 'Thủ kho phát hiện nứt men 5 hộp gạch Catalan Porcelain 60x120 do ẩm sàn bãi trong đợt mưa bão',
    evidencePhotos: [
      {
        id: 'ev-adj-04',
        title: 'Ẩm chân tường rạn men bề mặt gạch khổ lớn',
        description: 'Nước mưa ngấm qua khe tường kho K2 làm ẩm thùng carton khiến 5 hộp gạch Catalan nứt rạn.',
        tag: 'Ẩm ướt lưu kho',
      },
    ],
    items: [
      {
        id: 'adj-i-6',
        productSku: 'GK-CAT-6012-P03',
        productName: 'Gạch Catalan Khổ Lớn Porcelain 60x120',
        lotNumber: 'LOT-CAT-202606-C02',
        colorTone: 'C02',
        calibre: 'C2',
        locationCode: 'K2-B-01-02',
        sqmPerBox: 1.44,
        bookQty: 30,
        actualQty: 25,
        diffQty: -5,
        diffSqm: -7.2,
        costPrice: 384000,
        impactValue: -1920000,
        diffHistory90d: 'Lệch 1 lần (-3 hộp)',
        reason: 'Ẩm chân tường rạn men bề mặt gạch khổ lớn',
      },
    ],
  },
  {
    id: 'adj-04',
    code: 'YCĐC-2026-0024',
    sourceDoc: 'KK-2026-SEP-LB',
    sourceDocType: 'stocktake',
    warehouseName: 'Kho Long Biên',
    warehouseZone: 'Khu Gạch Lát Nền',
    createdAt: '26/09/2026 16:30',
    status: 'applied',
    createdBy: 'Phạm Đình Quý (Thủ kho Long Biên)',
    department: 'Ban Quản trị Kho Long Biên',
    reasonCategory: 'normal_tolerance',
    severity: 'low',
    totalIncreaseQty: 0,
    totalDecreaseQty: 2,
    totalImpactValue: -768000,
    totalImpactSqm: -2.88,
    accountingAccount: 'Hao hụt định mức',
    approvedBy: 'Store Owner',
    approvalDate: '27/09/2026',
    notes: 'Đã hạch toán hao hụt tự nhiên trong định mức 1.5% sau kiểm kê tháng 9',
    items: [
      {
        id: 'adj-i-7',
        productSku: 'GK-VGC-8080-A1',
        productName: 'Gạch Granite Viglacera Platinum Kháng Khuẩn 80x80',
        lotNumber: 'LOT-VGC-202607-P01',
        colorTone: 'V04',
        calibre: 'C3',
        locationCode: 'LB-LN-03',
        sqmPerBox: 1.44,
        bookQty: 40,
        actualQty: 38,
        diffQty: -2,
        diffSqm: -2.88,
        costPrice: 384000,
        impactValue: -768000,
        diffHistory90d: 'Lệch 1 lần (-2 hộp)',
        reason: 'Hao hụt mẻ góc tự nhiên trong quá trình soạn hàng lẻ cho khách',
      },
    ],
  },
  {
    id: 'adj-05',
    code: 'YCĐC-2026-0021',
    sourceDoc: 'CK-2026-0095',
    sourceDocType: 'transfer_discrepancy',
    warehouseName: 'Kho Long Biên',
    warehouseZone: 'Khu Hàng Hư Hỏng',
    createdAt: '25/09/2026 14:00',
    status: 'applied',
    createdBy: 'Nguyễn Hoàng Long (Tài xế trung chuyển)',
    department: 'Đội Vận tải & Trung chuyển',
    reasonCategory: 'transit_loss',
    severity: 'low',
    totalIncreaseQty: 0,
    totalDecreaseQty: 3,
    totalImpactValue: -588000,
    totalImpactSqm: -4.32,
    accountingAccount: 'Hư hỏng',
    approvedBy: 'Store Owner',
    approvalDate: '25/09/2026',
    notes: 'Gạch Prime 30x60 đổ thùng khi xe tải lên dốc cầu Chương Dương',
    items: [
      {
        id: 'adj-i-8',
        productSku: 'GO-PRI-3060-B02',
        productName: 'Gạch Ốp Tường Prime Men Bóng 30x60',
        lotNumber: 'LOT-PRI-202606-W04',
        colorTone: 'W01',
        calibre: 'C1',
        locationCode: 'LB-HH-02',
        sqmPerBox: 1.44,
        bookQty: 60,
        actualQty: 57,
        diffQty: -3,
        diffSqm: -4.32,
        costPrice: 196000,
        impactValue: -588000,
        diffHistory90d: 'Lệch 1 lần (-3 hộp)',
        reason: 'Rơi đổ va đập khi xe tải dừng đèn đỏ đột ngột',
      },
    ],
  },
  {
    id: 'adj-06',
    code: 'YCĐC-2026-0018',
    sourceDoc: 'KK-2026-AUG-DA',
    sourceDocType: 'stocktake',
    warehouseName: 'Kho Đông Anh',
    warehouseZone: 'Khu Gạch Ngoại Thất',
    createdAt: '28/08/2026 10:00',
    status: 'rejected',
    createdBy: 'Vũ Đức Thịnh (Thủ kho Đông Anh)',
    department: 'Ban Quản trị Kho Đông Anh',
    reasonCategory: 'count_error',
    severity: 'critical',
    totalIncreaseQty: 0,
    totalDecreaseQty: 15,
    totalImpactValue: -5400000,
    totalImpactSqm: -21.6,
    rejectionReason: 'Số lượng lệch 15 hộp vượt quá dung sai cho phép mà không có ảnh hiện trường. Yêu cầu kiểm tra lại sổ sách và camera bốc hàng.',
    items: [
      {
        id: 'adj-i-9',
        productSku: 'GK-DT-6060-A1',
        productName: 'Gạch Ngoại Thất Đồng Tâm Chống Trơn Cotto 60x60',
        lotNumber: 'LOT-DT-202605-D02',
        colorTone: 'T02',
        calibre: 'C2',
        locationCode: 'DA-NT-01',
        sqmPerBox: 1.44,
        bookQty: 120,
        actualQty: 105,
        diffQty: -15,
        diffSqm: -21.6,
        costPrice: 360000,
        impactValue: -5400000,
        diffHistory90d: 'Chưa từng ghi nhận',
        reason: 'Nghi vấn đếm sót dãy kệ ngoài hoặc xuất nhầm cho công trình Vinpearl',
      },
    ],
  },
];

const MONTHLY_12_BALANCE = [
  { month: 'T11/25', importVal: 1850, exportVal: 1420, stockVal: 3200 },
  { month: 'T12/25', importVal: 2400, exportVal: 2100, stockVal: 3500 },
  { month: 'T01/26', importVal: 1200, exportVal: 1650, stockVal: 3050 },
  { month: 'T02/26', importVal: 800, exportVal: 750, stockVal: 3100 },
  { month: 'T03/26', importVal: 2100, exportVal: 1900, stockVal: 3300 },
  { month: 'T04/26', importVal: 2350, exportVal: 2050, stockVal: 3600 },
  { month: 'T05/26', importVal: 2800, exportVal: 2400, stockVal: 4000 },
  { month: 'T06/26', importVal: 2500, exportVal: 2600, stockVal: 3900 },
  { month: 'T07/26', importVal: 2900, exportVal: 2750, stockVal: 4050 },
  { month: 'T08/26', importVal: 3100, exportVal: 2900, stockVal: 4250 },
  { month: 'T09/26', importVal: 2700, exportVal: 2850, stockVal: 4100 },
  { month: 'T10/26', importVal: 2950, exportVal: 2600, stockVal: 4450 },
];

// Helper functions for safe storage
function loadFromStorage<T>(key: string, defaultVal: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw);
  } catch {
    // fallback
  }
  return structuredClone(defaultVal);
}

function saveToStorage<T>(key: string, val: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore
  }
}

export const mockStore = {
  // Products
  getProducts(): TileProductDetail[] {
    return loadFromStorage(STORAGE_KEYS.PRODUCTS, DEFAULT_PRODUCTS);
  },
  getProductById(id: string): TileProductDetail | undefined {
    return this.getProducts().find((p) => p.id === id || p.sku === id);
  },
  saveProduct(product: TileProductDetail): void {
    const list = this.getProducts();
    const index = list.findIndex((p) => p.id === product.id);
    if (index >= 0) {
      list[index] = product;
    } else {
      list.unshift(product);
    }
    saveToStorage(STORAGE_KEYS.PRODUCTS, list);
  },
  toggleProductStatus(id: string): TileProductDetail | undefined {
    const list = this.getProducts();
    const p = list.find((item) => item.id === id);
    if (p) {
      p.status = p.status === 'active' ? 'inactive' : 'active';
      saveToStorage(STORAGE_KEYS.PRODUCTS, list);
      return p;
    }
    return undefined;
  },

  // Packaging
  updatePackaging(productId: string, packaging: PackagingLevel[]): void {
    const p = this.getProductById(productId);
    if (p) {
      p.packaging = packaging;
      this.saveProduct(p);
    }
  },

  // Lots
  getLots(): TileLot[] {
    const stored = loadFromStorage<TileLot[] | null>(STORAGE_KEYS.LOTS, null);
    if (!stored || stored.length < DEFAULT_LOTS.length || !stored[0]?.shadeVariation) {
      saveToStorage(STORAGE_KEYS.LOTS, DEFAULT_LOTS);
      return DEFAULT_LOTS;
    }
    return stored;
  },
  getLotById(id: string): TileLot | undefined {
    return this.getLots().find((l) => l.id === id);
  },
  saveLot(lot: TileLot): void {
    const list = this.getLots();
    const index = list.findIndex((l) => l.id === lot.id);
    if (index >= 0) {
      list[index] = lot;
    } else {
      list.unshift(lot);
    }
    saveToStorage(STORAGE_KEYS.LOTS, list);
  },

  // Replenishments
  getReplenishments(): ReplenishmentOrder[] {
    const stored = loadFromStorage<ReplenishmentOrder[] | null>(STORAGE_KEYS.REPLENISHMENTS, null);
    return Array.isArray(stored) ? stored : structuredClone(DEFAULT_REPLENISHMENTS);
  },
  saveReplenishments(list: ReplenishmentOrder[]): void {
    localStorage.setItem(STORAGE_KEYS.REPLENISHMENTS, JSON.stringify(list));
  },
  getReplenishmentById(id: string): ReplenishmentOrder | undefined {
    return this.getReplenishments().find((r) => r.id === id);
  },
  saveReplenishmentDraft(request: ReplenishmentOrder): ReplenishmentOrder {
    const list = this.getReplenishments();
    const index = list.findIndex((r) => r.id === request.id);
    if (!request.id.trim() || !request.code.trim() || request.status !== 'draft'
      || (index >= 0 && list[index].status !== 'draft')
      || request.purchaseOrders?.length || request.items.some((item) => item.purchaseOrderId)) {
      throw new Error('Chỉ có thể sửa yêu cầu đang ở trạng thái Nháp.');
    }
    const saved = structuredClone(request);
    if (index >= 0) list[index] = saved;
    else list.unshift(saved);
    this.saveReplenishments(list);
    return saved;
  },
  submitReplenishment(id: string): ReplenishmentOrder {
    const list = this.getReplenishments();
    const request = list.find((r) => r.id === id);
    if (!request || request.status !== 'draft') {
      throw new Error('Chỉ có thể gửi duyệt yêu cầu đang ở trạng thái Nháp.');
    }
    if (!request.warehouseName.trim() || !request.createdAt.trim()
      || !request.notes?.trim() || request.notes.trim().length > 500) {
      throw new Error('Nhập ngày yêu cầu, kho và lý do bổ sung (tối đa 500 ký tự).');
    }
    const products = this.getProducts();
    if (request.items.length === 0 || new Set(request.items.map((item) => item.productId)).size !== request.items.length
      || new Set(request.items.map((item) => item.id)).size !== request.items.length
      || request.items.some((item) => !item.id.trim() || !products.some((product) => product.id === item.productId)
        || !Number.isSafeInteger(item.requestedQty) || item.requestedQty <= 0 || (item.notes?.length ?? 0) > 200)) {
      throw new Error('Chọn ít nhất một sản phẩm không trùng, số lượng nguyên lớn hơn 0 và ghi chú dòng tối đa 200 ký tự.');
    }
    request.status = 'pending';
    request.daysPending = 0;
    this.saveReplenishments(list);
    return request;
  },
  approveReplenishment(id: string, notes?: string, approvedQtys?: Record<string, number>): void {
    const list = this.getReplenishments();
    const item = list.find((r) => r.id === id);
    if (!item || item.status !== 'pending') {
      throw new Error('Yêu cầu không còn ở trạng thái Chờ duyệt.');
    }
    const quantities = item.items.map((line) => approvedQtys?.[line.id] ?? line.approvedQty ?? line.requestedQty);
    if (quantities.some((qty) => !Number.isSafeInteger(qty) || qty < 0) || !quantities.some((qty) => qty > 0)) {
      throw new Error('Số lượng duyệt phải là số nguyên không âm, có ít nhất một dòng lớn hơn 0.');
    }
    item.status = 'approved';
    item.approvedBy = 'Store Owner';
    item.approvedAt = new Date().toISOString();
    if (notes) item.approvalNotes = notes;
    item.items = item.items.map((i, index) => ({
      ...i,
      approvedQty: quantities[index],
    }));
    this.saveReplenishments(list);
  },
  rejectReplenishment(id: string, reason: string): void {
    const list = this.getReplenishments();
    const item = list.find((r) => r.id === id);
    if (!item || item.status !== 'pending' || !reason.trim() || reason.trim().length > 500) {
      throw new Error('Chọn yêu cầu Chờ duyệt và nhập lý do từ chối (tối đa 500 ký tự).');
    }
    item.status = 'rejected';
    item.rejectionReason = reason.trim();
    this.saveReplenishments(list);
  },

  // Supplier Returns
  getSupplierReturns(): SupplierReturnOrder[] {
    const stored = loadFromStorage<SupplierReturnOrder[] | null>(STORAGE_KEYS.SUPPLIER_RETURNS, null);
    if (!stored || stored.length < DEFAULT_SUPPLIER_RETURNS.length || !stored[0]?.kcsReportCode) {
      saveToStorage(STORAGE_KEYS.SUPPLIER_RETURNS, DEFAULT_SUPPLIER_RETURNS);
      return DEFAULT_SUPPLIER_RETURNS;
    }
    return stored;
  },
  getSupplierReturnById(id: string): SupplierReturnOrder | undefined {
    return this.getSupplierReturns().find((r) => r.id === id);
  },
  approveSupplierReturn(
    id: string,
    compensationType: 'refund' | 'exchange' | 'debt_deduction',
    notes?: string,
    penaltyApplied?: boolean,
    approvedQtys?: Record<string, number>,
  ): void {
    const list = this.getSupplierReturns();
    const item = list.find((r) => r.id === id);
    if (item) {
      item.status = 'approved';
      item.compensationType = compensationType;
      const now = new Date();
      item.approvedAt = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      item.approvedBy = 'Chủ cửa hàng Trần Văn Minh';
      if (notes) {
        item.notes = notes;
        item.approvalNotes = notes;
      }
      if (penaltyApplied !== undefined) {
        item.penaltyApplied = penaltyApplied;
        item.penaltyRatePercent = penaltyApplied ? 5 : 0;
        item.penaltyAmount = penaltyApplied ? Math.round(item.returnTotalValue * 0.05) : 0;
        item.finalSettlementValue = item.returnTotalValue + (item.penaltyAmount || 0);
      }
      if (approvedQtys) {
        item.items = item.items.map((i) => ({
          ...i,
          approvedQty: approvedQtys[i.id] !== undefined ? approvedQtys[i.id] : i.requestedQty,
        }));
      }
      saveToStorage(STORAGE_KEYS.SUPPLIER_RETURNS, list);
    }
  },
  batchApproveSupplierReturns(
    ids: string[],
    compensationType: 'refund' | 'exchange' | 'debt_deduction' = 'debt_deduction',
    notes?: string,
  ): void {
    const list = this.getSupplierReturns();
    const now = new Date();
    const formatted = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    list.forEach((item) => {
      if (ids.includes(item.id) && item.status === 'pending') {
        item.status = 'approved';
        item.compensationType = compensationType;
        item.approvedAt = formatted;
        item.approvedBy = 'Chủ cửa hàng Trần Văn Minh';
        if (notes) {
          item.notes = notes;
          item.approvalNotes = notes;
        }
      }
    });
    saveToStorage(STORAGE_KEYS.SUPPLIER_RETURNS, list);
  },
  rejectSupplierReturn(id: string, reason: string): void {
    const list = this.getSupplierReturns();
    const item = list.find((r) => r.id === id);
    if (item) {
      item.status = 'rejected';
      item.rejectionReason = reason;
      const now = new Date();
      item.rejectedAt = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      item.rejectedBy = 'Chủ cửa hàng Trần Văn Minh';
      saveToStorage(STORAGE_KEYS.SUPPLIER_RETURNS, list);
    }
  },
  createSupplierReturn(data: Partial<SupplierReturnOrder> & {
    supplierName: string;
    items: SupplierReturnItem[];
    status?: 'draft' | 'pending';
  }): SupplierReturnOrder {
    const list = this.getSupplierReturns();
    const nextNum = list.length + 1;
    const code = data.code || `YCTH-2026-${String(nextNum).padStart(4, '0')}`;
    const id = data.id || `ret-${Date.now()}`;
    const now = new Date();
    const formattedDate = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const totalVal = data.returnTotalValue ?? data.items.reduce((sum, it) => {
      const sqm = (it.requestedQty || 0) * (it.sqmPerBox || 1.44);
      return sum + Math.round(sqm * (it.unitPrice || 0));
    }, 0);

    const newReturn: SupplierReturnOrder = {
      id,
      code,
      supplierName: data.supplierName,
      supplierCode: data.supplierCode,
      supplierId: data.supplierId,
      createdAt: formattedDate,
      requestDate: data.requestDate || now.toISOString().slice(0, 10),
      warehouseName: data.warehouseName || 'Kho Hà Nội',
      warehouseZone: data.warehouseZone || 'Khu Hàng Lỗi K2',
      status: data.status || 'pending',
      returnReason: data.returnReason,
      sourceReceiptCode: data.sourceReceiptCode,
      sourceReceiptId: data.sourceReceiptId,
      compensationType: data.compensationType || 'debt_deduction',
      returnTotalValue: totalVal,
      supplierDefectRate90d: data.supplierDefectRate90d ?? 1.5,
      previousReturnsCount: data.previousReturnsCount ?? 1,
      notes: data.notes || '',
      items: data.items,
    };

    const updatedList = [newReturn, ...list];
    saveToStorage(STORAGE_KEYS.SUPPLIER_RETURNS, updatedList);
    return newReturn;
  },
  submitSupplierReturn(id: string): void {
    const list = this.getSupplierReturns();
    const item = list.find((r) => r.id === id);
    if (item && item.status === 'draft') {
      item.status = 'pending';
      saveToStorage(STORAGE_KEYS.SUPPLIER_RETURNS, list);
    }
  },
  shipSupplierReturn(
    id: string,
    data: {
      shippedBy?: string;
      shipmentDocCode?: string;
      shipmentNotes?: string;
      shippedQtys?: Record<string, number>;
      shipLocations?: Record<string, string>;
    },
  ): void {
    const list = this.getSupplierReturns();
    const item = list.find((r) => r.id === id);
    if (item) {
      item.status = 'completed';
      const now = new Date();
      item.shippedAt = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      item.shippedBy = data.shippedBy || 'Thủ kho Vũ Quốc Dũng';
      item.shipmentDocCode =
        data.shipmentDocCode || `PX-TH-2026-${String(Math.floor(Math.random() * 900) + 100)}`;
      item.shipmentNotes = data.shipmentNotes || '';

      if (data.shippedQtys) {
        item.items = item.items.map((i) => ({
          ...i,
          shippedQty: data.shippedQtys?.[i.id] ?? i.approvedQty ?? i.requestedQty,
          locationName: data.shipLocations?.[i.id] ?? i.locationName,
        }));
      }

      // Deduct lot stock if matching lot exists
      const lots = this.getLots();
      item.items.forEach((it) => {
        const lot = lots.find((l) => l.lotNumber === it.lotNumber);
        if (lot) {
          const qtyToDeduct = it.shippedQty ?? it.approvedQty ?? it.requestedQty;
          lot.remainingBoxes = Math.max(0, lot.remainingBoxes - qtyToDeduct);
          lot.remainingSqm = Math.max(
            0,
            Number((lot.remainingBoxes * (lot.sqmPerBox || 1.44)).toFixed(2)),
          );
        }
      });
      saveToStorage(STORAGE_KEYS.LOTS, lots);

      // TODO(movements): Append stock movement for Trả NCC when screen-warehouse-inventory-movements is ready
      saveToStorage(STORAGE_KEYS.SUPPLIER_RETURNS, list);
    }
  },
  resetSupplierReturns(): SupplierReturnOrder[] {
    saveToStorage(STORAGE_KEYS.SUPPLIER_RETURNS, DEFAULT_SUPPLIER_RETURNS);
    return DEFAULT_SUPPLIER_RETURNS;
  },

  // Warehouses & Locations
  getWarehouses(): Warehouse[] {
    const stored = loadFromStorage<Warehouse[] | null>(STORAGE_KEYS.WAREHOUSES, null);
    if (!stored || stored.length < DEFAULT_WAREHOUSES.length) {
      return DEFAULT_WAREHOUSES;
    }
    return stored;
  },
  resetWarehouses(): Warehouse[] {
    saveToStorage(STORAGE_KEYS.WAREHOUSES, DEFAULT_WAREHOUSES);
    return DEFAULT_WAREHOUSES;
  },
  getLocations(): WarehouseLocation[] {
    const stored = loadFromStorage<WarehouseLocation[] | null>(STORAGE_KEYS.LOCATIONS, null);
    if (!stored || stored.length < DEFAULT_LOCATIONS.length) {
      return DEFAULT_LOCATIONS;
    }
    return stored;
  },
  getLocationById(id: string): WarehouseLocation | undefined {
    return this.getLocations().find(
      (l) => l.id === id || l.code.toLowerCase() === id.toLowerCase(),
    );
  },
  resetLocations(): WarehouseLocation[] {
    saveToStorage(STORAGE_KEYS.LOCATIONS, DEFAULT_LOCATIONS);
    return DEFAULT_LOCATIONS;
  },
  saveLocation(location: WarehouseLocation): void {
    const list = this.getLocations();
    const index = list.findIndex((l) => l.id === location.id);
    if (index >= 0) {
      list[index] = location;
    } else {
      list.unshift(location);
    }
    saveToStorage(STORAGE_KEYS.LOCATIONS, list);
  },

  // Transfers
  getTransfers(): StockTransfer[] {
    const stored = loadFromStorage<StockTransfer[] | null>(STORAGE_KEYS.TRANSFERS, null);
    if (!stored || stored.length < DEFAULT_TRANSFERS.length || !stored[0]?.driverName) {
      saveToStorage(STORAGE_KEYS.TRANSFERS, DEFAULT_TRANSFERS);
      return DEFAULT_TRANSFERS;
    }
    return stored;
  },
  getTransferById(id: string): StockTransfer | undefined {
    return this.getTransfers().find((t) => t.id === id);
  },
  approveTransferDiscrepancy(
    id: string,
    resolution: 'source_loss' | 'dest_excess' | 'transit_damage' | 'tone_calibre_mismatch' | 'recount',
    notes?: string,
  ): void {
    const list = this.getTransfers();
    const item = list.find((t) => t.id === id);
    if (item && item.discrepancy) {
      item.status = 'completed';
      item.discrepancy.resolvedType = resolution;
      if (notes) {
        item.discrepancy.notes = notes;
        item.approvalNotes = notes;
      }
      if (!item.createdAdjustmentCode) {
        item.createdAdjustmentCode = `ĐCK-2026-${Math.floor(100 + Math.random() * 900)}`;
      }
      // Log adjustment movement
      movementStore.appendMovement({
        docType: 'adjustment',
        docId: item.createdAdjustmentCode,
        docCode: item.createdAdjustmentCode,
        docLink: `/transfers/${item.id}`,
        productId: item.discrepancy.productSku,
        productSku: item.discrepancy.productSku,
        productName: item.discrepancy.productName,
        lotNumber: item.discrepancy.lotNumber,
        colorTone: item.discrepancy.colorTone,
        calibre: item.discrepancy.calibre,
        warehouseName: resolution === 'dest_excess' ? item.toWarehouse : item.fromWarehouse,
        fromLocationCode: resolution === 'transit_damage' ? 'TRANSIT' : 'K1-A-01-01',
        toLocationCode: resolution === 'transit_damage' ? 'DAMAGED-AREA' : 'K1-A-01-01',
        qtyInBoxes: resolution === 'dest_excess' ? Math.abs(item.discrepancy.diffQty) : 0,
        qtyOutBoxes: resolution !== 'dest_excess' ? Math.abs(item.discrepancy.diffQty) : 0,
        notes: `Điều chỉnh chênh lệch chuyển kho ${item.code} (${resolution})`,
      });
      saveToStorage(STORAGE_KEYS.TRANSFERS, list);
    }
  },
  confirmTransferExport(id: string, senderName?: string): void {
    const list = this.getTransfers();
    const item = list.find((t) => t.id === id);
    if (item) {
      item.status = 'in_transit';
      item.senderName = senderName || 'Trần Văn Mạnh (Thủ kho xuất)';
      item.exportDate = new Date().toLocaleString('vi-VN');

      // Log movements for each item
      item.items?.forEach((it) => {
        movementStore.appendMovement({
          docType: 'transfer',
          docId: item.id,
          docCode: item.code,
          docLink: `/transfers/${item.id}`,
          productId: it.productSku,
          productSku: it.productSku,
          productName: it.productName,
          lotNumber: it.lotNumber,
          colorTone: it.colorTone,
          calibre: it.calibre,
          warehouseName: item.fromWarehouse,
          fromLocationCode: it.sourceLocation || 'K1-A-01-01',
          toLocationCode: 'TRANSIT',
          qtyOutBoxes: it.exportBoxes,
          sqmPerBox: it.sqmPerBox || 1.44,
          notes: `Xuất chuyển kho ${item.code} sang ${item.toWarehouse}`,
        });
      });
      saveToStorage(STORAGE_KEYS.TRANSFERS, list);
    }
  },
  receiveTransfer(
    id: string,
    receivedLines: { itemId: string; importBoxes: number; destLocation?: string; note?: string }[],
    discrepancyInfo?: { reason: string; proposal: string; faultParty?: 'transporter' | 'source_warehouse' | 'dest_warehouse' },
    receiverName?: string,
  ): void {
    const list = this.getTransfers();
    const item = list.find((t) => t.id === id);
    if (!item) return;

    item.receiverName = receiverName || 'Phạm Quốc Hưng (Thủ kho nhận)';
    item.receiveDate = new Date().toLocaleString('vi-VN');

    let totalDiffBoxes = 0;
    let totalDiffValue = 0;
    let firstDiscrepancyLine: TransferItem | undefined;

    item.items = item.items?.map((it) => {
      const rec = receivedLines.find((r) => r.itemId === it.id);
      if (!rec) return it;
      const importBoxes = rec.importBoxes;
      const diffBoxes = importBoxes - it.exportBoxes;
      const sqm = it.sqmPerBox || 1.44;
      const diffValue = diffBoxes * sqm * it.unitPrice;
      if (diffBoxes !== 0) {
        totalDiffBoxes += diffBoxes;
        totalDiffValue += Math.abs(diffValue);
        if (!firstDiscrepancyLine) {
          firstDiscrepancyLine = { ...it, importBoxes, diffBoxes, diffValue };
        }
      }
      return {
        ...it,
        importBoxes,
        diffBoxes,
        diffValue: Math.abs(diffValue),
        destLocation: rec.destLocation || it.destLocation,
        note: rec.note || it.note,
      };
    });

    if (totalDiffBoxes !== 0 && firstDiscrepancyLine) {
      item.status = 'discrepancy_pending';
      item.discrepancy = {
        productSku: firstDiscrepancyLine.productSku,
        productName: firstDiscrepancyLine.productName,
        lotNumber: firstDiscrepancyLine.lotNumber,
        colorTone: firstDiscrepancyLine.colorTone,
        calibre: firstDiscrepancyLine.calibre,
        exportQty: firstDiscrepancyLine.exportBoxes,
        importQty: firstDiscrepancyLine.importBoxes,
        diffQty: totalDiffBoxes,
        diffValue: totalDiffValue,
        reason: discrepancyInfo?.reason || 'Chênh lệch số lượng giao nhận thực tế tại kho đích',
        proposal: discrepancyInfo?.proposal || 'Chờ Store Owner phê duyệt phương án xử lý',
        faultParty: discrepancyInfo?.faultParty || 'transporter',
      };
    } else {
      item.status = 'completed';
    }

    // Log movements for received items
    item.items?.forEach((it) => {
      if (it.importBoxes > 0) {
        movementStore.appendMovement({
          docType: 'transfer',
          docId: item.id,
          docCode: item.code,
          docLink: `/transfers/${item.id}`,
          productId: it.productSku,
          productSku: it.productSku,
          productName: it.productName,
          lotNumber: it.lotNumber,
          colorTone: it.colorTone,
          calibre: it.calibre,
          warehouseName: item.toWarehouse,
          fromLocationCode: 'TRANSIT',
          toLocationCode: it.destLocation || 'K2-A-01-01',
          qtyInBoxes: it.importBoxes,
          sqmPerBox: it.sqmPerBox || 1.44,
          notes: `Nhập nhận chuyển kho ${item.code} từ ${item.fromWarehouse}`,
        });
      }
    });

    saveToStorage(STORAGE_KEYS.TRANSFERS, list);
  },
  saveTransfer(transfer: StockTransfer): void {
    const list = this.getTransfers();
    const idx = list.findIndex((t) => t.id === transfer.id);
    if (idx >= 0) {
      list[idx] = transfer;
    } else {
      list.unshift(transfer);
    }
    saveToStorage(STORAGE_KEYS.TRANSFERS, list);
  },
  batchApproveTransferDiscrepancies(
    ids: string[],
    resolution: 'source_loss' | 'dest_excess' | 'transit_damage' | 'tone_calibre_mismatch' | 'recount' = 'transit_damage',
    notes?: string,
  ): void {
    const list = this.getTransfers();
    list.forEach((item) => {
      if (ids.includes(item.id) && item.status === 'discrepancy_pending' && item.discrepancy) {
        item.status = 'completed';
        item.discrepancy.resolvedType = resolution;
        if (notes) {
          item.discrepancy.notes = notes;
          item.approvalNotes = notes;
        }
        if (!item.createdAdjustmentCode) {
          item.createdAdjustmentCode = `ĐCK-2026-${Math.floor(100 + Math.random() * 900)}`;
        }
      }
    });
    saveToStorage(STORAGE_KEYS.TRANSFERS, list);
  },
  rejectTransferDiscrepancy(id: string, reason: string): void {
    const list = this.getTransfers();
    const item = list.find((t) => t.id === id);
    if (item) {
      item.status = 'rejected';
      item.rejectionReason = reason;
      saveToStorage(STORAGE_KEYS.TRANSFERS, list);
    }
  },
  resetTransfers(): StockTransfer[] {
    saveToStorage(STORAGE_KEYS.TRANSFERS, DEFAULT_TRANSFERS);
    return DEFAULT_TRANSFERS;
  },

  // Stocktakes
  getStocktakes(): StocktakeAudit[] {
    const stored = loadFromStorage<StocktakeAudit[] | null>(STORAGE_KEYS.STOCKTAKES, null);
    if (
      !stored ||
      stored.length < DEFAULT_STOCKTAKES.length ||
      !stored[0]?.accuracyRatePercent ||
      (stored[0]?.items?.length ?? 0) < (DEFAULT_STOCKTAKES[0]?.items?.length ?? 0)
    ) {
      saveToStorage(STORAGE_KEYS.STOCKTAKES, DEFAULT_STOCKTAKES);
      return DEFAULT_STOCKTAKES;
    }
    return stored;
  },
  getStocktakeById(id: string): StocktakeAudit | undefined {
    return this.getStocktakes().find((a) => a.id === id);
  },
  saveStocktake(audit: StocktakeAudit): void {
    const list = this.getStocktakes();
    const idx = list.findIndex((a) => a.id === audit.id);
    if (idx >= 0) {
      list[idx] = audit;
    } else {
      list.unshift(audit);
    }
    saveToStorage(STORAGE_KEYS.STOCKTAKES, list);
  },
  resetStocktakes(): StocktakeAudit[] {
    saveToStorage(STORAGE_KEYS.STOCKTAKES, DEFAULT_STOCKTAKES);
    return DEFAULT_STOCKTAKES;
  },

  // Adjustments
  getAdjustments(): StockAdjustment[] {
    const stored = loadFromStorage<StockAdjustment[] | null>(STORAGE_KEYS.ADJUSTMENTS, null);
    if (!stored || stored.length < DEFAULT_ADJUSTMENTS.length || !stored[0]?.totalImpactSqm || !stored[0]?.createdBy) {
      saveToStorage(STORAGE_KEYS.ADJUSTMENTS, DEFAULT_ADJUSTMENTS);
      return DEFAULT_ADJUSTMENTS;
    }
    return stored;
  },
  getAdjustmentById(id: string): StockAdjustment | undefined {
    return this.getAdjustments().find((a) => a.id === id);
  },
  createAdjustment(
    data: Omit<StockAdjustment, 'id' | 'code' | 'createdAt' | 'status'>,
  ): StockAdjustment {
    const list = this.getAdjustments();
    const newId = `adj-${Date.now().toString().slice(-4)}`;
    const nextNum = (list.length + 1).toString().padStart(4, '0');
    const newCode = `YCĐC-2026-${nextNum}`;
    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = now.getFullYear();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const createdAt = `${day}/${month}/${year} ${hours}:${minutes}`;

    const newAdjustment: StockAdjustment = {
      ...data,
      id: newId,
      code: newCode,
      createdAt,
      status: 'pending',
    };
    list.unshift(newAdjustment);
    saveToStorage(STORAGE_KEYS.ADJUSTMENTS, list);
    return newAdjustment;
  },
  approveAdjustment(
    id: string,
    accountingAccount: 'Hao hụt định mức' | 'Mất mát' | 'Hư hỏng' | 'Sai lệch nhập liệu',
    notes?: string,
  ): void {
    const list = this.getAdjustments();
    const item = list.find((a) => a.id === id);
    if (item) {
      item.status = 'applied';
      item.accountingAccount = accountingAccount;
      item.approvedBy = 'Store Owner';
      item.approvalDate = '08/10/2026';
      if (notes) {
        item.notes = notes;
        item.approvalNotes = notes;
      }
      saveToStorage(STORAGE_KEYS.ADJUSTMENTS, list);
    }
  },
  batchApproveAdjustments(
    ids: string[],
    accountingAccount: 'Hao hụt định mức' | 'Mất mát' | 'Hư hỏng' | 'Sai lệch nhập liệu' = 'Hao hụt định mức',
    notes?: string,
  ): void {
    const list = this.getAdjustments();
    list.forEach((item) => {
      if (ids.includes(item.id) && item.status === 'pending') {
        item.status = 'applied';
        item.accountingAccount = accountingAccount;
        item.approvedBy = 'Store Owner';
        item.approvalDate = '08/10/2026';
        if (notes) {
          item.notes = notes;
          item.approvalNotes = notes;
        }
      }
    });
    saveToStorage(STORAGE_KEYS.ADJUSTMENTS, list);
  },
  rejectAdjustment(id: string, reason: string): void {
    const list = this.getAdjustments();
    const item = list.find((a) => a.id === id);
    if (item) {
      item.status = 'rejected';
      item.rejectionReason = reason;
      saveToStorage(STORAGE_KEYS.ADJUSTMENTS, list);
    }
  },
  resetAdjustments(): StockAdjustment[] {
    saveToStorage(STORAGE_KEYS.ADJUSTMENTS, DEFAULT_ADJUSTMENTS);
    return DEFAULT_ADJUSTMENTS;
  },

  // Sales Policy
  getSalesPolicy(): SalesPolicy {
    return loadFromStorage(STORAGE_KEYS.SALES_POLICY, DEFAULT_SALES_POLICY);
  },
  saveSalesPolicy(policy: SalesPolicy): void {
    saveToStorage(STORAGE_KEYS.SALES_POLICY, policy);
  },

  // Suppliers
  getSuppliers(): SupplierPartner[] {
    return loadFromStorage(STORAGE_KEYS.SUPPLIERS, DEFAULT_SUPPLIERS);
  },
  getSupplierById(id: string): SupplierPartner | undefined {
    return this.getSuppliers().find((s) => s.id === id);
  },
  createSupplier(data: Omit<SupplierPartner, 'id' | 'status' | 'defectRate90d' | 'openPoCount'> & Partial<SupplierPartner>): SupplierPartner {
    const list = this.getSuppliers();
    const cleanCode = (data.code || '').trim().toUpperCase();
    const cleanTaxCode = (data.taxCode || '').trim();

    if (list.some((s) => s.code.toUpperCase() === cleanCode)) {
      throw new Error(`Mã nhà cung cấp "${cleanCode}" đã tồn tại trên hệ thống.`);
    }

    if (cleanTaxCode && list.some((s) => s.taxCode && s.taxCode.trim() === cleanTaxCode)) {
      throw new Error(`Mã số thuế "${cleanTaxCode}" đã được sử dụng bởi nhà cung cấp khác.`);
    }

    const newId = `sup-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    const newSupplier: SupplierPartner = {
      ...data,
      id: newId,
      code: cleanCode,
      name: (data.name || '').trim(),
      categories: data.categories || '',
      phone: (data.phone || '').trim(),
      email: (data.email || '').trim(),
      taxCode: cleanTaxCode || undefined,
      address: (data.address || '').trim(),
      contactPerson: (data.contactPerson || '').trim(),
      paymentTerms: data.paymentTerms || 'Net 30',
      leadTimeDays: typeof data.leadTimeDays === 'number' ? data.leadTimeDays : 7,
      notes: (data.notes || '').trim() || undefined,
      defectRate90d: data.defectRate90d ?? 0,
      status: data.status || 'active',
      openPoCount: data.openPoCount ?? 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const updatedList = [newSupplier, ...list];
    saveToStorage(STORAGE_KEYS.SUPPLIERS, updatedList);
    return newSupplier;
  },
  updateSupplier(id: string, updates: Partial<SupplierPartner>): SupplierPartner {
    const list = this.getSuppliers();
    const index = list.findIndex((s) => s.id === id);
    if (index === -1) {
      throw new Error(`Không tìm thấy nhà cung cấp với ID: ${id}`);
    }

    const current = list[index];

    if (updates.code && updates.code.trim().toUpperCase() !== current.code.toUpperCase()) {
      const cleanCode = updates.code.trim().toUpperCase();
      if (list.some((s) => s.id !== id && s.code.toUpperCase() === cleanCode)) {
        throw new Error(`Mã nhà cung cấp "${cleanCode}" đã tồn tại trên hệ thống.`);
      }
      updates.code = cleanCode;
    }

    if (updates.taxCode && updates.taxCode.trim() !== (current.taxCode || '')) {
      const cleanTax = updates.taxCode.trim();
      if (list.some((s) => s.id !== id && s.taxCode && s.taxCode.trim() === cleanTax)) {
        throw new Error(`Mã số thuế "${cleanTax}" đã được sử dụng bởi nhà cung cấp khác.`);
      }
      updates.taxCode = cleanTax;
    }

    const updatedSupplier: SupplierPartner = {
      ...current,
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    list[index] = updatedSupplier;
    saveToStorage(STORAGE_KEYS.SUPPLIERS, list);
    return updatedSupplier;
  },
  toggleSupplierStatus(id: string, reason?: string): void {
    const list = this.getSuppliers();
    const item = list.find((s) => s.id === id);
    if (item) {
      item.status = item.status === 'active' ? 'suspended' : 'active';
      if (reason) item.statusReason = reason;
      item.updatedAt = new Date().toISOString();
      saveToStorage(STORAGE_KEYS.SUPPLIERS, list);
    }
  },

  // Dashboard KPIs and Warnings
  getDashboardMetrics() {
    const replenishments = this.getReplenishments();
    const transfers = this.getTransfers();
    const adjustments = this.getAdjustments();
    const returns = this.getSupplierReturns();
    const products = this.getProducts();
    const lots = this.getLots();
    const policy = this.getSalesPolicy();

    const pendingReplenishments = replenishments.filter((r) => r.status === 'pending').length;
    const pendingTransfers = transfers.filter((t) => t.status === 'discrepancy_pending').length;
    const pendingAdjustments = adjustments.filter((a) => a.status === 'pending').length;
    const pendingReturns = returns.filter((r) => r.status === 'pending').length;

    const lowStockProducts = products.filter((p) => p.currentStockSqm < p.minStockSqm).length;
    const oddLotsSqm = lots
      .filter((l) => l.isOddLot || l.remainingSqm < policy.defaultOddLotThreshold)
      .reduce((sum, l) => sum + l.remainingSqm, 0);

    const agingLotsValue = lots
      .filter((l) => l.qualityStatus === 'monitoring')
      .reduce((sum, l) => sum + l.remainingSqm * 240000, 0);

    const damagedLotsValue = lots
      .filter((l) => l.qualityStatus === 'quarantine')
      .reduce((sum, l) => sum + l.remainingSqm * 175000, 0);

    const overdueOrdersCount = 2; // Giả lập 2 yêu cầu xuất giao quá ngày

    return {
      pendingApprovals: {
        replenishments: pendingReplenishments,
        transfers: pendingTransfers,
        adjustments: pendingAdjustments,
        returns: pendingReturns,
        total: pendingReplenishments + pendingTransfers + pendingAdjustments + pendingReturns,
      },
      inventoryWarnings: {
        lowStockProducts,
        oddLotsSqm: Math.round(oddLotsSqm * 10) / 10,
        agingLotsValue,
        damagedLotsValue,
        overdueOrdersCount,
      },
      monthly12Balance: MONTHLY_12_BALANCE,
    };
  },
};

export const ownerStore = mockStore;

