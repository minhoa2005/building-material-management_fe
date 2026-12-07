import { ExactDecimal, exactOrZero, parseExactDecimal } from '@shared/lib/exactDecimal';
import { formatViQty, normalizeQuantity, readDocumentDecimal } from '@shared/lib/unitQuantity';
import { formatCartons } from '@shared/components/CartonQtyInput';
import { cartonLabel, type UnitName } from '@shared/lib/useUnitName';
import type {
  InspectionContextResponse,
  InspectionLineItem,
  InspectionDraftLine,
} from "@shared/types/inspections/inspection.types";

export const inspectionRowKey = (line: InspectionDraftLine, index: number) =>
  line.uiKey ?? line.id ?? line._id ?? String(index);

type Ctx = InspectionContextResponse | undefined;
type LineRef = Pick<
  InspectionLineItem,
  "poLineId" | "lotId" | "enteredQty" | "enteredUnit"
> & Pick<InspectionDraftLine, "savedConversion">;

const poLineOf = (context: Ctx, poLineId: string) =>
  context?.lines?.find((row) => row?._id === poLineId);
const productOf = (context: Ctx, productId?: string) =>
  context?.products?.find((row) => row.id === productId);

/** The carton unit code of this context (e.g. "Hộp"), or undefined when none is configured. */
export const cartonUnitOf = (context: Ctx, baseUnit: string) =>
  context?.cartonUnits?.find((code) => code !== baseUnit);

function countingUnit(
  context: Ctx,
  line: Pick<LineRef, "poLineId" | "lotId" | "savedConversion" | "enteredUnit">,
) {
  const poLine = poLineOf(context, line.poLineId);
  const product = productOf(context, poLine?.productId);
  const currentBaseUnit = product?.baseUnit ?? poLine?.baseUnitSnapshot ?? "";
  const previous = line.savedConversion;
  const sameSource = previous && (!previous.poLineId || previous.poLineId === line.poLineId);
  const unit = line.enteredUnit ?? (sameSource ? previous.enteredUnit : undefined) ?? currentBaseUnit;
  const saved = sameSource && previous.lotId === line.lotId && previous.enteredUnit === unit
    ? previous : undefined;
  const baseUnit = saved?.baseUnit ?? currentBaseUnit;
  const inactive = poLine?.inactiveInspectionUom;
  const isCarton = Boolean(
    context?.cartonUnits?.includes(unit) ||
    (saved && (unit !== baseUnit || context?.inactiveCartonUnits?.includes(unit))) ||
    (!saved && inactive?.code === unit && inactive.isCarton),
  );
  const isBase = Boolean(unit && unit === baseUnit && !isCarton);
  const available = Boolean(saved || isCarton ||
    (isBase && (product?.baseUnitAvailable !== false || inactive?.code === unit)));
  const piecesPerCarton = parseExactDecimal(saved
    ? saved.piecesPerCarton
    : context?.batches?.find((row) => row?.id === line.lotId)?.piecesPerCarton);
  const ratio = saved ? parseExactDecimal(saved.baseUnitsPerUnit)
    : isCarton && unit !== baseUnit ? piecesPerCarton
      : available && unit === baseUnit ? new ExactDecimal(1) : undefined;
  return { unit, baseUnit, isBase, isCarton, available, piecesPerCarton, saved,
    factor: ratio?.gt(0) ? ratio : undefined };
}

function selectableUnits(context: Ctx, poLineId: string, lotId?: string, lotPieces?: number) {
  const poLine = poLineOf(context, poLineId);
  const product = productOf(context, poLine?.productId);
  const baseUnit = product?.baseUnit ?? poLine?.baseUnitSnapshot ?? "";
  const inactive = poLine?.inactiveInspectionUom;
  const ratio = parseExactDecimal(lotPieces ?? context?.batches?.find((row) => row?.id === lotId)?.piecesPerCarton);
  const cartons = !lotId || ratio?.gt(0)
    ? [...(context?.cartonUnits ?? []).filter((code) => code !== baseUnit), ...(inactive?.isCarton ? [inactive.code] : [])]
    : [];
  const base = baseUnit && (product?.baseUnitAvailable !== false || inactive?.code === baseUnit) ? [baseUnit] : [];
  return [...new Set([...cartons, ...base])];
}

