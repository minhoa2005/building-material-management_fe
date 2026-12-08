import { ExactDecimal, exactOrZero, parseExactDecimal } from '@shared/lib/exactDecimal';
import { formatCartons } from '@shared/components/CartonQtyInput';
import { DOCUMENT_DECIMAL_LIMIT, normalizeQuantity, readDocumentDecimal } from '@shared/lib/unitQuantity';
import { formatDecimal } from '@shared/lib/format';

export const MAX_LINE_NOTE_LENGTH = 2000;

export function parsePurchaseDecimal(raw: string) {
  return readDocumentDecimal(raw, { allowZero: true }).value;
}

function parseFactor(factor: string | number) {
  const value = parseExactDecimal(factor);
  return value?.gt(0) && value.decimalPlaces() <= 12 ? value : undefined;
}

export function maxEnteredQty(
  approvedBase: string | number,
  factor: string | number,
  roundArea = false,
  isCarton = !roundArea,
) {
  const ratio = parseFactor(factor);
  const approved = exactOrZero(approvedBase);
  if (!ratio || !approved.gt(0)) return { exact: '0', packaged: '0' };

  const quotient = approved.div(ratio);
  const exact = quotient.toDecimalPlaces(6, roundArea ? ExactDecimal.ROUND_HALF_UP : ExactDecimal.ROUND_DOWN).toFixed();
  return { exact, packaged: !roundArea && isCarton ? quotient.ceil().toFixed() : exact };
}

/** BR-08: each live PO consumes approval. Only a saved line may retain an existing carton allowance. */
export function rrLineAllowance(
  approvedBase: string | number | null | undefined,
  otherLinks: readonly { linkedQtyBase: string; roundingAllowanceQtyBase?: string }[],
  wholeBaseUnits: boolean,
  savedQtyBase?: string | null,
) {
  const other = otherLinks.reduce((sum, link) => sum.plus(exactOrZero(link.linkedQtyBase)), new ExactDecimal(0));
  const allowance = otherLinks.reduce(
    (max, link) => ExactDecimal.max(max, exactOrZero(link.roundingAllowanceQtyBase)),
    new ExactDecimal(0),
  );
  const remaining = exactOrZero(approvedBase).minus(other);
  const saved = parseExactDecimal(savedQtyBase);
  let looseCap = remaining;
  if (saved && allowance.gt(0)) {
    // Largest valid quantity strictly below remaining + allowance.
    const below = remaining.plus(allowance).minus('0.000001');
    const cap = ExactDecimal.max(remaining, wholeBaseUnits ? below.floor() : below);
    looseCap = ExactDecimal.max(remaining, ExactDecimal.min(saved, cap));
  }
  return { remaining: ExactDecimal.max(0, remaining).toFixed(), looseCap: ExactDecimal.max(0, looseCap).toFixed() };
}

export function exceedsPurchaseBaseAllowance(
  qtyBase: string,
  approvedBase: string,
  links: readonly { linkedQtyBase: string; roundingAllowanceQtyBase?: string }[],
  factor: string,
  isCarton: boolean,
  savedQtyBase?: string,
) {
  const remaining = exactOrZero(approvedBase).minus(
    links.reduce((sum, link) => sum.plus(link.linkedQtyBase), new ExactDecimal(0)),
  );
  const amount = exactOrZero(qtyBase);
  if (!savedQtyBase && !remaining.gt(0)) return true;
  if (amount.lte(remaining)) return false;

  const ownCarton = isCarton ? exactOrZero(factor) : new ExactDecimal(0);
  if ((!savedQtyBase || amount.gt(savedQtyBase)) && amount.minus(ownCarton).gte(remaining)) return true;

  let looseTotal = isCarton ? new ExactDecimal(0) : amount;
  let largestCarton = ownCarton;
  for (const link of links) {
    const carton = exactOrZero(link.roundingAllowanceQtyBase);
    if (carton.gt(0)) largestCarton = ExactDecimal.max(largestCarton, carton);
    else looseTotal = looseTotal.plus(link.linkedQtyBase);
  }
  return looseTotal.gte(approvedBase) || amount.minus(largestCarton).gte(remaining);
}

export function maxEnteredQtyInGroup(
  allowance: ReturnType<typeof rrLineAllowance>,
  factor: string | number,
  roundArea = false,
  isCarton = !roundArea,
) {
  const open = maxEnteredQty(allowance.looseCap, factor, roundArea, false);
  if (!isCarton) return open;
  const own = maxEnteredQty(allowance.remaining, factor, false, true).packaged;
  const packaged = ExactDecimal.max(own, exactOrZero(open.exact).floor());
  return { exact: ExactDecimal.min(open.exact, packaged).toFixed(), packaged: packaged.toFixed() };
}

export function orderedBaseQuantity(
  enteredQty: string,
  factor: string | number,
  roundArea: boolean,
  remainingBase: string | number,
): { ordered: string; over: string } | null {
  const qty = parsePurchaseDecimal(enteredQty);
  const ratio = parseFactor(factor);
  if (!qty?.gt(0) || !ratio) return null;
  const product = qty.mul(ratio);
  const ordered = roundArea ? product.toDecimalPlaces(6).ceil() : product;
  return { ordered: ordered.toFixed(), over: ExactDecimal.max(0, ordered.minus(exactOrZero(remainingBase))).toFixed() };
}

