export interface SourceReceiptItem {
  productId: string;
  productSku: string;
  productName: string;
  lotNumber: string;
  locationId: string;
  locationName: string;
  colorTone?: string;
  calibre?: string;
  sqmPerBox: number;
  availableBoxes: number;
  unitPrice: number;
  unit: string;
}

export interface SourceReceipt {
  receiptCode: string;
  supplierId: string;
  supplierName: string;
  receivedDate: string;
  warehouseName: string;
  items: SourceReceiptItem[];
}

export const MOCK_SOURCE_RECEIPTS: SourceReceipt[] = [
  {
    receiptCode: 'PN-2026-0005',
    supplierId: 'sup-01',
    supplierName: 'Công ty Cổ phần Prime Group',
    receivedDate: '01/10/2026',
    warehouseName: 'Kho Hà Nội',
    items: [
      {
        productId: 'prod-01',
        productSku: 'GK-PRI-8080-A1',
        productName: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng 80x80',
        lotNumber: 'LOT-PR-202604-A01',
        locationId: 'loc-01',
        locationName: 'K1-A-01-01',
        colorTone: 'V02 (Kem vàng)',
        calibre: 'C1',
        sqmPerBox: 1.92,
        availableBoxes: 60,
        unitPrice: 245000,
        unit: 'Hộp (1.92 m²)',
      },
      {
        productId: 'prod-04',
        productSku: 'PT-PRI-6060-M1',
        productName: 'Gạch Prime Men Matt 60x60 Xám Khói',
        lotNumber: 'LOT-PR-202605-B02',
        locationId: 'loc-02',
        locationName: 'K1-A-02-03',
        colorTone: 'G01 (Xám)',
        calibre: 'C2',
        sqmPerBox: 1.44,
        availableBoxes: 45,
        unitPrice: 195000,
        unit: 'Hộp (1.44 m²)',
      },
    ],
  },
  {
    receiptCode: 'PN-2026-0008',
    supplierId: 'sup-02',
    supplierName: 'Tổng công ty Viglacera - CTCP',
    receivedDate: '28/09/2026',
    warehouseName: 'Kho Hà Nội',
    items: [
      {
        productId: 'prod-02',
        productSku: 'VIG-GR-6060-M1',
        productName: 'Gạch Granite Viglacera Platinum Men Matt 60x60',
        lotNumber: 'LOT-VG-202603-V01',
        locationId: 'loc-03',
        locationName: 'K2-C-02-01',
        colorTone: 'M03 (Ghi đậm)',
        calibre: 'C2',
        sqmPerBox: 1.44,
        availableBoxes: 50,
        unitPrice: 215000,
        unit: 'Hộp (1.44 m²)',
      },
    ],
  },
  {
    receiptCode: 'PN-2026-0012',
    supplierId: 'sup-04',
    supplierName: 'Công ty Cổ phần Đồng Tâm',
    receivedDate: '02/10/2026',
    warehouseName: 'Kho Đông Anh',
    items: [
      {
        productId: 'prod-05',
        productSku: 'GK-DT-6060-A1',
        productName: 'Gạch Ngoại Thất Đồng Tâm Chống Trơn Cotto 60x60',
        lotNumber: 'LOT-DT-202605-D02',
        locationId: 'loc-05',
        locationName: 'Khu Hàng Lỗi K2 (Bãi D)',
        colorTone: 'T02 (Đỏ đất)',
        calibre: 'C2',
        sqmPerBox: 1.44,
        availableBoxes: 72,
        unitPrice: 252000,
        unit: 'Hộp (1.44 m²)',
      },
    ],
  },
  {
    receiptCode: 'PN-2026-0015',
    supplierId: 'sup-03',
    supplierName: 'Công ty Taicera Enterprise Việt Nam',
    receivedDate: '03/10/2026',
    warehouseName: 'Kho Đà Nẵng',
    items: [
      {
        productId: 'prod-03',
        productSku: 'TC-MM-6012-G1',
        productName: 'Gạch Men Matt Taicera Vân Đá 60x120',
        lotNumber: 'LOT-TC-202604-T01',
        locationId: 'loc-04',
        locationName: 'K1-B-01-05',
        colorTone: 'W01 (Trắng mờ)',
        calibre: 'C1',
        sqmPerBox: 1.44,
        availableBoxes: 35,
        unitPrice: 380000,
        unit: 'Hộp (1.44 m²)',
      },
    ],
  },
];