export function defaultInspectionUnit(context: Ctx, poLineId: string, lotId?: string) {
  return selectableUnits(context, poLineId, lotId)[0] ?? "";
}

export const lineUnit = (context: Ctx, line: Parameters<typeof countingUnit>[1]) =>
  countingUnit(context, line).unit;

export const unitFactor = (context: Ctx, line: Parameters<typeof countingUnit>[1], unit: string) =>
  countingUnit(context, { ...line, enteredUnit: unit }).factor;

export function inspectionUnitOptions(context: Ctx, line: LineRef, unitName: UnitName) {
  const { unit, saved } = countingUnit(context, line);
  const options: { value: string; label: string; disabled?: boolean }[] =
    selectableUnits(context, line.poLineId, line.lotId).map((value) => ({ value, label: unitName(value) }));
  if (saved && unit && !options.some((option) => option.value === unit))
    options.push({ value: unit, label: unitName(unit), disabled: true });
  return options;
}

export function inspectionLotChange(context: Ctx, line: InspectionDraftLine, lotId: string, lotPieces?: number) {
  if (line.lotId === lotId) return { lotId };
  const choices = selectableUnits(context, line.poLineId, lotId, lotPieces);
  const current = countingUnit(context, line);
  const first = line.packagingCondition === "LOOSE"
    ? choices.find((unit) => countingUnit(context, { ...line, lotId, enteredUnit: unit }).isBase)
    : choices[0];
  const enteredUnit = line.lotId && choices.includes(current.unit) ? current.unit : (first ?? "");
  if (!line.lotId || enteredUnit === current.unit) return { lotId, enteredUnit };
  const base = lineQuantities(context, line).base;
  const target = countingUnit(context, { ...line, lotId, enteredUnit });
  const factor = target.factor ?? (target.isCarton ? parseExactDecimal(lotPieces) : undefined);
  return {
    lotId,
    enteredUnit,
    ...(line.enteredQty.trim() && base !== undefined && factor?.gt(0)
      ? { enteredQty: exactOrZero(base).div(factor).toDecimalPlaces(6).toFixed() }
      : {}),
  };
}

export function splitInspectionUnit(context: Ctx, line: InspectionDraftLine) {
  const unit = lineUnit(context, line);
  const choices = selectableUnits(context, line.poLineId, line.lotId);
  if (line.packagingCondition === "LOOSE") {
    return choices.find((enteredUnit) => countingUnit(context, { ...line, enteredUnit, savedConversion: undefined }).isBase) ?? "";
  }
  return choices.includes(unit) ? unit : (choices[0] ?? "");
}

/** Base-unit and m² equivalents of a counted quantity. */
export function lineQuantities(context: Ctx, line: LineRef) {
  const poLine = poLineOf(context, line.poLineId);
  const product = productOf(context, poLine?.productId);
  const { factor, baseUnit, piecesPerCarton: perCarton, isCarton, unit, saved } = countingUnit(context, line);
  const entered = readDocumentDecimal(line.enteredQty.trim() || "0", { allowZero: true }).value;
  const base = entered?.isZero()
    ? new ExactDecimal(0)
    : factor && entered?.mul(factor);
  const pieceArea = product?.baseUnit === "M2"
    ? new ExactDecimal(1)
    : exactOrZero(product?.lengthMm).mul(exactOrZero(product?.widthMm)).div(1_000_000);
  const cartonUnit = isCarton ? unit : saved?.packageUnit ?? cartonUnitOf(context, baseUnit);
  const hasPackaging = Boolean(cartonUnit) && perCarton?.gt(0);
  return {
    base: base?.toFixed(),
    baseUnit,
    sqm: base && pieceArea.gt(0) ? base.mul(pieceArea).toFixed() : undefined,
    cartons: base && hasPackaging ? base.divToInt(perCarton!).toFixed() : "0",
    loose: base && hasPackaging ? base.mod(perCarton!).toFixed() : "0",
    cartonUnit: base && hasPackaging ? cartonUnit : undefined,
  };
}

