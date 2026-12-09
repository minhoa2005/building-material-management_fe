import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Dialog, Input, Table, Tag } from '@shared/ui';
import { errorText } from './common';
import { useSetWeightEnforcementMutation, useWeightReadinessQuery, type WeightMode, type WeightReadiness } from './api';

type Row = WeightReadiness['locations'][number];
const REASONS: Record<Row['reasons'][number], string> = {
  LOCATION_MAX_LOAD_MISSING: 'Thiếu tải trọng tối đa',
  PRODUCT_WEIGHT_MISSING: 'Có mã hàng thiếu khối lượng',
};
const KINDS: Record<Row['kind'], string> = { RACK: 'Ô trên kệ', FLOOR: 'Vị trí sàn' };

/**
 * 09/12/2026 (user decision, staged weight rollout): data readiness of one warehouse and its weight policy switch.
 * MONITOR reports load status without blocking; ENFORCED blocks overload and missing data. The server refuses
 * ENFORCED until every active STORAGE location is ready; nothing is filled in automatically.
 */
export function WeightReadinessPanel({ warehouseId, updatedAt, canEdit }: { warehouseId: string; updatedAt: string; canEdit: boolean }) {
  const query = useWeightReadinessQuery(warehouseId);
  const [save, state] = useSetWeightEnforcementMutation();
  const [target, setTarget] = useState<WeightMode>();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const report = query.currentData;
  if (query.isError) return <Alert type="error" title="Không tải được báo cáo tải trọng." />;
  if (!report) return <p role="status">Đang tải báo cáo tải trọng…</p>;
  const enforced = report.weightEnforcement === 'ENFORCED';
  const notReady = report.locations.filter(row => !row.ready);
  const figures: [string, string][] = [
    ['Vị trí lưu trữ cần kiểm', `${report.eligibleStorageLocations.total} (kệ ${report.eligibleStorageLocations.rack}, sàn ${report.eligibleStorageLocations.floor})`],
    ['Đã khai báo tải trọng tối đa', `${report.configuredMaxLoad.total} / ${report.eligibleStorageLocations.total}`],
    ['Mã hàng đang có trong kho đã khai báo khối lượng', `${report.stockedProducts.withUnitWeight} / ${report.stockedProducts.total}`],
    ['Mã hàng trong danh mục đã khai báo khối lượng', `${report.catalogueProducts.withUnitWeight} / ${report.catalogueProducts.total}`],
    ['Vị trí sẵn sàng kiểm tải trọng', `${report.readyLocations} / ${report.eligibleStorageLocations.total}`],
    ['Vị trí còn thiếu cấu hình', String(report.notReadyLocations)],
    ['Vị trí đang vượt tải', String(report.overloadedLocations)],
  ];
  const submit = async () => {
    if (!target || !reason.trim()) { setError('Nhập lý do thay đổi.'); return; }
    setError('');
    try {
      await save({ id: warehouseId, body: { mode: target, reason: reason.trim(), expectedUpdatedAt: updatedAt, idempotencyKey: crypto.randomUUID() } }).unwrap();
      setTarget(undefined); setReason('');
    } catch (cause) { setError(errorText(cause)); }
  };
  return <section aria-labelledby="weight-readiness-title" className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="space-y-1">
        <h2 id="weight-readiness-title" className="m-0 text-base font-semibold text-text-main">Kiểm tải trọng</h2>
        <p className="m-0 text-sm text-text-secondary">
          Chế độ: {enforced ? <Tag color="blue">Bắt buộc</Tag> : <Tag>Theo dõi</Tag>}
          {enforced ? 'Vượt tải hoặc thiếu dữ liệu tải trọng sẽ bị từ chối khi cất thêm hàng.' : 'Chỉ báo tình trạng tải trọng, chưa chặn thao tác kho.'}
        </p>
      </div>
      {canEdit && (enforced
        ? <Button variant="outline" disabled={state.isLoading} onClick={() => { setError(''); setTarget('MONITOR'); }}>Chuyển về chế độ theo dõi</Button>
        : <Button variant="primary" disabled={state.isLoading || !report.canEnforce} onClick={() => { setError(''); setTarget('ENFORCED'); }}>Bật kiểm tải trọng</Button>)}
    </div>
    {!enforced && !report.canEnforce && <Alert type="info" showIcon
      title={`Chưa bật được kiểm tải trọng: còn ${report.notReadyLocations} vị trí lưu trữ thiếu cấu hình. Nhập tải trọng tối đa đã duyệt cho từng vị trí và khối lượng đơn vị cho mã hàng; hệ thống không tự điền số liệu.`} />}
    <dl className="m-0 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {figures.map(([label, value]) => <div key={label}><dt className="text-sm text-text-secondary">{label}</dt><dd className="m-0 tabular-nums text-text-main">{value}</dd></div>)}
    </dl>
    {notReady.length > 0 && <Table<Row> rowKey="locationId" dataSource={notReady} pagination={notReady.length > 10 ? { pageSize: 10 } : false} columns={[
      { title: 'Vị trí', render: (_, row) => <Link to={`/warehouses/locations/${row.locationId}`}>{row.locationCode}</Link> },
      { title: 'Loại', render: (_, row) => KINDS[row.kind] },
      { title: 'Thiếu', render: (_, row) => row.reasons.map(code => REASONS[code]).join('; ') },
      { title: 'Đang chứa', align: 'right', render: (_, row) => row.occupiedKg == null ? '—' : `${row.occupiedKg} kg` },
    ]} />}
    {report.stockedProducts.missing.length > 0 && <div className="space-y-2">
      <h3 className="m-0 text-sm font-semibold text-text-main">Mã hàng đang có trong kho chưa khai báo khối lượng</h3>
      <ul className="m-0 list-none space-y-1 p-0">{report.stockedProducts.missing.map(product =>
        <li key={product.id}><Link to={`/products/${product.id}`}>{product.sku}</Link> · {product.name}</li>)}</ul>
    </div>}
    <Dialog open={!!target} onClose={() => { if (!state.isLoading) setTarget(undefined); }} title={target === 'ENFORCED' ? 'Bật kiểm tải trọng' : 'Chuyển về chế độ theo dõi'}>
      <div className="space-y-4">
        <p className="m-0">{target === 'ENFORCED'
          ? `Từ lúc bật, kho ${report.warehouse.code} sẽ từ chối cất thêm hàng vào vị trí vượt tải hoặc thiếu dữ liệu tải trọng.`
          : `Kho ${report.warehouse.code} sẽ chỉ báo tình trạng tải trọng, không chặn thao tác.`}</p>
        <label className="block space-y-2"><span className="block text-xs font-semibold text-text-main">Lý do (bắt buộc)</span>
          <Input.TextArea aria-label="Lý do thay đổi chế độ tải trọng" maxLength={500} rows={2} value={reason} onChange={event => setReason(event.target.value)} /></label>
        {error && <Alert type="error" title={error} />}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={state.isLoading} onClick={() => setTarget(undefined)}>Quay lại</Button>
          <Button variant="primary" loading={state.isLoading} onClick={() => void submit()}>Xác nhận</Button>
        </div>
      </div>
    </Dialog>
  </section>;
}
