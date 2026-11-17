import { ActionForm } from '@features/sales-execution';
import { Alert, Form, Input, Select } from '@shared/ui';
import type { Plan, Stocktake } from '../api';
import { requiredRule } from './PlanFields';
import { PlanItemsTable } from './PlanItemsTable';

type Props = { doc: Stocktake; plan: Plan; canReview: boolean; currentUserId?: string };

/** Owner decision on the exact current plan version; the proposer cannot decide. */
export function PlanReviewPanel({ doc, plan, canReview, currentUserId }: Props) {
  const url = `/stocktakes/${doc.id}/resolution-plans/${plan._id}/review`;
  const own = !!currentUserId && plan.createdBy === currentUserId;
  return <section className="space-y-4">
    <h2 className="text-lg font-semibold">Phương án {plan.documentNo} · bản {plan.header.planVersion}</h2>
    {plan.header.reason && <p>Giải trình: {plan.header.reason}</p>}
    <PlanItemsTable plan={plan}/>
    {canReview && own && <Alert type="warning" showIcon message="Bạn là người lập phương án này nên không thể tự duyệt. Cần Chủ cửa hàng khác quyết định."/>}
    {canReview && !!currentUserId && !own && <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <ActionForm title="Duyệt phương án" url={url} version={doc.version} prepare={v => ({ decision: 'APPROVE', reason: v.reason, expectedPlanVersion: plan.version })}>
        <Alert type="info" showIcon message="Duyệt gắn với đúng nội dung và phiên bản này, chưa ghi sổ tồn kho. Chỉ bước chốt mới ghi sổ và mở khóa."/>
        <Form.Item name="reason" label="Ý kiến duyệt" rules={requiredRule}><Input aria-label="Ý kiến duyệt"/></Form.Item>
      </ActionForm>
      <ActionForm title="Từ chối / yêu cầu sửa" url={url} version={doc.version} initial={{ decision: 'REJECT' }}
        prepare={v => ({ decision: v.decision, reason: v.reason, expectedPlanVersion: plan.version })}>
        <Form.Item name="decision" label="Quyết định" rules={requiredRule}>
          <Select aria-label="Quyết định" options={[{ value: 'REJECT', label: 'Từ chối' }, { value: 'REVISE', label: 'Yêu cầu sửa' }]}/>
        </Form.Item>
        <Form.Item name="reason" label="Lý do" rules={requiredRule}><Input aria-label="Lý do từ chối"/></Form.Item>
      </ActionForm>
    </div>}
  </section>;
}
