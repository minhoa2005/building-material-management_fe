import { addDecimal, compareDecimal, isNonNegativeDecimal, mulDecimal } from '@shared/lib/decimal';
import { normalizeQuantity, roundsAreaUnit } from '@shared/lib/unitQuantity';
import type { TransferOptions, TransferSourceLocation } from './api';
import { sourceBalances } from './dispatchAllocation';

export const validQuantity = (value: string) => /^\d{1,14}(\.\d{1,6})?$/.test(value.trim()) && /[1-9]/.test(value);

export function lotSources(options: TransferOptions | undefined, productId: string, lotId?: string) {
  if (!lotId) return [];
  return sourceBalances(options, productId).filter(row => row.batch.id === lotId).map(row => ({
    sourceBalanceId: row.id,
    locationCode: row.location.code,
    qtyBase: row.lockedByStocktake || row.location.lockedByStocktake ? '0' : row.availableQtyBase ?? '0',
  }));
}

export function sourceQuantityError(row: TransferSourceLocation, stock: TransferSourceLocation | undefined, wholeBaseUnits: boolean) {
  if (!stock) return 'Ô này không còn khả dụng cho lô đã chọn.';
  if (!validQuantity(row.qtyBase)) return 'Nhập số lượng lớn hơn 0, tối đa 6 số thập phân.';
  if (wholeBaseUnits && /\.\d*[1-9]/.test(row.qtyBase)) return 'Nhập số nguyên theo đơn vị gốc.';
  if (compareDecimal(row.qtyBase.trim(), stock.qtyBase) > 0) return 'Số lượng vượt tồn khả dụng tại ô này.';
  return '';
}

export function requestQuantityBase(enteredQty: string, factor: string, baseUnit: string, enteredUnit: string, areaMm2: string | null | undefined, wholeBaseUnits: boolean) {
  if (!validQuantity(enteredQty) || !isNonNegativeDecimal(factor)) return null;
  const unit = { basePerUnit: factor, isBase: baseUnit === enteredUnit, areaMm2 };
  const input = addDecimal(enteredQty.trim(), '0');
  if (roundsAreaUnit(unit, wholeBaseUnits)) {
    const quantity = normalizeQuantity(input, unit, wholeBaseUnits, { legacy: true });
    return quantity.error || !validQuantity(quantity.qtyBase) ? null : quantity.qtyBase;
  }
  const quantity = mulDecimal(input, factor);
  return validQuantity(quantity) && (!wholeBaseUnits || !quantity.includes('.')) ? quantity : null;
}

export function sourceQuantityTotal(rows: TransferSourceLocation[]) {
  return rows.reduce((total, row) => validQuantity(row.qtyBase) ? addDecimal(total, row.qtyBase.trim()) : total, '0');
}
