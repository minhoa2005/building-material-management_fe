import type { ProductSpecInfo } from '@shared/components';
import type {
  DirectPurchaseOrderOptionProduct,
  DirectPurchaseOrderOptionUnit,
  DirectPurchaseOrderPriceUnit,
} from '@shared/types/purchase-orders/purchase-order.types';
import type { UnitName, UomLookupFn } from '@shared/lib/useUnitName';
import {
  formatUomLabel,
  normalizePurchaseQuantity,
  orderedBaseNote,
  parsePurchaseDecimal,
  purchaseLineAmountError,
  validateLineNote,
  validateUnitPrice,
} from '../components/purchaseOrderLineUtils';

export interface DirectPoSavedSnapshot {
  enteredUomCode: string;
  baseUnitsPerUnit?: string;
  baseUnitSnapshot?: string;
  enteredUomIsCarton?: boolean;
  enteredUomAreaMm2?: string | null;
  packagingSnapshot?: {
    packageUnit?: string | null;
    baseUnitsPerPackage?: string | null;
  } | null;
}

export interface DirectPoDraftLine {
  localKey: string;
  persistedId?: string;
  productId: string;
  productSku: string;
  productName: string;
  productSpec?: ProductSpecInfo | null;
  baseUnit: string;
  wholeBaseUnits: boolean;
  uomCode: string;
  enteredQty: string;
  priceUnit: string;
  unitPurchasePrice: string;
  note: string;
  savedSnapshot?: DirectPoSavedSnapshot;
  touchedQty?: boolean;
  touchedPrice?: boolean;
}

export interface DirectPoLineUnitSpec {
  factor?: string;
  baseUnit: string;
  isBase: boolean;
  isCarton: boolean;
  roundArea: boolean;
  cartonSize?: string;
  cartonUnitCode?: string;
}

export interface DirectPoLineValidation {
  qtyError?: string;
  orderUnitError?: string;
  priceError?: string;
  priceUnitError?: string;
  amountError?: string;
  noteError?: string;
}

export function unitFactor(unit?: DirectPurchaseOrderOptionUnit | null): string | undefined {
  return unit?.basePerUnit ?? unit?.baseUnitsPerUnit;
}

/** D11: default order unit is the product's `isCarton` unit, falling back to base unit. */
export function defaultDirectOrderUnit(product: DirectPurchaseOrderOptionProduct): string {
  return product.units?.find((u) => u.isCarton)?.code ?? product.baseUnit ?? product.units?.[0]?.code ?? '';
}

export function defaultDirectPriceUnit(product: DirectPurchaseOrderOptionProduct): string {
  const units = product.priceUnits ?? [];
  if (product.defaultPriceUnit && units.some((u) => u.code === product.defaultPriceUnit)) {
    return product.defaultPriceUnit;
  }
  return units[0]?.code ?? '';
}

export function resolveLineUnitSpec(
  line: DirectPoDraftLine,
  product?: DirectPurchaseOrderOptionProduct,
): DirectPoLineUnitSpec {
  const matchedUnit = product?.units?.find((u) => u.code === line.uomCode);
  const keepSaved = Boolean(
    line.savedSnapshot &&
      line.uomCode === line.savedSnapshot.enteredUomCode &&
      line.savedSnapshot.baseUnitsPerUnit,
  );
  const baseUnit =
    (keepSaved ? line.savedSnapshot?.baseUnitSnapshot : undefined) ??
    product?.baseUnit ??
    line.baseUnit;
  const factor = keepSaved ? line.savedSnapshot?.baseUnitsPerUnit : unitFactor(matchedUnit);
  const isCarton = keepSaved
    ? Boolean(line.savedSnapshot?.enteredUomIsCarton ?? matchedUnit?.isCarton)
    : Boolean(matchedUnit?.isCarton);
  const areaMm2 = keepSaved
    ? (line.savedSnapshot?.enteredUomAreaMm2 ?? matchedUnit?.areaMm2 ?? null)
    : (matchedUnit?.areaMm2 ?? null);
  const isBase = Boolean(baseUnit && line.uomCode === baseUnit);
  const roundArea = Boolean(line.wholeBaseUnits && areaMm2 != null && !isBase);

  const cartonUnit = product?.units?.find((u) => u.isCarton);
  const cartonSize =
    unitFactor(cartonUnit) ??
    line.savedSnapshot?.packagingSnapshot?.baseUnitsPerPackage ??
    (isCarton ? factor : undefined);
  const cartonUnitCode =
    cartonUnit?.code ??
    line.savedSnapshot?.packagingSnapshot?.packageUnit ??
    (isCarton ? line.uomCode : undefined);

  return {
    factor,
    baseUnit,
    isBase,
    isCarton,
    roundArea,
    cartonSize: cartonSize ?? undefined,
    cartonUnitCode: cartonUnitCode ?? undefined,
  };
}

