import { Table, type ColumnsType } from '@shared/ui';
import type { EvidenceRef, ResolutionExecution, ResolutionLine } from '@features/stocktakes';
import { formatDateTime, unavailableRef } from '../../format';
import type { DetailLabels } from '../detailLabels';

function Evidence({ items }: { items: EvidenceRef[] }) {
  if (!items.length) return <>Không có bằng chứng</>;
  return <ul className="space-y-1">
    {items.map(e => <li key={e.id} className="break-words">
      {e.available ? `${e.originalName ?? e.id}${e.mediaType ? ` (${e.mediaType})` : ''}` : `Bằng chứng ${unavailableRef(e.id)}`}
    </li>)}
  </ul>;
}

type Props = { records: ResolutionExecution[]; lines: ResolutionLine[]; labels: DetailLabels };

export function AdjustmentExecutions({ records, lines, labels }: Props) {
  const lineById = new Map(lines.map(l => [l.id, l]));
  const columns: ColumnsType<ResolutionExecution> = [
    { title: 'Dòng xử lý', dataIndex: 'itemId', render: (id: string) => {
      const line = lineById.get(id);
      return line ? line.productNameSnapshot : unavailableRef(id);
    } },
    { title: 'Số lượng', dataIndex: 'quantityBase', align: 'right', render: (v: string, r) => <span className="tabular-nums">{v} {lineById.get(r.itemId)?.baseUnitSnapshot ?? ''}</span> },
    { title: 'Người thực hiện', dataIndex: 'performedBy', render: (id?: string | null) => labels.user(id) },
    { title: 'Thời điểm', dataIndex: 'performedAt', render: (v?: string | null) => formatDateTime(v) },
    { title: 'Bằng chứng', dataIndex: 'evidence', render: (items: EvidenceRef[]) => <Evidence items={items}/> },
  ];
  return <section className="space-y-4" aria-label="Ghi nhận thực hiện">
    <h2 className="text-lg font-semibold">Ghi nhận thực hiện và bằng chứng</h2>
    <Table<ResolutionExecution> rowKey={r => `${r.itemId}|${r.performedAt}|${r.quantityBase}|${r.transactionId}`} dataSource={records} columns={columns}
      pagination={false} locale={{ emptyText: 'Chưa có ghi nhận thực hiện' }}/>
  </section>;
}
