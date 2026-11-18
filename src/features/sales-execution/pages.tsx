import { ExcelDocumentExportButton, ExcelExportButton } from '@shared/components/ExcelExportButton';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Form, Input, Select, Table, Tag } from '@shared/ui';
import { PageContainer, PageHeader, SectionCard } from '@shared/components';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { useDebounce } from '@shared/hooks/useDebounce';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { useExecutionListQuery, useExecutionDocumentQuery, useSalesExecutionOptionsQuery, useExecutionCommandMutation, useSalesSourceUploadMutation, useLazySalesEvidenceQuery, type Document, type Item } from './api';
export const errorText = (e: unknown) => (e as {
    data?: {
        message?: string;
    };
    message?: string;
})?.data?.message || (e as Error)?.message || 'Không tải/lưu được dữ liệu. Hãy thử lại.';
const labels: Record<string, string> = { OPEN: 'Đang mở', DRAFT: 'Nháp', RELEASED: 'Đã giao kho', PARTIAL: 'Đang thực hiện', CONFIRMED: 'Đã soạn xong', PICKED: 'Đã soạn', POSTED: 'Đã ghi sổ', CANCELLED: 'Đã hủy', COMPLETED: 'Hoàn tất', DELIVERED: 'Đã giao' };
const required = [{ required: true, message: 'Vui lòng nhập thông tin' }];
const key = () => crypto.randomUUID();
function Field({ name, label, options, type, loading }: {
    name: string | (string | number)[];
    label: string;
    options?: {
        value: string;
        label: string;
    }[];
    type?: string;
    loading?: boolean;
}) { return <Form.Item name={name} label={label} rules={required}>{options ? <Select showSearch loading={loading} optionFilterProp="label" options={options}/> : <Input type={type || 'text'}/>}</Form.Item>; }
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
    return <SectionCard title={title} className="!mb-0"><div className="space-y-4">{error && <Alert type="error" message={error}/>}{retry.uncertain && <Alert type="warning" message="Chưa xác định kết quả. Bấm lại để kiểm tra đúng thao tác vừa gửi."/>}<Form layout="vertical" initialValues={initial} onFinish={async (values: Record<string, unknown>) => {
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
        }}>{children}<div className="flex justify-end border-t border-border-divider pt-4"><Button className="w-full lg:w-auto" htmlType="submit" loading={isLoading}>{retry.uncertain ? 'Kiểm tra / thử lại' : title}</Button></div></Form></div></SectionCard>;
}
function Lines({ items }: {
    items: Item[];
}) { return <Table rowKey="_id" dataSource={items} pagination={false} columns={[{ title: 'Sản phẩm', dataIndex: 'productNameSnapshot' }, { title: 'Số lượng', dataIndex: 'enteredQty' }, { title: 'Đơn vị', dataIndex: 'enteredUnit' }, { title: 'Lượng gốc', dataIndex: 'qtyBase' }, ...(items.some(i => i.unitSellingPrice != null) ? [{ title: 'Đơn giá', dataIndex: 'unitSellingPrice' }] : []), ...(items.some(i => i.actualQtyBase != null) ? [{ title: 'Đã soạn', dataIndex: 'actualQtyBase' }] : [])]}/>; }
function DocumentList({ resource, title, base, create }: {
    resource: string;
    title: string;
    base: string;
    create?: ReactNode;
}) { const [page, setPage] = useState(1), [q, setQ] = useState(''); const debouncedQ = useDebounce(q.trim(), 300); const effectiveQ = q.trim() ? debouncedQ : ''; const query = useExecutionListQuery({ resource, page, ...(effectiveQ && { q: effectiveQ }) }); return <main className="operations-page p-6 space-y-5"><h1 className="text-2xl font-semibold">{title}</h1>
      <ExcelExportButton url={resource} title={title} params={{ q: effectiveQ || undefined, limit: 20 }} disabled={query.isFetching || !!query.error} /><div className="flex gap-3"><Input aria-label="Tìm mã chứng từ" placeholder="Tìm mã chứng từ" value={q} onChange={e => { setQ(e.target.value); setPage(1); }}/><Button onClick={() => query.refetch()}>Tải lại</Button>{create}</div>{query.error ? <Alert type="error" message={errorText(query.error)}/> : <Table loading={query.isLoading} rowKey="id" dataSource={query.data?.items || []} pagination={{ current: page, pageSize: 20, total: query.data?.total || 0, onChange: setPage }} columns={[{ title: 'Mã chứng từ', dataIndex: 'documentNo', render: (value: string, row: Document) => <Link to={`${base}/${row.id}`}>{value}</Link> }, { title: 'Trạng thái', dataIndex: 'workflowStatus', render: (s: string) => labels[s] || s }, { title: 'Ngày lập', dataIndex: 'createdAt', render: (s: string) => new Date(s).toLocaleString('vi-VN') }]}/>}</main>; }