export function lineUomDisplayName(
  uomCode: string,
  product: DirectPurchaseOrderOptionProduct | undefined,
  unitName: UnitName,
  lookupName: UomLookupFn,
): string {
  const matched = product?.units?.find((u) => u.code === uomCode);
  return matched ? formatUomLabel(matched, unitName(uomCode) || uomCode, lookupName) : unitName(uomCode) || uomCode;
}

export function normalizeDirectLineQuantity(
  line: DirectPoDraftLine,
  product: DirectPurchaseOrderOptionProduct | undefined,
  unitName: UnitName,
  lookupName: UomLookupFn,
) {
  const spec = resolveLineUnitSpec(line, product);
  if (!line.uomCode || !spec.factor) {
    return {
      enteredQty: parsePurchaseDecimal(line.enteredQty)?.toFixed() ?? '',
      qtyBase: '0',
      error: 'Chọn đơn vị đặt có quy đổi.',
      spec,
    };
  }
  const normalized = normalizePurchaseQuantity(line.enteredQty, {
    factor: spec.factor,
    roundArea: spec.roundArea,
    isCarton: spec.isCarton,
    isBase: spec.isBase,
    wholeBaseUnits: line.wholeBaseUnits,
    cartonUnit: spec.isCarton ? lineUomDisplayName(line.uomCode, product, unitName, lookupName) : undefined,
  });
  return { ...normalized, spec };
}

export function findLinePriceUnit(
  line: DirectPoDraftLine,
  product?: DirectPurchaseOrderOptionProduct,
): DirectPurchaseOrderPriceUnit | undefined {
  return product?.priceUnits?.find((u) => u.code === line.priceUnit);
}

export function directLinePricingInput(
  line: DirectPoDraftLine,
  product: DirectPurchaseOrderOptionProduct | undefined,
  unitName: UnitName,
  lookupName: UomLookupFn,
) {
  const normalized = normalizeDirectLineQuantity(line, product, unitName, lookupName);
  const priceUnit = findLinePriceUnit(line, product);
  return {
    enteredQty: line.enteredQty,
    qtyBase: normalized.error ? undefined : normalized.qtyBase,
    factor: normalized.spec.factor,
    roundArea: normalized.spec.roundArea,
    priceUnitsPerBase: priceUnit?.priceUnitsPerBase,
    unitPurchasePrice: line.unitPurchasePrice,
  };
}

export function directLineConversionNote(
  line: DirectPoDraftLine,
  product: DirectPurchaseOrderOptionProduct | undefined,
  unitName: UnitName,
): string | null {
  const spec = resolveLineUnitSpec(line, product);
  if (!spec.factor || spec.isBase) return null;
  const baseLabel = unitName(spec.baseUnit) || spec.baseUnit;
  const cartonLabel = spec.cartonUnitCode ? unitName(spec.cartonUnitCode) : '';
  return orderedBaseNote(
    line.enteredQty,
    spec.factor,
    spec.roundArea,
    '0',
    baseLabel,
    spec.cartonSize,
    cartonLabel,
  );
}

export function validateDirectLine(
  line: DirectPoDraftLine,
  product: DirectPurchaseOrderOptionProduct | undefined,
  unitName: UnitName,
  lookupName: UomLookupFn,
  submitAttempted: boolean,
  forceShow = false,
): DirectPoLineValidation {
  const normalized = normalizeDirectLineQuantity(line, product, unitName, lookupName);
  const showQty = Boolean(forceShow || submitAttempted || line.touchedQty);
  const showPrice = Boolean(forceShow || submitAttempted || line.touchedPrice);
  const orderUnitError =
    (forceShow || submitAttempted) && (!line.uomCode || !normalized.spec.factor)
      ? 'Chọn đơn vị đặt có quy đổi.'
      : undefined;
  const qtyError = showQty && !orderUnitError ? normalized.error : undefined;
  const rawPriceError = validateUnitPrice(line.unitPurchasePrice);
  const priceError = showPrice ? rawPriceError : undefined;
  const priceUnitError =
    (forceShow || submitAttempted || Boolean(product)) && !findLinePriceUnit(line, product)
      ? 'Chọn đơn vị tính giá hiện hành và nhập lại đơn giá.'
      : undefined;
  const amountError =
    (forceShow || submitAttempted || showQty || showPrice) && !normalized.error && !rawPriceError
      ? purchaseLineAmountError(directLinePricingInput(line, product, unitName, lookupName), line.unitPurchasePrice)
      : undefined;

  return {
    qtyError,
    orderUnitError,
    priceError,
    priceUnitError,
    amountError,
    noteError: validateLineNote(line.note),
  };
}
