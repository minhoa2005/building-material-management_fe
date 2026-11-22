import { Tag } from '@shared/ui';
import type { DueState, PlanFrequency, PlanStatus, StocktakePlan } from './api';

export const planStatusText: Record<PlanStatus, string> = { ACTIVE: 'Đang áp dụng', PAUSED: 'Tạm dừng', ENDED: 'Đã kết thúc' };
export const frequencyText: Record<PlanFrequency, string> = { MONTHLY: 'Hằng tháng', QUARTERLY: 'Hằng quý', YEARLY: 'Hằng năm' };
export const frequencyOptions = (Object.keys(frequencyText) as PlanFrequency[]).map(value => ({ value, label: frequencyText[value] }));
export const statusOptions = (Object.keys(planStatusText) as PlanStatus[]).map(value => ({ value, label: planStatusText[value] }));
export const dueStateOptions: { value: Exclude<DueState, 'NOT_DUE'>; label: string }[] = [
  { value: 'OVERDUE', label: 'Đến hạn / quá hạn' },
  { value: 'DUE_SOON', label: 'Sắp đến hạn' },
];

export const planStatusColor: Record<PlanStatus, string | undefined> = { ACTIVE: 'success', PAUSED: 'warning', ENDED: undefined };

/** Due notice of the next period: "Quá hạn n ngày", "Đến hạn" or "Sắp đến hạn · còn n ngày". Only an active plan is ever due. */
export function DueTag({ plan }: { plan: Pick<StocktakePlan, 'workflowStatus' | 'dueState' | 'daysUntilDue'> }) {
  if (plan.workflowStatus !== 'ACTIVE') return null;
  const days = plan.daysUntilDue ?? undefined;
  if (plan.dueState === 'OVERDUE') {
    return days !== undefined && days < 0 ? <Tag color="error">Quá hạn {Math.abs(days)} ngày</Tag> : <Tag color="warning">Đến hạn</Tag>;
  }
  if (plan.dueState === 'DUE_SOON') return <Tag color="processing">Sắp đến hạn{days !== undefined ? ` · còn ${days} ngày` : ''}</Tag>;
  return <Tag>Chưa đến hạn</Tag>;
}
