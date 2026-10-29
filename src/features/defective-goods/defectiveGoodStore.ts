import type {
  DefectiveGood,
  DefectResolution,
} from '@features/defective-goods/defectiveGoodTypes';

const STORAGE_KEY = 'tile_erp_defective_goods';

export const DEFAULT_DEFECTIVE_GOODS: DefectiveGood[] = [
  {
    id: 'dg-01',
    code: 'HL-2026-0042',
    productId: 'prod-01',
    productSku: 'GK-PRI-8080-A1',
    productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
    brand: 'Prime Evolution',
    category: 'Gạch lát nền 80x80',
    dimensions: { length: 800, width: 800, thickness: 10 },
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 4,
    unitPrice: 240000,
    lotId: 'lot-01',
    lotNumber: 'LOT-PR-202604-A01',
    colorTone: 'B08',
    calibre: 'C2',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    locationId: 'loc-k1-hl',
    locationCode: 'K1-HL-01',
    locationName: 'Khu cách ly K2 (Bãi D)',
    boxes: 18,
    sqm: 25.92,
    loosePieces: 0,
    estimatedLossValue: 6220800,
    defectType: 'broken_cracked',
    defectSeverity: 'critical',
    description: 'Vỡ / mẻ góc 18 hộp do va chạm xe nâng khi bốc dỡ từ xe tải nhà máy từ phiếu nhập NCC PN-2026-0088. Đã lập biên bản kiểm định KCS hiện trường.',
    sourceType: 'receipt',
    sourceDocId: 'rec-01',
    sourceDocCode: 'PN-2026-0088',
    sourceDocDate: '06/10/2026 09:30',
    sourceDocLink: '/receipts/rec-01',
    supplierId: 'sup-01',
    supplierCode: 'NCC-DT',
    supplierName: 'Công ty Cổ phần Đồng Tâm',
    inspectorName: 'Nguyễn Văn Hùng (KCS Kho Tổng)',
    detectedAt: '06/10/2026 10:15',
    notes: 'Bao bì pallet bị xô lệch trong vận chuyển đường dài; gạch cạnh pallet bị nứt vỡ chân chim 3-5mm.',
    resolution: 'return_to_supplier',
    status: 'pending',
    photos: [
      {
        id: 'photo-01',
        title: 'Mẻ góc và nứt cạnh viền gạch',
        description: 'Vết nứt vỡ từ 3-5mm góc viên gạch, bao bì rách bục',
        url: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?w=800&auto=format&fit=crop&q=80',
        capturedAt: '06/10/2026 10:05',
        capturedBy: 'Lê Văn Thắng',
        severity: 'critical',
      },
      {
        id: 'photo-02',
        title: 'Hiện trường xếp dỡ kiện hàng trên xe',
        description: 'Pallet gỗ bị gãy thanh nan đỡ dẫn đến nghiêng đổ 18 hộp',
        url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800&auto=format&fit=crop&q=80',
        capturedAt: '06/10/2026 10:10',
        capturedBy: 'Nguyễn Văn Hùng',
        severity: 'major',
      },
      {
        id: 'photo-03',
        title: 'Tem lô hàng và nhãn phụ bị rách',
        description: 'Mã QR và thông tin quy cách trên thùng giấy carton',
        url: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=800&auto=format&fit=crop&q=80',
        capturedAt: '06/10/2026 10:12',
        capturedBy: 'Nguyễn Văn Hùng',
        severity: 'minor',
      },
    ],
    history: [
      {
        id: 'hist-01',
        timestamp: '06/10/2026 09:45',
        actor: 'Lê Văn Thắng',
        role: 'Nhân viên bốc dỡ',
        action: 'Phát hiện sự cố',
        description: 'Phát hiện kiện hàng bị nứt vỡ khi hạ pallet từ xe vận tải số 29C-881.22.',
      },
      {
        id: 'hist-02',
        timestamp: '06/10/2026 10:15',
        actor: 'Nguyễn Văn Hùng',
        role: 'KCS Kho Tổng',
        action: 'Lập biên bản KCS',
        description: 'Kiểm đếm chi tiết xác nhận 18 hộp bị mẻ góc không đạt tiêu chuẩn xuất bán thương mại.',
        previousStatus: 'pending',
        newStatus: 'pending',
      },
      {
        id: 'hist-03',
        timestamp: '06/10/2026 10:30',
        actor: 'Trần Đình Trọng',
        role: 'Thủ kho trưởng',
        action: 'Chuyển vào khu cách ly',
        description: 'Điều phối di chuyển 18 hộp sang vị trí K1-HL-01 (Khu cách ly K2 Bãi D), gắn biển cảnh báo.',
        previousStatus: 'pending',
        newStatus: 'processing',
      },
    ],
  },
  {
    id: 'dg-042',
    code: 'HL-2026-0042',
    productId: 'prod-01',
    productSku: 'GK-PRI-8080-A1',
    productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
    brand: 'Prime Evolution',
    category: 'Gạch lát nền 80x80',
    dimensions: { length: 800, width: 800, thickness: 10 },
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 4,
    unitPrice: 240000,
    lotId: 'lot-01',
    lotNumber: 'LOT-PR-202604-A01',
    colorTone: 'B08',
    calibre: 'C2',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    locationId: 'loc-k1-hl',
    locationCode: 'K1-HL-01',
    locationName: 'Khu cách ly K2 (Bãi D)',
    boxes: 18,
    sqm: 25.92,
    loosePieces: 0,
    estimatedLossValue: 6220800,
    defectType: 'broken_cracked',
    defectSeverity: 'critical',
    description: 'Vỡ / mẻ',
    sourceType: 'receipt',
    sourceDocId: 'rec-01',
    sourceDocCode: 'PN-2026-0088',
    sourceDocDate: '06/10/2026 09:30',
    sourceDocLink: '/receipts/rec-01',
    supplierId: 'sup-01',
    supplierCode: 'NCC-DT',
    supplierName: 'Công ty Cổ phần Đồng Tâm',
    inspectorName: 'Nguyễn Văn Hùng (KCS Kho Tổng)',
    detectedAt: '06/10/2026 10:15',
    notes: 'Hàng lỗi kiểm định đề xuất đổi bù hoặc trả nhà cung cấp.',
    resolution: 'return_to_supplier',
    status: 'pending',
    photos: [
      {
        id: 'photo-42-01',
        title: 'Mẻ góc và sứt cạnh',
        description: 'Vỡ góc gạch 80x80',
        url: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?w=800&auto=format&fit=crop&q=80',
        capturedAt: '06/10/2026 10:05',
        capturedBy: 'Lê Văn Thắng',
        severity: 'critical',
      },
    ],
    history: [
      {
        id: 'hist-42-01',
        timestamp: '06/10/2026 10:15',
        actor: 'Nguyễn Văn Hùng',
        role: 'KCS',
        action: 'Kiểm định phát hiện lỗi',
        description: 'Ghi nhận 18 hộp lỗi vỡ / mẻ.',
      },
    ],
  },
  {
    id: 'dg-02',
    code: 'HL-2026-0038',
    productId: 'prod-02',
    productSku: 'GK-VIG-6060-A1',
    productName: 'Gạch Lát Nền Viglacera Calacatta Marble',
    brand: 'Viglacera Platinum',
    category: 'Gạch lát nền 60x60',
    dimensions: { length: 600, width: 600, thickness: 9.5 },
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 4,
    unitPrice: 215000,
    lotId: 'lot-02',
    lotNumber: 'LOT-VG-202603-B02',
    colorTone: 'A02',
    calibre: 'C1',
    warehouseId: 'wh-02',
    warehouseName: 'Kho Đông Anh',
    locationId: 'loc-da-hl',
    locationCode: 'DA-HL-02',
    locationName: 'Khu Hàng Lỗi K2 (Bãi D)',
    boxes: 12,
    sqm: 17.28,
    loosePieces: 0,
    estimatedLossValue: 3715200,
    defectType: 'glaze_flaw',
    defectSeverity: 'major',
    description: 'Bề mặt men gạch bóng xuất hiện bọt khí và rỗ vi tinh li ti đường kính 1-2mm vượt quá dung sai thẩm mỹ cho phép.',
    sourceType: 'receipt',
    sourceDocId: 'rec-02',
    sourceDocCode: 'PN-2026-0082',
    sourceDocDate: '02/10/2026 14:00',
    sourceDocLink: '/receipts/rec-02',
    supplierId: 'sup-02',
    supplierCode: 'NCC-VG',
    supplierName: 'Tổng Công ty Viglacera',
    inspectorName: 'Phạm Minh Đức (KCS Kho Đông Anh)',
    detectedAt: '02/10/2026 14:40',
    resolution: 'return_to_supplier',
    status: 'processing',
    photos: [
      {
        id: 'photo-04',
        title: 'Bề mặt men bị châm kim và rỗ khí',
        description: 'Chi tiết bọt khí dưới ánh sáng phản quang',
        url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&auto=format&fit=crop&q=80',
        capturedAt: '02/10/2026 14:45',
        capturedBy: 'Phạm Minh Đức',
        severity: 'major',
      },
    ],
    history: [
      {
        id: 'hist-04',
        timestamp: '02/10/2026 14:40',
        actor: 'Phạm Minh Đức',
        role: 'KCS Kho Đông Anh',
        action: 'Kiểm hàng tại dock',
        description: 'Soi bề mặt men dưới đèn kiểm tra độ bóng phát hiện lỗi men.',
      },
      {
        id: 'hist-05',
        timestamp: '03/10/2026 09:00',
        actor: 'Nguyễn Thị Mai',
        role: 'Kế toán kho',
        action: 'Gửi yêu cầu đổi bù',
        description: 'Gửi thông báo kèm ảnh cho đại diện NCC Viglacera đề xuất đổi bù.',
        previousStatus: 'pending',
        newStatus: 'processing',
      },
    ],
  },
  {
    id: 'dg-03',
    code: 'HL-2026-0029',
    productId: 'prod-03',
    productSku: 'GK-TAI-3060-A1',
    productName: 'Gạch Ốp Tường Taicera Men Matt Xám',
    brand: 'Taicera Ceramics',
    category: 'Gạch ốp tường 30x60',
    dimensions: { length: 600, width: 300, thickness: 9 },
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 8,
    unitPrice: 195000,
    lotId: 'lot-03',
    lotNumber: 'LOT-TC-202602-C01',
    colorTone: 'G05',
    calibre: 'C3',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    locationId: 'loc-k1-hl',
    locationCode: 'K1-HL-03',
    locationName: 'Khu cách ly K2 (Bãi D)',
    boxes: 8,
    sqm: 11.52,
    loosePieces: 0,
    estimatedLossValue: 2246400,
    defectType: 'broken_cracked',
    defectSeverity: 'critical',
    description: 'Nứt vỡ toàn bộ viên gạch trong quá trình lưu kho dài ngày bị ẩm sụp kệ nan tại bãi phụ.',
    sourceType: 'stocktake',
    sourceDocId: 'stk-03',
    sourceDocCode: 'KK-2026-0003',
    sourceDocDate: '28/09/2026 16:00',
    sourceDocLink: '/stocktakes/stk-03',
    supplierId: 'sup-03',
    supplierCode: 'NCC-TC',
    supplierName: 'Công ty CP Gạch men Taicera',
    inspectorName: 'Trần Đình Trọng (Thủ kho Hà Nội)',
    detectedAt: '28/09/2026 16:30',
    resolution: 'adjustment_writeoff',
    status: 'resolved',
    photos: [
      {
        id: 'photo-05',
        title: 'Thùng carton mủn do ẩm ướt và gạch vỡ',
        description: 'Vỡ gãy đôi 8 hộp',
        url: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?w=800&auto=format&fit=crop&q=80',
        capturedAt: '28/09/2026 16:35',
        capturedBy: 'Trần Đình Trọng',
        severity: 'critical',
      },
    ],
    history: [
      {
        id: 'hist-06',
        timestamp: '28/09/2026 16:30',
        actor: 'Trần Đình Trọng',
        role: 'Trưởng ban kiểm kê',
        action: 'Kiểm kê phát hiện',
        description: 'Ghi nhận tồn hư hỏng và đề xuất xuất huỷ cấn trừ hao hụt định mức.',
      },
      {
        id: 'hist-07',
        timestamp: '29/09/2026 11:20',
        actor: 'Chủ cửa hàng (Admin)',
        role: 'Chủ cửa hàng',
        action: 'Phê duyệt điều chỉnh huỷ',
        description: 'Đã duyệt phiếu điều chỉnh ĐC-2026-0012 hạch toán vào chi phí hao hụt kho.',
        previousStatus: 'processing',
        newStatus: 'resolved',
      },
    ],
  },
  {
    id: 'dg-04',
    code: 'HL-2026-0025',
    productId: 'prod-01',
    productSku: 'GK-PRI-8080-A1',
    productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
    brand: 'Prime Evolution',
    category: 'Gạch lát nền 80x80',
    dimensions: { length: 800, width: 800, thickness: 10 },
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 4,
    unitPrice: 240000,
    lotId: 'lot-01',
    lotNumber: 'LOT-PR-202604-A01',
    colorTone: 'B08',
    calibre: 'C2',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    locationId: 'loc-k1-xk',
    locationCode: 'K1-XK-02',
    locationName: 'Khu Xuất Hàng Cửa Số 2',
    boxes: 6,
    sqm: 8.64,
    loosePieces: 0,
    estimatedLossValue: 2073600,
    defectType: 'broken_cracked',
    defectSeverity: 'major',
    description: 'Vỡ cạnh 6 hộp khi xe nâng xếp dỡ chuẩn bị xuất hàng theo yêu cầu YCXK-2026-0120.',
    sourceType: 'issue',
    sourceDocId: 'req-120',
    sourceDocCode: 'YCXK-2026-0120',
    sourceDocDate: '08/10/2026 14:15',
    sourceDocLink: '/issue-requests/req-120',
    supplierId: 'sup-01',
    supplierCode: 'NCC-DT',
    supplierName: 'Công ty Cổ phần Đồng Tâm',
    inspectorName: 'Hoàng Văn Nam (Thủ kho xuất)',
    detectedAt: '08/10/2026 14:30',
    notes: 'Đã tách riêng khỏi pallet xuất hàng và chuyển về khu cách ly chờ duyệt điều chỉnh.',
    resolution: 'adjustment_writeoff',
    status: 'pending',
    photos: [
      {
        id: 'photo-06',
        title: 'Nứt vỡ góc cạnh khi bốc dỡ',
        description: 'Vết nứt trên thùng và cạnh gạch',
        url: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?w=800&auto=format&fit=crop&q=80',
        capturedAt: '08/10/2026 14:35',
        capturedBy: 'Hoàng Văn Nam',
        severity: 'major',
      },
    ],
    history: [
      {
        id: 'hist-08',
        timestamp: '08/10/2026 14:30',
        actor: 'Hoàng Văn Nam',
        role: 'Thủ kho xuất',
        action: 'Phát hiện sự cố',
        description: 'Phát hiện rơi vỡ trong quá trình soạn hàng tại cửa xuất số 2.',
      },
    ],
  },
  {
    id: 'dg-05',
    code: 'HL-2026-0021',
    productId: 'prod-02',
    productSku: 'GK-VIG-6060-A1',
    productName: 'Gạch Lát Nền Viglacera Calacatta Marble',
    brand: 'Viglacera Platinum',
    category: 'Gạch lát nền 60x60',
    dimensions: { length: 600, width: 600, thickness: 9.5 },
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 4,
    unitPrice: 215000,
    lotId: 'lot-02',
    lotNumber: 'LOT-VG-202603-B02',
    colorTone: 'A02',
    calibre: 'C1',
    warehouseId: 'wh-02',
    warehouseName: 'Kho Đông Anh',
    locationId: 'loc-da-hl',
    locationCode: 'DA-HL-01',
    locationName: 'Khu Hàng Lỗi Đông Anh',
    boxes: 4,
    sqm: 5.76,
    loosePieces: 0,
    estimatedLossValue: 1238400,
    defectType: 'chipped_edge',
    defectSeverity: 'minor',
    description: 'Khách hàng Công ty Tân Á hoàn trả 4 hộp do sứt mẻ góc cạnh khi giao đến công trình.',
    sourceType: 'customer_return',
    sourceDocId: 'cr-01',
    sourceDocCode: 'TH-2026-0008',
    sourceDocDate: '07/10/2026 11:00',
    sourceDocLink: '/returns/cr-01',
    supplierId: 'sup-02',
    supplierCode: 'NCC-VG',
    supplierName: 'Tổng Công ty Viglacera',
    inspectorName: 'Phạm Minh Đức (KCS Kho Đông Anh)',
    detectedAt: '07/10/2026 11:30',
    notes: 'Đã nhận lại tại kho Đông Anh, phân loại vào hàng lỗi chờ xử lý giảm giá thanh lý.',
    resolution: 'pending_decision',
    status: 'processing',
    photos: [
      {
        id: 'photo-07',
        title: 'Mẻ góc cạnh nhỏ trên viên gạch',
        description: 'Vết mẻ 2mm cạnh viền',
        url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800&auto=format&fit=crop&q=80',
        capturedAt: '07/10/2026 11:35',
        capturedBy: 'Phạm Minh Đức',
        severity: 'minor',
      },
    ],
    history: [
      {
        id: 'hist-09',
        timestamp: '07/10/2026 11:30',
        actor: 'Phạm Minh Đức',
        role: 'KCS Kho Đông Anh',
        action: 'Tiếp nhận hàng trả',
        description: 'Xác nhận kiểm đếm nhận lại 4 hộp lỗi mẻ góc.',
      },
    ],
  },
  {
    id: 'dg-06',
    code: 'HL-2026-0018',
    productId: 'prod-03',
    productSku: 'GK-TAI-3060-A1',
    productName: 'Gạch Ốp Tường Taicera Men Matt Xám',
    brand: 'Taicera Ceramics',
    category: 'Gạch ốp tường 30x60',
    dimensions: { length: 600, width: 300, thickness: 9 },
    grade: 'A1',
    sqmPerBox: 1.44,
    piecesPerBox: 8,
    unitPrice: 195000,
    lotId: 'lot-03',
    lotNumber: 'LOT-TC-202602-C01',
    colorTone: 'G05',
    calibre: 'C3',
    warehouseId: 'wh-01',
    warehouseName: 'Kho Hà Nội (Kho Tổng)',
    locationId: 'loc-k1-hl',
    locationCode: 'K1-HL-02',
    locationName: 'Khu cách ly K2 (Bãi D)',
    boxes: 10,
    sqm: 14.40,
    loosePieces: 0,
    estimatedLossValue: 2808000,
    defectType: 'broken_cracked',
    defectSeverity: 'critical',
    description: 'Nứt vỡ 10 hộp trong quá trình vận chuyển chuyển kho từ Kho Đông Anh về Kho Hà Nội.',
    sourceType: 'transfer',
    sourceDocId: 'tr-01',
    sourceDocCode: 'CK-2026-0005',
    sourceDocDate: '05/10/2026 15:00',
    sourceDocLink: '/transfers/tr-01',
    supplierId: 'sup-03',
    supplierCode: 'NCC-TC',
    supplierName: 'Công ty CP Gạch men Taicera',
    inspectorName: 'Trần Đình Trọng (Thủ kho Hà Nội)',
    detectedAt: '05/10/2026 16:00',
    notes: 'Đã lập biên bản bàn giao chênh lệch chuyển kho và nhập vào kho hư hỏng.',
    resolution: 'quarantine_storage',
    status: 'resolved',
    photos: [
      {
        id: 'photo-08',
        title: 'Vỡ dập nát sau vận chuyển',
        description: 'Vết nứt gãy chân chim ngang dọc',
        url: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?w=800&auto=format&fit=crop&q=80',
        capturedAt: '05/10/2026 16:05',
        capturedBy: 'Trần Đình Trọng',
        severity: 'critical',
      },
    ],
    history: [
      {
        id: 'hist-10',
        timestamp: '05/10/2026 16:00',
        actor: 'Trần Đình Trọng',
        role: 'Thủ kho trưởng',
        action: 'Tiếp nhận xe chuyển kho',
        description: 'Ghi nhận chênh lệch 10 hộp hỏng vỡ.',
      },
    ],
  },
];

