// Match the API's six-decimal quantity contract without floating-point rounding.
export function quantityUnits(value: string): bigint | undefined {
  if (!/^(0|[1-9]\d*)(\.\d{1,6})?$/.test(value)) return undefined;
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * 1000000n + BigInt(fraction.padEnd(6, '0'));
}
export function quantityError(value: string | undefined, maximum?: string, allowZero = false, whole = false): string | undefined {
  const quantity = quantityUnits(value || '');
  if (quantity === undefined || (allowZero ? quantity < 0n : quantity <= 0n)) return allowZero ? 'Nhập số không âm, tối đa 6 chữ số thập phân.' : 'Nhập số lớn hơn 0, tối đa 6 chữ số thập phân.';
  if (whole && quantity % 1000000n !== 0n) return 'Sản phẩm này cần số nguyên theo đơn vị gốc.';
  const cap = maximum === undefined ? undefined : quantityUnits(maximum);
  return cap !== undefined && quantity > cap ? `Số lượng vượt mức ${maximum} được hiển thị.` : undefined;
}

// Cartons are never opened: a planned quantity is whole cartons, plus the received loose lot whole.
// Mirrors the BE split rule; the BE stays authoritative (it also checks order and other open tasks).
export function cartonSplitError(value: string, piecesPerCarton?: number | string, looseQty?: string): string | undefined {
  const quantity = quantityUnits(value), carton = quantityUnits(String(piecesPerCarton ?? ''));
  if (quantity === undefined || carton === undefined || carton <= 0n) return undefined;
  const loose = quantityUnits(looseQty || '0') ?? 0n;
  if (quantity % carton === 0n || (loose > 0n && quantity >= loose && (quantity - loose) % carton === 0n)) return undefined;
  const unit = Number(carton / 1000000n);
  return `Không tự mở thùng: cất bội số của ${unit} viên/thùng${loose > 0n ? `, hoặc cộng trọn phần lẻ ${Number(loose) / 1000000} viên` : ''}.`;
}

export const receiptPackagingOptions = [
  { value: 'SEALED', label: 'Thùng nguyên' },
  { value: 'OPEN', label: 'Thùng đã mở' },
  { value: 'LOOSE', label: 'Hàng lẻ' },
] as const;
export type ReceiptPackaging = typeof receiptPackagingOptions[number]['value'];

export function receiptPortions(packagingState: string | undefined, quantityBase: string, measuredVolumeMm3: string):
  { packagingState: 'OPEN' | 'LOOSE'; quantityBase: string; measuredVolumeMm3: string }[] | undefined {
  return packagingState === 'OPEN' || packagingState === 'LOOSE'
    ? [{ packagingState, quantityBase, measuredVolumeMm3 }]
    : undefined;
}
