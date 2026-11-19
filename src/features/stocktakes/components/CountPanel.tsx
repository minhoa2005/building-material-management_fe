import { useMemo, useState } from 'react';
import { ActionForm } from '@features/sales-execution';
import { Alert, Button, Modal, Table, Tag, type ColumnsType } from '@shared/ui';
import type { Count, Snapshot, Stocktake } from '../api';
import type { Labels } from '../labels';
import { coverage, emptyLocationIds, latestCount, latestEmptyCount, ownerLabels, qualityLabels } from '../model';
import { countUnitChoices } from '../countUnits';
import { EmptyLocationForm, StockCountForm } from './CountForms';
import { DiscoveredCountForm } from './DiscoveredCountForm';

type Row = { key: string; locationId: string; snapshot?: Snapshot; latest?: Count; emptyCorrectionId?: string };
type Target = { kind: 'ROW'; row: Row } | { kind: 'DISCOVERED'; locationId?: string; emptyCountId?: string };

type Props = { doc: Stocktake; labels: Labels; canCount: boolean; canReconcile: boolean };

export function CountPanel({ doc, labels, canCount, canReconcile }: Props) {
  const [target, setTarget] = useState<Target>();
  const progress = useMemo(() => coverage(doc), [doc]);
  const correctedEmptyCountIds = useMemo(
    () => new Set(doc.counts.flatMap(count => count.correctsEmptyCountId ? [count.correctsEmptyCountId] : [])),
    [doc.counts],
  );
  const rows = useMemo<Row[]>(() => [
    ...doc.snapshots.map(snapshot => ({ key: snapshot.id, locationId: snapshot.locationId, snapshot, latest: latestCount(doc.counts, snapshot.id) })),
    ...emptyLocationIds(doc).map(locationId => {
      const latest = latestEmptyCount(doc.counts, locationId);
      return { key: `empty-${locationId}`, locationId, latest, emptyCorrectionId: latest && !correctedEmptyCountIds.has(latest.id) ? latest.id : undefined };
    }),
  ], [doc, correctedEmptyCountIds]);
  const discoverable = useMemo(
    () => doc.header.scopeLocationIds.filter(id => {
      const emptyCount = latestEmptyCount(doc.counts, id);
      return !emptyCount || correctedEmptyCountIds.has(emptyCount.id);
    }),
    [doc.header.scopeLocationIds, doc.counts, correctedEmptyCountIds],
  );

  const columns = useMemo<ColumnsType<Row>>(() => [
    { title: 'Vị trí', dataIndex: 'locationId', render: (id: string) => labels.location(id) },
    {
      title: 'Hàng / lô',
      render: (_: unknown, row) => row.snapshot
        ? <>{labels.lot(row.snapshot.batchId)} {row.snapshot.origin === 'DISCOVERED' && <Tag color="warning">Phát hiện ngoài sổ</Tag>}</>
        : row.emptyCorrectionId ? 'Đã xác nhận trống' : 'Vị trí không có tồn trong sổ',
    },
    {
      title: 'Chất lượng · chủ hàng',
      render: (_: unknown, row) => row.snapshot ? `${qualityLabels[row.snapshot.qualityStatus] ?? row.snapshot.qualityStatus} · ${ownerLabels[row.snapshot.ownerType] ?? row.snapshot.ownerType}` : '—',
    },
    {
      title: 'Kết quả đếm',
      dataIndex: 'latest',
      render: (count?: Count) => count ? `${count.countedQtyBase} (lần ${count.attemptNo})` : <Tag>Chưa đếm</Tag>,
    },
    ...(canCount ? [{
      title: 'Nhập số đếm',
      render: (_: unknown, row: Row) => row.emptyCorrectionId
        ? <div className="flex flex-wrap gap-2">
          <Button size="small" variant="link" onClick={() => setTarget({ kind: 'ROW', row })}>Xác nhận lại</Button>
          <Button size="small" onClick={() => setTarget({ kind: 'DISCOVERED', locationId: row.locationId, emptyCountId: row.emptyCorrectionId })}>Sửa xác nhận trống</Button>
        </div>
        : row.snapshot && !row.latest
          ? <Button size="small" variant="link" onClick={() => setTarget({ kind: 'ROW', row })}>Nhập kèm ghi chú</Button>
          : <Button size="small" onClick={() => setTarget({ kind: 'ROW', row })}>{row.latest ? row.snapshot ? 'Đếm lại' : 'Xác nhận lại' : 'Xác nhận trống'}</Button>,
    }] : []),
  ], [labels, canCount]);

  const close = () => setTarget(undefined);
  const row = target?.kind === 'ROW' ? target.row : undefined;
  const rowLabel = row ? labels.location(row.locationId) : '';
  const correction = target?.kind === 'DISCOVERED' && target.emptyCountId && target.locationId
    ? { emptyCountId: target.emptyCountId, locationId: target.locationId }
    : undefined;
  const isDiscovery = target?.kind === 'DISCOVERED';
  return <section className="space-y-4">
    <h2 className="text-lg font-semibold">Nhập số đếm (đếm mù, không hiển thị số sổ)</h2>
    <Alert type="info" showIcon message={`Đã đếm ${progress.counted}/${progress.total} mục trong phạm vi khóa.`}/>
    <Table<Row> rowKey="key" dataSource={rows} columns={columns} pagination={false}
      locale={{ emptyText: 'Phạm vi này chưa có vị trí hoặc dòng tồn cần đếm' }}/>
    {canCount && <div className="flex flex-wrap gap-4">
      <Button onClick={() => setTarget({ kind: 'DISCOVERED' })}>Ghi nhận hàng phát hiện ngoài sổ</Button>
    </div>}
    {canReconcile && (progress.missing > 0
      ? <Alert type="warning" showIcon message={`Còn ${progress.missing} mục chưa đếm; cần đủ kết quả (kể cả vị trí trống đếm bằng 0) mới đối chiếu được.`}/>
      : <ActionForm title="Đối chiếu phạm vi" url={`/stocktakes/${doc.id}/reconcile`} version={doc.version} prepare={() => ({})}>
        <Alert type="warning" showIcon message="Sau khi đối chiếu, hệ thống không nhận thêm kết quả đếm. Số liệu sổ đóng băng sẽ hiện để so sánh."/>
      </ActionForm>)}
    <Modal open={!!target} onCancel={close} footer={null} destroyOnHidden
      title={isDiscovery ? correction ? `Sửa xác nhận trống · ${labels.location(correction.locationId)}` : 'Hàng phát hiện ngoài sổ' : `Vị trí ${rowLabel}`}>
      {row?.snapshot && <StockCountForm stocktakeId={doc.id} version={doc.version} snapshot={row.snapshot} choices={countUnitChoices(doc, row.snapshot)} previous={row.latest} onDone={close}
        title={row.latest ? 'Đếm lại và ghi thêm lần mới' : 'Ghi kết quả đếm'}/>}
      {row && !row.snapshot && <EmptyLocationForm stocktakeId={doc.id} version={doc.version} locationId={row.locationId} previous={row.latest} onDone={close}
        title={row.latest ? 'Xác nhận lại vị trí trống' : 'Xác nhận vị trí trống'}/>}
      {target?.kind === 'DISCOVERED' && <DiscoveredCountForm stocktakeId={doc.id} version={doc.version} locationIds={correction ? [correction.locationId] : discoverable} labels={labels} correction={correction} onDone={close}/>}
    </Modal>
  </section>;
}
