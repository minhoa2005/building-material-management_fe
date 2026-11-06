import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Card, Descriptions, Form, Input, Modal, Select, Space, Spin, Table, Tag, Typography, message } from 'antd';
import { useCurrentRole } from '@shared/hooks';
import { type Entity, type Line, type WorkflowDocument, type WorkflowOptions, useWorkflowListQuery, useWorkflowDetailQuery, useWorkflowOptionsQuery, useWorkflowCommandMutation, useWorkflowTraceQuery, useLazyWorkflowEvidenceQuery, useLazyWorkflowTraceEvidenceQuery } from './api';

type Resource = 'defects' | 'customer-returns' | 'supplier-returns' | 'failed-deliveries';
const paths: Record<Resource, string> = { defects: '/defective-goods', 'customer-returns': '/returns', 'supplier-returns': '/supplier-returns', 'failed-deliveries': '/failed-deliveries' };
const titles: Record<Resource, string> = { defects: 'Hàng lỗi', 'customer-returns': 'Hàng khách trả', 'supplier-returns': 'Trả nhà cung cấp', 'failed-deliveries': 'Giao thất bại — hàng quay về' };
const labels: Record<string, string> = { OPEN: 'Đang mở', INSPECTED: 'Đã kiểm tra', ACCEPTED: 'Đã chấp nhận', REJECTED: 'Đã từ chối', PARTIAL: 'Còn xử lý một phần', RECEIVED: 'Đã nhận', CLOSED: 'Đã đóng', AGREEMENT_PENDING: 'Chờ thỏa thuận NCC', READY: 'Sẵn sàng xuất', DISPATCHED: 'Đã xuất trả', ACKNOWLEDGED: 'Đã ghi biên nhận', COMPLETED: 'Hoàn tất', APPROVED: 'Đã duyệt', SUBMITTED: 'Chờ duyệt', POSTED: 'Đã ghi sổ', REFUSED: 'NCC từ chối', GOOD: 'Tốt', DAMAGED: 'Hỏng', BLOCKED: 'Bị chặn' };
const status = (value: string) => labels[value] || value;
function historyNote(value: string) { try { const details = JSON.parse(value) as { note?: string; reason?: string; reconciliationNote?: string }; return details.note || details.reason || details.reconciliationNote || ''; } catch { return value; } }
const options = (rows: Entity[]) => rows.map((x) => ({ value: x._id, label: x.documentNo || [x.code, x.name || x.productNameSnapshot, x.qtyBase && `${x.qtyBase} đơn vị gốc`].filter(Boolean).join(' · ') || x._id }));
const errorText = (error: unknown): string => {
  const e = error as { data?: { message?: string }; message?: string; status?: string | number };
  return e?.data?.message || e?.message || 'Không tải được dữ liệu. Kiểm tra kết nối và thử lại.';
};
const select = (rows: Entity[]) => <Select showSearch optionFilterProp="label" options={options(rows)} />;
async function fileFingerprint(file: File): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}
const required = [{ required: true, message: 'Vui lòng nhập thông tin này' }];
type Values = Record<string, unknown> & { lines?: Record<string, string>[] };

function EvidenceUpload({ documentId, onUploaded }: { documentId: string; onUploaded?: (id?: string) => void }) {
  const [mutate, state] = useWorkflowCommandMutation();
  return <label className="inline-block border rounded px-3 py-2 cursor-pointer">
    {state.isLoading ? 'Đang tải ảnh…' : 'Thêm ảnh chứng cứ'}
    <input aria-label="Tải ảnh chứng cứ" className="block mt-2" type="file" accept="image/png,image/jpeg,application/pdf" disabled={state.isLoading} onChange={async (e) => {
      const file = e.target.files?.[0]; if (!file) return;
      const body = new FormData(); body.append('file', file);
      try { const result = await mutate({ path: `return-workflows/${documentId}/evidence`, body }).unwrap(); message.success('Đã lưu chứng cứ'); onUploaded?.(result.data?._id); } catch (error) { message.error(errorText(error)); }
      e.target.value = '';
    }} />
  </label>;
}

