import dayjs from 'dayjs';
import { vnToday } from '@shared/lib';
import { Form, Input, Select } from '@shared/ui';
import type { PlanningOptions } from '../../api';
import { requiredRule } from '../../components/formRules';

/** A plan title must say something (25/11/2026): at least 5 characters with two words or letters, not digits or one repeated key. */
export function meaningfulTitle(value?: string): boolean {
  const text = (value ?? '').trim();
  if (!text) return true;
  const letters = text.replace(/[^\p{L}]/gu, '');
  return text.length >= 5 && letters.length >= 3 && new Set(letters.toLocaleLowerCase('vi')).size >= 3;
}
const titleRule = { validator: (_: unknown, value?: string) => meaningfulTitle(value) ? Promise.resolve() : Promise.reject(new Error('Tiêu đề cần có nghĩa: tối thiểu 5 ký tự, có chữ, không lặp một ký tự.')) };
import { ScopeFields, scopeBody } from '../../components/ScopeFields';
import type { PlanFrequency, StocktakePlan } from '../api';
import { frequencyOptions } from '../labels';

const FREQUENCY_MONTHS: Record<PlanFrequency, number> = { MONTHLY: 1, QUARTERLY: 3, YEARLY: 12 };

/** Calendar day (`YYYY-MM-DD`) of period 2 matching backend `occurrence(startDate, frequency, 1)`. */
export function secondPeriodDay(startDay?: string, frequency?: PlanFrequency): string | undefined {
  if (!startDay || !frequency || !(frequency in FREQUENCY_MONTHS)) return undefined;
  const [y, m, d] = startDay.split('-').map(Number);
  if (!y || !m || !d) return undefined;
  const totalMonths = m - 1 + FREQUENCY_MONTHS[frequency];
  const year = y + Math.floor(totalMonths / 12);
  const month = totalMonths % 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(Math.min(d, lastDay)).padStart(2, '0')}`;
}

const formatDayVi = (day: string) => day.split('-').reverse().join('/');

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

/** Rejects calendar days before today in Vietnam time; an unchanged saved date on edit stays valid. */
const notPastDateRule = (message: string, saved?: string) => ({
  validator: (_: unknown, value?: string) => {
    const day = value?.trim();
    if (!day || (saved && day === saved)) return Promise.resolve();
    return day >= vnToday() ? Promise.resolve() : Promise.reject(new Error(message));
  },
});

/** Plan fields shared by the create form and the update form (which fixes warehouse, frequency and start date). */
export function PlanFormFields({ options, plan }: Props) {
  const editing = !!plan;
  const form = Form.useFormInstance();
  const today = vnToday();
  const startDate = Form.useWatch('startDate', form) as string | undefined;
  const frequency = (Form.useWatch('frequency', form) as PlanFrequency | undefined) ?? plan?.header.frequency;
  const savedEnd = toDayInput(plan?.header.endDate);
  const nextDueDay = toDayInput(plan?.header.nextDueAt);
  const minCycleDay = !editing
    ? secondPeriodDay(startDate, frequency)
    : plan.header.generatedCount === 0
      ? secondPeriodDay(toDayInput(plan.header.startDate), plan.header.frequency)
      : undefined;
  const maxDay = (...days: (string | undefined)[]) => days.filter((d): d is string => !!d).sort().at(-1);
  const endMin = !editing
    ? maxDay(today, startDate, minCycleDay)
    : savedEnd && savedEnd < today
      ? undefined
      : maxDay(today, nextDueDay, minCycleDay);
  const endDateRules = [
    notPastDateRule('Ngày kết thúc không được ở trong quá khứ', editing ? savedEnd : undefined),
    {
      validator: (_: unknown, value?: string) => {
        const day = value?.trim();
        if (!day || (editing && savedEnd && day === savedEnd)) return Promise.resolve();
        if (!editing) {
          const start = (form.getFieldValue('startDate') as string | undefined)?.trim();
          if (start && day < start) return Promise.reject(new Error('Ngày kết thúc phải sau ngày bắt đầu'));
        }
        if (minCycleDay && day < minCycleDay) {
          return Promise.reject(new Error(`Ngày kết thúc phải từ kỳ kiểm kê thứ 2 (${formatDayVi(minCycleDay)}) trở đi`));
        }
        if (editing && nextDueDay && day < nextDueDay) {
          return Promise.reject(new Error('Ngày kết thúc phải sau hoặc bằng kỳ kiểm kê kế tiếp'));
        }
        return Promise.resolve();
      },
    },
  ];
  return <>
    <div className="grid gap-x-6 lg:grid-cols-2">
      {!editing && <Form.Item name="warehouseId" label="Kho" rules={requiredRule}>
        <Select aria-label="Kho" showSearch optionFilterProp="label" placeholder="Chọn kho"
          onChange={() => form.setFieldsValue({ scopeLocationIds: [], scopeAreaCodes: [], scopeProductIds: [], assignedCounterIds: [] })}
          options={(options?.warehouses ?? []).map(w => ({ value: w.id, label: `${w.code}, ${w.name}` }))}/>
      </Form.Item>}
      <Form.Item name="title" label="Tiêu đề kế hoạch" extra="Ví dụ: Kiểm kê định kỳ dãy A kho trung tâm." rules={[...requiredRule, titleRule]}><Input aria-label="Tiêu đề kế hoạch" maxLength={200}/></Form.Item>
      {!editing && <Form.Item name="frequency" label="Tần suất" rules={requiredRule}>
        <Select aria-label="Tần suất" options={frequencyOptions} placeholder="Tháng / Quý / Năm"/>
      </Form.Item>}
      {!editing && <Form.Item name="startDate" label="Ngày bắt đầu (kỳ đầu tiên)" rules={[...requiredRule, notPastDateRule('Ngày bắt đầu không được ở trong quá khứ')]}>
        <Input type="date" aria-label="Ngày bắt đầu" min={today}/>
      </Form.Item>}
      <Form.Item name="endDate" label="Ngày kết thúc (tùy chọn)" dependencies={editing ? undefined : ['startDate', 'frequency']}
        extra={minCycleDay ? `Tối thiểu từ ${formatDayVi(minCycleDay)} (đủ ít nhất đến kỳ 2). Để trống nếu lặp không giới hạn.` : 'Để trống nếu lặp không giới hạn.'}
        rules={endDateRules}>
        <Input type="date" aria-label="Ngày kết thúc" min={endMin}/>
      </Form.Item>
      <Form.Item name="reminderDays" label="Nhắc trước hạn (ngày, 0–90)" rules={[{ pattern: /^(?:[0-9]|[1-8][0-9]|90)$/, message: 'Nhập số nguyên từ 0 đến 90' }]}>
        <Input inputMode="numeric" aria-label="Nhắc trước hạn" suffix="ngày"/>
      </Form.Item>
      <Form.Item name="reason" label="Lý do / mục đích"><Input aria-label="Lý do kế hoạch"/></Form.Item>
      <Form.Item name="note" label="Ghi chú"><Input aria-label="Ghi chú"/></Form.Item>
    </div>
    <ScopeFields plan areaCodes={!!plan?.header.scope.areaCodes?.length} options={options} warehouseId={plan?.header.warehouseId}/>
  </>;
}
