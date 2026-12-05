import { packagingLabel } from '@shared/lib/packagingLabel';
import { m3ToMm3 } from '@shared/lib/units';
import { formatScaled6, normalizeQuantity, type UnitDescriptor } from '@shared/lib/unitQuantity';
import type { LookupRow } from './api';
import type { ReceiptPackaging } from '@shared/types/receipts/receipt-form.types';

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
  { value: 'SEALED', label: 'Bao bì nguyên' },
  { value: 'OPEN', label: 'Bao bì đã mở' },
  { value: 'LOOSE', label: 'Hàng lẻ' },
] as const satisfies ReadonlyArray<{ value: ReceiptPackaging; label: string }>;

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

export type ReturnQuantitySource = Pick<LookupRow, '_id' | 'unit' | 'baseUnitSnapshot' | 'baseUnitsPerPackage' | 'packagingSnapshot' | 'enteredUnit' | 'baseUnitsPerUnit' | 'wholeBaseUnits' | 'availableQty'>;

export function returnRequestUnits(source?: ReturnQuantitySource, packagingName = 'Hộp'): (UnitDescriptor & { code: string; name: string })[] {
  if (!source) return [];
  const units: (UnitDescriptor & { code: string; name: string })[] = [
    { code: 'BASE', name: source.unit || source.baseUnitSnapshot || 'Đơn vị gốc', isBase: true },
  ];
  const perCarton = source.baseUnitsPerPackage ?? source.packagingSnapshot?.baseUnitsPerPackage;
  if (Number(perCarton) > 0) units.push({ code: 'CARTON', name: packagingLabel(source.packagingSnapshot?.packageUnit || packagingName), isCarton: true, basePerUnit: perCarton });
  if (['m2', 'm²', 'mét vuông'].includes(source.enteredUnit?.toLowerCase() || '') && Number(source.baseUnitsPerUnit) > 0) {
    units.push({ code: 'AREA', name: 'm²', areaMm2: '1000000', basePerUnit: source.baseUnitsPerUnit });
  }
  return units;
}

export function normalizeReturnRequestQuantity(value: string | undefined, unitCode: string | undefined, source?: ReturnQuantitySource) {
  const unit = returnRequestUnits(source).find(entry => entry.code === (unitCode ?? 'BASE'));
  if (!unit) return { qtyBase: '', error: 'Chọn đơn vị của dòng chứng từ nguồn.' };
  const normalized = normalizeQuantity(value, unit, source?.wholeBaseUnits ?? false, { legacy: true });
  return {
    qtyBase: normalized.qtyBase,
    error: normalized.error || quantityError(normalized.qtyBase, source?.availableQty ?? undefined, false, source?.wholeBaseUnits),
  };
}

type CustomerReturnPart = { index: number; sourceId: string; lotId?: string; quantity: string; available?: string | null; sourceAvailable?: string | null };

export function customerReturnQuantityLimits(parts: CustomerReturnPart[]): Record<number, { available: string; remaining: string; exceeded: boolean }> {
  const quantities = parts.map(part => ({ ...part, quantity: quantityUnits(part.quantity) ?? 0n }));
  return Object.fromEntries(quantities.flatMap(({ index, sourceId, lotId, available, sourceAvailable, quantity }) => {
    const sourceCap = quantityUnits(sourceAvailable ?? available ?? '');
    const lotCap = quantityUnits(available ?? '');
    if (sourceCap === undefined || lotCap === undefined) return [];
    let sourceLeft = sourceCap, lotLeft = lotCap;
    for (const other of quantities) {
      if (other.index === index || other.sourceId !== sourceId) continue;
      sourceLeft -= other.quantity;
      if (other.lotId === lotId) lotLeft -= other.quantity;
    }
    const left = sourceLeft < lotLeft ? sourceLeft : lotLeft;
    const remaining = left - quantity;
    return [[index, {
      available: formatScaled6(left > 0n ? left : 0n),
      remaining: formatScaled6(remaining > 0n ? remaining : 0n),
      exceeded: quantity > 0n && quantity > left,
    }]];
  }));
}

export function enteredCustomerReturnLimits(lines: Record<string, string>[], sources: Record<number, LookupRow>) {
  return customerReturnQuantityLimits(lines.flatMap((line, index) => {
    const source = sources[index];
    if (!source || source._id !== line.salesIssueLineId ||
        (source.sourceLots && (!source.lotId || source.lotId !== line.lotId))) return [];
    const { qtyBase } = normalizeReturnRequestQuantity(line.enteredQty, line.enteredUnit, source);
    return [{ index, sourceId: source._id, lotId: source.lotId, quantity: qtyBase,
      available: source.availableQty, sourceAvailable: source.sourceAvailableQty }];
  }));
}

export function enteredSupplierReturnLimits(lines: Record<string, string>[], sources: Record<number, LookupRow>, balances: Record<string, LookupRow>) {
  return customerReturnQuantityLimits(lines.flatMap((line, index) => {
    const source = sources[index];
    const balance = balances[line.balanceId];
    if (!source || source._id !== line.originLineId || balance?.availableQty == null || line.defectHoldId) return [];
    const { qtyBase } = normalizeReturnRequestQuantity(line.enteredQty, line.enteredUnit, source);
    return [{ index, sourceId: balance._id, lotId: source._id, quantity: qtyBase,
      available: source.availableQty, sourceAvailable: balance.availableQty }];
  }));
}