export function WorkflowListPage({ resource }: { resource: Resource }) {
  const role = useCurrentRole();
  const navigate = useNavigate(); const optionQuery = useWorkflowOptionsQuery();
  const [search, setSearch] = useState(''); const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const query = useWorkflowListQuery({ resource, page, filters, ...(search && { search }) });
  const createPermission = resource === 'customer-returns' ? 'customer_return:create' : resource === 'defects' ? 'defect:create' : resource === 'supplier-returns' ? 'supplier_return:create' : 'customer_return:inspect';
  const create = optionQuery.data?.permissions.includes(createPermission);
  return <main className="p-6 space-y-5">
    <div className="flex flex-wrap gap-4 justify-between"><Typography.Title level={2}>{titles[resource]}</Typography.Title><Space wrap>
      <Button onClick={() => query.refetch()}>Tải lại</Button>{create && <Link to={`${paths[resource]}/create`}><Button type="primary">Tạo hồ sơ</Button></Link>}
      {resource === 'customer-returns' && role !== 'sales' && <Link to="/failed-deliveries">Giao thất bại</Link>}
      {role === 'accountant' && <Link to="/external-references">Tham chiếu chứng từ ngoài</Link>}
    </Space></div>
    <Input.Search aria-label="Tìm hồ sơ" placeholder="Tìm theo mã hồ sơ hoặc ghi chú" allowClear onSearch={(s) => { setSearch(s); setPage(1); }} />
    <Form layout="inline" className="gap-y-3" onValuesChange={(_, values: Record<string, string | undefined>) => { setFilters(Object.fromEntries(Object.entries(values).filter((entry): entry is [string, string] => !!entry[1]))); setPage(1); }}>
      <Form.Item name="status" label="Trạng thái"><Select allowClear className="min-w-44" options={(resource === 'defects' ? ['OPEN', 'PARTIAL', 'CLOSED'] : resource === 'supplier-returns' ? ['AGREEMENT_PENDING', 'READY', 'PARTIAL', 'DISPATCHED', 'ACKNOWLEDGED', 'COMPLETED', 'REFUSED'] : ['OPEN', 'INSPECTED', 'ACCEPTED', 'REJECTED', 'PARTIAL', 'RECEIVED']).map((x) => ({ value: x, label: status(x) }))} /></Form.Item>
      {resource === 'supplier-returns' && <Form.Item name="supplierId" label="NCC">{select(optionQuery.data?.parties.filter((x) => x.kind === 'SUPPLIER') || [])}</Form.Item>}
      {resource === 'defects' && <>
        <Form.Item name="lotId" label="Lô"><Select allowClear className="min-w-44" options={optionQuery.data?.lots.map((x) => ({ value: x._id, label: x.manufacturerLot || x._id }))} /></Form.Item>
        <Form.Item name="sourceKind" label="Nguồn"><Select allowClear className="min-w-40" options={['RECEIPT', 'ISSUE', 'STOCKTAKE', 'TRANSFER', 'CUSTOMER_RETURN', 'MANUAL'].map((x, i) => ({ value: x, label: ['Nhập', 'Xuất', 'Kiểm kê', 'Điều chuyển', 'Khách trả', 'Tại kho'][i] }))} /></Form.Item>
        <Form.Item name="locationId" label="Vị trí">{select(optionQuery.data?.locations || [])}</Form.Item>
        <Form.Item name="ownerPartyId" label="Chủ sở hữu">{select(optionQuery.data?.parties || [])}</Form.Item>
        <Form.Item name="hasEvidence" label="Chứng cứ"><Select allowClear className="min-w-28" options={[{ value: 'yes', label: 'Có' }, { value: 'no', label: 'Chưa có' }]} /></Form.Item>
        <Form.Item name="unresolvedOnly" label="Lượng tồn đọng"><Select allowClear className="min-w-32" options={[{ value: 'yes', label: 'Chưa xử lý hết' }, { value: 'no', label: 'Đã xử lý hết' }]} /></Form.Item>
        <Form.Item name="disposition" label="Hướng xử lý"><Select allowClear className="min-w-36" options={['RELEASE', 'REGRADE', 'SCRAP', 'RETURN_SUPPLIER'].map((x, i) => ({ value: x, label: ['Giải phóng', 'Đổi phẩm cấp', 'Hủy', 'Trả NCC'][i] }))} /></Form.Item>
      </>}
    </Form>
    {['customer-returns', 'failed-deliveries'].includes(resource) && role !== 'sales' && <Select aria-label="Loại hàng quay về" value={resource} onChange={(value: Resource) => navigate(paths[value])} options={[{ value: 'customer-returns', label: 'Khách đã nhận rồi trả (CR)' }, { value: 'failed-deliveries', label: 'Giao thất bại trước khách nhận (FD)' }]} />}
    {query.error && <Alert type="error" showIcon message={errorText(query.error)} action={<Button onClick={() => query.refetch()}>Thử lại</Button>} />}
    <Table rowKey="_id" loading={query.isFetching} dataSource={query.data?.items || []} pagination={{ current: page, total: query.data?.total || 0, pageSize: 25, onChange: setPage, showSizeChanger: false }} columns={[
      { title: 'Mã hồ sơ', dataIndex: 'documentNo', render: (text: string, row: WorkflowDocument) => <Link to={`${paths[resource]}/${row._id}`}>{text}</Link> },
      { title: 'Trạng thái', dataIndex: 'workflowStatus', render: (s: string) => <Tag>{status(s)}</Tag> },
      { title: 'Ngày tạo', dataIndex: 'createdAt', render: (s: string) => s ? new Date(s).toLocaleString('vi-VN') : '—' },
      { title: 'Ghi chú', dataIndex: 'note' }, { title: 'Lượng chưa xử lý', dataIndex: 'unresolvedQty' },
    ]} />
  </main>;
}

function SourceLines({ rows, supplier = false, holds = [] }: { rows: Line[]; supplier?: boolean; holds?: Entity[] }) {
  return <Form.List name="lines" rules={[{ validator: async (_, values) => { if (!values?.length) throw new Error('Thêm ít nhất một dòng hàng'); } }]}>{(fields, { add, remove }, { errors }) => <div className="space-y-3">
    {fields.map(({ key, name }) => <Card key={key} size="small"><div className="grid md:grid-cols-2 gap-x-4">
      <Form.Item name={[name, supplier ? 'originLineId' : 'salesIssueLineId']} label="Dòng nguồn" rules={required}>{select(rows)}</Form.Item>
      <Form.Item name={[name, 'qtyBase']} label="Số lượng theo đơn vị gốc" rules={required}><Input inputMode="decimal" placeholder="Ví dụ: 2 viên" /></Form.Item>
      {supplier && holds.length > 0 && <Form.Item name={[name, 'defectHoldId']} label="Phần hàng đang chặn (chọn khi trả hàng nghi lỗi)"><Select allowClear options={options(holds)} /></Form.Item>}
      {!supplier && <Form.Item name={[name, 'reason']} label="Lý do trả"><Input /></Form.Item>}
    </div><Button danger onClick={() => remove(name)}>Xóa dòng</Button></Card>)}
    <Form.ErrorList errors={errors} /><Button onClick={() => add({ qtyBase: '1' })}>Thêm dòng hàng</Button>
  </div>}</Form.List>;
}

