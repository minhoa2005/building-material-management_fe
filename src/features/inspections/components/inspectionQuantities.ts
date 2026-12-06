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

/** The carton unit code of this context (e.g. "BOX"), or undefined when none is configured. */
export const cartonUnitOf = (context: Ctx, baseUnit: string) =>
  context?.cartonUnits?.find((code) => code !== baseUnit);

/** Default unit for counting: carton unit when configured (unless lot lacks a carton size), else base unit. */
export function defaultInspectionUnit(context: Ctx, poLineId: string, lotId?: string): string {
  const poLine = poLineOf(context, poLineId);
  const product = productOf(context, poLine?.productId);
  const baseUnit = product?.baseUnit ?? poLine?.baseUnitSnapshot ?? "";
  const cartonUnit = cartonUnitOf(context, baseUnit);
  if (!cartonUnit) return baseUnit;
  if (lotId) {
    const batch = context?.batches?.find((b) => b?.id === lotId);
    return parseExactDecimal(batch?.piecesPerCarton)?.gt(0) ? cartonUnit : baseUnit;
  }
  return cartonUnit;
}

/** Unit the line is counted in: explicit choice, else the PO line's unit, else the product base unit. */
export function lineUnit(
  context: Ctx,
  line: Pick<LineRef, "poLineId" | "enteredUnit">,
) {
  const poLine = poLineOf(context, line.poLineId);
  return (
    line.enteredUnit ||
    poLine?.enteredUomCodeSnapshot ||
    poLine?.enteredUnit ||
    productOf(context, poLine?.productId)?.baseUnit ||
    poLine?.baseUnitSnapshot ||
    ""
  );
}

/** Base units per one `unit` for this line, or undefined when the ratio is not known to the UI. */
export function unitFactor(
  context: Ctx,
  line: Pick<LineRef, "poLineId" | "lotId" | "savedConversion">,
  unit: string,
) {
  const poLine = poLineOf(context, line.poLineId);
  const baseUnit = productOf(context, poLine?.productId)?.baseUnit ?? poLine?.baseUnitSnapshot;
  if (!unit) return undefined;
  if (unit === baseUnit) return new ExactDecimal(1);
  const saved = line.savedConversion;
  if (saved && saved.lotId === line.lotId && saved.enteredUnit === unit) {
    return parseExactDecimal(saved.baseUnitsPerUnit);
  }
  const ratio = context?.cartonUnits?.includes(unit)
    ? context.batches?.find((row) => row?.id === line.lotId)?.piecesPerCarton
    : unit === (poLine?.enteredUomCodeSnapshot ?? poLine?.enteredUnit)
      ? poLine?.conversionSnapshot
      : undefined;
  const factor = parseExactDecimal(ratio);
  return factor?.gt(0) ? factor : undefined;
}

function packagingFactor(context: Ctx, line: LineRef) {
  const saved = line.savedConversion;
  if (saved && saved.lotId === line.lotId && saved.enteredUnit === lineUnit(context, line)) {
    return parseExactDecimal(saved.piecesPerCarton);
  }
  return parseExactDecimal(context?.batches?.find((row) => row?.id === line.lotId)?.piecesPerCarton);
}

/** Base-unit and m² equivalents of a counted quantity. */
export function lineQuantities(context: Ctx, line: LineRef) {
  const poLine = poLineOf(context, line.poLineId);
  const product = productOf(context, poLine?.productId);
  const factor = unitFactor(context, line, lineUnit(context, line));
  const entered = readDocumentDecimal(line.enteredQty.trim() || "0", { allowZero: true }).value;
  const base = entered?.isZero()
    ? new ExactDecimal(0)
    : factor && entered?.mul(factor);
  const pieceArea = product?.baseUnit === "M2"
    ? new ExactDecimal(1)
    : exactOrZero(product?.lengthMm).mul(exactOrZero(product?.widthMm)).div(1_000_000);
  const baseUnit = product?.baseUnit ?? poLine?.baseUnitSnapshot ?? "";
  const perCarton = packagingFactor(context, line);
  const cartonUnit = cartonUnitOf(context, baseUnit);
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
  row: Pick<
    InspectionLineItem,
    "poLineId" | "lotId" | "enteredQty" | "enteredUnit" | "packagingCondition"
  >,
): string | undefined {
  if (!context || row.packagingCondition !== "LOOSE") return undefined;
  const { baseUnit } = lineQuantities(context, row);
  const currentUnit = lineUnit(context, row);
  const baseUnitIsCarton = Boolean(
    baseUnit && context.cartonUnits?.includes(baseUnit),
  );
  const currentUnitIsCarton = Boolean(
    currentUnit && context.cartonUnits?.includes(currentUnit),
  );
  if (baseUnitIsCarton) return "Hàng lẻ cần đơn vị gốc khác đơn vị thùng";
  if ((baseUnit && currentUnit !== baseUnit) || currentUnitIsCarton) {
    return baseUnit
      ? `Hàng lẻ phải nhập theo đơn vị gốc (${baseUnit})`
      : "Hàng lẻ phải nhập theo đơn vị gốc";
  }
  return undefined;
}

function inspectionLineQuantity(context: InspectionContextResponse, row: InspectionDraftLine) {
  const poLine = poLineOf(context, row.poLineId);
  const product = productOf(context, poLine?.productId);
  const baseUnit = product?.baseUnit ?? poLine?.baseUnitSnapshot;
  const unit = lineUnit(context, row);
  const isCarton = unit !== baseUnit && context.cartonUnits?.includes(unit) === true;
  const ratio = unitFactor(context, row, unit);
  const result = normalizeQuantity(row.enteredQty, {
    basePerUnit: ratio?.toFixed(),
    isBase: unit === baseUnit,
    isCarton,
  }, (product?.wholeBaseUnits ?? poLine?.productSpec?.wholeBaseUnits) === true);
  if (result.error) {
    return { ...result, error: row.enteredQty.trim() ? result.error : "Nhập số lớn hơn 0." };
  }
  if (baseUnit && unit !== baseUnit && !isCarton) {
    return { ...result, error: "Kiểm hàng đếm theo thùng hoặc đơn vị gốc" };
  }
  if (isCarton && !ratio && row.lotId) return { ...result, error: "Thiếu hệ số quy đổi." };
  const packaging = packagingFactor(context, row);
  const error = (row.packagingCondition === "SEALED" && packaging?.gt(0) &&
      !exactOrZero(result.qtyBase).mod(packaging).isZero()
      ? "Hàng nguyên thùng phải đủ số viên theo quy cách, phần lẻ ghi dòng riêng là hàng lẻ"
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