/** Loose goods must be counted in a non-carton base unit (e.g. Viên), never in cartons. */
export function looseUnitError(
  context: Ctx,
  row: LineRef & Pick<InspectionLineItem, "packagingCondition">,
): string | undefined {
  if (!context || row.packagingCondition !== "LOOSE") return undefined;
  const { baseUnit, unit, isCarton } = countingUnit(context, row);
  const baseUnitIsCarton = Boolean(
    baseUnit && (context.cartonUnits?.includes(baseUnit) || context.inactiveCartonUnits?.includes(baseUnit)),
  );
  if (baseUnitIsCarton) return "Hàng lẻ cần đơn vị gốc khác đơn vị hộp";
  if ((baseUnit && unit !== baseUnit) || isCarton) {
    return baseUnit
      ? `Hàng lẻ phải nhập theo đơn vị gốc (${baseUnit})`
      : "Hàng lẻ phải nhập theo đơn vị gốc";
  }
  return undefined;
}

function inspectionLineQuantity(context: InspectionContextResponse, row: InspectionDraftLine) {
  const poLine = poLineOf(context, row.poLineId);
  const product = productOf(context, poLine?.productId);
  const { unit, baseUnit, isBase, isCarton, available, factor: ratio, piecesPerCarton: packaging } = countingUnit(context, row);
  const result = normalizeQuantity(row.enteredQty, {
    basePerUnit: ratio?.toFixed(),
    isBase,
    isCarton,
  }, (product?.wholeBaseUnits ?? poLine?.productSpec?.wholeBaseUnits) === true);
  if (result.error) {
    return { ...result, error: row.enteredQty.trim() ? result.error : "Nhập số lớn hơn 0." };
  }
  if (baseUnit && unit !== baseUnit && !isCarton) {
    return { ...result, error: "Kiểm hàng đếm theo hộp hoặc đơn vị gốc" };
  }
  if ((!available || !ratio) && row.lotId) return { ...result, error: "Thiếu hệ số quy đổi." };
  const error = (row.packagingCondition === "SEALED" && packaging?.gt(0) &&
      !exactOrZero(result.qtyBase).mod(packaging).isZero()
      ? "Hàng nguyên hộp phải đủ số viên theo quy cách, phần lẻ ghi dòng riêng là hàng lẻ"
      : undefined);
  return { ...result, error };
}

export function inspectionQuantityErrors(
  context: InspectionContextResponse,
  lines: InspectionDraftLine[],
  includeUntouched = true,
  confirm = true,
) {
  const accepted = new Map<string, InstanceType<typeof ExactDecimal>>();
  const validAccepted: { index: number; poLineId: string }[] = [];
  const errors: Record<number, string> = {};
  lines.forEach((row, index) => {
    if (!row.lotId) return;
    if (looseUnitError(context, row)) return; // The unit field owns this error.
    const quantity = inspectionLineQuantity(context, row);
    if (quantity.error) {
      if (includeUntouched || row.quantityTouched) errors[index] = quantity.error;
      return;
    }
    if (!confirm || row.ownershipDecision !== "ACCEPT") return;
    accepted.set(row.poLineId, (accepted.get(row.poLineId) ?? new ExactDecimal(0)).plus(quantity.qtyBase));
    validAccepted.push({ index, poLineId: row.poLineId });
  });

  for (const { index, poLineId } of validAccepted) {
    const headroom = context.quantities?.find((quantity) => quantity?.lineId === poLineId)?.acceptanceHeadroomQtyBase;
    if (headroom != null && accepted.get(poLineId)?.gt(headroom)) {
      errors[index] = "Tổng nhận vượt số lượng đơn mua còn lại";
    }
  }
  return errors;
}

export const formatQty = (value: string | undefined, digits = 2) => formatViQty(value, digits);

export function sumQuantities(context: Ctx, lines: LineRef[]) {
  const totals = lines.reduce(
    (sum, line) => {
      const q = lineQuantities(context, line);
      return {
        base: sum.base.plus(q.base ?? 0),
        sqm: sum.sqm.plus(q.sqm ?? 0),
        baseUnit: sum.baseUnit || q.baseUnit,
        cartons: sum.cartons.plus(q.cartons),
        loose: sum.loose.plus(q.cartonUnit ? q.loose : (q.base ?? 0)),
        cartonUnit: sum.cartonUnit ?? q.cartonUnit,
      };
    },
    {
      base: new ExactDecimal(0), sqm: new ExactDecimal(0), baseUnit: "",
      cartons: new ExactDecimal(0), loose: new ExactDecimal(0), cartonUnit: undefined as string | undefined,
    },
  );
  return {
    ...totals,
    base: totals.base.toFixed(), sqm: totals.sqm.toFixed(),
    cartons: totals.cartons.toFixed(), loose: totals.loose.toFixed(),
  };
}