export function WorkflowCreatePage({ resource }: { resource: Resource }) {
  const navigate = useNavigate(); const [form] = Form.useForm<Values>(); const [file, setFile] = useState<File>();
  const query = useWorkflowOptionsQuery(); const [mutate, state] = useWorkflowCommandMutation();
  const pending = useRef({ fingerprint: '', key: '' });
  const o = query.data;
  const warehouseId = Form.useWatch('warehouseId', form) as string | undefined;
  const balanceId = Form.useWatch('balanceId', form) as string | undefined;
  const sourceKind = Form.useWatch('sourceKind', form) as string | undefined;
  if (query.isLoading) return <Spin />;
  if (!o) return <Alert type="error" message={errorText(query.error)} />;
  const accounts = o.accounts.filter((x) => o.locations.some((l) => l._id === x.locationId && l.warehouseId === warehouseId));
  const balances = o.balances.filter((x) => accounts.some((a) => a._id === x.accountId));
  const chosenBalance = balances.find((x) => x._id === balanceId);
  const sourceLines = o.sourceLines.filter((line) => resource === 'supplier-returns' ? line.lotId === chosenBalance?.lotId && ['GR_PURCHASE', 'CUSTODY_RECEIPT'].includes(o.sourceDocuments.find((d) => d._id === line.documentId)?.documentKind || '') : line.details?.outboundDeliveryLineId || (resource === 'customer-returns' && line.details?.historicalExternalLineId)).map((line) => ({ ...line, productNameSnapshot: `${o.sourceDocuments.find((d) => d._id === line.documentId)?.documentNo || 'Nguồn lịch sử'} · ${line.productNameSnapshot}` }));
  const submit = async (values: Values) => {
    try {
      const fingerprint = JSON.stringify(values) + (file ? await fileFingerprint(file) : '');
      if (pending.current.fingerprint !== fingerprint) pending.current = { fingerprint, key: crypto.randomUUID() };
      let body: unknown;
      if (resource === 'defects') {
        if (!file) throw new Error('Chọn ảnh kiểm tra trước khi gửi');
        const payload = { idempotencyKey: pending.current.key, warehouseId: values.warehouseId, balanceId: values.balanceId, quantity: values.quantity, sourceKind: values.sourceKind, reason: values.note, ...(!['MANUAL', 'STOCKTAKE'].includes(sourceKind || '') && { sourceLineId: values.sourceLineId }), ...(sourceKind === 'STOCKTAKE' ? { stocktakeId: values.stocktakeId } : { disposition: { outcome: values.outcome, quantity: values.quantity, reason: values.note, ...(values.outcome !== 'SCRAP' && { targetQuality: values.targetQuality }) } }) };
        const data = new FormData(); data.append('payload', JSON.stringify(payload)); data.append('file', file); body = data;
      } else {
        const lines = (values.lines || []).map((line) => resource === 'supplier-returns' ? { originLineId: line.originLineId, balanceId: values.balanceId, qtyBase: line.qtyBase, ...(line.defectHoldId && { defectHoldId: line.defectHoldId }) } : { ...(o.sourceLines.find((x) => x._id === line.salesIssueLineId)?.details?.historicalExternalLineId ? { historicalExternalLineId: line.salesIssueLineId } : { salesIssueLineId: line.salesIssueLineId }), qtyBase: line.qtyBase, ...(resource === 'customer-returns' ? { reason: line.reason || values.note } : {}) });
        const payload = { warehouseId: values.warehouseId, idempotencyKey: pending.current.key, lines, ...(resource === 'customer-returns' ? { customerId: values.customerId } : { note: values.note }), ...(resource === 'supplier-returns' && { supplierId: values.supplierId }) };
        if (resource === 'failed-deliveries') { if (!file) throw new Error('Cần ảnh chứng minh giao thất bại'); const data = new FormData(); data.append('payload', JSON.stringify(payload)); data.append('file', file); body = data; } else body = payload;
      }
      const result = await mutate({ path: resource, body }).unwrap();
      const id = result.data?.id || result.data?.documentId || result.data?._id;
      message.success('Đã lưu hồ sơ'); navigate(id ? `${paths[resource]}/${id}` : paths[resource]);
    } catch (error) { message.error(errorText(error)); }
  };
  return <main className="p-6 space-y-4 max-w-5xl"><Link to={paths[resource]}>← Danh sách</Link><Typography.Title level={2}>Tạo hồ sơ — {titles[resource]}</Typography.Title>
    <Alert type="info" message="Nhập số lượng theo đơn vị gốc của sản phẩm. Tạo đề nghị chưa ghi tăng/giảm tồn kho." />
    <Form form={form} layout="vertical" onFinish={submit} initialValues={{ sourceKind: 'MANUAL', outcome: 'SCRAP', targetQuality: 'GOOD', quantity: '1', lines: [{ qtyBase: '1' }] }}>
      <Form.Item name="warehouseId" label="Kho" rules={required}>{select(o.warehouses)}</Form.Item>
      {resource === 'customer-returns' && <Form.Item name="customerId" label="Khách hàng của đơn nguồn" rules={required}>{select(o.parties.filter((x) => x.kind === 'CUSTOMER'))}</Form.Item>}
      {resource === 'supplier-returns' && <Form.Item name="supplierId" label="Nhà cung cấp của phiếu nhập nguồn" rules={required}>{select(o.parties.filter((x) => x.kind === 'SUPPLIER'))}</Form.Item>}
      {['defects', 'supplier-returns'].includes(resource) && <Form.Item name="balanceId" label="Lô hàng / tồn nguồn" rules={required}><Select showSearch optionFilterProp="label" options={balances.map((x) => ({ value: x._id, label: `${o.lots.find((l) => l._id === x.lotId)?.code || x.lotId} · ${x.qualityCode} · ${x.qtyBase} · ${o.locations.find((l) => l._id === o.accounts.find((a) => a._id === x.accountId)?.locationId)?.code}` }))} /></Form.Item>}
      {resource === 'defects' ? <>
        <Form.Item name="quantity" label="Số lượng nghi lỗi" rules={required}><Input inputMode="decimal" /></Form.Item>
        <Form.Item name="sourceKind" label="Nguồn phát hiện" rules={required}><Select options={['MANUAL', 'STOCKTAKE', 'RECEIPT', 'ISSUE', 'TRANSFER', 'CUSTOMER_RETURN'].map((x, i) => ({ value: x, label: ['Kiểm tra tại kho', 'Kiểm kê đang khóa', 'Phiếu nhập', 'Phiếu xuất', 'Nhận điều chuyển', 'Nhận khách trả'][i] }))} /></Form.Item>
        {!['MANUAL', 'STOCKTAKE'].includes(sourceKind || '') && <Form.Item name="sourceLineId" label="Dòng chứng từ nguồn cùng lô" rules={required}>{select(o.sourceLines.filter((x) => x.lotId === chosenBalance?.lotId))}</Form.Item>}
        {sourceKind === 'STOCKTAKE' ? <Form.Item name="stocktakeId" label="Phiên kiểm kê đang khóa" rules={required}>{select(o.sourceDocuments.filter((x) => x.documentKind === 'STOCKTAKE' && !['CLOSED', 'POSTED'].includes(x.workflowStatus)))}</Form.Item> : <>
          <Form.Item name="outcome" label="Đề xuất xử lý" rules={required}><Select options={[{ value: 'SCRAP', label: 'Hủy' }, { value: 'REGRADE', label: 'Đổi phẩm cấp' }, { value: 'RELEASE', label: 'Giải phóng về phẩm cấp tốt' }]} /></Form.Item>
          <Form.Item name="targetQuality" label="Phẩm cấp đích (khi đổi/giải phóng)"><Select options={['GOOD', 'DAMAGED', 'BLOCKED'].map((x) => ({ value: x, label: status(x) }))} /></Form.Item>
        </>}
      </> : <SourceLines rows={sourceLines} supplier={resource === 'supplier-returns'} holds={o.holds?.filter(h => h.balanceId === balanceId)} />}
      <Form.Item name="note" label="Lý do / ghi chú" rules={required}><Input.TextArea rows={3} /></Form.Item>
      {['defects', 'failed-deliveries'].includes(resource) && <Form.Item label="Ảnh chứng cứ" required><input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0])} /></Form.Item>}
      <Button type="primary" htmlType="submit" loading={state.isLoading}>Gửi hồ sơ</Button>
    </Form>
  </main>;
}

