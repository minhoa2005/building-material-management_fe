import { FIXED_UNITS } from './fixedUnits';
import { parseExactDecimal } from './exactDecimal';

export type UnitName = (code?: string | null) => string;

export type UomLookupFn = (code?: string | null) => string | undefined;

const lookupName: UomLookupFn = (code) => {
  const key = code?.trim().toLowerCase();
  return FIXED_UNITS.find((unit) => unit.toLowerCase() === key);
};

const unitName: UnitName = (code) => lookupName(code) ?? code ?? '';

export function useUomCatalog(): {
  unitName: UnitName;
  lookupName: UomLookupFn;
  isLoaded: boolean;
} {
  return { unitName, lookupName, isLoaded: true };
}

export function useUnitName(): UnitName {
  return useUomCatalog().unitName;
}

/** Carton name of a line: its snapshot, else the fallback unit the BE returns; undefined means base units only. */
export function cartonLabel(
  line: { packagingSnapshot?: { packageUnit?: string | null; baseUnitsPerPackage?: string | number | null } | null; fallbackPackageUnit?: string | null },
  unitName: UnitName,
): string | undefined {
  const code = line.packagingSnapshot?.packageUnit ?? line.fallbackPackageUnit;
  return code ? unitName(code) : undefined;
}

/**
 * Resolves a paired (perPackage, cartonUnit) spec from the same source:
 * 1) packagingSnapshot (baseUnitsPerPackage > 0 and packageUnit non-empty)
 * 2) fallback pair (fallbackPiecesPerCarton > 0 and fallbackPackageUnit non-empty)
 * Returns undefined when either part of the chosen source is missing.
 */
export function resolveCartonSpec(
  line: {
    packagingSnapshot?: { packageUnit?: string | null; baseUnitsPerPackage?: string | number | null } | null;
    fallbackPiecesPerCarton?: string | number | null;
    fallbackPackageUnit?: string | null;
  },
  unitName: UnitName,
): { perPackage: string; cartonUnit: string } | undefined {
  const snapUnit = line.packagingSnapshot?.packageUnit?.trim();
  const snapFactor = parseExactDecimal(line.packagingSnapshot?.baseUnitsPerPackage);
  if (snapUnit && snapFactor?.gt(0)) {
    return {
      perPackage: String(line.packagingSnapshot!.baseUnitsPerPackage),
      cartonUnit: unitName(snapUnit),
    };
  }
  const fbUnit = line.fallbackPackageUnit?.trim();
  const fbFactor = parseExactDecimal(line.fallbackPiecesPerCarton);
  if (fbUnit && fbFactor?.gt(0)) {
    return {
      perPackage: String(line.fallbackPiecesPerCarton),
      cartonUnit: unitName(fbUnit),
    };
  }
  return undefined;
}

/** Select options labelled by name with the code as value; a saved code missing from the list stays as a locked option. */
export function unitSelectOptions(
  units: ReadonlyArray<{ code: string; name?: string | null }>,
  current?: string | null,
  lookupName?: UomLookupFn,
) {
  const options: Array<{ value: string; label: string; disabled?: boolean }> =
    units.map(unit => ({
      value: unit.code,
      label: lookupName?.(unit.code)?.trim() || unit.name?.trim() || unit.code,
    }));
  if (current && !units.some(unit => unit.code === current)) {
    options.push({
      value: current,
      label: lookupName?.(current)?.trim() || current,
      disabled: true,
    });
  }
  return options;
}
