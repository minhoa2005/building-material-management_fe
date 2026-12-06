import type { GoodsReceiptKind, SourceQuality } from './receipt.types';

export type ReceiptPackaging = 'SEALED' | 'OPEN' | 'LOOSE';

export type SourceKind = Exclude<GoodsReceiptKind, 'PURCHASE' | 'OTHER'>;

export type EligibleLine = {
  id: string;
  productName: string;
  productImageUrl?: string;
  productSku?: string;
  lot: string;
  unit?: string;
  whole?: boolean;
  perPackage?: string;
  /** Carton unit code the BE returns for the source line (plan "Đơn vị tính lấy từ danh mục", Phần 2 step 6). */
  packageUnit?: string;
  variants: { quality: SourceQuality; remaining: string; packaging: ReceiptPackaging }[];
};

export type Entry = {
  quantity: string;
  invalidQuantity?: boolean;
  quantityTouched?: boolean;
  quality: SourceQuality;
  locationId?: string;
  packaging: ReceiptPackaging;
  volume: string;
  damageReason: string;
};

export type SourceLineErrors = Partial<Record<'quantity' | 'quality' | 'location' | 'packaging' | 'volume', string>>;

// Dispatch lines from multiple bins share one row per product and lot.
export type TransferGroup = {
  key: string;
  productId: string;
  productName: string;
  lot: string;
  unit: string;
  perPackage?: string;
  wholeBaseUnits?: boolean;
  lines: { id: string; remaining: string }[];
  remaining: string;
};

export type TransferGood = { quantity: string; invalidQuantity?: boolean; quantityTouched?: boolean; locationId?: string };

export type DamageUnit = 'CARTON' | 'PIECE';

export type DamageRow = {
  key: string;
  productId?: string;
  groupKey?: string;
  amount: string;
  quantityTouched?: boolean;
  unit: DamageUnit;
  locationId?: string;
  note: string;
};

export type TransferReceiptLine = {
  dispatchLineId: string;
  qtyBase: string;
  qualityCode: 'GOOD' | 'DAMAGED';
  locationId: string;
  damageReason?: string;
};

type GoodErrors = Partial<Record<'quantity' | 'location', string>>;

type DamageErrors = Partial<Record<'product' | 'lot' | 'quantity' | 'location' | 'note', string>>;

export type TransferErrors = {
  good: Record<string, GoodErrors>;
  damage: Record<string, DamageErrors>;
  selection?: string;
};
