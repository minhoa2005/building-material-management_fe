import dayjs from 'dayjs';
import { Form, Input, Select } from '@shared/ui';
import type { PlanningOptions } from '../api';
import { requiredRule } from './formRules';
import { ScopeFields, scopeBody } from './ScopeFields';

export { requiredRule };

export const toLocalInput = (iso?: string) => (iso ? dayjs(iso).format('YYYY-MM-DDTHH:mm') : undefined);

/**
 * Body fields shared by create (POST /stocktakes) and update (POST /stocktakes/:id/update) of a stocktake slip.
 * The scope is always sent whole, so existing product/lot filters must be passed back in.
 */
export const slipFieldsBody = (v: Record<string, unknown>) => ({
  reason: v.reason,
  plannedAt: new Date(String(v.plannedAt)).toISOString(),
  ...(v.note ? { note: v.note } : {}),
  scope: scopeBody(v),
  assignedCounterIds: v.assignedCounterIds,
});

type Props = { options?: PlanningOptions; lockedWarehouseId?: string };

export function SlipFields({ options, lockedWarehouseId }: Props) {
  const form = Form.useFormInstance();
  return <>
    <div className="grid gap-x-6 lg:grid-cols-2">
      {!lockedWarehouseId && <Form.Item name="warehouseId" label="Kho" rules={requiredRule}>
        <Select aria-label="Kho" showSearch optionFilterProp="label" placeholder="Chọn kho"
          onChange={() => form.setFieldsValue({ scopeLocationIds: [], scopeProductIds: [], assignedCounterIds: [] })}
          options={(options?.warehouses ?? []).map(w => ({ value: w.id, label: `${w.code} · ${w.name}` }))}/>
      </Form.Item>}
      <Form.Item name="plannedAt" label="Thời điểm kiểm kho dự kiến" rules={requiredRule}>
        <Input type="datetime-local" aria-label="Thời điểm kiểm kho dự kiến"/>
      </Form.Item>
      <Form.Item name="reason" label="Lý do kiểm kho" rules={requiredRule}><Input aria-label="Lý do kiểm kho"/></Form.Item>
      <Form.Item name="note" label="Ghi chú"><Input aria-label="Ghi chú"/></Form.Item>
    </div>
    <ScopeFields options={options} warehouseId={lockedWarehouseId}/>
  </>;
}