type Action = 'proposals' | 'decision' | 'exception-decision' | 'execute' | 'inspect' | 'reassess' | 'handback' | 'receipt' | 'agreement' | 'dispatch' | 'acknowledgement' | 'close';
function CommandForm({ resource, doc, action, o, onDone }: { resource: Resource; doc: WorkflowDocument; action: Action; o: WorkflowOptions; onDone: () => void }) {
  const [form] = Form.useForm<Values>(); const [mutate, state] = useWorkflowCommandMutation(); const pending = useRef({ fingerprint: '', key: '' });
  const lines = (action === 'execute' || action === 'decision' && resource === 'defects') ? doc.dispositions?.[0]?.lines || [] : action === 'acknowledgement' ? (doc.linkedDocuments || []).filter((x) => x.relationCode === 'SUPPLIER_RETURN_DISPATCH').flatMap((x) => x.lines || []) : doc.lines || [];
  const lineAction = ['inspect', 'reassess', 'handback', 'receipt', 'agreement', 'dispatch', 'acknowledgement', 'execute', 'decision', 'exception-decision', 'proposals'].includes(action);
  const evidenceNeeded = !['decision', 'exception-decision', 'close'].includes(action);
  const submit = async (values: Values) => {
    try {
      const fingerprint = JSON.stringify(values);
      if (pending.current.fingerprint !== fingerprint) pending.current = { fingerprint, key: crypto.randomUUID() };
      const prepared = { ...values, lines: values.lines?.map(({ packagingState, measuredVolumeMm3, ...line }) => ({ ...line, lineId: line.lineId, qtyBase: line.qtyBase, ...((packagingState === 'OPEN' || packagingState === 'LOOSE') && { portions: [{ packagingState, quantityBase: line.qtyBase, measuredVolumeMm3 }] }) })) };
      let body: Record<string, unknown> = { ...prepared, expectedVersion: doc.version, idempotencyKey: pending.current.key };
      if (action === 'decision' || action === 'exception-decision') {
        body = { expectedVersion: doc.version, idempotencyKey: pending.current.key, reason: values.note, decision: values.decision || 'APPROVE', lines: values.lines?.map(({ lineId, qtyBase }) => ({ lineId, qtyBase })) };
      }
      if (action === 'execute') body = { expectedVersion: doc.version, idempotencyKey: pending.current.key, evidenceIds: values.evidenceIds, note: values.note, lines: values.lines?.map(({ lineId, qtyBase, locationId }) => ({ lineId, qtyBase, ...(locationId && { locationId }) })) };
      if (['inspect', 'reassess'].includes(action) && resource === 'customer-returns') body.lines = prepared.lines?.map(({ lineId, qtyBase, ...facts }) => ({ returnLineId: lineId, qtyReceived: qtyBase, ...facts }));
      await mutate({ path: `${resource}/${doc._id}/${action}`, body }).unwrap(); message.success('Đã ghi nhận thao tác'); onDone();
    } catch (error) { message.error(errorText(error)); }
  };
  const locationOptions = o.locations.filter((x) => x.warehouseId === doc.header?.warehouseId);
  return <Form form={form} layout="vertical" onFinish={submit} initialValues={{ decision: 'APPROVE', lines: lines.map((x) => ({ lineId: x._id, qtyBase: x.qtyBase, ...(['inspect', 'reassess'].includes(action) && resource === 'customer-returns' ? { packagingCondition: 'UNKNOWN', installationStatus: 'UNKNOWN', damageCause: 'UNKNOWN', deadlineStatus: 'UNKNOWN' } : action === 'inspect' ? { qualityCode: 'GOOD', packagingCondition: 'UNKNOWN' } : action === 'receipt' ? { qualityCode: 'GOOD' } : action === 'acknowledgement' ? { outcome: 'ACCEPTED' } : {}) })) }}>
    {action === 'decision' && <Form.Item name="decision" label="Quyết định" rules={required}><Select options={[{ value: 'APPROVE', label: 'Chấp nhận' }, { value: 'REJECT', label: 'Từ chối' }]} /></Form.Item>}
    {evidenceNeeded && <Form.Item name="evidenceIds" label="Ảnh chứng cứ của hồ sơ" rules={required}><Select mode="multiple" options={doc.evidence?.map((x, i) => ({ value: x._id || x.id, label: `Ảnh ${i + 1} · ${x.uploadedAt || ''}` }))} /></Form.Item>}
    {['dispatch', 'handback'].includes(action) && <Form.Item name="recipientName" label="Người thực nhận bàn giao" rules={required}><Input /></Form.Item>}
    {action === 'acknowledgement' && <Form.Item name="supersedesAcknowledgementId" label="Đính chính biên nhận trước (giữ nguyên lịch sử và số lượng nguồn)"><Select allowClear options={doc.linkedDocuments?.flatMap(d => d.document?.acknowledgements || []).filter(a => a.workflowStatus !== 'SUPERSEDED').map(a => ({ value: a._id, label: a.documentNo }))} /></Form.Item>}
    {action === 'agreement' && <Form.Item name="reference" label="Số / nội dung thỏa thuận NCC" rules={required}><Input /></Form.Item>}
    {action === 'inspect' && resource === 'customer-returns' && <Form.Item name="custodyLocationId" label="Vị trí giữ hộ hàng khách" rules={required}>{select(locationOptions.filter((x) => x.kind === 'CUSTODY'))}</Form.Item>}
    {lineAction && <Form.List name="lines">{(fields, { remove }) => <div className="space-y-3">{fields.map(({ key, name }) => <Card key={key} size="small" title={lines[name]?.productNameSnapshot || `Dòng ${name + 1}`}>
      <Form.Item name={[name, 'lineId']} hidden><Input /></Form.Item>
      <Form.Item name={[name, 'qtyBase']} label={['decision', 'exception-decision'].includes(action) ? 'Số lượng chấp nhận (0 để từ chối dòng)' : 'Số lượng thực tế (đơn vị gốc)'} rules={required}><Input inputMode="decimal" /></Form.Item>
      {(action === 'receipt' && resource === 'failed-deliveries' || action === 'inspect' && resource === 'customer-returns') && <>
        <Form.Item name={[name, 'packagingState']} label="Quy cách thực nhận" initialValue="SEALED"><Select options={[{ value: 'SEALED', label: 'Thùng nguyên (đúng số viên mỗi thùng)' }, { value: 'OPEN', label: 'Thùng đã mở, đo thể tích thực' }, { value: 'LOOSE', label: 'Hàng lẻ, đo thể tích thực' }]} /></Form.Item>
        <Form.Item name={[name, 'measuredVolumeMm3']} label="Thể tích chiếm chỗ thực đo (mm³), bắt buộc cho hàng mở/lẻ"><Input inputMode="decimal" /></Form.Item>
      </>}
      {action === 'execute' && <Form.Item name={[name, 'locationId']} label="Vị trí thực tế sau đổi phẩm cấp (nếu có)">{select(locationOptions.filter(x => ['RECEIVING', 'STORAGE', 'QUARANTINE'].includes(x.kind || '')))}</Form.Item>}
      {action === 'proposals' && <><Form.Item name={[name, 'outcome']} label="Hướng xử lý" rules={required}><Select options={[{ value: 'SCRAP', label: 'Hủy' }, { value: 'REGRADE', label: 'Đổi phẩm cấp' }, { value: 'RELEASE', label: 'Giải phóng' }]} /></Form.Item><Form.Item name={[name, 'targetQuality']} label="Phẩm cấp đích khi đổi/giải phóng"><Select options={['GOOD', 'DAMAGED', 'BLOCKED'].map(value => ({ value, label: status(value) }))} /></Form.Item></>}
      {['receipt'].includes(action) && <Form.Item name={[name, 'locationId']} label="Vị trí nhận" rules={required}>{select(locationOptions.filter((x) => ['RECEIVING', 'QUARANTINE'].includes(x.kind || '')))}</Form.Item>}
      {(action === 'receipt' || (action === 'inspect' && resource === 'failed-deliveries')) && <Form.Item name={[name, 'qualityCode']} label="Phẩm cấp thực tế" rules={required}><Select options={['GOOD', 'DAMAGED', 'BLOCKED'].map((x) => ({ value: x, label: status(x) }))} /></Form.Item>}
      {['inspect', 'reassess'].includes(action) && <Form.Item name={[name, 'packagingCondition']} label="Bao bì" rules={required}><Select options={['SEALED', 'OPENED', 'TORN', 'UNKNOWN'].map((x, i) => ({ value: x, label: ['Nguyên niêm phong', 'Đã mở', 'Rách', 'Chưa rõ'][i] }))} /></Form.Item>}
      {['inspect', 'reassess'].includes(action) && resource === 'customer-returns' && <>
        <Form.Item name={[name, 'installationStatus']} label="Đã sử dụng / thi công?" rules={required}><Select options={['UNUSED', 'INSTALLED', 'UNKNOWN'].map((x, i) => ({ value: x, label: ['Chưa sử dụng', 'Đã thi công', 'Chưa rõ'][i] }))} /></Form.Item>
        <Form.Item name={[name, 'damageCause']} label="Nguyên nhân hỏng" rules={required}><Select options={['NONE', 'CUSTOMER', 'SUPPLIER', 'OTHER', 'UNKNOWN'].map((x, i) => ({ value: x, label: ['Không hỏng', 'Do khách', 'Do NCC', 'Khác', 'Chưa rõ'][i] }))} /></Form.Item>
        <Form.Item name={[name, 'deadlineStatus']} label="Điều kiện thời hạn" rules={required}><Select options={['WITHIN', 'EXCEEDED', 'NOT_APPLICABLE', 'UNKNOWN'].map((x, i) => ({ value: x, label: ['Còn hạn đã xác minh', 'Quá hạn đã xác minh', 'Không áp dụng theo thỏa thuận', 'Chưa rõ'][i] }))} /></Form.Item>
        <Form.Item name={[name, 'deadlineReference']} label="Căn cứ điều khoản / thời hạn"><Input /></Form.Item>
        <Form.Item name={[name, 'assessmentReason']} label="Kết luận kiểm tra dòng" rules={required}><Input.TextArea /></Form.Item>
      </>}
      {action === 'acknowledgement' && <Form.Item name={[name, 'outcome']} label="Kết quả NCC thực nhận" rules={required}><Select options={['ACCEPTED', 'REJECTED', 'DAMAGED'].map((x, i) => ({ value: x, label: ['Chấp nhận', 'Từ chối / tranh chấp', 'Hỏng'][i] }))} /></Form.Item>}
      {(!['inspect', 'reassess', 'agreement'].includes(action) || (action === 'inspect' && resource === 'failed-deliveries')) && <Button onClick={() => remove(name)}>Bỏ dòng khỏi lần xử lý này</Button>}
    </Card>)}</div>}</Form.List>}
    <Form.Item name="note" label="Lý do / ghi chú" rules={required}><Input.TextArea rows={3} /></Form.Item>
    <Button htmlType="submit" type="primary" loading={state.isLoading}>Xác nhận</Button>
  </Form>;
}

