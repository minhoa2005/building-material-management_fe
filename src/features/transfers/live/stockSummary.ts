import type { TransferOptions } from './api';
import { sourceBalances } from './dispatchAllocation';

type Fraction = { numerator: bigint; denominator: bigint };
const fraction = (value: string): Fraction => {
  const [whole, decimals = ''] = value.split('.');
  return { numerator: BigInt(whole + decimals), denominator: 10n ** BigInt(decimals.length) };
};
const gcd = (a: bigint, b: bigint): bigint => b ? gcd(b, a % b) : a;
function add(a: Fraction, b: Fraction): Fraction {
  const denominator = a.denominator * b.denominator;
  const numerator = a.numerator * b.denominator + b.numerator * a.denominator;
  const divisor = gcd(numerator, denominator);
  return { numerator: numerator / divisor, denominator: denominator / divisor };
}
function display(value: Fraction): string {
  const scaled = value.numerator * 1000n / value.denominator;
  const whole = (scaled / 1000n).toLocaleString('vi-VN');
  const decimals = (scaled % 1000n).toString().padStart(3, '0').replace(/0+$/, '');
  return `${value.numerator * 1000n % value.denominator ? '≈ ' : ''}${whole}${decimals ? ',' + decimals : ''}`;
}
const normalized = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();

export function transferStockSummary(options: TransferOptions, productId: string, lotId = '') {
  const product = options.products.find(row => row.id === productId);
  if (!product) return [];
  const stock = sourceBalances(options, productId).filter(row => !lotId || row.batch.id === lotId);
  const factor = (kind: 'piece' | 'carton' | 'pallet', batchId?: string): string | undefined => {
    const matches = (code: string, name = '') => kind === 'carton'
      ? !!options.units?.some(unit => unit.code === code && unit.isCarton)
      : kind === 'pallet' ? normalized(code) === 'PALLET' || normalized(name) === 'PALLET'
        : ['PIECE', 'VIEN', 'PCS', 'PC'].includes(normalized(code)) || normalized(name) === 'VIEN';
    if (matches(product.baseUnit, options.units?.find(unit => unit.code === product.baseUnit)?.name)) return '1';
    const choices = options.conversions?.filter(row => row.productId === productId && row.uom && matches(row.uom.code, row.uom.name));
    const conversion = choices?.find(row => row.productBatchId === batchId) ?? choices?.find(row => !row.productBatchId);
    return conversion?.basePerUnit ?? (kind === 'carton' && ['PIECE', 'VIEN', 'PCS', 'PC'].includes(normalized(product.baseUnit))
      ? options.batches.find(row => row.id === batchId)?.piecesPerCarton?.toString() : undefined);
  };
  return (['piece', 'carton', 'pallet'] as const).map((kind, index) => {
    let onHand: Fraction = { numerator: 0n, denominator: 1n };
    let available: Fraction = { numerator: 0n, denominator: 1n };
    let configured = stock.length > 0 || !!factor(kind, lotId || undefined);
    for (const balance of stock) {
      const perUnit = factor(kind, balance.batch.id);
      if (!perUnit || !/^(?:\d+)(?:\.\d+)?$/.test(perUnit) || fraction(perUnit).numerator <= 0n) { configured = false; break; }
      const divisor = fraction(perUnit);
      const convert = (value: string): Fraction => {
        const quantity = fraction(value);
        return { numerator: quantity.numerator * divisor.denominator, denominator: quantity.denominator * divisor.numerator };
      };
      onHand = add(onHand, convert(balance.quantityBase));
      const free = balance.availableQtyBase ?? balance.quantityBase;
      available = add(available, convert(free.startsWith('-') ? '0' : free));
    }
    return { unit: ['Viên', options.units?.find(unit => unit.isCarton)?.name || options.units?.find(unit => unit.isCarton)?.code || 'Hộp', 'Pallet'][index], onHand: configured ? display(onHand) : null, available: configured ? display(available) : null };
  });
}

/** Products with free stock in a storage location of the source warehouse (stocktake-locked stock excluded). */
export function productsWithSourceStock(options: TransferOptions | undefined) {
  const ids = new Set<string>();
  for (const product of options?.products ?? []) {
    if (sourceBalances(options, product.id).some(row => {
      const free = row.availableQtyBase ?? row.quantityBase;
      return !row.lockedByStocktake && !row.location.lockedByStocktake && /^\d+(?:\.\d+)?$/.test(free) && /[1-9]/.test(free);
    })) ids.add(product.id);
  }
  return ids;
}
