import { Link } from 'react-router-dom';
import { Button, Empty, Table, Tag, type ColumnsType } from '@shared/ui';
import { planStatusLabels, type ResolutionSummary } from '@features/stocktakes';
import { formatDateTime } from '../../format';

type Names = { warehouse: (id: string) => string; user: (id?: string | null) => string; canOpenStocktake: boolean };

export function buildRequestColumns({ warehouse, user, canOpenStocktake }: Names): ColumnsType<ResolutionSummary> {
  return [
    { title: 'Mã yêu cầu', dataIndex: 'documentNo', render: (v: string, r) => <Link to={`/adjustments/${r.id}`}>{v}</Link> },
    { title: 'Đợt kiểm kê', key: 'stocktake', render: (_: unknown, r) => <div className="space-y-1">
      <div>{canOpenStocktake ? <Link to={`/stocktakes/${r.stocktakeId}`}>{r.stocktakeNo}</Link> : r.stocktakeNo}</div>
      <div className="text-sm text-text-secondary">{warehouse(r.warehouseId)}</div>
    </div> },
    { title: 'Bản', dataIndex: 'planVersion', align: 'right', render: (v: number, r) => <span className="tabular-nums">v{v} · {r.lineCount} dòng</span> },
    { title: 'Trạng thái duyệt', dataIndex: 'workflowStatus', render: (s: string) => <Tag>{planStatusLabels[s] ?? s}</Tag> },
    { title: 'Lý do', dataIndex: 'reason', render: (v?: string) => v || 'Chưa có dữ liệu' },
    { title: 'Người đề xuất', dataIndex: 'proposedBy', render: (id?: string | null) => user(id) },
    { title: 'Gửi lúc', dataIndex: 'proposedAt', render: (v?: string | null) => formatDateTime(v) },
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
    loading={loading} rowKey="id" columns={columns} dataSource={items}
    locale={{ emptyText: filtered
      ? <Empty description="Không có yêu cầu điều chỉnh nào khớp tìm kiếm và bộ lọc."><Button variant="link" onClick={onClear}>Xóa bộ lọc</Button></Empty>
      : <Empty description="Chưa có yêu cầu điều chỉnh nào"/> }}
    pagination={{ current: page, pageSize: 20, total, onChange: onPage, showSizeChanger: false, showTotal: t => `Tổng cộng ${t} yêu cầu` }}/>;
}
