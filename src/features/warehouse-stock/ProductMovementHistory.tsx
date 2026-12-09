import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightOutlined } from '@ant-design/icons';
import { Alert, Button, Select, Table, type ColumnsType } from '@shared/ui';
import { EmptyState } from '@shared/components';
import { useUomCatalog } from '@shared/lib/useUnitName';
import { useNativeMovementsQuery, useWarehouseOptionsQuery, type Movement } from './api';
import { operationLabel } from './movementLabels';

const PAGE_SIZE = 10;
const when = (value: string) => new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' });
const side = (movement: Movement) => movement.from ?? movement.to;

/**
 * 10/12/2026: stock movements of one product (every lot, location and warehouse the user may see), newest first.
 * Reads GET /stock-movements?productId=, which needs stock_movement:read; the caller hides it otherwise.
 */
export function ProductMovementHistory({ productId }: { productId: string }) {
  const { unitName } = useUomCatalog();
  const [page, setPage] = useState(1);
  const [operation, setOperation] = useState('');
  const kinds = useWarehouseOptionsQuery('movements');
  const query = useNativeMovementsQuery({ productId, page, limit: PAGE_SIZE, ...(operation && { operation }) });
  const columns: ColumnsType<Movement> = [
    { title: 'Thời gian', key: 'time', render: (_, row) => <Link to={`/inventory/movements/${row.id}`} className="whitespace-nowrap tabular-nums">{when(row.occurredAt)}</Link> },
    { title: 'Loại', key: 'operation', render: (_, row) => <span className="whitespace-nowrap">{operationLabel(row.operation)}</span> },
    { title: 'Lô', key: 'batch', render: (_, row) => side(row)?.batch ?? '—' },
    { title: 'Từ → Đến', key: 'route', render: (_, row) => <span className="whitespace-nowrap">
      {row.from?.location ?? 'Ngoài kho'} <ArrowRightOutlined aria-label="đến" className="text-text-secondary" /> {row.to?.location ?? 'Ngoài kho'}
      {(row.from?.warehouse ?? row.to?.warehouse) && <span className="text-sm text-text-secondary"> · {row.from?.warehouse ?? row.to?.warehouse}</span>}
    </span> },
    { title: 'Số lượng', key: 'qty', align: 'right', render: (_, row) => <span className="whitespace-nowrap tabular-nums">{row.quantityBase ?? '—'} {side(row)?.unit ? unitName(side(row)!.unit) : ''}</span> },
    { title: 'Chứng từ', key: 'source', render: (_, row) => row.source?.documentNo ?? '—' },
    { title: 'Người thực hiện', key: 'by', render: (_, row) => row.performedBy ?? '—' },
  ];
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Select aria-label="Lọc loại giao dịch" className="w-56" value={operation} onChange={value => { setOperation(String(value ?? '')); setPage(1); }}
        options={[{ value: '', label: 'Tất cả loại giao dịch' }, ...(kinds.data?.operations ?? []).map(value => ({ value, label: operationLabel(value) }))]} />
      <Button variant="outline" size="sm" loading={query.isFetching} onClick={() => void query.refetch()}>Làm mới</Button>
    </div>
    {query.error ? <Alert type="error" title="Không tải được lịch sử di chuyển của sản phẩm." action={<Button variant="outline" size="sm" onClick={() => void query.refetch()}>Thử lại</Button>} />
      : <Table<Movement> rowKey="id" size="small" columns={columns} dataSource={query.currentData?.items ?? []} loading={query.isFetching} scroll={{ x: 'max-content' }}
        pagination={{ current: page, pageSize: PAGE_SIZE, total: query.currentData?.total ?? 0, showSizeChanger: false, onChange: setPage, showTotal: total => `${total} giao dịch` }}
        locale={{ emptyText: <EmptyState description={operation ? 'Không có giao dịch thuộc loại này.' : 'Sản phẩm chưa có biến động tồn trong các kho bạn được xem.'} /> }} />}
  </div>;
}
