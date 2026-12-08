import { useCallback, useMemo } from 'react';
import { useGetUomLookupQuery } from '@features/uoms/api/uomsApi';
import { parseExactDecimal } from './exactDecimal';

export type UnitName = (code?: string | null) => string;

export type UomLookupFn = (code?: string | null) => string | undefined;

/**
 * Codes are stored, names are shown (plan "Đơn vị tính lấy từ danh mục", rule 5).
 * Reads the whole catalogue via `/uoms/lookup` (no `uom:read` needed), switched-off units included,
 * so old documents keep their names. A code missing from the catalogue is shown as the code itself.
 */
export function useUomCatalog(): {
  unitName: UnitName;
  lookupName: UomLookupFn;
  isLoaded: boolean;
} {
  const { data } = useGetUomLookupQuery();
  const { names, namesLower } = useMemo(() => {
    const exactMap = new Map<string, string>();
    const lowerMap = new Map<string, string>();
    for (const uom of data?.data.items ?? []) {
      if (!uom.code) continue;
      exactMap.set(uom.code, uom.name);
      const lower = uom.code.toLowerCase();
      if (!lowerMap.has(lower)) lowerMap.set(lower, uom.name);
    }
    return { names: exactMap, namesLower: lowerMap };
  }, [data]);

  const lookupName = useCallback<UomLookupFn>(
    (code?: string | null) => {
      const key = code?.trim();
      if (!key) return undefined;
      return names.get(key) ?? namesLower.get(key.toLowerCase());
    },
    [names, namesLower],
  );

  const unitName = useCallback<UnitName>(
    (code?: string | null) => (code ? lookupName(code) ?? code : ''),
    [lookupName],
  );

  return { unitName, lookupName, isLoaded: Boolean(data?.data.items) };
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
