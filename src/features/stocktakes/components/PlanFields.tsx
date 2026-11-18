import dayjs from 'dayjs';
import { Alert, Button, Form, Input, Select } from '@shared/ui';
import type { PlanningOptions } from '../api';

export const requiredRule = [{ required: true, message: 'Vui lòng nhập thông tin' }];

export const toLocalInput = (iso?: string) => (iso ? dayjs(iso).format('YYYY-MM-DDTHH:mm') : undefined);

const ids = (value: unknown) => (Array.isArray(value) ? (value as string[]) : []);

/**
 * Body fields shared by create (POST /stocktakes) and update (POST /stocktakes/:id/update).
 * The scope is always sent whole, so existing product/lot filters must be passed back in.
 */
export const planFieldsBody = (v: Record<string, unknown>) => ({
  reason: v.reason,
  plannedAt: new Date(String(v.plannedAt)).toISOString(),
  ...(v.note ? { note: v.note } : {}),
  scope: {
    locationIds: v.scopeLocationIds,
    ...(ids(v.scopeProductIds).length ? { productIds: ids(v.scopeProductIds) } : {}),
    ...(ids(v.scopeBatchIds).length ? { batchIds: ids(v.scopeBatchIds) } : {}),
  },
  assignedCounterIds: v.assignedCounterIds,
});

type Location = PlanningOptions['locations'][number];
type Props = { options?: PlanningOptions; lockedWarehouseId?: string };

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

export function PlanFields({ options, lockedWarehouseId }: Props) {
  const form = Form.useFormInstance();
  const chosen = Form.useWatch('warehouseId', form) as string | undefined;
  const selected = (Form.useWatch('scopeLocationIds', form) as string[] | undefined) ?? [];
  const selectedProducts = (Form.useWatch('scopeProductIds', form) as string[] | undefined) ?? [];
  const warehouseId = lockedWarehouseId ?? chosen;
  const locations = (options?.locations ?? []).filter(l => l.warehouseId === warehouseId);
  const counters = (options?.counters ?? []).filter(c => c.warehouseIds.includes(warehouseId ?? ''));
  const locked = new Set(options?.lockedLocationIds ?? []);
  const areas = groupByArea(locations);
  const lockedHere = locations.filter(l => locked.has(l.id)).length;

  const setScope = (next: string[]) => form.setFieldsValue({ scopeLocationIds: next });
  const addArea = (rows: Location[]) => setScope([...new Set([...selected, ...rows.filter(l => !locked.has(l.id)).map(l => l.id)])]);

  return <>
    <div className="grid gap-x-6 lg:grid-cols-2">
      {!lockedWarehouseId && <Form.Item name="warehouseId" label="Kho" rules={requiredRule}>
        <Select aria-label="Kho" showSearch optionFilterProp="label" placeholder="Chọn kho"
          onChange={() => form.setFieldsValue({ scopeLocationIds: [], scopeProductIds: [], assignedCounterIds: [] })}
          options={(options?.warehouses ?? []).map(w => ({ value: w.id, label: `${w.code} · ${w.name}` }))}/>
      </Form.Item>}
      <Form.Item name="plannedAt" label="Lịch kiểm kê dự kiến" rules={requiredRule}>
        <Input type="datetime-local" aria-label="Lịch kiểm kê dự kiến"/>
      </Form.Item>
      <Form.Item name="reason" label="Lý do / định kỳ" rules={requiredRule}><Input aria-label="Lý do kiểm kê"/></Form.Item>
      <Form.Item name="note" label="Ghi chú"><Input aria-label="Ghi chú"/></Form.Item>
    </div>

    {warehouseId && areas.length > 0 && <div className="mb-4 space-y-2">
      <p className="text-sm leading-normal text-text-secondary">Chọn nhanh theo khu (bỏ qua vị trí đang khóa) · đã chọn {selected.length} vị trí</p>
      <div className="flex flex-wrap gap-2">
        {areas.map(([area, rows]) => <Button key={area} size="small" type="default" onClick={() => addArea(rows)}
          disabled={rows.every(l => locked.has(l.id) || selected.includes(l.id))}>+ {area} ({rows.filter(l => !locked.has(l.id)).length})</Button>)}
        {selected.length > 0 && <Button size="small" variant="ghost" onClick={() => setScope([])}>Bỏ chọn tất cả</Button>}
      </div>
    </div>}
    {lockedHere > 0 && <Alert className="mb-4" type="info" showIcon message={`${lockedHere} vị trí trong kho đang bị khóa bởi đợt kiểm kê khác nên không chọn được.`}/>}
    <Form.Item name="scopeLocationIds" label="Phạm vi vị trí kiểm kê" rules={[{ required: true, message: 'Chọn ít nhất một vị trí' }]}>
      <Select aria-label="Phạm vi vị trí" mode="multiple" showSearch optionFilterProp="label" disabled={!warehouseId} maxTagCount="responsive"
        placeholder={warehouseId ? 'Chọn các vị trí cần khóa và kiểm' : 'Chọn kho trước'}
        options={areas.map(([area, rows]) => ({
          label: area,
          title: area,
          options: rows.map(l => ({ value: l.id, disabled: locked.has(l.id), label: `${l.code} · ${l.name}${locked.has(l.id) ? ' — đang khóa bởi đợt khác' : ''}` })),
        }))}/>
    </Form.Item>
    <Form.Item name="scopeProductIds" label="Chỉ kiểm các sản phẩm (tùy chọn)" extra="Chỉ liệt kê sản phẩm đang có tồn trong các vị trí đã chọn (hoặc trong kho nếu chưa chọn vị trí). Để trống để kiểm mọi hàng trong các vị trí đã chọn.">
      <Select aria-label="Sản phẩm cần kiểm" mode="multiple" showSearch optionFilterProp="label" allowClear maxTagCount="responsive" disabled={!warehouseId}
        placeholder={warehouseId ? 'Tất cả sản phẩm trong phạm vi' : 'Chọn kho trước'}
        options={productOptions(options, locations, selected, selectedProducts)}/>
    </Form.Item>
    <Form.Item name="assignedCounterIds" label="Nhân viên kho được giao đếm" rules={[{ required: true, message: 'Giao ít nhất một nhân viên đếm' }]}>
      <Select aria-label="Nhân viên đếm" mode="multiple" showSearch optionFilterProp="label" disabled={!warehouseId}
        placeholder={warehouseId ? 'Chọn nhân viên kho' : 'Chọn kho trước'}
        options={counters.map(c => ({ value: c.id, label: c.fullName ?? c.id }))}/>
    </Form.Item>
    {warehouseId && counters.length === 0 && <Alert type="warning" showIcon message="Kho này chưa có nhân viên nào có quyền ghi kết quả kiểm kê."/>}
  </>;
}
