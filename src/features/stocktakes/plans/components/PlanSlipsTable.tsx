import { Link } from 'react-router-dom';
import { Button, Empty, Table, Tag, type ColumnsType } from '@shared/ui';
import { stocktakeStatusLabels } from '../../model';
import { stocktakeTime } from '../../components/StocktakeOverview';
import type { PlanSlip } from '../api';
import { periodLabel } from '../labels';

const baseColumns: ColumnsType<PlanSlip> = [
  { title: 'Mã phiếu', dataIndex: 'documentNo', render: (value: string, slip) => <Link to={`/stocktakes/${slip.id}`}>{value}</Link> },
  { title: 'Kỳ', render: (_, slip) => <span className="tabular-nums">Kỳ {slip.periodNo + 1}{slip.dueAt ? ` · ${periodLabel(slip.dueAt)}` : ''}</span> },
  { title: 'Hạn của kỳ', render: (_, slip) => stocktakeTime(slip.dueAt) },
  { title: 'Trạng thái', render: (_, slip) => <Tag>{stocktakeStatusLabels[slip.workflowStatus] ?? slip.workflowStatus}</Tag> },
  { title: 'Dự kiến kiểm', render: (_, slip) => stocktakeTime(slip.plannedAt) },
  { title: 'Hoàn tất', render: (_, slip) => (slip.completedAt ? stocktakeTime(slip.completedAt) : '—') },
];

/** Slips already generated from the plan, newest period first. */
type Props = {
  slips: PlanSlip[];
  /** Periods whose slips are all cancelled; empty when the user may not generate. */
  regenerablePeriodNos: number[];
  busy: boolean;
  onRegenerate: (periodNo: number) => void;
};

export function PlanSlipsTable({ slips, regenerablePeriodNos, busy, onRegenerate }: Props) {
  // One action per period: on the newest cancelled slip of that period.
  const actionSlipIds = new Set<string>();
  for (const periodNo of regenerablePeriodNos) {
    const slip = slips.find(row => row.periodNo === periodNo && row.workflowStatus === 'CANCELLED');
    if (slip) actionSlipIds.add(slip.id);
  }
  const columns: ColumnsType<PlanSlip> = actionSlipIds.size
    ? [...baseColumns, { title: 'Thao tác', render: (_, slip) => (actionSlipIds.has(slip.id)
      ? <Button size="small" variant="outline" disabled={busy} onClick={() => onRegenerate(slip.periodNo)}>Tạo lại phiếu cho kỳ này</Button> : null) }]
    : baseColumns;
  return <section className="min-w-0 space-y-4" aria-label="Phiếu kiểm kho đã tạo từ kế hoạch">
    <h2 className="text-lg font-semibold">Phiếu kiểm kho đã tạo từ kế hoạch</h2>
    <Table<PlanSlip> rowKey="id" columns={columns} dataSource={slips} pagination={false} locale={{ emptyText: <Empty description="Kế hoạch chưa tạo phiếu kiểm kho nào"/> }}/>
  </section>;
}
