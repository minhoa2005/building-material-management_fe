import dayjs from 'dayjs';
import { Alert, Form, Input, Select } from '@shared/ui';
import type { PlanningOptions } from '../api';

export const requiredRule = [{ required: true, message: 'Vui lòng nhập thông tin' }];

export const toLocalInput = (iso?: string) => (iso ? dayjs(iso).format('YYYY-MM-DDTHH:mm') : undefined);

/** Body fields shared by create (POST /stocktakes) and update (POST /stocktakes/:id/update). */
export const planFieldsBody = (v: Record<string, unknown>) => ({
  reason: v.reason,
  plannedAt: new Date(String(v.plannedAt)).toISOString(),
  ...(v.note ? { note: v.note } : {}),
  scope: { locationIds: v.scopeLocationIds },
  assignedCounterIds: v.assignedCounterIds,
});

type Props = { options?: PlanningOptions; lockedWarehouseId?: string };

export function PlanFields({ options, lockedWarehouseId }: Props) {
  const form = Form.useFormInstance();
  const chosen = Form.useWatch('warehouseId', form) as string | undefined;
  const warehouseId = lockedWarehouseId ?? chosen;
  const locations = (options?.locations ?? []).filter(l => l.warehouseId === warehouseId);
  const counters = (options?.counters ?? []).filter(c => c.warehouseIds.includes(warehouseId ?? ''));
  return <>
    {!lockedWarehouseId && <Form.Item name="warehouseId" label="Kho" rules={requiredRule}>
      <Select aria-label="Kho" showSearch optionFilterProp="label" placeholder="Chọn kho"
        onChange={() => form.setFieldsValue({ scopeLocationIds: [], assignedCounterIds: [] })}
        options={(options?.warehouses ?? []).map(w => ({ value: w.id, label: `${w.code} · ${w.name}` }))}/>
    </Form.Item>}
    <Form.Item name="plannedAt" label="Lịch kiểm kê dự kiến" rules={requiredRule}>
      <Input type="datetime-local" aria-label="Lịch kiểm kê dự kiến"/>
    </Form.Item>
    <Form.Item name="reason" label="Lý do / định kỳ" rules={requiredRule}><Input aria-label="Lý do kiểm kê"/></Form.Item>
    <Form.Item name="note" label="Ghi chú"><Input aria-label="Ghi chú"/></Form.Item>
    <Form.Item name="scopeLocationIds" label="Phạm vi vị trí kiểm kê" rules={[{ required: true, message: 'Chọn ít nhất một vị trí' }]}>
      <Select aria-label="Phạm vi vị trí" mode="multiple" showSearch optionFilterProp="label" disabled={!warehouseId}
        placeholder={warehouseId ? 'Chọn các vị trí cần khóa và kiểm' : 'Chọn kho trước'}
        options={locations.map(l => ({ value: l.id, label: `${l.code} · ${l.name}` }))}/>
    </Form.Item>
    <Form.Item name="assignedCounterIds" label="Nhân viên kho được giao đếm" rules={[{ required: true, message: 'Giao ít nhất một nhân viên đếm' }]}>
      <Select aria-label="Nhân viên đếm" mode="multiple" showSearch optionFilterProp="label" disabled={!warehouseId}
        placeholder={warehouseId ? 'Chọn nhân viên kho' : 'Chọn kho trước'}
        options={counters.map(c => ({ value: c.id, label: c.fullName ?? c.id }))}/>
    </Form.Item>
    {warehouseId && counters.length === 0 && <Alert type="warning" showIcon message="Kho này chưa có nhân viên nào có quyền ghi kết quả kiểm kê."/>}
  </>;
}
