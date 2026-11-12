import { useMemo } from 'react';
import { Table, Tag, type ColumnsType } from '@shared/ui';
import type { Labels } from '../labels';
import { ownerLabels, qualityLabels, type ReconRow } from '../model';

type Props = { rows: ReconRow[]; labels: Labels };

/** Book (frozen) vs counted quantities. Shown only after counting is closed. */
export function ReconcileTable({ rows, labels }: Props) {
  const columns = useMemo<ColumnsType<ReconRow>>(() => [
    { title: 'Vị trí', render: (_: unknown, r) => labels.location(r.snapshot.locationId) },
    {
      title: 'Hàng / lô',
      render: (_: unknown, r) => <>{labels.lot(r.snapshot.batchId)} {r.snapshot.origin === 'DISCOVERED' && <Tag color="warning">Phát hiện ngoài sổ</Tag>}</>,
    },
    {
      title: 'Chất lượng · chủ hàng',
      render: (_: unknown, r) => `${qualityLabels[r.snapshot.qualityStatus] ?? r.snapshot.qualityStatus} · ${ownerLabels[r.snapshot.ownerType] ?? r.snapshot.ownerType}`,
    },
    { title: 'Sổ (đóng băng)', dataIndex: 'bookQtyBase' },
    { title: 'Thực đếm', render: (_: unknown, r) => r.countedQtyBase ?? <Tag>Chưa đếm</Tag> },
    { title: 'Chênh lệch', render: (_: unknown, r) => r.diff ? <Tag color="error">{r.diff}</Tag> : '—' },
  ], [labels]);
  return <section className="space-y-4">
    <h2 className="text-lg font-semibold">Kết quả đối chiếu</h2>
    <Table<ReconRow> rowKey={r => r.snapshot.id} dataSource={rows} columns={columns} pagination={false}
      locale={{ emptyText: 'Phạm vi không có dòng tồn nào; các vị trí trống đã được xác nhận bằng 0' }}/>
  </section>;
}
