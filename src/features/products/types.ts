import { formatMetreDimensions } from '@shared/lib/units';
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
  categoryId?: string;
  category: TileCategory;
  description?: string;
  images?: string[];
  dimensions: {
    length: number; // mm
    width: number; // mm
    heightMm?: number; // mm (chiều cao / độ dày)
    thickness?: number; // compat alias
  };
  surface?: string;
  material: TileMaterial;
  grade: TileGrade;
  usageLocation?: string[];
  manufacturerCode?: string;
  brand: string; // compat alias
  origin?: string;
  color?: string;
  baseUnit: string; // Mã UOM như 'Viên', 'Thùng', 'M2'
  wholeBaseUnits?: boolean;
  nominalSize?: string; // Read-only computed string '0,6 × 0,6 m'
  sqmPerPiece: number; // mm * mm / 1,000,000
  isLotManaged: boolean;
  oddLotThreshold: number; // m²
  minStockSqm: number;
  maxStockSqm: number;
  refPrice: number; // đ/m²
  defaultSupplier: string;
  status: 'active' | 'inactive';
  isActive?: boolean;
  packaging: PackagingLevel[];
  currentStockSqm: number;
  currentBoxes: number;
  createdAt: string;
  updatedAt?: string;
  expectedUpdatedAt?: string;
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

export function computeNominalSize(lengthMm?: number | string, widthMm?: number | string): string {
  if (lengthMm === undefined || lengthMm === null || widthMm === undefined || widthMm === null) {
    return '—';
  }
  const l = String(lengthMm).trim();
  const w = String(widthMm).trim();
  if (!l || !w) return '—';
  return formatMetreDimensions(l, w);
}
