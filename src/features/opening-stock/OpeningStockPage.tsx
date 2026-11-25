import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { UploadOutlined, DownloadOutlined } from '@ant-design/icons';
import { Alert, Button, Checkbox, Input, Modal, PageContainer, PageHeader, Select, Table, Tag, Upload, DetailPageSkeleton } from '@shared/ui';
import { ExcelDocumentExportButton, ExcelExportButton } from '@shared/components/ExcelExportButton';
import { getCurrentUser, useCurrentRole, useHasPermission } from '@shared/hooks';
import { errorText } from '@features/sales-execution';
import { openingApi, type ImportBody, type Preview } from './api';
import { openingTemplate, parseOpeningFile, type OpeningRow } from './file';
import { formatDateTimeVi } from '@shared/lib/format';

const statuses: Record<string, string> = { DRAFT: 'Nháp', POSTED: 'Đã ghi tồn', CANCELLED: 'Đã hủy' };
function useOpeningCommand() {
  const [send, result] = openingApi.useOpeningCommandMutation();
  const [uncertain, setUncertain] = useState(false);
  const pending = useRef<{ path: string; body: unknown } | null>(null);
  const run = async (path: string, body: Record<string, unknown>) => {
    pending.current ??= { path, body: { ...body, idempotencyKey: crypto.randomUUID() } };
    try { const receipt = await send(pending.current).unwrap(); pending.current = null; setUncertain(false); return receipt; }
    catch (error) { if (typeof (error as { status?: unknown }).status === 'number') { pending.current = null; setUncertain(false); } else setUncertain(true); throw error; }
  };
  return { run, isLoading: result.isLoading, uncertain };
}
export function OpeningStockPage() {
  const { id } = useParams();
  const role = useCurrentRole();
  if (role !== 'owner') return <PageContainer><Alert type="error" message="Chỉ Chủ cửa hàng được sử dụng chức năng tồn đầu kỳ." /></PageContainer>;
  return id ? <OpeningDetail id={id} /> : <OpeningImport />;
}
function OpeningImport() {
  const canCreate = useHasPermission('opening_stock:create');
  const options = openingApi.useOpeningOptionsQuery();
  const list = openingApi.useOpeningListQuery();
  const [preview, previewState] = openingApi.useOpeningPreviewMutation();
  const command = useOpeningCommand(), navigate = useNavigate();
  const [warehouseId, setWarehouse] = useState('');
  const [rows, setRows] = useState<OpeningRow[]>([]), [filename, setFilename] = useState('');
  const [confirmEmpty, setConfirmEmpty] = useState(false), [result, setResult] = useState<Preview>();
  const [error, setError] = useState(''), [fileBusy, setFileBusy] = useState(false), [open, setOpen] = useState(true);
  const invalidate = () => { setResult(undefined); setError(''); };
  const warehouse = options.data?.warehouses.find(w => w.id === warehouseId);
  // shortcut: opening time = now, cutover key and source are derived while the import lives in a settings modal; restore the inputs if a back-dated cutover is needed.
  const body = (): ImportBody => ({ warehouseId, openingAt: new Date().toISOString(), cutoverKey: `TONDAU-${warehouse?.code ?? warehouseId}`,
    sourceDescription: confirmEmpty ? 'Xác nhận kho trống' : `File ${filename}`, confirmEmpty, rows });
  const check = async () => { setError(''); try { setResult(await preview(body()).unwrap()); } catch (error) { setError(errorText(error)); } };
  const save = async () => { setError(''); try { const receipt = await command.run('', body()); navigate('/settings/opening-stocks/' + encodeURIComponent(receipt.id)); } catch (error) { setError(errorText(error)); } };
  const busy = fileBusy || previewState.isLoading || command.isLoading;
  const allInitialized = options.isSuccess && options.data.warehouses.length > 0 && options.data.warehouses.every(w => w.initialized);
  const canImport = canCreate && options.isSuccess && !allInitialized;
  return <PageContainer>
    <div className="flex flex-wrap items-start justify-between gap-4">
      <PageHeader title="Tồn đầu kỳ" subtitle="Đưa số lượng thực tế đã đối chiếu vào hệ thống khi bắt đầu sử dụng." />
      {canImport && <Button type="primary" leftIcon={<UploadOutlined aria-hidden="true" />} onClick={() => setOpen(true)}>Nhập tồn đầu</Button>}
    </div>
    <Alert type="info" showIcon message="Chỉ Chủ cửa hàng được nhập và xác nhận tồn đầu kỳ. Lưu nháp chưa tăng tồn; mỗi kho chỉ được ghi tồn đầu một lần, kể cả kho trống." />
    {(options.error || list.error) && <Alert type="error" message={errorText(options.error || list.error)} action={<Button onClick={() => { void options.refetch(); void list.refetch(); }}>Thử lại</Button>} />}
    {allInitialized && <Alert type="info" message="Các kho đã khởi tạo tồn đầu kỳ. Chỉ có thể xem lại; không được nhập tồn đầu lần nữa." />}
    <Modal open={open && canImport} title="Nhập tồn đầu từ Excel" width="var(--size-modal-lg)" footer={null} maskClosable={!busy} onCancel={() => { if (!busy && !command.uncertain) setOpen(false); }}>
      <div className="space-y-4">
        <p>Kho cần khai báo đủ dài, rộng, chiều cao trong <Link to="/warehouses">Kho &amp; vị trí</Link>. Toàn bộ hàng vào khu tiếp nhận TONDAU-NHAN do hệ thống tự tạo; mốc tồn đầu là thời điểm lưu.</p>
        <label className="block space-y-2"><span className="block">Kho *</span><Select aria-label="Kho tồn đầu" className="w-full" showSearch optionFilterProp="label" value={warehouseId || undefined} disabled={busy || command.uncertain} loading={options.isLoading} placeholder="Tìm và chọn kho chưa khởi tạo" options={options.data?.warehouses.map(w => ({ value: w.id, label: `${w.code}, ${w.name}${w.initialized ? ' (đã khởi tạo)' : ''}`, disabled: w.initialized }))} onChange={v => { setWarehouse(v); invalidate(); }} /></label>
        <div className="space-y-2"><span className="block">File Excel *</span>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <Upload accept=".xlsx" showUploadList={false} disabled={busy || command.uncertain || confirmEmpty} beforeUpload={file => {
              setFileBusy(true); invalidate(); setRows([]); setFilename('');
              void parseOpeningFile(file).then(data => { setRows(data); setFilename(file.name); }).catch(e => setError(e.message)).finally(() => setFileBusy(false));
              return false;
            }}><Button variant="outline" className="w-full sm:w-auto" leftIcon={<UploadOutlined aria-hidden="true" />} loading={fileBusy} disabled={busy || command.uncertain || confirmEmpty}>Chọn file Excel</Button></Upload>
            <Button variant="ghost" className="w-full sm:w-auto" leftIcon={<DownloadOutlined aria-hidden="true" />} disabled={!options.data || busy} onClick={() => void openingTemplate(options.data!.categories, options.data!.units).catch(e => setError(errorText(e)))}>Tải file mẫu</Button>
          </div>
          {filename && <div className="flex flex-col gap-2 sm:flex-row sm:items-center"><p>{filename}, {rows.length} dòng</p><Button variant="ghost" disabled={busy || command.uncertain} onClick={() => { setRows([]); setFilename(''); invalidate(); }}>Bỏ file đã chọn</Button></div>}
        </div>
        <Checkbox checked={confirmEmpty} disabled={busy || command.uncertain || rows.length > 0} onChange={e => { setConfirmEmpty(e.target.checked); invalidate(); }}>Xác nhận toàn bộ kho trống</Checkbox>
        {error && <Alert type="error" message={error} />}
        {result && <>
          {result.errors.length > 0 ? <Alert type="error" message={`${result.errors.length} lỗi cần sửa. Sửa file và chọn lại để kiểm tra.`} description={<ul>{result.errors.map(e => <li key={e.rowNumber}>{e.rowNumber ? `Dòng ${e.rowNumber}` : 'Toàn bộ file'}: {e.message}</li>)}</ul>} /> : <Alert type="success" message={confirmEmpty ? 'Kho trống đã sẵn sàng để lập phiếu xác minh.' : `${result.rows.length} dòng hợp lệ. Kiểm tra lại trước khi lưu nháp.`} />}
          {result.rows.length > 0 && <Table rowKey="rowNumber" size="small" pagination={{ pageSize: 10 }} dataSource={result.rows} columns={[
            { title: 'Dòng', dataIndex: 'rowNumber' }, { title: 'SKU / Sản phẩm', render: (_, r) => <>{r.sku}<br />{r.product}{r.newProduct && <Tag>Mới</Tag>}</> },
            { title: 'Lô / Tone / Calibre', render: (_, r) => <>{r.batch}{r.newBatch && <Tag>Mới</Tag>}<br />{r.tone || '—'} / {r.calibre || '—'}</> },
            { title: 'Số lượng gốc', align: 'right', render: (_, r) => <span className="tabular-nums">{r.quantityBase} {r.unit}</span> },
          ]} />}
        </>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button disabled={busy || command.uncertain} onClick={() => setOpen(false)}>Đóng</Button>
          {result?.valid ? <Button type="primary" loading={command.isLoading} disabled={busy || !!warehouse?.initialized} onClick={() => void save()}>{command.uncertain ? 'Thử lại cùng yêu cầu lưu' : 'Lưu nháp'}</Button>
            : <Button type="primary" loading={previewState.isLoading} disabled={busy || command.uncertain || !warehouse || warehouse.initialized || (!filename && !confirmEmpty)} onClick={() => void check()}>Kiểm tra dữ liệu</Button>}
        </div>
      </div>
    </Modal>
    <section className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-4"><h2 className="text-xl font-semibold">Phiếu tồn đầu kỳ</h2><ExcelExportButton url="/opening-stocks" title="Ton dau ky" rows={list.data?.items as unknown as Record<string, unknown>[] | undefined} disabled={list.isFetching || !!list.error} /></div>
      <Table rowKey="id" loading={list.isLoading} dataSource={list.data?.items ?? []} locale={{ emptyText: 'Chưa có phiếu tồn đầu kỳ.' }} columns={[
        { title: 'Mã phiếu', render: (_, r) => <Link to={'/settings/opening-stocks/' + encodeURIComponent(r.id)}>{r.documentNo}</Link> },
        { title: 'Kho', render: (_, r) => options.data?.warehouses.find(w => w.id === r.header.warehouseId)?.name || '—' },
        { title: 'Mốc tồn đầu', render: (_, r) => formatDateTimeVi(r.header.openingAt) }, { title: 'Trạng thái', render: (_, r) => statuses[r.workflowStatus] || r.workflowStatus },
      ]} /></section>
  </PageContainer>;
}
function OpeningDetail({ id }: { id: string }) {
  const query = openingApi.useOpeningDocumentQuery(id), command = useOpeningCommand();
  const canPost = useHasPermission('opening_stock:post'), canCreate = useHasPermission('opening_stock:create');
  const [reason, setReason] = useState(''), [error, setError] = useState(''), [action, setAction] = useState<'post' | 'cancel'>();
  const document = query.data, own = document?.createdBy === getCurrentUser()?.id;
  const execute = async () => {
    if (!document || !action) return;
    try { await command.run('/' + encodeURIComponent(id) + '/' + action, { expectedVersion: document.version, reason }); setAction(undefined); setReason(''); }
    catch (error) { setError(errorText(error)); }
  };
  return <PageContainer><div className="flex flex-wrap items-center justify-between gap-3"><Button to="/settings/opening-stocks">Tồn đầu kỳ</Button>{document && <ExcelDocumentExportButton document={document} title={document.documentNo} />}</div><PageHeader title={document?.documentNo || 'Phiếu tồn đầu kỳ'} />
    {query.isLoading && <DetailPageSkeleton compact ariaLabel="Đang tải phiếu tồn đầu kỳ…" />}
    {query.error && <Alert type="error" message={errorText(query.error)} />}
    {document && <><p>{statuses[document.workflowStatus]}, Kho {document.header.warehouseName}, Mốc {formatDateTimeVi(document.header.openingAt)}</p><p>Nguồn: {document.header.sourceDescription}</p>
      {document.workflowStatus === 'POSTED' && document.items.length > 0 && <Alert type="info" showIcon message="Hàng đang ở khu tiếp nhận TONDAU-NHAN. Dùng Điều chuyển vị trí để cất vào khu lưu trữ trước khi bán." action={<Link to="/location-moves">Điều chuyển vị trí</Link>} />}
      {document.workflowStatus === 'DRAFT' && <div className="flex flex-wrap gap-2">
        {canPost && <Button type="primary" onClick={() => { setError(''); setAction('post'); }}>Xác nhận và ghi tồn</Button>}
        {canCreate && own && <Button onClick={() => { setError(''); setAction('cancel'); }}>Hủy nháp</Button>}
      </div>}
      <Table rowKey="_id" dataSource={document.items} locale={{ emptyText: 'Phiếu xác nhận toàn bộ kho trống.' }} columns={[
        { title: 'SKU / Sản phẩm', render: (_, r) => <>{String(r.sku ?? '')}<br />{String(r.productNameSnapshot)}</> },
        { title: 'Lô / Tone / Calibre', render: (_, r) => <>{String(r.manufacturerLot ?? '')}<br />{String(r.tone || '—')} / {String(r.calibre || '—')}</> }, { title: 'Vị trí', dataIndex: 'locationCode' },
        { title: 'Số lượng', align: 'right', render: (_, r) => <span className="tabular-nums">{String(r.enteredQty)} {String(r.enteredUnit)}<br />{String(r.qtyBase)} {String(r.baseUnitSnapshot)}</span> },
        { title: 'Chất lượng / Bao bì', render: (_, r) => <>{String(r.qualityStatus)} / {String(r.packagingState)}</> },
      ]} />
      {document.header.verificationNote && <p>Xác nhận: {document.header.verificationNote}</p>}
    </>}
    <Modal open={!!action} title={action === 'post' ? 'Xác nhận và ghi tồn đầu kỳ' : 'Hủy phiếu nháp'} onCancel={() => { if (!command.uncertain) setAction(undefined); }} confirmLoading={command.isLoading} okText={command.uncertain ? 'Thử lại cùng yêu cầu' : 'Xác nhận'} okButtonProps={{ disabled: !reason.trim() }} onOk={() => void execute()}>
      <div className="space-y-4"><p>{action === 'post' ? `Phiếu ${document?.documentNo}: ghi toàn bộ lượng đã đối chiếu vào kho một lần. Kho trống cũng được đánh dấu đã khởi tạo. Sau ghi không thể sửa phiếu.` : 'Hủy phiếu chưa ghi tồn. Sản phẩm và lô đã tạo vẫn được giữ trong danh mục.'}</p>
        <label className="block space-y-2"><span>Ghi chú xác nhận / lý do *</span><Input value={reason} disabled={command.isLoading || command.uncertain} onChange={e => setReason(e.target.value)} /></label>{error && <Alert type="error" message={error} />}</div>
    </Modal>
  </PageContainer>;
}
