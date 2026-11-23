import { Alert, Button, Form, Select } from '@shared/ui';
import type { PlanningOptions } from '../api';
import { requiredRule } from './formRules';

type Location = PlanningOptions['locations'][number];

const ids = (value: unknown) => (Array.isArray(value) ? (value as string[]) : []);

/**
 * Scope of a slip or a plan as the API expects it. A slip names its locations; a plan may name locations
 * and/or whole areas (areas are resolved again each time a slip is generated).
 */
export const scopeBody = (v: Record<string, unknown>, areaCodes = false) => ({
  ...(ids(v.scopeLocationIds).length ? { locationIds: v.scopeLocationIds } : {}),
  ...(areaCodes && ids(v.scopeAreaCodes).length ? { areaCodes: v.scopeAreaCodes } : {}),
  ...(ids(v.scopeProductIds).length ? { productIds: ids(v.scopeProductIds) } : {}),
  ...(ids(v.scopeBatchIds).length ? { batchIds: ids(v.scopeBatchIds) } : {}),
});

/**
 * Products worth filtering on: those stocked at the chosen locations, or anywhere in the warehouse while
 * none is chosen. Already selected products stay listed so an existing filter keeps its labels.
 */
function productOptions(options: PlanningOptions | undefined, locations: Location[], selectedLocations: string[], selectedProducts: string[]) {
  const stocked = options?.stockedProductIdsByLocation;
  const scope = selectedLocations.length ? selectedLocations : locations.map(l => l.id);
  const allowed = new Set(scope.flatMap(id => stocked?.[id] ?? []));
  return (options?.products ?? [])
    .filter(p => !stocked || allowed.has(p.id) || selectedProducts.includes(p.id))
    .map(p => ({ value: p.id, label: `${p.sku} · ${p.name}` }));
}

const areaOf = (location: Location) => location.areaCode || location.locationType || 'Khác';

function groupByArea(locations: Location[]) {
  const groups = new Map<string, Location[]>();
  for (const location of [...locations].sort((a, b) => a.code.localeCompare(b.code)))
    groups.set(areaOf(location), [...(groups.get(areaOf(location)) ?? []), location]);
  return [...groups.entries()];
}

type Props = {
  options?: PlanningOptions;
  /** Warehouse is fixed (editing an existing slip or plan). */
  warehouseId?: string;
  /** Plan mode: locations frozen by another slip stay selectable (a plan locks nothing). */
  plan?: boolean;
  /**
   * Show the plan's "Khu vực kiểm" field. New plans name bins only (user decision 23 Nov 2026); the field stays for
   * editing a plan that already stores areas, because the update resends the whole scope and would drop them silently.
   */
  areaCodes?: boolean;
};