/** "= 3 Hộp + 2 Viên" (QĐ-02); without a carton size or carton name it stays in the base unit. */
export function orderedBaseNote(
  enteredQty: string,
  factor: string | number,
  roundArea: boolean,
  remainingBase: string | number,
  baseUnitName: string,
  perCarton?: string | number | null,
  cartonUnit?: string,
): string | null {
  const result = orderedBaseQuantity(enteredQty, factor, roundArea, remainingBase);
  return result ? '= ' + formatCartons(result.ordered, perCarton ?? undefined, baseUnitName, cartonUnit ?? '') : null;
}

export function exceedsQuantityLimit(qty: InstanceType<typeof ExactDecimal>, limit: ReturnType<typeof maxEnteredQty>) {
  return qty.gt(limit.exact) && (!qty.isInteger() || qty.gt(limit.packaged));
}

export function quantityLimitText({ exact, packaged }: ReturnType<typeof maxEnteredQty>, unit: string) {
  return 'Tối đa ' + ExactDecimal.max(exact, packaged).toFixed() + ' ' + unit;
}

/** Required unit purchase price: non-negative, up to 6 decimals (BE decimalStringSchema). */
export function validateUnitPrice(raw: string): string | undefined {
  return !parsePurchaseDecimal(raw)
    ? 'Nhập đơn giá từ 0 trở lên, nhỏ hơn 100000000000000 và tối đa 6 chữ số thập phân'
    : undefined;
}

/** Unit label for display: lookup catalogue name first, else option name, else code (plan "Đơn vị tính lấy từ danh mục", rule 5). */
export function formatUomLabel(
  uom?: { code?: string | null; name?: string | null } | null,
  fallback = '',
  lookupName?: (code?: string | null) => string | undefined,
): string {
  return lookupName?.(uom?.code)?.trim() || uom?.name?.trim() || uom?.code?.trim() || fallback;
}

interface PricingQuantity {
  enteredQty: string;
  qtyBase?: string;
  factor?: string | number;
  roundArea?: boolean;
  priceUnitsPerBase?: string;
}

function pricingQuantity(line: PricingQuantity) {
  if (!line.priceUnitsPerBase) return undefined;
  const qtyBase = line.qtyBase ?? (line.factor
    ? orderedBaseQuantity(line.enteredQty, line.factor, Boolean(line.roundArea), '0')?.ordered : undefined);
  const priceFactor = parseFactor(line.priceUnitsPerBase);
  return qtyBase && priceFactor ? exactOrZero(qtyBase).mul(priceFactor) : undefined;
}

function lineAmount(line: PricingQuantity, unitPrice: string) {
  const price = parsePurchaseDecimal(unitPrice);
  const qty = pricingQuantity(line);
  return price && qty ? price.mul(qty).toDecimalPlaces(6) : undefined;
}

export const PURCHASE_TOTAL_ERROR = 'Tổng tiền phải nhỏ hơn 100000000000000.';

export function purchaseLineAmountError(line: PricingQuantity, unitPrice: string) {
  return lineAmount(line, unitPrice)?.gte(DOCUMENT_DECIMAL_LIMIT)
    ? 'Thành tiền phải nhỏ hơn 100000000000000.'
    : undefined;
}

export function purchaseTotalError(total: string) {
  return exactOrZero(total).gte(DOCUMENT_DECIMAL_LIMIT) ? PURCHASE_TOTAL_ERROR : undefined;
}

export function normalizePurchaseQuantity(enteredQty: string, options: {
  factor: string | number; roundArea: boolean; isCarton: boolean; isBase: boolean; wholeBaseUnits: boolean; cartonUnit?: string;
}) {
  return normalizeQuantity(enteredQty, {
    basePerUnit: options.factor,
    areaMm2: options.roundArea ? '1' : null,
    isCarton: options.isCarton,
    isBase: options.isBase,
  }, options.wholeBaseUnits, { cartonUnit: options.cartonUnit });
}

export function formatPricingQuantity(line: PricingQuantity): string | null {
  const qty = pricingQuantity(line);
  return qty ? formatDecimal(qty.toFixed()) : null;
}

export function formatLineAmount(line: PricingQuantity, unitPrice: string): string | null {
  const amount = lineAmount(line, unitPrice);
  return amount ? formatDecimal(amount.toFixed()) : null;
}

export function sumLineAmounts(lines: readonly (PricingQuantity & { unitPurchasePrice: string })[]): string {
  return lines.reduce((sum, line) => sum.plus(lineAmount(line, line.unitPurchasePrice) ?? 0), new ExactDecimal(0)).toFixed();
}

/** Validate an optional line note against BE's trimmed 2000-character maximum. */
export function validateLineNote(note: string | undefined | null): string | undefined {
  if (!note) return undefined;
  const trimmed = note.trim();
  if (trimmed.length > MAX_LINE_NOTE_LENGTH) {
    return `Ghi chú tối đa ${MAX_LINE_NOTE_LENGTH} ký tự`;
  }
  return undefined;
}

/**
 * Matches BE 400 errors indicating the source replenishment request was edited
 * or is no longer in APPROVED state, requiring modal close + RR refresh.
 */
export function isReplenishmentStalePurchaseError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const status = 'status' in error ? error.status : undefined;
  if (status !== 400) return false;
  const data = 'data' in error ? (error.data as { message?: unknown } | undefined) : undefined;
  const msg = typeof data?.message === 'string' ? data.message : '';
  return (
    msg.includes('không ở trạng thái Duyệt') ||
    msg.includes('Đề nghị đã được sửa') ||
    msg.includes('Một PO phải thuộc một RR đã duyệt') ||
    msg.includes('Không tìm thấy lượng duyệt cho dòng RR')
  );
}
