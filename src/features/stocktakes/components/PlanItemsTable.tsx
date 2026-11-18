import { useMemo } from 'react';
import { Button, Table, Tag, type ColumnsType } from '@shared/ui';
import type { Plan, PlanItem } from '../api';
import { actionLabels, executedQuantity, reasonLabels, remainingQuantity } from '../model';
import { isZeroDecimal } from '../decimal';
import { EvidenceViewButton } from './EvidenceUploadField';

type Props = { plan: Plan; stocktakeId?: string; onRecord?: (item: PlanItem) => void };

function detailOf(item: PlanItem): string {
  const { actionKind, deltaQty } = item.details;
  if (actionKind === 'DELTA') return deltaQty && !deltaQty.startsWith('-') ? `Tăng ${deltaQty}` : `Giảm ${deltaQty?.replace('-', '') ?? ''}`;
  return item.details.reasonCode === 'DAMAGED' ? 'Chuyển sang hàng hư hỏng' : 'Chuyển giữa hai nhóm tồn';
}

/** Plan lines; with `onRecord` it also tracks recorded execution per line. */
export function PlanItemsTable({ plan, stocktakeId, onRecord }: Props) {
  const showProgress = plan.workflowStatus !== 'PENDING_APPROVAL' && plan.workflowStatus !== 'REJECTED';
  const columns = useMemo<ColumnsType<PlanItem>>(() => [
    { title: 'Sản phẩm', dataIndex: 'productNameSnapshot' },
    { title: 'Lý do', render: (_: unknown, i) => <div className="space-y-1">
      <div>{i.details.reasonCode ? reasonLabels[i.details.reasonCode] ?? i.details.reasonCode : 'Chưa ghi lý do'}</div>
      {i.details.reasonNote && <div className="text-sm text-text-secondary">{i.details.reasonNote}</div>}
    </div> },
    { title: 'Cách xử lý', render: (_: unknown, i) => actionLabels[i.details.actionKind] ?? i.details.actionKind },
    { title: 'Chi tiết', render: (_: unknown, i) => detailOf(i) },
    { title: 'Số lượng', dataIndex: 'qtyBase' },
    ...(showProgress ? [{ title: 'Đã ghi nhận', render: (_: unknown, i: PlanItem) => executedQuantity(plan, i._id) }] : []),
    ...(showProgress && stocktakeId ? [{ title: 'Bằng chứng', render: (_: unknown, i: PlanItem) => {
      const ids = plan.executionRecords.filter(r => r.itemId === i._id).flatMap(r => r.evidenceIds ?? []);
      return ids.length ? <div className="flex flex-wrap gap-2">{ids.map((id, n) => <EvidenceViewButton key={id} stocktakeId={stocktakeId} evidenceId={id} name={`bằng chứng ${n + 1} của ${i.productNameSnapshot}`}/>)}</div> : '—';
    } }] : []),
    ...(onRecord ? [{
      title: 'Thao tác',
      render: (_: unknown, i: PlanItem) => isZeroDecimal(remainingQuantity(plan, i._id, i.qtyBase))
        ? <Tag color="success">Đủ</Tag>
        : <Button size="small" onClick={() => onRecord(i)}>Ghi nhận thực hiện</Button>,
    }] : []),
  ], [plan, showProgress, stocktakeId, onRecord]);
  return <Table<PlanItem> rowKey="_id" dataSource={plan.items} columns={columns} pagination={false} locale={{ emptyText: 'Phương án chưa có dòng xử lý' }}/>;
}
