import { useMemo } from 'react';
import { Empty, Table, Tag, type ColumnsType } from '@shared/ui';
import type { Count } from '../api';
import type { Labels } from '../labels';
import { latestCount, ownerLabels, qualityLabels, type ReconRow } from '../model';
import { stocktakeTime } from './StocktakeOverview';
import { EvidenceViewButton } from './EvidenceUploadField';

type Props = { stocktakeId: string; rows: ReconRow[]; labels: Labels; counts: Count[]; blind?: boolean; planned?: boolean };
const tableLocale = { expand: 'Xem lịch sử đếm', collapse: 'Ẩn lịch sử đếm' };

function Quantity({ value, unit }: { value: string; unit?: string }) {
  return <span className="tabular-nums"><span>{value}</span> <span className="text-sm leading-normal text-text-secondary">{unit || '(thiếu đơn vị snapshot)'}</span></span>;
}

function CountHistory({ stocktakeId, row, counts, blind }: { stocktakeId: string; row: ReconRow; counts: Count[]; blind: boolean }) {
  const attempts = useMemo(() => counts.filter(count => count.snapshotId === row.snapshot.id).sort((a, b) => a.attemptNo - b.attemptNo), [counts, row.snapshot.id]);
  const latest = latestCount(attempts, row.snapshot.id);
  const columns = useMemo<ColumnsType<Count>>(() => [
    { title: 'Lần đếm', dataIndex: 'attemptNo', render: (attempt: number, count) => <span className="flex flex-wrap gap-2">Lần {attempt} {row.count?.id === count.id && <Tag>{blind ? 'Đang hiển thị' : 'Đang dùng đối chiếu'}</Tag>} {latest?.id === count.id && <Tag>Mới nhất</Tag>}</span> },
    { title: 'Số đếm', align: 'right', render: (_: unknown, count) => <Quantity value={count.countedQtyBase} unit={row.snapshot.baseUnitSnapshot}/> },
    { title: 'Thời gian (UTC+7)', dataIndex: 'countedAt', render: stocktakeTime },
    { title: 'Lý do đếm lại / sửa', render: (_: unknown, count: Count) => <div className="space-y-1">
      {count.correctionReason ? <div>Sửa xác nhận trống: {count.correctionReason}</div> : count.recountReason || '—'}
    </div> },
    { title: 'Ghi nhận hiện trạng', dataIndex: 'conditionNote', render: (value?: string) => value || '—' },
    { title: 'Bằng chứng', dataIndex: 'evidenceIds', render: (ids: string[] | undefined, count) => ids?.length
      ? <div className="flex flex-wrap gap-2">{ids.map((id, n) => <EvidenceViewButton key={id} stocktakeId={stocktakeId} evidenceId={id} name={`bằng chứng ${n + 1} của lần đếm ${count.attemptNo}`}/>)}</div>
      : '—' },
  ], [blind, latest?.id, row.count?.id, row.snapshot.baseUnitSnapshot, stocktakeId]);
  return <div className="min-w-0 space-y-4" role="region" aria-label="Lịch sử đếm">
    <h3 className="text-sm font-semibold leading-normal">Lịch sử đếm / đếm lại</h3>
    <Table<Count> rowKey="id" dataSource={attempts} columns={columns} pagination={false}/>
  </div>;
}

export function ReconcileTable({ stocktakeId, rows, labels, counts, blind = false, planned = false }: Props) {
  const columns = useMemo<ColumnsType<ReconRow>>(() => [
    { title: 'Vị trí', render: (_: unknown, row) => labels.location(row.snapshot.locationId) },
    {
      title: 'Hàng / lô',
      render: (_: unknown, row) => <>{labels.lot(row.snapshot.batchId)} {row.snapshot.origin === 'DISCOVERED' && <Tag>Phát hiện ngoài sổ</Tag>}</>,
    },
    {
      title: 'Chất lượng · chủ hàng',
      render: (_: unknown, row) => `${qualityLabels[row.snapshot.qualityStatus] ?? row.snapshot.qualityStatus} · ${ownerLabels[row.snapshot.ownerType] ?? row.snapshot.ownerType ?? 'Chưa có dữ liệu'}`,
    },
    ...(!blind ? [{
      title: 'Sổ (đóng băng)', align: 'right' as const,
      render: (_: unknown, row: ReconRow) => row.bookQtyBase !== undefined ? <Quantity value={row.bookQtyBase} unit={row.snapshot.baseUnitSnapshot}/> : 'Chưa có dữ liệu',
    }] : []),
    { title: 'Thực đếm', align: 'right', render: (_: unknown, row) => row.countedQtyBase !== undefined ? <Quantity value={row.countedQtyBase} unit={row.snapshot.baseUnitSnapshot}/> : <Tag>Chưa đếm</Tag> },
    ...(!blind ? [{
      title: 'Chênh lệch', align: 'right' as const,
      render: (_: unknown, row: ReconRow) => row.count && row.bookQtyBase !== undefined
        ? row.diff ? <Quantity value={row.diff.startsWith('-') ? row.diff : `+${row.diff}`} unit={row.snapshot.baseUnitSnapshot}/> : <Tag>Khớp</Tag>
        : 'Chưa đối chiếu',
    }] : []),
  ], [labels, blind]);
  return <section className="min-w-0 space-y-4 !p-6">
    <h2 className="!text-lg font-semibold">{planned ? 'Snapshot kiểm kê' : blind ? 'Kết quả đếm đã ghi nhận' : 'Kết quả đối chiếu'}</h2>
    {rows.length ? <Table<ReconRow> rowKey={row => row.snapshot.id} dataSource={rows} columns={columns} locale={tableLocale} pagination={{ pageSize: 20 }}
      expandable={{
        rowExpandable: row => counts.some(count => count.snapshotId === row.snapshot.id),
        expandedRowRender: row => <CountHistory stocktakeId={stocktakeId} row={row} counts={counts} blind={blind}/>,
        columnTitle: 'Lịch sử',
      }}/>
      : <Empty description={planned ? 'Chưa kích hoạt: chưa chụp snapshot số sổ' : 'Không có dòng snapshot. Xem xác nhận vị trí trống trong phạm vi ở trên.'}/>}
  </section>;
}
