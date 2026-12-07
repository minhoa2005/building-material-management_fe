import { packagingLabel } from './packagingLabel';
import { useCallback, useMemo } from 'react';
import { useGetUomsQuery } from '@features/uoms/api/uomsApi';

export type UnitName = (code?: string | null) => string;

/**
 * Codes are stored, names are shown (plan "Đơn vị tính lấy từ danh mục", rule 5).
 * Reads the whole catalogue, switched-off units included, so old documents keep their names.
 * A code missing from the catalogue is shown as the code itself.
 */
export function useUnitName(): UnitName {
  const { data } = useGetUomsQuery({ limit: 100 });
  const names = useMemo(() => new Map((data?.data.items ?? []).map(uom => [uom.code, uom.name])), [data]);
  return useCallback((code?: string | null) => (code ? packagingLabel(names.get(code) ?? code) : ''), [names]);
}

/** Carton name of a line: its snapshot, else the fallback unit the BE returns; undefined means base units only. */
export function cartonLabel(
  line: { packagingSnapshot?: { packageUnit?: string | null; baseUnitsPerPackage?: string | number | null } | null; fallbackPackageUnit?: string | null },
  unitName: UnitName,
): string | undefined {
  const code = line.packagingSnapshot?.packageUnit ?? line.fallbackPackageUnit;
  return code ? unitName(code) : undefined;
}

/** Select options labelled by name with the code as value; a saved code missing from the list stays as a locked option. */
export function unitSelectOptions(units: ReadonlyArray<{ code: string; name?: string | null }>, current?: string | null) {
  const options: Array<{ value: string; label: string; disabled?: boolean }> =
    units.map(unit => ({ value: unit.code, label: packagingLabel(unit.name || unit.code) }));
  if (current && !units.some(unit => unit.code === current)) options.push({ value: current, label: packagingLabel(current), disabled: true });
  return options;
}
