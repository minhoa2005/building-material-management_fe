import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Form, Input, Select, Table, Tag } from '@shared/ui';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { useDebounce } from '@shared/hooks/useDebounce';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { useExecutionListQuery, useExecutionDocumentQuery, useSalesExecutionOptionsQuery, useExecutionCommandMutation, useSalesSourceUploadMutation, useLazySalesEvidenceQuery, type Document, type Item, type Options } from './api';
export const errorText = (e: unknown) => (e as {
    data?: {
        message?: string;
    };
    message?: string;
})?.data?.message || (e as Error)?.message || 'Không tải/lưu được dữ liệu. Hãy thử lại.';
const labels: Record<string, string> = { OPEN: 'Đang mở', DRAFT: 'Nháp', RELEASED: 'Đã giao kho', PARTIAL: 'Đang soạn', CONFIRMED: 'Đã soạn xong', PICKED: 'Đã soạn', POSTED: 'Đã ghi sổ', CANCELLED: 'Đã hủy', COMPLETED: 'Hoàn tất', DELIVERED: 'Đã giao' };
const required = [{ required: true, message: 'Vui lòng nhập thông tin' }];
const key = () => crypto.randomUUID();
function Field({ name, label, options, type }: {
    name: string;
    label: string;
    options?: {
        value: string;
        label: string;
    }[];
    type?: string;
}) { return <Form.Item name={name} label={label} rules={required}>{options ? <Select showSearch optionFilterProp="label" options={options}/> : <Input type={type || 'text'}/>}</Form.Item>; }
export function ActionForm({ title, url, version, initial, prepare, children, onDone }: {
    title: string;
    url: string;
    version?: number;
    initial?: object;
    prepare?: (values: Record<string, unknown>) => object;
    children: ReactNode;
    onDone?: (id: string) => void;
}) {
    const [send, { isLoading }] = useExecutionCommandMutation(), [error, setError] = useState('');
    const retry = useRetryableCommand();
    return <section className="border rounded-lg p-4 space-y-3 bg-white"><h2 className="font-semibold text-lg">{title}</h2>{error && <Alert type="error" message={error}/>}{retry.uncertain && <Alert type="warning" message="Chưa xác định kết quả. Bấm lại để kiểm tra đúng thao tác vừa gửi."/>}<Form layout="vertical" initialValues={initial} onFinish={async (values: Record<string, unknown>) => {
            try {
                setError('');
                const body = { ...(prepare ? prepare(values) : values), idempotencyKey: key(), ...(version != null && { expectedVersion: version }) };
                const result = await retry.run(url, body, payload => send({ url, body: payload }).unwrap()) as {
                    id: string;
                };
                onDone?.(result.id);
            }
            catch (e) {
                setError(errorText(e));
            }
        }}>{children}<Button htmlType="submit" loading={isLoading}>{retry.uncertain ? 'Kiểm tra / thử lại' : title}</Button></Form></section>;
}
function Lines({ items }: {
    items: Item[];
}) { return <Table rowKey="_id" dataSource={items} pagination={false} columns={[{ title: 'Sản phẩm', dataIndex: 'productNameSnapshot' }, { title: 'Số lượng', dataIndex: 'enteredQty' }, { title: 'Đơn vị', dataIndex: 'enteredUnit' }, { title: 'Lượng gốc', dataIndex: 'qtyBase' }, ...(items.some(i => i.unitSellingPrice != null) ? [{ title: 'Đơn giá', dataIndex: 'unitSellingPrice' }] : []), ...(items.some(i => i.actualQtyBase != null) ? [{ title: 'Đã soạn', dataIndex: 'actualQtyBase' }] : [])]}/>; }
function DocumentList({ resource, title, base, create }: {
    resource: string;
    title: string;
    base: string;
    create?: ReactNode;
}) { const [page, setPage] = useState(1), [q, setQ] = useState(''); const debouncedQ = useDebounce(q.trim(), 300); const effectiveQ = q.trim() ? debouncedQ : ''; const query = useExecutionListQuery({ resource, page, ...(effectiveQ && { q: effectiveQ }) }); return <main className="operations-page p-6 space-y-5"><h1 className="text-2xl font-semibold">{title}</h1><div className="flex gap-3"><Input aria-label="Tìm mã chứng từ" placeholder="Tìm mã chứng từ" value={q} onChange={e => { setQ(e.target.value); setPage(1); }}/><Button onClick={() => query.refetch()}>Tải lại</Button>{create}</div>{query.error ? <Alert type="error" message={errorText(query.error)}/> : <Table loading={query.isLoading} rowKey="id" dataSource={query.data?.items || []} pagination={{ current: page, pageSize: 20, total: query.data?.total || 0, onChange: setPage }} columns={[{ title: 'Mã chứng từ', dataIndex: 'documentNo', render: (value: string, row: Document) => <Link to={`${base}/${row.id}`}>{value}</Link> }, { title: 'Trạng thái', dataIndex: 'workflowStatus', render: (s: string) => labels[s] || s }, { title: 'Ngày lập', dataIndex: 'createdAt', render: (s: string) => new Date(s).toLocaleString('vi-VN') }]}/>}</main>; }
export function SalesOrdersPage() { const create = useHasPermission('sales_order:create'); return <DocumentList resource="/sales-orders" title="Đơn bán" base="/orders" create={create && <Button to="/orders/create">Tạo đơn bán</Button>}/>; }
export function OutboundOrdersPage() { return <DocumentList resource="/outbound-deliveries" title="Lệnh giao hàng" base="/outbound-deliveries"/>; }
export function PickingTasksPage() { return <DocumentList resource="/picking-tasks" title="Nhiệm vụ soạn hàng" base="/picking-tasks"/>; }
export function CreateSalesOrderPage() {
    const navigate = useNavigate(), allowed = useHasPermission('sales_order:create'), options = useSalesExecutionOptionsQuery(undefined, { skip: !allowed }), [upload, { isLoading }] = useSalesSourceUploadMutation(), [receipt, setReceipt] = useState(''), [error, setError] = useState('');
    if (!allowed)
        return <Alert type="error" message="Bạn chưa có quyền tạo đơn bán"/>;
    return <main className="operations-page p-6 space-y-4"><Button to="/orders">Danh sách đơn bán</Button>{options.error && <Alert type="error" message={errorText(options.error)}/>}<ActionForm title="Tạo đơn bán" url="/sales-orders" initial={{ currencyCode: 'VND', sourceSystem: 'PAPER', lines: [{}] }} onDone={id => navigate('/orders/' + id)} prepare={v => {
            if (!receipt)
                throw Error('Vui lòng tải ảnh đơn nguồn trước khi lưu');
            return { customerId: v.customerId, neededOn: new Date(String(v.neededOn)).toISOString(), deliveryAddress: v.deliveryAddress, currencyCode: 'VND', source: { sourceSystem: v.sourceSystem, referenceNo: v.referenceNo }, evidenceReceipt: receipt, lines: v.lines };
        }}>
 <Field name="customerId" label="Khách hàng" options={options.data?.customers.map(c => ({ value: c.id, label: c.code + ' · ' + c.name })) || []}/><Field name="neededOn" label="Ngày cần hàng" type="datetime-local"/><Field name="deliveryAddress" label="Địa chỉ giao"/><Field name="sourceSystem" label="Nguồn đơn" options={[{ value: 'PAPER', label: 'Chứng từ giấy' }, { value: 'MISA', label: 'Đơn MISA sao chép' }]}/><Field name="referenceNo" label="Số đơn nguồn"/>
 <label className="block mb-3">Ảnh chứng từ nguồn<Input type="file" accept="image/png,image/jpeg,image/webp" disabled={isLoading} onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file)
                return;
            setReceipt('');
            try {
                setError('');
                const form = new FormData();
                form.append('file', file);
                setReceipt((await upload(form).unwrap()).receipt);
            }
            catch (err) {
                setError(errorText(err));
            }
        }}/></label>{receipt && <p>Đã tải ảnh nguồn.</p>}{error && <Alert type="error" message={error}/>}
 <Form.List name="lines">{(fields, { add, remove }) => <div className="space-y-3">{fields.map(({ key: k, name }) => <div key={k} className="grid grid-cols-2 gap-3 border p-3"><Form.Item name={[name, 'sourceLineKey']} label="Mã dòng nguồn" rules={required}><Input /></Form.Item><Form.Item name={[name, 'productId']} label="Sản phẩm" rules={required}><Select showSearch optionFilterProp="label" options={options.data?.products.map(p => ({ value: p.id, label: p.sku + ' · ' + p.name }))}/></Form.Item><Form.Item name={[name, 'lotId']} label="Lô khách yêu cầu (nếu có)"><Select allowClear showSearch optionFilterProp="label" options={options.data?.batches.map(b => ({ value: b.id, label: b.manufacturerLot }))}/></Form.Item><Form.Item name={[name, 'enteredUnit']} label="Đơn vị" rules={required}><Select options={(options.data?.units || []).map(u => ({ value: u.code, label: u.name + ' (' + u.code + ')' }))}/></Form.Item><Form.Item name={[name, 'quantity']} label="Số lượng" rules={required}><Input inputMode="decimal"/></Form.Item><Form.Item name={[name, 'unitSellingPrice']} label="Giá một đơn vị bán" rules={required}><Input inputMode="decimal"/></Form.Item><Button onClick={() => remove(name)}>Bỏ dòng</Button></div>)}<Button onClick={() => add({})}>Thêm dòng</Button></div>}</Form.List>
 </ActionForm></main>;
}
function SourceEvidence({ doc }: {
    doc: Document;
}) {
    const [load, { isFetching }] = useLazySalesEvidenceQuery();
    const [error, setError] = useState('');
    const [download, setDownload] = useState<{
        url: string;
        expiresAt: string;
    }>();
    return <section className="space-y-2">{doc.source && <p>Nguồn: {doc.source.sourceSystem} · {doc.source.referenceNo} · {doc.source.status}</p>}{doc.evidence?.map(e => <Button key={e.id} loading={isFetching} onClick={async () => { setError(''); setDownload(undefined); try {
        setDownload(await load({ id: doc.id, evidenceId: e.id }, false).unwrap());
    }
    catch (err) {
        setError(errorText(err));
    } }}>{e.originalName}</Button>)}{download && <p><a href={download.url} target="_blank" rel="noopener noreferrer">Mở ảnh chứng từ nguồn</a> · Hiệu lực đến {new Date(download.expiresAt).toLocaleTimeString('vi-VN')}</p>}{error && <Alert type="error" message={error}/>}</section>;
}
function ExecutionHistory({ doc }: { doc: Document }) {
    return <section className="space-y-3"><h2 className="text-lg font-semibold">Lịch sử thực hiện</h2>{doc.goodsIssues?.map(d => <details key={d.id}><summary>{d.documentNo} · phiếu xuất · {labels[d.workflowStatus] || d.workflowStatus}</summary><Lines items={d.items}/></details>)}{doc.deliveryConfirmations?.map(d => <details key={d.id}><summary>{d.documentNo} · khách nhận · {labels[d.workflowStatus] || d.workflowStatus}</summary><Lines items={d.items}/></details>)}{doc.failedDeliveryReceipts?.map(d => <details key={d.id}><summary>{d.documentNo} · nhập lại hàng giao thất bại · {labels[d.workflowStatus] || d.workflowStatus}</summary><Lines items={d.items}/></details>)}{doc.paymentConfirmations?.map(d => <p key={d.id || d._id}>Xác nhận tiền bên ngoài · {labels[d.workflowStatus] || d.workflowStatus}{d.confirmedAt ? ' · ' + new Date(d.confirmedAt).toLocaleString('vi-VN') : ''}</p>)}{!doc.goodsIssues?.length && !doc.deliveryConfirmations?.length && !doc.failedDeliveryReceipts?.length && !doc.paymentConfirmations?.length && <p>Chưa có chứng từ thực hiện.</p>}</section>;
}
export function SalesOrderPage() {
    const { id = '' } = useParams(), query = useExecutionDocumentQuery({ resource: '/sales-orders', id }), edit = useHasPermission('sales_order:update'), request = useHasPermission('issue_request:create'), delivery = useHasPermission('outbound_delivery:create');
    const options = useSalesExecutionOptionsQuery(undefined, { skip: !request && !delivery });
    const [mode, setMode] = useState('');
    const doc = query.data;
    if (query.error)
        return <Alert type="error" message={errorText(query.error)}/>;
    if (!doc)
        return <p>Đang tải đơn…</p>;
    const opts = doc.items.map(i => ({ value: i._id, label: i.productNameSnapshot + ' · ' + i.qtyBase }));
    return <main className="operations-page p-6 space-y-4"><Button to="/orders">Đơn bán</Button><h1 className="text-2xl font-semibold">{doc.documentNo} <Tag>{labels[doc.workflowStatus] || doc.workflowStatus}</Tag></h1><p>{doc.header.deliveryAddressSnapshot}</p><SourceEvidence doc={doc}/><Lines items={doc.items}/><div className="flex gap-3">{edit && <><Button onClick={() => setMode('edit')}>Sửa phần còn lại</Button><Button onClick={() => setMode('cancel')}>Hủy phần còn lại</Button></>}{request && <Button onClick={() => setMode('request')}>Lập yêu cầu xuất</Button>}</div>
 {mode === 'edit' && <ActionForm key={'edit' + doc.version} title="Lưu thay đổi" url={`/sales-orders/${id}/update-remainder`} version={doc.version} onDone={() => setMode('')} prepare={v => ({ reason: v.reason, lines: [{ lineId: v.lineId, quantity: v.quantity, ...(v.unitSellingPrice ? { unitSellingPrice: v.unitSellingPrice } : {}) }] })}><Field name="lineId" label="Dòng cần sửa" options={opts}/><Field name="quantity" label="Tổng lượng mới của dòng (đơn vị bán)"/><Form.Item name="unitSellingPrice" label="Giá mới (chỉ khi chưa cấp yêu cầu xuất)"><Input /></Form.Item><Field name="reason" label="Lý do"/></ActionForm>}
 {mode === 'cancel' && <ActionForm key={'cancel' + doc.version} title="Xác nhận hủy phần còn lại" url={`/sales-orders/${id}/cancel-remainder`} version={doc.version} onDone={() => setMode('')} prepare={v => ({ reason: v.reason, lines: [{ lineId: v.lineId, qtyBase: v.qtyBase, ...(v.reopeningReceiptLineId ? { reopeningReceiptLineId: v.reopeningReceiptLineId } : {}) }] })}><Form.Item name="reopeningReceiptLineId" label="Nguồn hàng giao thất bại đã nhập lại (nếu hủy phần này)"><Select allowClear options={doc.reopenedSources?.map(r => ({ value: r.receiptLineId, label: r.receiptDocumentNo + ' · còn ' + r.availableQtyBase }))}/></Form.Item><Field name="lineId" label="Dòng cần hủy" options={opts}/><Field name="qtyBase" label="Lượng hủy theo đơn vị gốc"/><Field name="reason" label="Lý do"/></ActionForm>}
 {mode === 'request' && options.data && <ActionForm key={'request' + doc.version} title="Tạo yêu cầu xuất" url={`/sales-orders/${id}/issue-requests`} version={doc.version} onDone={() => setMode('')} prepare={v => ({ warehouseId: v.warehouseId, neededOn: new Date(String(v.neededOn)).toISOString(), lines: [{ lineId: v.lineId, qtyBase: v.qtyBase }] })}><Field name="warehouseId" label="Kho phụ trách" options={options.data.warehouses.map(w => ({ value: w.id, label: w.name }))}/><Field name="neededOn" label="Ngày cần" type="datetime-local"/><Field name="lineId" label="Dòng đơn bán" options={opts}/><Field name="qtyBase" label="Lượng yêu cầu theo đơn vị gốc"/></ActionForm>}
 {!!doc.cancellations?.length && <section><h2>Lịch sử hủy</h2>{doc.cancellations.map((c, i) => <p key={i}>{c.cancelledQtyBase} — {c.reason}</p>)}</section>}
 <h2 className="text-lg font-semibold">Yêu cầu xuất</h2>{doc.issueRequests?.map(r => <section key={r.id} className="border rounded p-4 space-y-3"><h3>{r.documentNo} · {labels[r.workflowStatus] || r.workflowStatus}</h3><Lines items={r.items}/>{delivery && options.data && <CreateDelivery request={r} options={options.data} reopenedSources={doc.reopenedSources}/>}</section>)}<ExecutionHistory doc={doc}/><h2 className="text-lg font-semibold">Các lệnh giao</h2>{doc.outboundDeliveries?.map(d => <p key={d.id}><Link to={'/outbound-deliveries/' + d.id}>{d.documentNo}</Link></p>)}
 </main>;
}
function CreateDelivery({ request, options, reopenedSources }: {
    request: Document;
    options: Options;
    reopenedSources?: Document['reopenedSources'];
}) {
    const navigate = useNavigate();
    return <details><summary className="cursor-pointer">Lập lệnh giao theo yêu cầu này</summary><ActionForm title="Tạo lệnh giao" url="/outbound-deliveries" version={request.version} prepare={v => {
            const b = options.balances.find(b => b.id === v.balanceId), point = options.holdingPoints.find(p => p.id === b?.holdingPointId), loc = options.locations.find(l => l.id === point?.locationId);
            if (!b || !loc)
                throw Error('Chọn tồn nguồn');
            return { issueRequestId: request.id, ...(v.fifoExceptionReason ? { fifoExceptionReason: v.fifoExceptionReason } : {}), warehouseId: loc.warehouseId, plannedOn: new Date(String(v.plannedOn)).toISOString(), recipientName: v.recipientName, recipientPhone: v.recipientPhone, deliveryAddress: v.deliveryAddress, lines: [{ lineId: v.lineId, sourceBalanceId: b.id, sourceBalanceVersion: b.version, qtyBase: v.qtyBase, ...(v.reopeningReceiptLineId ? { reopeningReceiptLineId: v.reopeningReceiptLineId } : {}) }] };
        }} onDone={id => navigate('/outbound-deliveries/' + id)}><Form.Item name="reopeningReceiptLineId" label="Giao bù từ phiếu hàng về (nếu có)"><Select allowClear options={reopenedSources?.filter(r => request.items.some(i => i._id === r.issueRequestLineId)).map(r => ({ value: r.receiptLineId, label: r.receiptDocumentNo + ' · còn ' + r.availableQtyBase }))}/></Form.Item><Field name="lineId" label="Dòng yêu cầu" options={request.items.map(i => ({ value: i._id, label: i.productNameSnapshot + ' · ' + i.qtyBase }))}/><Form.Item noStyle shouldUpdate>{({ getFieldValue }) => { const line = request.items.find(i=>i._id === getFieldValue('lineId')); const balances = options.balances.filter(b=>{const lot=options.batches.find(t=>t.id===b.batchId);const point=options.holdingPoints.find(p=>p.id===b.holdingPointId);const location=options.locations.find(l=>l.id===point?.locationId);return line && lot?.productId===line.productId && (!line.lotId || line.lotId===lot.id) && location?.locationType==='STORAGE' && Number(b.availableQtyBase)>0;}); return <Field name="balanceId" label="Tồn tương thích · nguồn nhận trước đứng đầu" options={balances.map(b => { const point = options.holdingPoints.find(p => p.id === b.holdingPointId), loc = options.locations.find(l => l.id === point?.locationId), batch = options.batches.find(t => t.id === b.batchId); return { value: b.id, label: `${loc?.code} · ${batch?.manufacturerLot} · khả dụng ${b.availableQtyBase} · ${b.firstReceivedAt ? new Date(b.firstReceivedAt).toLocaleString('vi-VN') : 'Chưa có mốc nhận'}` }; })}/>; }}</Form.Item><Form.Item name="fifoExceptionReason" label="Lý do chọn ngoại lệ FIFO (khi không dùng nguồn nhận trước)"><Input /></Form.Item><Field name="qtyBase" label="Lượng giao (đơn vị gốc)"/><Field name="plannedOn" label="Ngày giao" type="datetime-local"/><Field name="recipientName" label="Người nhận"/><Field name="recipientPhone" label="Điện thoại"/><Field name="deliveryAddress" label="Địa chỉ giao đợt này"/></ActionForm></details>;
}
export function OutboundOrderPage() {
    const { id = '' } = useParams(), query = useExecutionDocumentQuery({ resource: '/outbound-deliveries', id }), allowed = useHasPermission('picking_task:create'), options = useSalesExecutionOptionsQuery(undefined, { skip: !allowed }), navigate = useNavigate();
    const doc = query.data;
    if (query.error)
        return <Alert type="error" message={errorText(query.error)}/>;
    if (!doc)
        return <p>Đang tải lệnh giao…</p>;
    return <main className="operations-page p-6 space-y-4"><Button to="/outbound-deliveries">Lệnh giao</Button><h1 className="text-2xl font-semibold">{doc.documentNo}</h1><p>{doc.header.recipientName} · {doc.header.recipientPhone} · {doc.header.deliveryAddress}</p><Lines items={doc.items}/>{doc.salesOrder && <Link to={'/orders/' + doc.salesOrder.id}>Đơn bán: {doc.salesOrder.documentNo}</Link>}{doc.issueRequest && <p>Yêu cầu xuất: {doc.issueRequest.documentNo}</p>}<ExecutionHistory doc={doc}/><h2>Nhiệm vụ soạn</h2>{doc.tasks?.map(t => <p key={t.id}><Link to={'/picking-tasks/' + t.id}>{t.documentNo}</Link></p>)}{allowed && options.data && <ActionForm title="Tạo nhiệm vụ soạn" url={`/outbound-deliveries/${id}/picking-tasks`} version={doc.version} prepare={v => ({ lines: [{ reservationId: v.reservationId, toLocationId: v.toLocationId, qtyBase: v.qtyBase }] })} onDone={id => navigate('/picking-tasks/' + id)}><Field name="reservationId" label="Phần hàng đã giữ" options={(doc.reservations || []).filter(r => r.executionRef.documentId === id).map(r => ({ value: r._id, label: `Giữ ${r.reservedQty} · đã chuyển ${r.movedQty} · đã dùng ${r.consumedQty}${r.firstReceivedAt ? ' · nhận ' + new Date(r.firstReceivedAt).toLocaleString('vi-VN') : ''}` }))}/><Field name="qtyBase" label="Lượng cần soạn"/><Field name="toLocationId" label="Vị trí tập kết" options={options.data.locations.filter(l => l.warehouseId === doc.header.warehouseId && l.locationType === 'STAGING').map(l => ({ value: l.id, label: l.code }))}/></ActionForm>}</main>;
}
export function PickingTaskPage() {
    const { id = '' } = useParams(), query = useExecutionDocumentQuery({ resource: '/picking-tasks', id }), allowed = useHasPermission('picking_task:confirm');
    const doc = query.data;
    if (query.error)
        return <Alert type="error" message={errorText(query.error)}/>;
    if (!doc)
        return <p>Đang tải nhiệm vụ…</p>;
    return <main className="operations-page p-6 space-y-4"><Button to="/picking-tasks">Nhiệm vụ soạn</Button><h1 className="text-2xl font-semibold">{doc.documentNo} · {labels[doc.workflowStatus] || doc.workflowStatus}</h1><p>Xác nhận lượng thực tế đã chuyển ra tập kết. Bước này chưa ghi xuất bán.</p><Lines items={doc.items}/>{allowed && ['OPEN', 'PARTIAL'].includes(doc.workflowStatus) && <ActionForm key={doc.version} title="Xác nhận soạn thực tế" url={`/picking-tasks/${id}/confirm`} version={doc.version} prepare={v => ({ lines: [{ lineId: v.lineId, qtyBase: v.qtyBase }] })}><Field name="lineId" label="Dòng soạn" options={doc.items.map(i => ({ value: i._id, label: `${i.productNameSnapshot} · kế hoạch ${i.qtyBase} · đã soạn ${i.actualQtyBase || '0'}` }))}/><Field name="qtyBase" label="Lượng vừa soạn thêm (đơn vị gốc)"/></ActionForm>}</main>;
}