export function WorkflowDetailPage({ resource }: { resource: Resource }) {
  const { id = '' } = useParams(); const role = useCurrentRole(); const [action, setAction] = useState<Action>();
  const query = useWorkflowDetailQuery({ resource, id }); const optionsQuery = useWorkflowOptionsQuery(); const [getEvidence] = useLazyWorkflowEvidenceQuery();
  const doc = query.data;
  if (query.isLoading) return <Spin />;
  if (!doc) return <Alert type="error" message={errorText(query.error)} action={<Link to={paths[resource]}>Về danh sách</Link>} />;
  const can = (permission: string) => optionsQuery.data?.permissions.includes(permission) ?? false;
  const actions: [Action, string][] = [];
  const s = doc.workflowStatus;
  if (resource === 'defects') {
    const proposal = doc.dispositions?.[0]?.document;
    if (can('defect:create') && ['OPEN', 'PARTIAL'].includes(s)) actions.push(['proposals', 'Đề xuất xử lý mới']);
    if (can('defect:approve') && proposal?.workflowStatus === 'SUBMITTED') actions.push(['decision', 'Duyệt / từ chối xử lý']);
    if (can('defect:execute') && proposal?.workflowStatus === 'APPROVED') actions.push(['execute', 'Ghi nhận thực hiện xử lý']);
  } else if (resource === 'customer-returns') {
    if (can('customer_return:inspect') && s === 'OPEN') actions.push(['inspect', 'Ghi nhận kiểm tra']);
    if (can('customer_return:inspect') && s === 'INSPECTED') actions.push(['reassess', 'Bổ sung đánh giá kiểm tra']);
    if (can('customer_return:post') && s === 'REJECTED') actions.push(['handback', 'Bàn giao lại hàng giữ hộ cho khách']);
    if (can('customer_return:accept') && s === 'INSPECTED') actions.push(['decision', 'Chấp nhận / từ chối trả hàng']);
    if (can('customer_return:approve_exception') && s === 'INSPECTED' && doc.assessments?.every((x) => x.eligibilityStatus === 'CASE_REVIEW') && doc.assessments?.some((x) => x.damageCause !== 'NONE')) actions.push(['exception-decision', 'Phê duyệt ngoại lệ']);
    if (can('customer_return:post') && ['ACCEPTED', 'PARTIAL'].includes(s)) actions.push(['receipt', 'Nhập hàng được chấp nhận']);
  } else if (resource === 'failed-deliveries') {
    if (can('customer_return:inspect') && ['OPEN', 'INSPECTED', 'PARTIAL'].includes(s)) actions.push(['inspect', 'Kiểm tra hàng quay về']);
    if (can('customer_return:post') && ['INSPECTED', 'PARTIAL'].includes(s)) actions.push(['receipt', 'Nhập quay về và mở lại nhu cầu']);
  } else {
    if (can('supplier_return:record_agreement') && ['AGREEMENT_PENDING', 'READY', 'PARTIAL'].includes(s)) actions.push(['agreement', 'Xác minh thỏa thuận NCC']);
    if (can('supplier_return:dispatch') && ['READY', 'PARTIAL'].includes(s)) actions.push(['dispatch', 'Ghi nhận thực xuất trả NCC']);
    if (can('supplier_return:record_agreement') && ['PARTIAL', 'DISPATCHED', 'ACKNOWLEDGED'].includes(s)) actions.push(['acknowledgement', 'Ghi biên nhận NCC']);
    if (can('supplier_return:close') && ['ACKNOWLEDGED', 'AGREEMENT_PENDING', 'READY', 'PARTIAL'].includes(s)) actions.push(['close', 'Đối chiếu và đóng phiếu']);
  }
  return <main className="p-6 space-y-5"><Link to={paths[resource]}>← Danh sách</Link><Typography.Title level={2}>{doc.documentNo} <Tag>{status(s)}</Tag></Typography.Title>
    <Space wrap><Button onClick={() => query.refetch()}>Tải lại</Button>{actions.map(([key, label]) => <Button key={key} type="primary" onClick={() => setAction(key)}>{label}</Button>)}</Space>
    {query.error && <Alert type="error" message={errorText(query.error)} />}
    <Descriptions bordered items={[{ key: 'version', label: 'Phiên bản', children: doc.version }, { key: 'warehouse', label: 'Kho', children: optionsQuery.data?.warehouses.find((x) => x._id === doc.header?.warehouseId)?.name || doc.header?.warehouseId || '—' }, { key: 'note', label: 'Ghi chú', children: doc.note || doc.header?.reason || '—' }]} />
    <Table rowKey="_id" pagination={false} dataSource={doc.lines || []} columns={[{ title: 'Sản phẩm', dataIndex: 'productNameSnapshot' }, { title: 'Số lượng gốc', dataIndex: 'qtyBase' }, { title: 'Lô', dataIndex: 'lotId', render: (lot: string) => lot ? <Link to={`/lots/${lot}/trace`}>{lot}</Link> : '—' }, { title: 'Thỏa thuận NCC', render: (_, line: Line) => line.details?.agreedQty || '—' }]} />
    {doc.dispositions?.map((x) => <Card key={x.document._id} title={`Đề xuất ${x.document.documentNo} — ${status(x.document.workflowStatus)}`}><p>{x.document.note}</p>{x.lines.map((line) => <p key={line._id}>{line.details?.outcome} · {line.qtyBase} · {line.details?.targetQuality}</p>)}<p>{x.approval?.reason}</p></Card>)}
    {doc.assessments?.map((x, i) => <Alert key={i} type={x.eligibilityStatus === 'INELIGIBLE' ? 'error' : 'info'} message={`${x.eligibilityStatus} · ${x.damageCause}: ${x.assessmentReason}`} />)}
    {doc.agreements && doc.agreements.length > 0 && <Card title="Lịch sử thỏa thuận nhà cung cấp"><Table rowKey={row => `${row.itemId}-${row.version}`} pagination={false} dataSource={doc.agreements} columns={[{ title: 'Dòng hàng', dataIndex: 'itemId', render: (id: string) => doc.lines?.find(l => l._id === id)?.productNameSnapshot || id }, { title: 'Lượng thỏa thuận', dataIndex: 'agreedQtyBase' }, { title: 'Phiên bản', dataIndex: 'version' }, { title: 'Người xác minh', dataIndex: 'verifiedBy' }, { title: 'Ngày xác minh', dataIndex: 'verifiedAt' }]} /></Card>}
    {doc.assessmentHistory && doc.assessmentHistory.length > 0 && <Card title="Lịch sử kiểm tra">{doc.assessmentHistory.map((inspection, index) => <p key={index}>Lần {inspection.inspectionNo} · {inspection.inspectedAt} · {inspection.inspectedBy} · {inspection.quantityBase} đơn vị gốc · {inspection.eligibilityStatus}: {inspection.reason}</p>)}</Card>}
    <Card title="Chứng cứ"><Space wrap>{doc.evidence?.map((x, i) => <Button key={x._id || x.id} onClick={async () => { try { const result = await getEvidence({ id, evidenceId: x._id || x.id || '' }).unwrap(); window.open(result.url, '_blank', 'noopener,noreferrer'); } catch (error) { message.error(errorText(error)); } }}>Xem ảnh {i + 1}</Button>)}</Space><div className="mt-4">{role !== 'owner' && <EvidenceUpload documentId={id} onUploaded={() => query.refetch()} />}</div></Card>
    <Card title="Chứng từ liên quan">{doc.linkedDocuments?.map((x, i) => <p key={i}>{x.document?.documentNo} · {x.relationCode} · {status(x.document?.workflowStatus || '')}<br />{x.lines?.map(line => <span key={line._id}>{line.productNameSnapshot} · {line.qtyBase} · {line.details?.outcome}<br /></span>)}{x.document?.acknowledgements?.map(ack => <span key={ack._id}>Biên nhận {ack.documentNo} · {status(ack.workflowStatus)} · {ack.lines?.map(line => `${line.qtyBase} ${line.details?.outcome}`).join(', ')}<br /></span>)}</p>)}</Card>
    <Card title="Lịch sử">{doc.history?.map((x, i) => <p key={i}>{new Date(x.eventAt).toLocaleString('vi-VN')} · {x.action} · {historyNote(x.details)}</p>)}</Card>
    <Modal title={actions.find(([key]) => key === action)?.[1]} open={!!action} onCancel={() => setAction(undefined)} footer={null} destroyOnHidden width={760}>
      {action && optionsQuery.data && <CommandForm key={`${action}-${doc.version}`} resource={resource} doc={doc} action={action} o={optionsQuery.data} onDone={() => { setAction(undefined); query.refetch(); }} />}
    </Modal>
  </main>;
}

