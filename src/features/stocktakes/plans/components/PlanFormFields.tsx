import dayjs from 'dayjs';
import { Form, Input, Select } from '@shared/ui';
import type { PlanningOptions } from '../../api';
import { requiredRule } from '../../components/formRules';
import { ScopeFields, scopeBody } from '../../components/ScopeFields';
import type { StocktakePlan } from '../api';
import { frequencyOptions } from '../labels';

// Dates are picked as a calendar day and sent as a Vietnam-time instant (the API wants an ISO instant with offset).
const startOfPlanDay = (day: string) => new Date(`${day}T08:00:00+07:00`).toISOString();
const endOfPlanDay = (day: string) => new Date(`${day}T23:00:00+07:00`).toISOString();
export const toDayInput = (iso?: string | null) => (iso ? dayjs(iso).format('YYYY-MM-DD') : undefined);

const reminder = (v: Record<string, unknown>) => (v.reminderDays === undefined || v.reminderDays === '' ? {} : { reminderDays: Number(v.reminderDays) });

/** Body of `POST /stocktake-plans`. */
export const planCreateBody = (v: Record<string, unknown>) => ({
  warehouseId: v.warehouseId,
  title: v.title,
  ...(v.reason ? { reason: v.reason } : {}),
  frequency: v.frequency,
  startDate: startOfPlanDay(String(v.startDate)),
  ...(v.endDate ? { endDate: endOfPlanDay(String(v.endDate)) } : {}),
  ...reminder(v),
  assignedCounterIds: v.assignedCounterIds,
  // New plans name bins only (23 Nov 2026); areas are resent only by the update body of plans that store them.
  scope: scopeBody(v),
  ...(v.note ? { note: v.note } : {}),
});

/** Body of `POST /stocktake-plans/:id/update`; frequency and start date are fixed after creation. */
export const planUpdateBody = (v: Record<string, unknown>, plan: StocktakePlan) => ({
  title: v.title,
  ...(v.reason ? { reason: v.reason } : {}),
  ...(v.note ? { note: v.note } : {}),
  ...reminder(v),
  assignedCounterIds: v.assignedCounterIds,
  scope: scopeBody({ ...v, scopeBatchIds: plan.header.scope.batchIds }, true),
  // An emptied end date clears the limit (null); an unchanged one is not resent.
  ...(v.endDate ? { endDate: endOfPlanDay(String(v.endDate)) } : plan.header.endDate ? { endDate: null } : {}),
});

type Props = { options?: PlanningOptions; plan?: StocktakePlan };

/** Plan fields shared by the create form and the update form (which fixes warehouse, frequency and start date). */
export function PlanFormFields({ options, plan }: Props) {
  const editing = !!plan;
  const form = Form.useFormInstance();
  return <>
    <div className="grid gap-x-6 lg:grid-cols-2">
      {!editing && <Form.Item name="warehouseId" label="Kho" rules={requiredRule}>
        <Select aria-label="Kho" showSearch optionFilterProp="label" placeholder="Chọn kho"
          onChange={() => form.setFieldsValue({ scopeLocationIds: [], scopeAreaCodes: [], scopeProductIds: [], assignedCounterIds: [] })}
          options={(options?.warehouses ?? []).map(w => ({ value: w.id, label: `${w.code} · ${w.name}` }))}/>
      </Form.Item>}
      <Form.Item name="title" label="Tiêu đề kế hoạch" rules={requiredRule}><Input aria-label="Tiêu đề kế hoạch" maxLength={200}/></Form.Item>
      {!editing && <Form.Item name="frequency" label="Tần suất" rules={requiredRule}>
        <Select aria-label="Tần suất" options={frequencyOptions} placeholder="Tháng / Quý / Năm"/>
      </Form.Item>}
      {!editing && <Form.Item name="startDate" label="Ngày bắt đầu (kỳ đầu tiên)" rules={requiredRule}><Input type="date" aria-label="Ngày bắt đầu"/></Form.Item>}
      <Form.Item name="endDate" label="Ngày kết thúc (tùy chọn)"><Input type="date" aria-label="Ngày kết thúc"/></Form.Item>
      <Form.Item name="reminderDays" label="Nhắc trước hạn (ngày, 0–90)" rules={[{ pattern: /^(?:[0-9]|[1-8][0-9]|90)$/, message: 'Nhập số nguyên từ 0 đến 90' }]}>
        <Input inputMode="numeric" aria-label="Nhắc trước hạn" suffix="ngày"/>
      </Form.Item>
      <Form.Item name="reason" label="Lý do / mục đích"><Input aria-label="Lý do kế hoạch"/></Form.Item>
      <Form.Item name="note" label="Ghi chú"><Input aria-label="Ghi chú"/></Form.Item>
    </div>
    <ScopeFields plan areaCodes={!!plan?.header.scope.areaCodes?.length} options={options} warehouseId={plan?.header.warehouseId}/>
  </>;
}
