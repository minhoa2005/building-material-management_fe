export type TileGrade = 'A1' | 'A2' | 'A3';
export type TileSurface = 'Bóng' | 'Mờ' | 'Nhám' | 'Khác';
export type TileMaterial = 'Ceramic' | 'Porcelain' | 'Granite' | 'Khác';
export type TileCategory =
  | 'Gạch lát nền'
  | 'Gạch ốp tường'
  | 'Gạch ngoại thất'
  | 'Gạch trang trí';

export interface PackagingLevel {
  id: string;
  name: string; // 'Viên' | 'Hộp' | 'Pallet'
  factor: number; // Tỉ lệ quy đổi về Viên
  sqm: number; // m²/đơn vị
  barcode?: string;
  isDefaultImport: boolean;
  isDefaultExport: boolean;
  dimensions?: string; // D x R x C
  weightKg?: number; // kg
}

export interface TileProductDetail {
  id: string;
  sku: string;
  name: string;
  barcode?: string;
  category: TileCategory;
  description?: string;
  images?: string[];
  dimensions: {
    length: number; // mm
    width: number; // mm
    thickness?: number; // mm
  };
  surface: TileSurface;
  material: TileMaterial;
  grade: TileGrade;
  usageLocation?: string[];
  brand: string;
  origin?: string;
  baseUnit: 'Viên';
  sqmPerPiece: number; // mm * mm / 1,000,000
  isLotManaged: boolean;
  oddLotThreshold: number; // m²
  minStockSqm: number;
  maxStockSqm: number;
  refPrice: number; // đ/m²
  defaultSupplier: string;
  status: 'active' | 'inactive';
  packaging: PackagingLevel[];
  currentStockSqm: number;
  currentBoxes: number;
  createdAt: string;
  priceHistory?: { date: string; oldPrice: number; newPrice: number; changedBy: string }[];
}

export interface TileProduct {
  id: string;
  sku: string;
  name: string;
  brand: 'Prime' | 'Viglacera' | 'Taicera' | 'Đồng Tâm';
  category: string;
  dimensions: string;
  packaging: string;
  batchNumber: string;
  colorTone: string;
  manufactureDate: string;
  warehouseLocation: string;
  importPriceAvg: number;
  sellingPrice: number;
  stockQty: number;
  availableQty: number;
  reservedQty: number;
  status: 'available' | 'low_stock' | 'out_of_stock';
  shadeVariation?: 'V1' | 'V2' | 'V3' | 'V4';
  calibre?: string;
  supplierName?: string;
  qualityGrade?: string;
  totalBoxes?: number;
  importDocNumber?: string;
  notes?: string;
}