export function WorkflowTracePage() {
  const { id = '' } = useParams(); const query = useWorkflowTraceQuery(id);
  const [getEvidence] = useLazyWorkflowTraceEvidenceQuery();
  return <main className="p-6 space-y-4"><Typography.Title level={2}>Truy xuất nguồn gốc lô</Typography.Title><Button onClick={() => query.refetch()}>Tải lại</Button>
    {query.error && <Alert type="error" message={errorText(query.error)} />}
    <p>{query.data?.lot.code || id}</p><Table rowKey="_id" loading={query.isFetching} dataSource={query.data?.documents || []} columns={[{ title: 'Chứng từ', dataIndex: 'documentNo' }, { title: 'Loại', dataIndex: 'documentKind' }, { title: 'Trạng thái', dataIndex: 'workflowStatus', render: status }, { title: 'Thời gian', dataIndex: 'createdAt' }]} />
    <Card title="Biến động thực tế"><Table rowKey="_id" dataSource={query.data?.movements || []} columns={[{ title: 'Lượng', dataIndex: 'qtyBase' }, { title: 'Nguồn trước', dataIndex: 'fromBefore' }, { title: 'Nguồn sau', dataIndex: 'fromAfter' }, { title: 'Đích trước', dataIndex: 'toBefore' }, { title: 'Đích sau', dataIndex: 'toAfter' }]} /></Card>
    <Card title="Giữ chỗ"><Table rowKey="_id" dataSource={query.data?.reservations || []} columns={[{ title: 'Lượng', dataIndex: 'qtyBase' }, { title: 'Trạng thái', dataIndex: 'status' }]} /></Card>
    <Card title="Chứng cứ trong phạm vi truy xuất"><Space wrap>{query.data?.evidence.map((x, i) => <Button key={x._id} onClick={async () => { try { const result = await getEvidence({ id, evidenceId: x._id }).unwrap(); window.open(result.url, '_blank', 'noopener,noreferrer'); } catch (error) { message.error(errorText(error)); } }}>Ảnh {i + 1} · {new Date(x.uploadedAt).toLocaleString('vi-VN')}</Button>)}</Space></Card>
    <Typography.Title level={3}>Lịch sử thao tác</Typography.Title>{query.data?.history.map((x, i) => <p key={i}>{x.eventAt} · {x.action}</p>)}
  </main>;
}