/** Outstanding PO quantity per PO line as base-unit lines, so it sums and converts like counted lines. */
export function outstandingLines(context: Ctx): LineRef[] {
  return (context?.lines ?? []).filter(Boolean).flatMap((poLine) => {
    const qty = context?.quantities?.find(
      (row) => row?.lineId === poLine._id,
    )?.outstandingQtyBase;
    if (!parseExactDecimal(qty)) return [];
    const { baseUnit } = lineQuantities(context, {
      poLineId: poLine._id,
      lotId: "",
      enteredQty: "0",
    });
    return [
      {
        poLineId: poLine._id,
        lotId: "",
        enteredQty: qty!,
        enteredUnit: baseUnit,
      },
    ];
  });
}

/** Counted minus outstanding, in base units and m²; positive means more than the PO still expects. */
export function quantityVariance(
  counted: ReturnType<typeof sumQuantities>,
  due: ReturnType<typeof sumQuantities>,
) {
  return {
    base: exactOrZero(counted.base).minus(due.base).toDecimalPlaces(6).toFixed(),
    sqm: exactOrZero(counted.sqm).minus(due.sqm).toDecimalPlaces(6).toFixed(),
    baseUnit: due.baseUnit,
  };
}

/** "Khớp PO" / "Dư 2 Viên ≈ 0,72 m²" / "Dư 2 Viên" / "Thiếu 0,5 m²" — wording carries the meaning, colour is only a hint. */
export function describeVariance(
  v: ReturnType<typeof quantityVariance>,
  withBase = true,
  withSqm = true,
) {
  const amount = exactOrZero(withBase ? v.base : v.sqm);
  if (amount.isZero()) return "Khớp PO";
  const sqm = `${formatQty(exactOrZero(v.sqm).abs().toFixed())} m²`;
  if (!withBase) return `${amount.gt(0) ? "Dư" : "Thiếu"} ${sqm}`;
  const base = `${formatQty(exactOrZero(v.base).abs().toFixed(), 6)} ${v.baseUnit}`;
  return `${amount.gt(0) ? "Dư" : "Thiếu"} ${withSqm ? `${base} ≈ ${sqm}` : base}`;
}

/**
 * QĐ-02 for PO-line totals: "X Hộp + Y Viên" by the PO line's carton size and carton unit
 * (packaging snapshot, else the newest lot the BE returns); without a carton unit it stays in base units.
 */
export function formatPoLineQty(context: Ctx, poLineId: string, qtyBase: string | undefined, unitName: UnitName) {
  const poLine = poLineOf(context, poLineId);
  const { baseUnit } = lineQuantities(context, { poLineId, lotId: "", enteredQty: "0" });
  const perCarton = poLine?.packagingSnapshot?.baseUnitsPerPackage ?? poLine?.fallbackPiecesPerCarton ?? undefined;
  return formatCartons(qtyBase, perCarton, unitName(baseUnit), (poLine && cartonLabel(poLine, unitName)) ?? "");
}

/** "10 Hộp + 35 Viên = 435 Viên" by catalogue names; QĐ-02: no m². */
export function describeQuantities(q: ReturnType<typeof sumQuantities>, unitName: UnitName) {
  const base = unitName(q.baseUnit);
  const packs = q.cartonUnit
    ? `${formatQty(q.cartons, 0)} ${unitName(q.cartonUnit)}${q.loose !== "0" ? ` + ${formatQty(q.loose)} ${base}` : ""} = `
    : "";
  return `${packs}${formatQty(q.base, 6)} ${base}`;
}

/** Packaging state labels named after the carton unit (decision 3: "Hộp nguyên", "Hộp mở/rách"). */
export const packagingLabels = (cartonName: string) => ({
  SEALED: `${cartonName} nguyên`,
  OPENED: `${cartonName} mở/rách`,
  LOOSE: "Hàng lẻ",
});

/** "Viên / hộp": base unit name per carton name. */
export const piecesPerCartonLabel = (baseName: string, cartonName: string) => `${baseName} / ${cartonName.toLowerCase()}`;