/** Locations, optional product filter and counters of a slip or plan; reads `warehouseId` from the surrounding form. */
export function ScopeFields({ options, warehouseId: fixedWarehouseId, plan = false, areaCodes: showAreaCodes = false }: Props) {
  const form = Form.useFormInstance();
  const chosen = Form.useWatch('warehouseId', form) as string | undefined;
  const selected = (Form.useWatch('scopeLocationIds', form) as string[] | undefined) ?? [];
  const selectedProducts = (Form.useWatch('scopeProductIds', form) as string[] | undefined) ?? [];
  const warehouseId = fixedWarehouseId ?? chosen;
  const locations = (options?.locations ?? []).filter(l => l.warehouseId === warehouseId);
  const counters = (options?.counters ?? []).filter(c => c.warehouseIds.includes(warehouseId ?? ''));
  const locked = new Set(plan ? [] : options?.lockedLocationIds ?? []);
  const areas = groupByArea(locations);
  // The API resolves `areaCodes` against the real `areaCode` of locations only; `locationType` groups are quick-picks of explicit locations.
  const areaCodes = [...new Set(locations.flatMap(l => (l.areaCode ? [l.areaCode] : [])))].sort();
  const lockedHere = locations.filter(l => locked.has(l.id)).length;
  // Quick-pick adds only locations that hold stock; empty ones would each need a separate "confirm empty" before results can be sent.
  const stockedByLocation = options?.stockedProductIdsByLocation;
  const quickPickable = (l: Location) => !locked.has(l.id) && (!stockedByLocation || (stockedByLocation[l.id]?.length ?? 0) > 0);

  const setScope = (next: string[]) => form.setFieldsValue({ scopeLocationIds: next });
  const addArea = (rows: Location[]) => setScope([...new Set([...selected, ...rows.filter(quickPickable).map(l => l.id)])]);
  const locationRule = plan
    ? [({ getFieldValue }: { getFieldValue: (name: string) => unknown }) => ({
      validator: () => (ids(getFieldValue('scopeLocationIds')).length || (showAreaCodes && ids(getFieldValue('scopeAreaCodes')).length) ? Promise.resolve() : Promise.reject(new Error(showAreaCodes ? 'Chọn ít nhất một vị trí hoặc một khu vực' : 'Chọn ít nhất một vị trí'))),
    })]
    : [{ required: true, message: 'Chọn ít nhất một vị trí' }];

  return <>
    {warehouseId && areas.length > 0 && <div className="mb-4 space-y-2">
      <p className="text-sm leading-normal text-text-secondary">Chọn nhanh theo khu (chỉ vị trí đang có hàng{plan ? '' : ', bỏ qua vị trí đang khóa'}) · đã chọn {selected.length} vị trí</p>
      <div className="flex flex-wrap gap-2">
        {areas.map(([area, rows]) => <Button key={area} size="small" type="default" onClick={() => addArea(rows)}
          disabled={rows.every(l => !quickPickable(l) || selected.includes(l.id))}>+ {area} ({rows.filter(quickPickable).length})</Button>)}
        {selected.length > 0 && <Button size="small" variant="ghost" onClick={() => setScope([])}>Bỏ chọn tất cả</Button>}
      </div>
    </div>}
    {lockedHere > 0 && <Alert className="mb-4" type="info" showIcon message={`${lockedHere} vị trí trong kho đang bị khóa bởi phiếu kiểm kho khác nên không chọn được.`}/>}
    <Form.Item name="scopeLocationIds" label="Vị trí kiểm kho" required={!plan || !showAreaCodes} dependencies={plan && showAreaCodes ? ['scopeAreaCodes'] : undefined} rules={locationRule}>
      <Select aria-label="Vị trí kiểm kho" mode="multiple" showSearch optionFilterProp="label" disabled={!warehouseId} maxTagCount="responsive"
        placeholder={warehouseId ? 'Chọn các vị trí cần khóa và kiểm' : 'Chọn kho trước'}
        options={areas.map(([area, rows]) => ({
          label: area,
          title: area,
          options: rows.map(l => ({ value: l.id, disabled: locked.has(l.id), label: `${l.code} · ${l.name}${locked.has(l.id) ? ' — đang khóa bởi phiếu khác' : ''}` })),
        }))}/>
    </Form.Item>
    {plan && showAreaCodes && <Form.Item name="scopeAreaCodes" label="Khu vực kiểm (tùy chọn)" extra="Mỗi lần tạo phiếu, hệ thống lấy các vị trí của khu đang có tồn của hàng cần kiểm. Bỏ khu để chỉ kiểm các vị trí đã chọn ở trên."
      dependencies={['scopeLocationIds']}>
      <Select aria-label="Khu vực kiểm" mode="multiple" showSearch optionFilterProp="label" allowClear disabled={!warehouseId} maxTagCount="responsive"
        placeholder={warehouseId ? 'Chọn khu vực' : 'Chọn kho trước'} options={areaCodes.map(code => ({ value: code, label: code }))}/>
    </Form.Item>}
    <Form.Item name="scopeProductIds" label="Chỉ kiểm các sản phẩm (tùy chọn)" extra="Chỉ liệt kê sản phẩm đang có tồn trong các vị trí đã chọn (hoặc trong kho nếu chưa chọn vị trí). Để trống để kiểm mọi hàng trong phạm vi.">
      <Select aria-label="Sản phẩm cần kiểm" mode="multiple" showSearch optionFilterProp="label" allowClear maxTagCount="responsive" disabled={!warehouseId}
        placeholder={warehouseId ? 'Tất cả sản phẩm trong phạm vi' : 'Chọn kho trước'}
        options={productOptions(options, locations, selected, selectedProducts)}/>
    </Form.Item>
    <Form.Item name="assignedCounterIds" label="Nhân viên kho được giao đếm" rules={[{ required: true, message: 'Giao ít nhất một nhân viên đếm' }]}>
      <Select aria-label="Nhân viên đếm" mode="multiple" showSearch optionFilterProp="label" disabled={!warehouseId}
        placeholder={warehouseId ? 'Chọn nhân viên kho' : 'Chọn kho trước'}
        options={counters.map(c => ({ value: c.id, label: c.fullName ?? c.id }))}/>
    </Form.Item>
    {warehouseId && counters.length === 0 && <Alert type="warning" showIcon message="Kho này chưa có nhân viên nào có quyền ghi kết quả kiểm kho."/>}
  </>;
}

export { requiredRule };