export function ExternalReferencesPage() {
  const [form] = Form.useForm<Values>(); const query = useWorkflowListQuery({ resource: 'external-references', page: 1 });
  const optionsQuery = useWorkflowOptionsQuery(); const [mutate, state] = useWorkflowCommandMutation(); const [open, setOpen] = useState(false);
  const documentId = Form.useWatch('documentId', form) as string | undefined;
  const referenceKind = Form.useWatch('referenceKind', form) as string | undefined;
  const [historicalFile, setHistoricalFile] = useState<File>();
  const pending = useRef({ fingerprint: '', key: '' });
  const docs = optionsQuery.data?.sourceDocuments || [];
  const lines = optionsQuery.data?.sourceLines.filter((x) => x.documentId === documentId) || [];
  return <main className="p-6 space-y-4"><Typography.Title level={2}>Tham chiếu chứng từ ngoài</Typography.Title><Space><Button onClick={() => query.refetch()}>Tải lại</Button><Button type="primary" onClick={() => setOpen(true)}>Ghi tham chiếu</Button></Space>
    {query.error && <Alert type="error" message={errorText(query.error)} />}
    <Table rowKey="_id" loading={query.isFetching} dataSource={query.data?.items || []} columns={[{ title: 'Hệ thống', dataIndex: 'sourceSystem' }, { title: 'Loại', dataIndex: 'referenceKind' }, { title: 'Số chứng từ', dataIndex: 'referenceNo' }, { title: 'Ngày chứng từ', dataIndex: 'referenceDate' }, { title: 'Trạng thái', dataIndex: 'status' }]} />
    <Modal title="Ghi tham chiếu chứng từ ngoài" open={open} onCancel={() => setOpen(false)} footer={null} width={760}>
      <Alert type="info" message="Chỉ ghi kết quả ngoài hệ thống. Thao tác này không thu/hoàn tiền, không ghi tồn và không hoàn thành đơn bán." />
      <Form form={form} layout="vertical" initialValues={{ status: 'RECORDED', referenceKind: 'INVOICE', lines: [{ qtyBase: '1' }] }} onFinish={async (values) => {
        try {
          if (values.referenceKind === 'HISTORICAL_DELIVERY') {
            if (!historicalFile) throw new Error('Cần ảnh/PDF chứng minh giao hàng lịch sử');
            const data = { sourceSystem: values.sourceSystem, referenceNo: values.referenceNo, referenceDate: new Date(values.referenceDate as string).toISOString(), correlationId: values.correlationId, customerId: values.customerId, warehouseId: values.warehouseId, note: values.note, lines: (values.lines || []).map((line: Record<string, string>) => ({ lotId: line.lotId, productId: optionsQuery.data?.lots.find(l => l._id === line.lotId)?.productId, qtyBase: line.qtyBase, enteredUnit: line.enteredUnit, baseUnitsPerUnit: line.baseUnitsPerUnit, ...(line.returnedQty && { returnedQty: line.returnedQty }) })) };
            const fingerprint = JSON.stringify(data) + await fileFingerprint(historicalFile); if (pending.current.fingerprint !== fingerprint) pending.current = { fingerprint, key: crypto.randomUUID() };
            const body = new FormData(); body.append('payload', JSON.stringify({ ...data, idempotencyKey: pending.current.key })); body.append('file', historicalFile);
            await mutate({ path: 'external-references/historical', body }).unwrap(); message.success('Đã xác minh nguồn lịch sử'); setOpen(false); form.resetFields(); setHistoricalFile(undefined); return;
          }
          const source = docs.find((x) => x._id === values.documentId); if (!source) throw new Error('Chọn chứng từ nguồn');
          const data = { ...values, expectedVersion: source.version, referenceDate: new Date(values.referenceDate as string).toISOString() };
          const fingerprint = JSON.stringify(data); if (pending.current.fingerprint !== fingerprint) pending.current = { fingerprint, key: crypto.randomUUID() };
          await mutate({ path: 'external-references', body: { ...data, idempotencyKey: pending.current.key } }).unwrap(); message.success('Đã ghi tham chiếu'); setOpen(false); form.resetFields();
        } catch (error) { message.error(errorText(error)); }
      }}>
        {referenceKind !== 'HISTORICAL_DELIVERY' && <Form.Item name="documentId" label="Chứng từ WMS nguồn" rules={required}>{select(docs)}</Form.Item>}
        {referenceKind !== 'HISTORICAL_DELIVERY' && documentId && <EvidenceUpload documentId={documentId} onUploaded={(id) => form.setFieldValue('evidenceId', id)} />}
        {referenceKind !== 'HISTORICAL_DELIVERY' ? <Form.Item name="evidenceId" label="Ảnh chứng cứ đã lưu" rules={required}><Input readOnly /></Form.Item> : <Form.Item label="Ảnh/PDF giao hàng lịch sử thực tế" required><input aria-label="Bằng chứng giao hàng lịch sử" type="file" accept="image/png,image/jpeg,application/pdf" onChange={e => setHistoricalFile(e.target.files?.[0])} /></Form.Item>}
        <Form.Item name="sourceSystem" label="Hệ thống ngoài (ví dụ MISA / giấy tờ)" rules={required}><Input /></Form.Item>
        <Form.Item name="referenceKind" label="Loại tham chiếu" rules={required}><Select options={['INVOICE', 'CREDIT_NOTE', 'REFUND', 'RECONCILIATION', 'HISTORICAL_DELIVERY'].map((x, i) => ({ value: x, label: ['Hóa đơn', 'Điều chỉnh giảm', 'Tham chiếu hoàn tiền', 'Đối chiếu', 'Giao hàng lịch sử đã xác minh'][i] }))} /></Form.Item>
        {referenceKind === 'HISTORICAL_DELIVERY' && <>
          <Form.Item name="customerId" label="Khách hàng đã nhận hàng lịch sử" rules={required}>{select(optionsQuery.data?.parties.filter((x) => x.kind === 'CUSTOMER') || [])}</Form.Item>
          <Form.Item name="warehouseId" label="Kho đối chiếu nguồn lịch sử" rules={required}>{select(optionsQuery.data?.warehouses || [])}</Form.Item>
        </>}
        <Form.Item name="referenceNo" label="Số chứng từ ngoài" rules={required}><Input /></Form.Item>
        <Form.Item name="referenceDate" label="Ngày chứng từ" rules={required}><Input type="date" /></Form.Item>
        <Form.Item name="sourceVersion" label="Phiên bản thực tế của nhà cung cấp dữ liệu (nếu có)"><Input /></Form.Item>
        <Form.Item name="correlationId" label="Mã đối chiếu duy nhất" rules={required}><Input placeholder="Mã ổn định để nhận diện cùng một hồ sơ ngoài" /></Form.Item>
        <Form.Item name="status" label="Trạng thái" rules={required}><Select options={['RECORDED', 'VERIFIED', 'DISPUTED'].map((x, i) => ({ value: x, label: ['Đã ghi nhận', 'Đã xác minh', 'Còn tranh chấp'][i] }))} /></Form.Item>
        <Form.List name="lines">{(fields, { add, remove }) => <>{fields.map(({ key, name }) => <Card key={key} size="small">{referenceKind !== 'HISTORICAL_DELIVERY' && <Form.Item name={[name, 'lineId']} label="Dòng nguồn" rules={required}>{select(lines)}</Form.Item>}<Form.Item name={[name, 'qtyBase']} label="Số lượng khớp theo đơn vị gốc" rules={required}><Input /></Form.Item>
          {referenceKind === 'HISTORICAL_DELIVERY' && <>
            <Form.Item name={[name, 'lotId']} label="Lô lịch sử có chứng cứ" rules={required}><Select showSearch optionFilterProp="label" options={optionsQuery.data?.lots.map((x) => ({ value: x._id, label: `${x.manufacturerLot || x._id} · ${x.productId}` }))} /></Form.Item>
            <Form.Item name={[name, 'enteredUnit']} label="Đơn vị trên chứng từ lịch sử" rules={required}><Input placeholder="PIECE / BOX / M2 theo chứng cứ" /></Form.Item>
            <Form.Item name={[name, 'baseUnitsPerUnit']} label="Hệ số quy đổi lịch sử có chứng cứ" rules={required}><Input inputMode="decimal" /></Form.Item>
            <Form.Item name={[name, 'returnedQty']} label="Lượng đã trả trước khi nhập lịch sử (nếu có)"><Input placeholder="0" /></Form.Item>
          </>}
          <Button onClick={() => remove(name)}>Bỏ dòng</Button></Card>)}<Button onClick={() => add({ qtyBase: '1' })}>Thêm dòng</Button></>}</Form.List>
        <Form.Item name="note" label="Kết quả đối chiếu / ghi chú" rules={required}><Input.TextArea /></Form.Item>
        <Button type="primary" htmlType="submit" loading={state.isLoading}>Ghi tham chiếu</Button>
      </Form>
    </Modal>
  </main>;
}

export const DefectsListPage = () => <WorkflowListPage resource="defects" />;
export const DefectsCreatePage = () => <WorkflowCreatePage resource="defects" />;
export const DefectsDetailPage = () => <WorkflowDetailPage resource="defects" />;
export const ReturnsListPage = () => <WorkflowListPage resource="customer-returns" />;
export const ReturnsCreatePage = () => <WorkflowCreatePage resource="customer-returns" />;
export const ReturnsDetailPage = () => <WorkflowDetailPage resource="customer-returns" />;
export const SupplierReturnsListPage = () => <WorkflowListPage resource="supplier-returns" />;
export const SupplierReturnsCreatePage = () => <WorkflowCreatePage resource="supplier-returns" />;
export const SupplierReturnsDetailPage = () => <WorkflowDetailPage resource="supplier-returns" />;
export const FailedDeliveriesListPage = () => <WorkflowListPage resource="failed-deliveries" />;
export const FailedDeliveriesCreatePage = () => <WorkflowCreatePage resource="failed-deliveries" />;
export const FailedDeliveriesDetailPage = () => <WorkflowDetailPage resource="failed-deliveries" />;
