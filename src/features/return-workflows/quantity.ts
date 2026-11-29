import { m3ToMm3 } from '@shared/lib/units';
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

export const receiptPackagingOptions = [
  { value: 'SEALED', label: 'Thùng nguyên' },
  { value: 'OPEN', label: 'Thùng đã mở' },
  { value: 'LOOSE', label: 'Hàng lẻ' },
] as const;
export type ReceiptPackaging = typeof receiptPackagingOptions[number]['value'];

/** Measured volume is entered in m³ (29/11/2026); the API keeps mm³ with six decimals. */
export function volumeError(valueM3: string | undefined): string | undefined {
  const mm3 = m3ToMm3(valueM3);
  return mm3 == null || quantityError(mm3) ? 'Nhập thể tích (m³) lớn hơn 0, tối đa 15 chữ số thập phân.' : undefined;
}

export function receiptPortions(packagingState: string | undefined, quantityBase: string, measuredVolumeM3?: string):
  { packagingState: 'OPEN' | 'LOOSE'; quantityBase: string; measuredVolumeMm3?: string }[] | undefined {
  if ((quantityUnits(quantityBase) ?? 0n) <= 0n) return undefined;
  const measuredVolumeMm3 = measuredVolumeM3?.trim() ? m3ToMm3(measuredVolumeM3) ?? undefined : undefined;
  return packagingState === 'OPEN' || packagingState === 'LOOSE'
    ? [{ packagingState, quantityBase, ...(measuredVolumeMm3 ? { measuredVolumeMm3 } : {}) }]
    : undefined;
}
