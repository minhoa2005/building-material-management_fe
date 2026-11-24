import { Table, type ColumnsType } from '@shared/ui';
import { EvidenceViewButton } from '@features/stocktakes';
import type { EvidenceRef, ResolutionExecution, ResolutionLine } from '../../resolutionApi';
import { formatDateTime, unavailableRef } from '../../format';
import type { DetailLabels } from '../detailLabels';

function Evidence({ items, stocktakeId }: { items: EvidenceRef[]; stocktakeId?: string }) {
  if (!items.length) return <>Không có bằng chứng</>;
  return <ul className="space-y-1">
    {items.map(e => <li key={e.id} className="flex flex-wrap items-center gap-2 break-words">
      {e.available
        ? <><span>{`${e.originalName ?? e.id}${e.mediaType ? ` (${e.mediaType})` : ''}`}</span>{stocktakeId && <EvidenceViewButton stocktakeId={stocktakeId} evidenceId={e.id} name={e.originalName ?? e.id}/>}</>
        : `Bằng chứng ${unavailableRef(e.id)}`}
    </li>)}
  </ul>;
}

/** `stocktakeId` is passed only to readers allowed to open the stocktake's evidence (`stocktake:read`). */
type Props = { stocktakeId?: string; records: ResolutionExecution[]; lines: ResolutionLine[]; labels: DetailLabels };

export function AdjustmentExecutions({ stocktakeId, records, lines, labels }: Props) {
  const lineById = new Map(lines.map(l => [l.id, l]));
  const columns: ColumnsType<ResolutionExecution> = [
    { title: 'Dòng xử lý', dataIndex: 'itemId', render: (id: string) => {
      const line = lineById.get(id);
      return line ? line.productNameSnapshot : unavailableRef(id);
    } },
    { title: 'Số lượng', dataIndex: 'quantityBase', align: 'right', render: (v: string, r) => <span className="tabular-nums">{v} {lineById.get(r.itemId)?.baseUnitSnapshot ?? ''}</span> },
    { title: 'Người thực hiện', dataIndex: 'performedBy', render: (id?: string | null) => labels.user(id) },
    { title: 'Thời điểm', dataIndex: 'performedAt', render: (v?: string | null) => formatDateTime(v) },
    { title: 'Bằng chứng', dataIndex: 'evidence', render: (items: EvidenceRef[]) => <Evidence items={items} stocktakeId={stocktakeId}/> },
  ];
  return <section className="space-y-4" aria-label="Thực hiện đã ghi nhận">
    <h2 className="text-lg font-semibold">Thực hiện đã ghi nhận và bằng chứng</h2>
    <Table<ResolutionExecution> rowKey={r => `${r.itemId}|${r.performedAt}|${r.quantityBase}|${r.transactionId}`} dataSource={records} columns={columns}
      pagination={false} locale={{ emptyText: 'Chưa có thực hiện nào được ghi nhận' }}/>
  </section>;
}