export function SalesOrdersPage() { const create = useHasPermission('sales_order:create'); return <DocumentList resource="/sales-orders" title="Đơn bán" base="/orders" create={create && <Button to="/orders/create">Tạo đơn bán</Button>}/>; }
export function OutboundOrdersPage() { return <DocumentList resource="/outbound-deliveries" title="Lệnh giao hàng" base="/outbound-deliveries"/>; }
export function PickingTasksPage() { return <DocumentList resource="/picking-tasks" title="Nhiệm vụ soạn hàng" base="/picking-tasks"/>; }
export function CreateSalesOrderPage() {
    const navigate = useNavigate(), allowed = useHasPermission('sales_order:create'), options = useSalesExecutionOptionsQuery(undefined, { skip: !allowed }), [upload, { isLoading }] = useSalesSourceUploadMutation(), [receipt, setReceipt] = useState(''), [error, setError] = useState('');
    if (!allowed)
        return <PageContainer><Alert type="error" message="Bạn chưa có quyền tạo đơn bán"/></PageContainer>;
    return <PageContainer>
      <PageHeader className="max-[769px]:[&_.page-heading-actions]:w-full max-[769px]:[&_.page-heading-actions>a]:w-full" title="Tạo đơn bán" subtitle="Nhập thông tin khách hàng, chứng từ nguồn và sản phẩm trong đơn." extra={<Button className="w-full lg:w-auto" variant="outline" to="/orders">Danh sách đơn bán</Button>} />
      {options.error && <Alert type="error" title={errorText(options.error)} action={<Button variant="outline" onClick={() => void options.refetch()}>Thử lại</Button>} />}
      <ActionForm title="Thông tin đơn bán" url="/sales-orders" initial={{ currencyCode: 'VND', sourceSystem: 'PAPER', lines: [{}] }} onDone={id => navigate('/orders/' + id)} prepare={v => {
            if (!receipt)
                throw Error('Vui lòng tải ảnh đơn nguồn trước khi lưu');
            return { customerName: v.customerName, customerPhone: v.customerPhone, neededOn: new Date(String(v.neededOn)).toISOString(), deliveryAddress: v.deliveryAddress, currencyCode: 'VND', source: { sourceSystem: v.sourceSystem, referenceNo: v.referenceNo }, evidenceReceipt: receipt, lines: v.lines };
        }}>
        <div className="space-y-8">
          <section className="space-y-4">
            <h3 className="text-lg font-semibold">Thông tin khách hàng và đơn hàng</h3>
            <div className="grid grid-cols-1 gap-x-6 lg:grid-cols-2">
              <Field name="customerName" label="Tên khách hàng" />
              <Form.Item name="customerPhone" label="Điện thoại khách hàng"><Input maxLength={30} /></Form.Item>
              <Field name="neededOn" label="Ngày cần hàng" type="datetime-local" />
              <div className="lg:col-span-2"><Field name="deliveryAddress" label="Địa chỉ giao" /></div>
            </div>
          </section>
          <section className="space-y-4">
            <h3 className="text-lg font-semibold">Chứng từ nguồn</h3>
            <div className="grid grid-cols-1 gap-x-6 lg:grid-cols-2">
              <Field name="sourceSystem" label="Nguồn đơn" options={[{ value: 'PAPER', label: 'Chứng từ giấy' }, { value: 'MISA', label: 'Đơn MISA sao chép' }]} />
              <Field name="referenceNo" label="Số đơn nguồn" />
            </div>
            <Form.Item label="Ảnh chứng từ nguồn" required>
              <div className="space-y-3">
                <Input type="file" aria-label="Ảnh chứng từ nguồn" aria-required="true" accept="image/png,image/jpeg,image/webp" disabled={isLoading} onChange={async (e) => {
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
                }} />
                {receipt && <Alert type="success" message="Đã tải ảnh chứng từ nguồn." />}
                {error && <Alert type="error" message={error} />}
              </div>
            </Form.Item>
          </section>
          <section className="space-y-4">
            <Form.List name="lines">{(fields, { add, remove }) => <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-lg font-semibold">Sản phẩm trong đơn</h3>
                <Button variant="outline" onClick={() => add({})}>Thêm dòng hàng</Button>
              </div>
              {fields.map(({ key: k, name }, index) => <section key={k} className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h4 className="text-base font-semibold">Dòng hàng {index + 1}</h4>
                  <Button variant="danger-outline" onClick={() => remove(name)}>Bỏ dòng</Button>
                </div>
                <div className="grid grid-cols-1 gap-x-6 rounded-lg border border-border-divider p-4 lg:grid-cols-2">
                  <Form.Item name={[name, 'sourceLineKey']} label="Mã dòng nguồn" rules={required}><Input /></Form.Item>
                  <Form.Item name={[name, 'productId']} label="Sản phẩm" rules={required}><Select showSearch loading={options.isFetching} optionFilterProp="label" options={options.data?.products.map(p => ({ value: p.id, label: p.sku + ' · ' + p.name }))}/></Form.Item>
                  <Form.Item name={[name, 'lotId']} label="Lô khách yêu cầu (nếu có)"><Select allowClear showSearch loading={options.isFetching} optionFilterProp="label" options={options.data?.batches.map(b => ({ value: b.id, label: b.manufacturerLot }))}/></Form.Item>
                  <Field name={[name, 'enteredUnit']} label="Đơn vị" loading={options.isFetching} options={(options.data?.units || []).map(u => ({ value: u.code, label: u.code }))} />
                  <Form.Item name={[name, 'quantity']} label="Số lượng" rules={required}><Input inputMode="decimal"/></Form.Item>
                  <Form.Item name={[name, 'unitSellingPrice']} label="Giá bán / đơn vị (VND)" rules={required}><Input inputMode="decimal"/></Form.Item>
                </div>
              </section>)}
            </div>}</Form.List>
          </section>
        </div>
      </ActionForm>
    </PageContainer>;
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
    return <section className="space-y-3"><h2 className="text-lg font-semibold">Lịch sử thực hiện</h2>{doc.goodsIssues?.map(d => <details key={d.id}><summary>{d.documentNo} · phiếu xuất · {labels[d.workflowStatus] || d.workflowStatus}</summary><Link to={'/goods-issues/' + encodeURIComponent(d.id)}>Xem phiếu xuất</Link><Lines items={d.items}/></details>)}{doc.deliveryConfirmations?.map(d => <details key={d.id}><summary>{d.documentNo} · khách nhận · {labels[d.workflowStatus] || d.workflowStatus}</summary><Lines items={d.items}/></details>)}{doc.failedDeliveryReceipts?.map(d => <details key={d.id}><summary>{d.documentNo} · nhập lại hàng chưa giao · {labels[d.workflowStatus] || d.workflowStatus}</summary><Link to={'/receipts/' + encodeURIComponent(d.id)}>Xem phiếu nhập</Link><Lines items={d.items}/></details>)}{doc.paymentConfirmations?.map(d => <p key={d.id || d._id}>Xác nhận tiền bên ngoài · {labels[d.workflowStatus] || d.workflowStatus}{d.confirmedAt ? ' · ' + new Date(d.confirmedAt).toLocaleString('vi-VN') : ''}</p>)}{!doc.goodsIssues?.length && !doc.deliveryConfirmations?.length && !doc.failedDeliveryReceipts?.length && !doc.paymentConfirmations?.length && <p>Chưa có chứng từ thực hiện.</p>}</section>;
}
export function SalesOrderPage() {
    const { id = '' } = useParams(), query = useExecutionDocumentQuery({ resource: '/sales-orders', id }), edit = useHasPermission('sales_order:update'), issue = useHasPermission('goods_issue:post');
    const [mode, setMode] = useState('');
    const doc = query.data;
    if (query.error)
        return <Alert type="error" message={errorText(query.error)}/>;
    if (!doc)
        return <p>Đang tải đơn…</p>;
    const opts = doc.items.map(i => ({ value: i._id, label: i.productNameSnapshot + ' · ' + i.qtyBase }));
    return <main className="operations-page p-6 space-y-4"><Button to="/orders">Đơn bán</Button><h1 className="text-2xl font-semibold">{doc.documentNo} <Tag>{labels[doc.workflowStatus] || doc.workflowStatus}</Tag></h1><ExcelDocumentExportButton document={doc} title={doc.documentNo}/><p>{doc.header.customerName || doc.header.recipientName} · {doc.header.customerPhone || doc.header.recipientPhone}</p><p>{doc.header.deliveryAddressSnapshot}</p><Alert type="info" message="Đơn bán → Phiếu xuất kho. Sales xác nhận khách đã nhận trên phiếu xuất theo chứng cứ bên ngoài hệ thống."/><SourceEvidence doc={doc}/><Lines items={doc.items}/><div className="flex gap-3">{edit && <><Button onClick={() => setMode('edit')}>Sửa phần còn lại</Button><Button onClick={() => setMode('cancel')}>Hủy phần còn lại</Button></>}{issue && <Button to={'/goods-issues/create?salesOrderId=' + encodeURIComponent(id)}>Lập phiếu xuất kho</Button>}</div>
 {mode === 'edit' && <ActionForm key={'edit' + doc.version} title="Lưu thay đổi" url={`/sales-orders/${id}/update-remainder`} version={doc.version} onDone={() => setMode('')} prepare={v => ({ reason: v.reason, lines: [{ lineId: v.lineId, quantity: v.quantity, ...(v.unitSellingPrice ? { unitSellingPrice: v.unitSellingPrice } : {}) }] })}><Field name="lineId" label="Dòng cần sửa" options={opts}/><Field name="quantity" label="Tổng lượng mới của dòng (đơn vị bán)"/><Form.Item name="unitSellingPrice" label="Giá mới (chỉ khi chưa lập phiếu xuất)"><Input /></Form.Item><Field name="reason" label="Lý do"/></ActionForm>}
 {mode === 'cancel' && <ActionForm key={'cancel' + doc.version} title="Xác nhận hủy phần còn lại" url={`/sales-orders/${id}/cancel-remainder`} version={doc.version} onDone={() => setMode('')} prepare={v => ({ reason: v.reason, lines: [{ lineId: v.lineId, qtyBase: v.qtyBase, ...(v.reopeningReceiptLineId ? { reopeningReceiptLineId: v.reopeningReceiptLineId } : {}) }] })}><Form.Item name="reopeningReceiptLineId" label="Nguồn hàng chưa giao đã nhập lại (nếu hủy phần này)"><Select allowClear options={doc.reopenedSources?.map(r => ({ value: r.receiptLineId, label: r.receiptDocumentNo + ' · còn ' + r.availableQtyBase }))}/></Form.Item><Field name="lineId" label="Dòng cần hủy" options={opts}/><Field name="qtyBase" label="Lượng hủy theo đơn vị gốc"/><Field name="reason" label="Lý do"/></ActionForm>}
 {!!doc.cancellations?.length && <section><h2>Lịch sử hủy</h2>{doc.cancellations.map((c, i) => <p key={i}>{c.cancelledQtyBase} — {c.reason}</p>)}</section>}
 <ExecutionHistory doc={doc}/>
 </main>;
}
export function OutboundOrderPage() {
    const { id = '' } = useParams(), query = useExecutionDocumentQuery({ resource: '/outbound-deliveries', id }), allowed = useHasPermission('goods_issue:create');
    const doc = query.data;
    if (query.error) return <Alert type="error" message={errorText(query.error)}/>;
    if (!doc) return <p>Đang tải lệnh giao…</p>;
    return <main className="operations-page p-6 space-y-4"><Button to="/outbound-deliveries">Lệnh giao</Button><h1 className="text-2xl font-semibold">{doc.documentNo}</h1><p>{doc.header.recipientName} · {doc.header.recipientPhone} · {doc.header.deliveryAddress}</p><Lines items={doc.items}/>{doc.salesOrder && <Link to={'/orders/' + encodeURIComponent(doc.salesOrder.id)}>Đơn bán: {doc.salesOrder.documentNo}</Link>}{doc.issueRequest && <p>Yêu cầu xuất: {doc.issueRequest.documentNo}</p>}<ExecutionHistory doc={doc}/><h2>Nhiệm vụ soạn</h2>{doc.tasks?.map(t => <p key={t.id}><Link to={'/picking-tasks/' + encodeURIComponent(t.id)}>{t.documentNo}</Link></p>)}{allowed && !['CANCELLED', 'COMPLETED', 'CLOSED', 'DELIVERED'].includes(doc.workflowStatus) && <Button to={'/goods-issues/create?deliveryOrderId=' + encodeURIComponent(id)}>Tạo phiếu xuất kho</Button>}</main>;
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
