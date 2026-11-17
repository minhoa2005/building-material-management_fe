import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { UploadOutlined, DownloadOutlined } from '@ant-design/icons';
import { Alert, Button, Checkbox, Input, Modal, PageContainer, PageHeader, Select, Spin, Table, Tag, Upload } from '@shared/ui';
import { ExcelDocumentExportButton, ExcelExportButton } from '@shared/components/ExcelExportButton';
import { getCurrentUser, useCurrentRole, useHasPermission } from '@shared/hooks';
import { errorText } from '@features/sales-execution';
import { openingApi, type ImportBody, type Preview } from './api';
import { openingTemplate, parseOpeningFile, type OpeningRow } from './file';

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
  const [warehouseId, setWarehouse] = useState(''), [openingAt, setOpeningAt] = useState('');
  const [cutoverKey, setCutoverKey] = useState(''), [sourceDescription, setSource] = useState('');
  const [rows, setRows] = useState<OpeningRow[]>([]), [filename, setFilename] = useState('');
  const [confirmEmpty, setConfirmEmpty] = useState(false), [result, setResult] = useState<Preview>();
  const [error, setError] = useState(''), [fileBusy, setFileBusy] = useState(false);
  const invalidate = () => { setResult(undefined); setError(''); };
  const body = (): ImportBody => ({ warehouseId, openingAt: new Date(openingAt + (openingAt.length === 16 ? ':00' : '') + '+07:00').toISOString(), cutoverKey, sourceDescription, confirmEmpty, rows });
  const check = async () => { setError(''); try { setResult(await preview(body()).unwrap()); } catch (error) { setError(errorText(error)); } };
  const save = async () => { setError(''); try { const receipt = await command.run('', body()); navigate('/opening-stocks/' + encodeURIComponent(receipt.id)); } catch (error) { setError(errorText(error)); } };
  const busy = fileBusy || previewState.isLoading || command.isLoading;
  const allInitialized = options.isSuccess && options.data.warehouses.length > 0 && options.data.warehouses.every(w => w.initialized);
  const selectedInitialized = options.data?.warehouses.some(w => w.id === warehouseId && w.initialized);
  return <PageContainer>
    <PageHeader title="Tồn đầu kỳ" subtitle="Đưa số lượng thực tế đã đối chiếu vào hệ thống khi bắt đầu sử dụng." />
    <Alert type="info" showIcon message="Chỉ Chủ cửa hàng được nhập và xác nhận tồn đầu kỳ. Lưu nháp chưa tăng tồn; mỗi kho chỉ được ghi tồn đầu một lần, kể cả kho trống." />
    {(options.error || list.error) && <Alert type="error" message={errorText(options.error || list.error)} action={<Button onClick={() => { void options.refetch(); void list.refetch(); }}>Thử lại</Button>} />}
    {allInitialized && <Alert type="info" message="Các kho đã khởi tạo tồn đầu kỳ. Chỉ có thể xem lại; không được nhập tồn đầu lần nữa." />}
    {canCreate && !allInitialized && <section className="space-y-6">
      <h2 className="text-xl font-semibold">Nhập tồn đầu từ Excel</h2>
      <p>Tạo kho và vị trí trong <Link to="/warehouses">Kho &amp; vị trí</Link> trước khi nhập. Mỗi dòng ghi một sản phẩm, lô, vị trí, chất lượng và quy cách. Chỉ nhập hàng thuộc cửa hàng; hàng giữ hộ và đang chuyển cần đối chiếu riêng.</p>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <label className="space-y-2"><span className="block">Kho *</span><Select aria-label="Kho tồn đầu" className="w-full" value={warehouseId || undefined} disabled={busy || command.uncertain} placeholder="Chọn kho chưa khởi tạo" options={options.data?.warehouses.map(w => ({ value: w.id, label: `${w.code} — ${w.name}${w.initialized ? ' (đã khởi tạo)' : ''}`, disabled: w.initialized }))} onChange={v => { setWarehouse(v); invalidate(); }} /></label>
        <label className="space-y-2"><span className="block">Mốc tồn đầu (giờ Việt Nam) *</span><Input aria-label="Mốc tồn đầu" type="datetime-local" value={openingAt} disabled={busy || command.uncertain} onChange={e => { setOpeningAt(e.target.value); invalidate(); }} /></label>
        <label className="space-y-2"><span className="block">Mã đợt khởi tạo *</span><Input value={cutoverKey} maxLength={160} disabled={busy || command.uncertain} onChange={e => { setCutoverKey(e.target.value); invalidate(); }} /></label>
        <label className="space-y-2"><span className="block">Nguồn số liệu đã đối chiếu *</span><Input value={sourceDescription} maxLength={2000} disabled={busy || command.uncertain} onChange={e => { setSource(e.target.value); invalidate(); }} placeholder="Biên bản bàn giao hoặc báo cáo đã xác minh" /></label>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button variant="outline" className="w-full sm:w-auto" leftIcon={<DownloadOutlined aria-hidden="true" />} disabled={!options.data || busy} onClick={() => void openingTemplate(options.data!.categories, options.data!.units).catch(e => setError(errorText(e)))}>Tải file mẫu</Button>
        <Upload className="w-full sm:w-auto" accept=".xlsx" showUploadList={false} disabled={busy || command.uncertain || confirmEmpty} beforeUpload={file => {
          setFileBusy(true); invalidate(); setRows([]); setFilename('');
          void parseOpeningFile(file).then(data => { setRows(data); setFilename(file.name); }).catch(e => setError(e.message)).finally(() => setFileBusy(false));
          return false;
        }}><Button variant="outline" className="w-full sm:w-auto" leftIcon={<UploadOutlined aria-hidden="true" />} loading={fileBusy} disabled={busy || command.uncertain || confirmEmpty}>Chọn file Excel</Button></Upload>
        <Button type="primary" className="w-full sm:w-auto" loading={previewState.isLoading} disabled={busy || command.uncertain || selectedInitialized || !warehouseId || !openingAt || !cutoverKey.trim() || !sourceDescription.trim() || (!filename && !confirmEmpty)} onClick={() => void check()}>Kiểm tra dữ liệu</Button>
      </div>
      {filename && <div className="flex flex-col gap-2 sm:flex-row sm:items-center"><p>{filename} · {rows.length} dòng</p><Button variant="ghost" disabled={busy || command.uncertain} onClick={() => { setRows([]); setFilename(''); invalidate(); }}>Bỏ file đã chọn</Button></div>}
      <Checkbox checked={confirmEmpty} disabled={busy || command.uncertain || rows.length > 0} onChange={e => { setConfirmEmpty(e.target.checked); invalidate(); }}>Xác nhận toàn bộ kho trống tại mốc khởi tạo</Checkbox>
      {error && <Alert type="error" message={error} />}
      {result && <>
        <h3 className="text-lg font-semibold">Kết quả kiểm tra</h3>
        {result.errors.length > 0 ? <Alert type="error" message={`${result.errors.length} lỗi cần sửa. Sửa file và chọn lại để kiểm tra.`} description={<ul>{result.errors.map(e => <li key={e.rowNumber}>{e.rowNumber ? `Dòng ${e.rowNumber}` : 'Toàn bộ file'}: {e.message}</li>)}</ul>} /> : <Alert type="success" message={confirmEmpty ? 'Kho trống đã sẵn sàng để lập phiếu xác minh.' : `${result.rows.length} dòng hợp lệ. Kiểm tra quy cách và vị trí trước khi lưu nháp.`} />}
        <Table rowKey="rowNumber" dataSource={result.rows} columns={[
          { title: 'Dòng', dataIndex: 'rowNumber' }, { title: 'SKU / Sản phẩm', render: (_, r) => <>{r.sku}<br />{r.product}{r.newProduct && <Tag>Mới</Tag>}</> },
          { title: 'Lô', render: (_, r) => <>{r.batch}{r.newBatch && <Tag>Mới</Tag>}</> }, { title: 'Vị trí', dataIndex: 'location' },
          { title: 'Số lượng gốc', align: 'right', render: (_, r) => <span className="tabular-nums">{r.quantityBase} {r.unit}</span> },
        ]} />
        <Button type="primary" className="w-full sm:w-auto" loading={command.isLoading} disabled={!result.valid || busy || selectedInitialized} onClick={() => void save()}>{command.uncertain ? 'Thử lại cùng yêu cầu lưu' : 'Lưu nháp'}</Button>
      </>}
    </section>}
    <section className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-4"><h2 className="text-xl font-semibold">Phiếu tồn đầu kỳ</h2><ExcelExportButton url="/opening-stocks" title="Ton dau ky" rows={list.data?.items as unknown as Record<string, unknown>[] | undefined} disabled={list.isFetching || !!list.error} /></div>
      <Table rowKey="id" loading={list.isLoading} dataSource={list.data?.items ?? []} locale={{ emptyText: 'Chưa có phiếu tồn đầu kỳ.' }} columns={[
        { title: 'Mã phiếu', render: (_, r) => <Link to={'/opening-stocks/' + encodeURIComponent(r.id)}>{r.documentNo}</Link> },
        { title: 'Kho', render: (_, r) => options.data?.warehouses.find(w => w.id === r.header.warehouseId)?.name || '—' },
        { title: 'Mốc tồn đầu', render: (_, r) => new Date(r.header.openingAt).toLocaleString('vi-VN') }, { title: 'Trạng thái', render: (_, r) => statuses[r.workflowStatus] || r.workflowStatus },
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
  return <PageContainer><div className="flex flex-wrap items-center justify-between gap-3"><Button to="/opening-stocks">Tồn đầu kỳ</Button>{document && <ExcelDocumentExportButton document={document} title={document.documentNo} />}</div><PageHeader title={document?.documentNo || 'Phiếu tồn đầu kỳ'} />
    {query.isLoading && <Spin />}
    {query.error && <Alert type="error" message={errorText(query.error)} />}
    {document && <><p>{statuses[document.workflowStatus]} · Kho {document.header.warehouseName} · Mốc {new Date(document.header.openingAt).toLocaleString('vi-VN')}</p><p>Nguồn: {document.header.sourceDescription}</p>
      {document.workflowStatus === 'DRAFT' && <div className="flex flex-wrap gap-2">
        {canPost && <Button type="primary" onClick={() => { setError(''); setAction('post'); }}>Xác nhận và ghi tồn</Button>}
        {canCreate && own && <Button onClick={() => { setError(''); setAction('cancel'); }}>Hủy nháp</Button>}
      </div>}
      <Table rowKey="_id" dataSource={document.items} locale={{ emptyText: 'Phiếu xác nhận toàn bộ kho trống.' }} columns={[
        { title: 'SKU / Sản phẩm', render: (_, r) => <>{String(r.sku ?? '')}<br />{String(r.productNameSnapshot)}</> },
        { title: 'Lô', dataIndex: 'manufacturerLot' }, { title: 'Vị trí', dataIndex: 'locationCode' },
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
