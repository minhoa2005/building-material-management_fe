import { Link } from 'react-router-dom';
import { Button, Empty, Table, Tag, type ColumnsType } from '@shared/ui';
import { ReasonDetails } from './ReasonDetails';
import { planStatusLabels } from '@features/stocktakes';
import type { ResolutionSummary } from '../../resolutionApi';
import { formatDateTime } from '../../format';

// Identifier, status and date columns keep their content width; the reason column absorbs the remaining space.
const compact = 'whitespace-nowrap';

type Names = { user: (id?: string | null) => string; canOpenStocktake: boolean };

export function buildRequestColumns({ user, canOpenStocktake }: Names): ColumnsType<ResolutionSummary> {
  return [
    { title: 'Mã phương án', dataIndex: 'documentNo', width: 250, className: compact, render: (v: string, r) => <div className="space-y-1">
      <div><Link to={`/adjustments/${r.id}`}>{v}</Link></div>
      <div className="text-sm tabular-nums text-text-secondary">v{r.planVersion} · {r.lineCount} dòng</div>
    </div> },
    { title: 'Phiếu kiểm kê', key: 'stocktake', width: 220, className: compact, render: (_: unknown, r) => canOpenStocktake ? <Link to={`/stocktakes/${r.stocktakeId}`}>{r.stocktakeNo}</Link> : r.stocktakeNo },
    { title: 'Trạng thái phương án', dataIndex: 'workflowStatus', width: 150, className: compact, render: (s: string) => <Tag>{planStatusLabels[s] ?? s}</Tag> },
    { title: 'Lý do', dataIndex: 'reason', render: (v: string | null | undefined, r) => <ReasonDetails reason={v} documentNo={r.documentNo}/> },
    { title: 'Người đề xuất', dataIndex: 'proposedBy', width: 170, className: compact, render: (id: string | null | undefined, r) => <div className="space-y-1">
      <div>{user(id)}</div>
      <div className="text-sm tabular-nums text-text-secondary">{formatDateTime(r.proposedAt)}</div>
    </div> },
  ];
}

type Props = {
  columns: ColumnsType<ResolutionSummary>;
  items: ResolutionSummary[];
  loading: boolean;
  filtered: boolean;
  page: number;
  total: number;
  onPage: (page: number) => void;
  onClear: () => void;
};

export function AdjustmentRequestsTable({ columns, items, loading, filtered, page, total, onPage, onClear }: Props) {
  return <Table<ResolutionSummary>
    loading={loading} rowKey="id" columns={columns} dataSource={items} scroll={{ x: 'max-content' }}
    locale={{ emptyText: filtered
      ? <Empty description="Không có phương án nào khớp tìm kiếm và bộ lọc."><Button variant="link" onClick={onClear}>Xóa bộ lọc</Button></Empty>
      : <Empty description="Chưa có phương án nào"/> }}
    pagination={{ current: page, pageSize: 20, total, onChange: onPage, showSizeChanger: false, showTotal: t => `Tổng cộng ${t} phương án` }}/>;
}
