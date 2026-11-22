import { Table, Tag, type ColumnsType } from '@shared/ui';
import type { Plan } from '../api';
import { planStatusLabels } from '../model';

const columns: ColumnsType<Plan> = [
  { title: 'Phương án', dataIndex: 'documentNo' },
  { title: 'Bản', render: (_: unknown, p) => p.header.planVersion },
  { title: 'Trạng thái', render: (_: unknown, p) => <Tag>{planStatusLabels[p.workflowStatus] ?? p.workflowStatus}</Tag> },
  { title: 'Ý kiến duyệt gần nhất', render: (_: unknown, p) => p.reviewDecisions.at(-1)?.reason ?? '—' },
];

export function PlanHistory({ plans }: { plans: Plan[] }) {
  if (!plans.length) return null;
  return <section className="space-y-4">
    <h2 className="text-lg font-semibold">Lịch sử phương án xử lý (quy trình cũ, chỉ xem)</h2>
    <Table<Plan> rowKey="_id" dataSource={plans} columns={columns} pagination={false}/>
  </section>;
}