function loadFromStorage(): DefectiveGood[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_DEFECTIVE_GOODS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return DEFAULT_DEFECTIVE_GOODS;
  } catch {
    return DEFAULT_DEFECTIVE_GOODS;
  }
}

function saveToStorage(data: DefectiveGood[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

export const defectiveGoodStore = {
  getDefectiveGoods(): DefectiveGood[] {
    return loadFromStorage();
  },

  getDefectiveGoodById(id: string): DefectiveGood | undefined {
    const goods = loadFromStorage();
    return goods.find((g) => g.id === id || g.code === id);
  },

  updateResolution(
    id: string,
    resolution: DefectResolution,
    notes?: string,
    actorName = 'Thủ kho phụ trách',
    actorRole = 'warehouse',
  ): DefectiveGood | undefined {
    const goods = loadFromStorage();
    const item = goods.find((g) => g.id === id || g.code === id);
    if (!item) return undefined;

    const now = new Date().toLocaleString('vi-VN');
    item.resolution = resolution;
    if (notes) item.resolutionNotes = notes;
    item.status = resolution === 'adjustment_writeoff' || resolution === 'return_to_supplier' ? 'processing' : item.status;
    
    item.history.push({
      id: `hist-${Date.now()}`,
      timestamp: now,
      actor: actorName,
      role: actorRole,
      action: 'Cập nhật hướng xử lý',
      description: `Chuyển hướng xử lý sang: ${
        resolution === 'quarantine_storage'
          ? 'Nhận vào kho hư hỏng'
          : resolution === 'return_to_supplier'
          ? 'Đề xuất trả lại NCC'
          : resolution === 'adjustment_writeoff'
          ? 'Đề xuất điều chỉnh / tiêu huỷ'
          : 'Chờ quyết định'
      }.`,
      note: notes,
    });

    saveToStorage(goods);
    return item;
  },

  appendDefectiveGood(
    item: Omit<DefectiveGood, 'id' | 'code' | 'detectedAt' | 'history'> & {
      id?: string;
      code?: string;
      detectedAt?: string;
    },
  ): DefectiveGood {
    const goods = loadFromStorage();
    const id = item.id || `dg-${Date.now().toString().slice(-6)}`;
    const now = new Date().toLocaleString('vi-VN');
    const newRecord: DefectiveGood = {
      ...item,
      id,
      code: item.code || `HL-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      detectedAt: item.detectedAt || now,
      history: [
        {
          id: `hist-${Date.now()}`,
          timestamp: now,
          actor: item.inspectorName || 'Thủ kho phụ trách',
          role: 'warehouse',
          action: 'Ghi nhận hàng lỗi',
          description: `Ghi nhận chuyển trạng thái từ tồn kho sang hàng lỗi: ${item.description}`,
        },
      ],
    };
    goods.unshift(newRecord);
    saveToStorage(goods);
    return newRecord;
  },

  resetDefectiveGoods(): DefectiveGood[] {
    saveToStorage(DEFAULT_DEFECTIVE_GOODS);
    return DEFAULT_DEFECTIVE_GOODS;
  },
};

