import { Link } from 'react-router-dom';
import { LockOutlined } from '@ant-design/icons';
import { Button, Empty, Table, Tag, type ColumnsType } from '@shared/ui';
import type { StocktakeSummary } from '../../api';
import { stocktakeStatusLabels } from '../../model';
import { isFrozen } from '../liveFilters';

const dateTime = (s?: string | null) => (s ? new Date(s).toLocaleString('vi-VN') : '—');

export function buildListColumns(warehouse: (id: string) => string): ColumnsType<StocktakeSummary> {
  return [
    { title: 'Mã đợt', dataIndex: 'documentNo', render: (v: string, d) => <Link to={'/stocktakes/' + d.id}>{v}</Link> },
    { title: 'Trạng thái', dataIndex: 'workflowStatus', render: (s: string) => <span className="flex flex-wrap items-center gap-2">
      <Tag>{stocktakeStatusLabels[s] ?? s}</Tag>
      {isFrozen(s) && <Tag icon={<LockOutlined/>}>Đang đóng băng</Tag>}
    </span> },
    { title: 'Kho', key: 'warehouse', render: (_: unknown, d) => (d.header?.warehouseId ? warehouse(d.header.warehouseId) : '—') },
    { title: 'Phạm vi', key: 'scope', render: (_: unknown, d) => (d.header?.scopeLocationIds ? `${d.header.scopeLocationIds.length} vị trí` : '—') },
    { title: 'Lịch dự kiến', key: 'plannedAt', render: (_: unknown, d) => dateTime(d.header?.plannedAt) },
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
      ? <Empty description="Không có đợt kiểm kê nào khớp tìm kiếm và bộ lọc."><Button variant="link" onClick={onClear}>Xóa bộ lọc</Button></Empty>
      : <Empty description="Chưa có đợt kiểm kê nào"/> }}
    pagination={{ current: page, pageSize: 20, total, onChange: onPage, showSizeChanger: false, showTotal: t => `Tổng cộng ${t} đợt` }}/>;
}
