import { Link } from 'react-router-dom';
import { LockOutlined } from '@ant-design/icons';
import { Button, Empty, Table, Tag, type ColumnsType } from '@shared/ui';
import type { StocktakeSummary } from '../../api';
import { stocktakeStatusLabels } from '../../model';
import { isFrozen } from '../liveFilters';
import { formatDateTimeVi } from '@shared/lib/format';

const dateTime = (s?: string | null) => (s ? formatDateTimeVi(s) : '—');

export function buildListColumns(warehouse: (id: string) => string): ColumnsType<StocktakeSummary> {
  return [
    { title: 'Mã phiếu', dataIndex: 'documentNo', render: (v: string, d) => <span className="flex flex-col items-start gap-1"><Link to={'/stocktakes/' + d.id}>{v}</Link>{d.header?.planId && <Tag>Từ kế hoạch</Tag>}</span> },
    { title: 'Trạng thái', dataIndex: 'workflowStatus', render: (s: string) => <span className="flex flex-col items-start gap-1">
      <Tag>{stocktakeStatusLabels[s] ?? s}</Tag>
      {isFrozen(s) && <Tag icon={<LockOutlined/>}>Đang đóng băng</Tag>}
    </span> },
    { title: 'Kho', key: 'warehouse', render: (_: unknown, d) => (d.header?.warehouseId ? warehouse(d.header.warehouseId) : '—') },
    { title: 'Phạm vi', key: 'scope', render: (_: unknown, d) => (d.header?.scopeLocationIds ? `${d.header.scopeLocationIds.length} vị trí` : '—') },
    { title: 'Thời điểm dự kiến', key: 'plannedAt', render: (_: unknown, d) => dateTime(d.header?.plannedAt) },
    { title: 'Cutoff (kích hoạt)', key: 'cutoffAt', render: (_: unknown, d) => d.header?.cutoffAt ? dateTime(d.header.cutoffAt) : 'Chưa kích hoạt' },
  ];
}

type Props = {
  columns: ColumnsType<StocktakeSummary>;
  items: StocktakeSummary[];
  loading: boolean;
  filtered: boolean;
  page: number;
  total: number;
  onPage: (page: number) => void;
  onClear: () => void;
};

export function LiveStocktakeTable({ columns, items, loading, filtered, page, total, onPage, onClear }: Props) {
  return <Table<StocktakeSummary>
    loading={loading} rowKey="id" columns={columns} dataSource={items}
    locale={{ emptyText: filtered
      ? <Empty description="Không có phiếu kiểm kho nào khớp tìm kiếm và bộ lọc."><Button variant="link" onClick={onClear}>Xóa bộ lọc</Button></Empty>
      : <Empty description="Chưa có phiếu kiểm kho nào"/> }}
    pagination={{ current: page, pageSize: 20, total, onChange: onPage, showSizeChanger: false, showTotal: t => `Tổng cộng ${t} phiếu` }}/>;
}
