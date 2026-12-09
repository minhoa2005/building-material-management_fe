import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { SalesInvoice } from './SalesInvoice';
import { ExcelDocumentExportButton, ExcelExportButton } from '@shared/components/ExcelExportButton';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Checkbox, Form, Input, PageContainer, PageHeader, Select, Table, Tag } from '@shared/ui';
import { currencyLabel, formatCurrency, formatQuantity, formatDateTimeVi } from '@shared/lib/format';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { useDebounce } from '@shared/hooks/useDebounce';
import { useExecutionListQuery, useExecutionDocumentQuery, useSalesExecutionOptionsQuery, useLazySalesEvidenceQuery, type Document, type Item, type LineProgress, type Options } from './api';
import { DeliveryPlanFields } from './DeliveryPlanFields';
import { errorText } from '@shared/lib/documentError';
import { ActionForm } from '@shared/components/DocumentActionForm';

export { ActionForm, errorText };
const labels: Record<string, string> = { OPEN: 'Đang mở', DRAFT: 'Nháp', RELEASED: 'Đã giao kho', PARTIAL: 'Đang thực hiện', CONFIRMED: 'Đã soạn xong', PICKED: 'Đã soạn', POSTED: 'Đã ghi sổ', CANCELLED: 'Đã hủy', COMPLETED: 'Hoàn tất', DELIVERED: 'Đã giao', IN_PROGRESS: 'Đang thực hiện', CLOSED: 'Đã đóng', ON_HOLD: 'Tạm dừng', PLANNED: 'Đã lập kế hoạch', CREATED: 'Mới tạo', DO_CREATED: 'Đã tạo lệnh giao', HANDED_OVER: 'Đã bàn giao', ISSUED: 'Đã xuất kho', LOCKED: 'Đã khoá', FAILED: 'Giao thất bại', RETURNED: 'Đã trả lại' };
const required = [{ required: true, message: 'Vui lòng nhập thông tin' }];
function Field({ name, label, options, type }: {
    name: string;
    label: string;
    options?: {
        value: string;
        label: string;
    }[];
    type?: string;
}) { return <Form.Item name={name} label={label} rules={required}>{options ? <Select showSearch optionFilterProp="label" options={options}/> : <Input type={type || 'text'}/>}</Form.Item>; }
function Lines({ items, currencyCode }: {
    items: Item[];
    /** Currency of the order that carries the prices; without it a price is shown with a visible "missing currency" note. */
    currencyCode?: string;
}) { return <Table rowKey="_id" dataSource={items} pagination={false} columns={[{ title: 'Sản phẩm', dataIndex: 'productNameSnapshot' }, { title: 'Số lượng', dataIndex: 'enteredQty' }, { title: 'Đơn vị', dataIndex: 'enteredUnit' }, { title: 'Lượng gốc', dataIndex: 'qtyBase', render: (qty: string, item: Item) => formatQuantity(qty, item.baseUnitSnapshot) }, ...(items.some(i => i.unitSellingPrice != null) ? [{ title: 'Đơn giá', dataIndex: 'unitSellingPrice', render: (price?: string) => (price == null ? '—' : currencyCode ? formatCurrency(price, currencyCode) : `${price} (thiếu tiền tệ)`) }] : []), ...(items.some(i => i.actualQtyBase != null) ? [{ title: 'Đã soạn', dataIndex: 'actualQtyBase', render: (qty: string | undefined, item: Item) => formatQuantity(qty, item.baseUnitSnapshot) }] : [])]}/>; }
const STATUS_COLOR: Record<string, string> = { OPEN: 'processing', PARTIAL: 'processing', IN_PROGRESS: 'processing', RELEASED: 'processing', DRAFT: 'default', COMPLETED: 'success', DELIVERED: 'success', POSTED: 'success', CLOSED: 'default', CANCELLED: 'error', FAILED: 'error', ON_HOLD: 'warning' };
/** Shared list layout (25/11/2026): page header with breadcrumb and purpose, status tags, customer when the document has one. */
function DocumentList({ resource, title, base, create, group, subtitle }: {
    resource: string;
    title: string;
    base: string;
    create?: ReactNode;
    group: string;
    subtitle: string;
}) {
    const [page, setPage] = useState(1), [q, setQ] = useState('');
    const debouncedQ = useDebounce(q.trim(), 300);
    const effectiveQ = q.trim() ? debouncedQ : '';
    const query = useExecutionListQuery({ resource, page, ...(effectiveQ && { q: effectiveQ }) });
    const rows = query.data?.items || [];
    const hasCustomer = rows.some(r => r.header?.customerName || r.header?.recipientName);
    return <PageContainer>
      <PageHeader title={title} breadcrumbItems={[group, title]} subtitle={subtitle} extra={<><Button variant="outline" loading={query.isFetching} onClick={() => query.refetch()}>Tải lại</Button>{create}</>}/>
      <div className="flex flex-wrap items-center gap-3"><div className="w-full sm:w-80"><Input aria-label="Tìm mã chứng từ" placeholder="Tìm mã chứng từ" value={q} onChange={e => { setQ(e.target.value); setPage(1); }}/></div><ExcelExportButton url={resource} title={title} params={{ q: effectiveQ || undefined, limit: 20 }} disabled={query.isFetching || !!query.error} /></div>
      {query.error ? <Alert type="error" message={errorText(query.error)} action={<Button variant="outline" size="sm" onClick={() => query.refetch()}>Thử lại</Button>}/> : <Table loading={query.isLoading} rowKey="id" dataSource={rows} locale={{ emptyText: effectiveQ ? 'Không có chứng từ khớp mã đã tìm.' : 'Chưa có chứng từ nào.' }} pagination={{ current: page, pageSize: 20, total: query.data?.total || 0, onChange: setPage, showSizeChanger: false }} scroll={{ x: 'max-content' }} columns={[
        { title: 'Mã chứng từ', dataIndex: 'documentNo', render: (value: string, row: Document) => <Link className="whitespace-nowrap font-mono" to={`${base}/${encodeURIComponent(row.id)}`}>{value}</Link> },
        ...(hasCustomer ? [{ title: 'Khách hàng / người nhận', key: 'customer', render: (_: unknown, row: Document) => row.header?.customerName || row.header?.recipientName || '—' }] : []),
        { title: 'Trạng thái', dataIndex: 'workflowStatus', render: (s: string) => <Tag color={STATUS_COLOR[s]}>{labels[s] || s}</Tag> },
        { title: 'Ngày lập', dataIndex: 'createdAt', render: (s: string) => <span className="whitespace-nowrap tabular-nums">{formatDateTimeVi(s)}</span> },
      ]}/>}
    </PageContainer>;
}
export function SalesOrdersPage() { const create = useHasPermission('sales_order:create'); return <DocumentList resource="/sales-orders" title="Yêu cầu khách" group="Bán hàng" subtitle="Yêu cầu mua hàng của khách sao từ chứng từ gốc đã xác minh; theo dõi trạng thái giao và xuất kho." base="/orders" create={create && <Button to="/orders/create">Tạo yêu cầu mua hàng của khách</Button>}/>; }
export function OutboundOrdersPage() { return <DocumentList resource="/outbound-deliveries" title="Lệnh giao hàng" group="Xuất kho" subtitle="Lệnh giao theo từng lần giao của yêu cầu mua hàng của khách; kho lập phiếu xuất từ đây." base="/outbound-deliveries"/>; }
export function PickingTasksPage() { return <DocumentList resource="/picking-tasks" title="Nhiệm vụ soạn hàng" group="Xuất kho" subtitle="Việc soạn hàng ra khu tập kết trước khi ghi xuất." base="/picking-tasks"/>; }
/** Reference totals of the typed lines; the server recomputes the exact amounts. */
type SlipLine = { sourceLineKey?: string; productId?: string; lotId?: string; quantity?: string; unitSellingPrice?: string };
const decimalPattern = /^(?:0|[1-9]\d{0,13})(?:\.\d{1,6})?$/;
const lineTotal = (line?: SlipLine) => {
    const qty = Number(line?.quantity), price = Number(line?.unitSellingPrice);
    return line?.quantity && line?.unitSellingPrice && Number.isFinite(qty) && Number.isFinite(price) ? qty * price : 0;
};
function SlipTotals() {
    const form = Form.useFormInstance();
    const lines = (Form.useWatch('lines', form) as SlipLine[] | undefined) ?? [];
    const quantity = lines.reduce((sum, line) => sum + (Number.isFinite(Number(line?.quantity)) ? Number(line?.quantity) : 0), 0);
    const total = lines.reduce((sum, line) => sum + lineTotal(line), 0);
    return <dl className="m-0 ml-auto grid max-w-sm grid-cols-2 gap-x-6 gap-y-1 text-right">
      <dt className="text-text-secondary">Tổng số lượng</dt><dd className="m-0 tabular-nums">{quantity}</dd>
      <dt className="font-semibold text-text-main">Tiền hàng</dt><dd className="m-0 font-semibold tabular-nums">{formatCurrency(String(total), 'VND')}</dd>
    </dl>;
}
function SlipLineAmount({ name }: { name: number }) {
    const form = Form.useFormInstance();
    const line = Form.useWatch(['lines', name], form) as SlipLine | undefined;
    return <span className="block text-right tabular-nums">{formatCurrency(String(lineTotal(line)), 'VND')}</span>;
}
/** Single delivery is the default: one date and warehouse for the whole request; untick to split into several deliveries. */
function DeliverySection({ warehouses, describeLine }: { warehouses: { id: string; code: string; name: string }[]; describeLine: (line: SlipLine) => string }) {
    const form = Form.useFormInstance();
    const single = Form.useWatch('singleDelivery', form) !== false;
    return <section className="mb-4 space-y-3 rounded-md border border-border-divider p-4">
      <h2 className="m-0 text-(length:--font-size-lg) font-semibold">Lịch giao hàng</h2>
      <Form.Item name="singleDelivery" valuePropName="checked" className="mb-0"><Checkbox>Giao một lần cho toàn bộ yêu cầu</Checkbox></Form.Item>
      {single ? <div className="grid gap-3 md:grid-cols-2">
        <Form.Item name="singlePlannedOn" label="Ngày giao dự kiến" rules={required}><Input type="date"/></Form.Item>
        <Form.Item name="singleWarehouseId" label="Kho giao" rules={required}><Select showSearch optionFilterProp="label" options={warehouses.map(w => ({ value: w.id, label: `${w.code}, ${w.name}` }))}/></Form.Item>
      </div> : <DeliveryPlanFields warehouses={warehouses} describeLine={describeLine}/>}
    </section>;
}
function AddSlipLine({ disabled }: { disabled: boolean }) {
    const form = Form.useFormInstance();
    return <Button variant="outline" size="sm" disabled={disabled} onClick={() => {
        const lines = (form.getFieldValue('lines') as SlipLine[] | undefined) ?? [];
        const next = lines.reduce((max, line) => Math.max(max, Number(line?.sourceLineKey) || 0), 0) + 1;
        form.setFieldValue('lines', [...lines, { sourceLineKey: String(next) }]);
    }}>Thêm dòng hàng</Button>;
}
function SlipProduct({ products, loading, name }: { products: { id: string; sku: string; name: string }[]; loading: boolean; name: number }) {
    const form = Form.useFormInstance();
    return <><Form.Item name={[name, 'sourceLineKey']} hidden><Input/></Form.Item><Form.Item name={[name, 'productId']} className="mb-0" rules={[{ required: true, message: 'Chọn hàng hóa' }]}><Select aria-label={`Hàng hóa ${name + 1}`} showSearch optionFilterProp="label" loading={loading} placeholder="Tìm theo mã hoặc tên" onChange={() => form.setFieldValue(['lines', name, 'lotId'], undefined)} options={products.map(p => ({ value: p.id, label: `${p.sku} - ${p.name}` }))}/></Form.Item></>;
}
function SlipLot({ batches, name }: { batches: { id: string; productId: string; manufacturerLot: string }[]; name: number }) {
    const form = Form.useFormInstance();
    const productId = Form.useWatch(['lines', name, 'productId'], form) as string | undefined;
    return <Form.Item name={[name, 'lotId']} className="mb-0" rules={[{ required: true, message: 'Chọn lô' }]}><Select aria-label={`Lô ${name + 1}`} showSearch optionFilterProp="label" disabled={!productId} placeholder="Chọn lô" options={batches.filter(b => b.productId === productId).map(b => ({ value: b.id, label: b.manufacturerLot }))}/></Form.Item>;
}
type SlipOptions = { data?: Options; isFetching: boolean };
type SlipDelivery = { id?: string; plannedOn: string; warehouseId: string; lines: { lineKey: string; quantity: string }[] };
/** The delivery plan typed on the form: one delivery for every line, or the split plan; dates are Vietnam calendar days. */
function slipDeliveries(v: Record<string, unknown>, lines: { lineKey: string; quantity?: string }[]) {
    const deliveries: SlipDelivery[] = v.singleDelivery !== false
        ? [{ ...(v.singleDeliveryId ? { id: String(v.singleDeliveryId) } : {}), plannedOn: String(v.singlePlannedOn), warehouseId: String(v.singleWarehouseId), lines: lines.map(l => ({ lineKey: l.lineKey, quantity: String(l.quantity) })) }]
        : v.deliveries as SlipDelivery[];
    return deliveries.map(({ id, ...d }) => ({ ...(id ? { id } : {}), ...d, plannedOn: new Date(d.plannedOn + 'T00:00:00+07:00').toISOString() }));
}
/** Customer, priced lines by lot (in cartons) and delivery plan; shared by the create and edit forms. */
function SlipFields({ options }: { options: SlipOptions }) {
  const {name: packagingName} = usePackagingUnit();

    const products = options.data?.products ?? [], batches = options.data?.batches ?? [];
    const cartonUnit = options.data?.units?.find(u => u.isCarton);
    return <>
 <section className="mb-4 space-y-3 rounded-md border border-border-divider p-4">
  <h2 className="m-0 text-(length:--font-size-lg) font-semibold">Khách hàng</h2>
  <div className="grid gap-3 md:grid-cols-2">
    <Form.Item name="customerName" label="Tên khách hàng" rules={[{ required: true, whitespace: true, message: 'Nhập tên khách hàng' }]}><Input maxLength={160}/></Form.Item>
    <Form.Item name="customerPhone" label="Số điện thoại" rules={[{ max: 30 }]}><Input maxLength={30} inputMode="tel"/></Form.Item>
    <Form.Item name="deliveryAddress" label="Địa chỉ (không bắt buộc)" className="md:col-span-2" rules={[{ max: 500 }]}><Input maxLength={500}/></Form.Item>
  </div>
 </section>
 <section aria-label="Danh sách hàng hóa" className="mb-4 space-y-3 rounded-md border border-border-divider p-4">
  <h2 className="m-0 text-(length:--font-size-lg) font-semibold">Hàng hóa</h2>
  <Form.List name="lines" rules={[{ validator: async (_, rows: SlipLine[] | undefined) => {
        const picked = (rows ?? []).filter(r => r?.productId).map(r => `${r.productId}:${r.lotId ?? ''}`);
        if (!picked.length) throw new Error('Thêm ít nhất một hàng hóa.');
        if (new Set(picked).size !== picked.length) throw new Error('Mỗi hàng hóa và lô chỉ nhập một dòng.');
    } }]}>{(fields, { remove }, { errors }) => <div className="space-y-3">
    <Table rowKey="key" size="small" pagination={false} dataSource={fields} scroll={{ x: 'max-content' }} columns={[
      { title: 'STT', key: 'no', width: 64, render: (_: unknown, __: unknown, index: number) => index + 1 },
      { title: 'Hàng hóa', key: 'product', width: 360, render: (_: unknown, field) => <SlipProduct products={products} loading={options.isFetching} name={field.name}/> },
      { title: 'Lô', key: 'lot', width: 200, render: (_: unknown, field) => <SlipLot batches={batches} name={field.name}/> },
      { title: 'Số lượng', key: 'quantity', width: 160, align: 'right' as const, render: (_: unknown, field) => <Form.Item name={[field.name, 'quantity']} className="mb-0" rules={[{ required: true, message: 'Nhập số lượng' }, { pattern: decimalPattern, message: 'Số lượng không hợp lệ' }, { validator: async (_r, value: string) => { if (value && decimalPattern.test(value) && Number(value) <= 0) throw new Error('Số lượng phải lớn hơn 0'); } }]}><Input aria-label={`Số lượng ${field.name + 1}`} inputMode="decimal" className="text-right" suffix={<span className="text-text-secondary">{cartonUnit?.name ?? packagingName}</span>}/></Form.Item> },
      { title: `Đơn giá (VNĐ/${packagingName.toLocaleLowerCase('vi')})`, key: 'price', width: 180, align: 'right' as const, render: (_: unknown, field) => <Form.Item name={[field.name, 'unitSellingPrice']} className="mb-0" rules={[{ required: true, message: 'Nhập đơn giá' }, { pattern: decimalPattern, message: 'Đơn giá không hợp lệ' }]}><Input aria-label={`Đơn giá ${field.name + 1}`} inputMode="decimal" className="text-right"/></Form.Item> },
      { title: 'Thành tiền (VNĐ)', key: 'amount', width: 180, align: 'right' as const, render: (_: unknown, field) => <SlipLineAmount name={field.name}/> },
      { title: '', key: 'remove', width: 72, render: (_: unknown, field) => <Button variant="ghost" size="sm" aria-label={`Bỏ dòng ${field.name + 1}`} disabled={fields.length === 1} onClick={() => remove(field.name)}>Bỏ</Button> },
    ]}/>
    <div className="flex flex-wrap items-start justify-between gap-3"><AddSlipLine disabled={fields.length >= 200}/><SlipTotals/></div>
    <Form.ErrorList errors={errors}/>
  </div>}</Form.List>
 </section>
 <DeliverySection warehouses={options.data?.warehouses ?? []} describeLine={line => { const product = products.find(p => p.id === line?.productId); const lot = batches.find(b => b.id === line?.lotId); return [product?.sku, lot?.manufacturerLot].filter(Boolean).join(', ') || 'Dòng chưa chọn hàng'; }}/>
    </>;
}
/** The request is a copy of the customer's slip (26/11/2026): name, phone, optional address, lines by lot in cartons and the delivery plan. */
export function CreateSalesOrderPage() {
  const {name: packagingName} = usePackagingUnit();

    const navigate = useNavigate(), allowed = useHasPermission('sales_order:create'), options = useSalesExecutionOptionsQuery(undefined, { skip: !allowed });
    // Quantities on the slip are in cartons (hộp); the lot's carton conversion gives the base units.
    const cartonUnit = options.data?.units?.find(u => u.isCarton);
    const header = <PageHeader title="Tạo yêu cầu mua hàng của khách" breadcrumbItems={['Bán hàng', { title: 'Yêu cầu mua hàng của khách', path: '/orders' }, 'Tạo yêu cầu mua hàng của khách']} subtitle="Nhập lại thông tin trên phiếu của khách: tên, số điện thoại, địa chỉ, hàng hóa theo lô, số lượng, đơn giá và lịch giao." extra={<Button variant="outline" to="/orders">Về danh sách</Button>}/>;
    if (!allowed)
        return <PageContainer>{header}<Alert type="error" message="Bạn chưa có quyền tạo yêu cầu mua hàng của khách"/></PageContainer>;
    return <PageContainer>{header}{options.error && <Alert type="error" message={errorText(options.error)}/>}<ActionForm title="Tạo yêu cầu mua hàng của khách" url="/sales-orders" initial={{ singleDelivery: true, lines: [{ sourceLineKey: '1' }], deliveries: [{ lines: [{}] }] }} onDone={id => navigate('/orders/' + id)} prepare={v => {
            if (!cartonUnit) throw Error(`Chưa tải được đơn vị ${packagingName.toLocaleLowerCase('vi')}. Tải lại trang rồi thử lại.`);
            const lines = (v.lines as SlipLine[]).map(l => ({ enteredUnit: cartonUnit.code, sourceLineKey: l.sourceLineKey, productId: l.productId, lotId: l.lotId, quantity: l.quantity, unitSellingPrice: l.unitSellingPrice }));
            return {
                customerName: String(v.customerName ?? '').trim(),
                customerPhone: String(v.customerPhone ?? '').trim() || undefined,
                deliveryAddress: String(v.deliveryAddress ?? '').trim() || undefined,
                currencyCode: 'VND',
                lines,
                deliveries: slipDeliveries(v, lines.map(l => ({ lineKey: String(l.sourceLineKey), quantity: l.quantity }))),
            };
        }}>
 <SlipFields options={options}/>
 </ActionForm></PageContainer>;
}
const vnDay = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
/** Base quantity shown in the line's own unit (cartons for new requests). */
const inUnit = (qtyBase: string, perUnit: string) => {
    const value = Number(qtyBase) / Number(perUnit);
    return Number.isFinite(value) ? String(Number(value.toFixed(6))) : qtyBase;
};
/**
 * Edit while nothing references the request (26/11/2026). Existing lines keep their id; a line whose product or lot
 * changed is sent as remove + new line; the whole delivery plan is resent and the server re-reserves stock.
 */
function EditSalesOrderForm({ doc, onDone }: { doc: Document; onDone: () => void }) {
  const {name: packagingName} = usePackagingUnit();

    const options = useSalesExecutionOptionsQuery();
    const cartonUnit = options.data?.units?.find(u => u.isCarton);
    const deliveries = (doc.deliverySchedule?.deliveries ?? []).filter(d => d.status !== 'CANCELLED');
    const perUnit = new Map(doc.items.map(i => [i._id, i.baseUnitsPerUnit]));
    const planned = deliveries.map(d => ({ id: d.id, plannedOn: vnDay(d.plannedOn), warehouseId: d.warehouseId, lines: (d.lines ?? []).map(l => ({ lineKey: l.soLineId, quantity: inUnit(l.qtyBase, perUnit.get(l.soLineId) ?? '1') })) }));
    const initial = {
        customerName: doc.header.customerName, customerPhone: doc.header.customerPhone, deliveryAddress: doc.header.deliveryAddressSnapshot,
        lines: doc.items.map(i => ({ sourceLineKey: i._id, productId: i.productId, lotId: i.lotId, quantity: i.enteredQty, unitSellingPrice: i.unitSellingPrice })),
        singleDelivery: planned.length <= 1,
        ...(planned.length === 1 ? { singleDeliveryId: planned[0].id, singlePlannedOn: planned[0].plannedOn, singleWarehouseId: planned[0].warehouseId } : {}),
        deliveries: planned.length ? planned : [{ lines: [{}] }],
    };
    return <ActionForm key={'edit' + doc.version} title="Sửa yêu cầu mua hàng của khách" url={`/sales-orders/${doc.id}/update`} version={doc.version} initial={initial} onDone={onDone} prepare={v => {
        if (!cartonUnit) throw Error(`Chưa tải được đơn vị ${packagingName.toLocaleLowerCase('vi')}. Tải lại trang rồi thử lại.`);
        const original = new Map(doc.items.map(i => [i._id, i]));
        const kept = new Set<string>();
        const serverKey = new Map<string, string>();
        const lines: Record<string, unknown>[] = [];
        for (const l of v.lines as SlipLine[]) {
            const key = String(l.sourceLineKey);
            const old = original.get(key);
            if (old && old.productId === l.productId && (old.lotId ?? undefined) === l.lotId) {
                kept.add(old._id);
                serverKey.set(key, old._id);
                lines.push({ lineId: old._id, quantity: l.quantity, unitSellingPrice: l.unitSellingPrice });
                continue;
            }
            const clientLineKey = 'new-' + key;
            serverKey.set(key, clientLineKey);
            lines.push({ clientLineKey, productId: l.productId, lotId: l.lotId, enteredUnit: cartonUnit.code, quantity: l.quantity, unitSellingPrice: l.unitSellingPrice });
        }
        for (const item of doc.items) if (!kept.has(item._id)) lines.push({ lineId: item._id, remove: true });
        const plan = slipDeliveries(v, (v.lines as SlipLine[]).map(l => ({ lineKey: String(l.sourceLineKey), quantity: l.quantity })))
            .map(d => ({ ...d, lines: d.lines.map(l => ({ ...l, lineKey: serverKey.get(l.lineKey) ?? l.lineKey })) }));
        return {
            reason: String(v.reason ?? '').trim(),
            header: { customerName: String(v.customerName ?? '').trim(), customerPhone: String(v.customerPhone ?? '').trim(), ...(String(v.deliveryAddress ?? '').trim() ? { deliveryAddress: String(v.deliveryAddress).trim() } : {}) },
            lines,
            deliveries: plan,
        };
    }}>
 {options.error && <Alert type="error" message={errorText(options.error)}/>}
 <Form.Item name="singleDeliveryId" hidden><Input/></Form.Item>
 <SlipFields options={options}/>
 <Form.Item name="reason" label="Lý do sửa" rules={[{ required: true, whitespace: true, message: 'Nhập lý do sửa' }]}><Input maxLength={2000}/></Form.Item>
 </ActionForm>;
}
const qty = (qtyBase: string, row: LineProgress) => <span className="whitespace-nowrap tabular-nums">{formatQuantity(inUnit(qtyBase, row.baseUnitsPerUnit), row.enteredUnit)}<span className="block text-text-secondary">{formatQuantity(qtyBase, row.baseUnit)}</span></span>;
/** Ordered, delivered through goods issues, still to deliver, stock of the lot and the shortage for each line. */
function LineProgressTable({ rows }: { rows: LineProgress[] }) {
    return <section className="space-y-2" aria-label="Tiến độ giao và tồn kho">
      <h2 className="m-0 text-(length:--font-size-lg) font-semibold">Tiến độ giao và tồn kho</h2>
      <Table rowKey="lineId" size="small" pagination={false} dataSource={rows} scroll={{ x: 'max-content' }} columns={[
        { title: 'STT', dataIndex: 'lineNo', width: 64 },
        { title: 'Hàng hóa', key: 'product', render: (_: unknown, row: LineProgress) => <span>{row.productName}{row.lotCode && <span className="block text-text-secondary">Lô {row.lotCode}</span>}</span> },
        { title: 'Muốn mua', key: 'ordered', align: 'right' as const, render: (_: unknown, row: LineProgress) => qty(row.orderedQtyBase, row) },
        { title: 'Đã giao thực tế', key: 'delivered', align: 'right' as const, render: (_: unknown, row: LineProgress) => qty(row.deliveredQtyBase, row) },
        { title: 'Còn phải giao', key: 'remaining', align: 'right' as const, render: (_: unknown, row: LineProgress) => qty(row.remainingQtyBase, row) },
        { title: 'Đang giữ cho yêu cầu', key: 'reserved', align: 'right' as const, render: (_: unknown, row: LineProgress) => qty(row.reservedQtyBase, row) },
        { title: 'Còn trong kho (lô)', key: 'available', align: 'right' as const, render: (_: unknown, row: LineProgress) => qty(row.availableQtyBase, row) },
        { title: 'Thiếu', key: 'shortage', align: 'right' as const, render: (_: unknown, row: LineProgress) => Number(row.shortageQtyBase) > 0 ? <Tag color="error">{formatQuantity(inUnit(row.shortageQtyBase, row.baseUnitsPerUnit), row.enteredUnit)}</Tag> : <Tag color="success">Đủ hàng</Tag> },
        { title: 'Phiếu xuất', key: 'issues', render: (_: unknown, row: LineProgress) => row.issues.length ? <ul className="m-0 list-none p-0">{row.issues.map(i => <li key={i.id + row.lineId}><Link className="font-mono" to={'/goods-issues/' + encodeURIComponent(i.id)}>{i.documentNo}</Link>{', '}{formatQuantity(i.qtyBase, row.baseUnit)}</li>)}</ul> : <span className="text-text-secondary">Chưa có</span> },
      ]}/>
    </section>;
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
    return <section className="space-y-2">{doc.source?.referenceNo && <p>Mã đơn yêu cầu của khách: <span className="font-mono">{doc.source.referenceNo}</span></p>}{doc.evidence?.map(e => <Button key={e.id} loading={isFetching} onClick={async () => { setError(''); setDownload(undefined); try {
        setDownload(await load({ id: doc.id, evidenceId: e.id }, false).unwrap());
    }
    catch (err) {
        setError(errorText(err));
    } }}>{e.originalName}</Button>)}{download && <p><a href={download.url} target="_blank" rel="noopener noreferrer">Mở ảnh chứng từ nguồn</a>, Hiệu lực đến {new Date(download.expiresAt).toLocaleTimeString('vi-VN')}</p>}{error && <Alert type="error" message={error}/>}</section>;
}
function ExecutionHistory({ doc }: { doc: Document }) {
    return <section className="space-y-3"><h2 className="text-lg font-semibold">Lịch sử thực hiện</h2>{doc.goodsIssues?.map(d => <details key={d.id}><summary>{d.documentNo}, phiếu xuất, {labels[d.workflowStatus] || d.workflowStatus}</summary><Link to={'/goods-issues/' + encodeURIComponent(d.id)}>Xem phiếu xuất</Link><Lines items={d.items}/></details>)}{doc.deliveryConfirmations?.map(d => <details key={d.id}><summary>{d.documentNo}, khách nhận, {labels[d.workflowStatus] || d.workflowStatus}</summary><Lines items={d.items}/></details>)}{doc.failedDeliveryReceipts?.map(d => <details key={d.id}><summary>{d.documentNo}, nhập lại hàng chưa giao, {labels[d.workflowStatus] || d.workflowStatus}</summary><Link to={'/receipts/' + encodeURIComponent(d.id)}>Xem phiếu nhập</Link><Lines items={d.items}/></details>)}{doc.paymentConfirmations?.map(d => <p key={d.id || d._id}>Xác nhận tiền bên ngoài, {labels[d.workflowStatus] || d.workflowStatus}{d.confirmedAt ? ', ' + formatDateTimeVi(d.confirmedAt) : ''}</p>)}{!doc.goodsIssues?.length && !doc.deliveryConfirmations?.length && !doc.failedDeliveryReceipts?.length && !doc.paymentConfirmations?.length && <p>Chưa có chứng từ thực hiện.</p>}</section>;
}
export function SalesOrderPage() {
    const canReturn = useHasPermission('customer_return:create');
    const { id = '' } = useParams(), query = useExecutionDocumentQuery({ resource: '/sales-orders', id }), edit = useHasPermission('sales_order:update'), issue = useHasPermission('goods_issue:post'), cancelScheduled = useHasPermission('sales_order:cancel');
    const [mode, setMode] = useState('');
    const doc = query.data;
    if (query.error)
        return <Alert type="error" message={errorText(query.error)}/>;
    if (!doc)
        return <p>Đang tải đơn…</p>;
    const schedule = doc.deliverySchedule;
    const opts = doc.items.map(i => ({ value: i._id, label: i.productNameSnapshot + ', ' + i.qtyBase }));
    const progress = doc.lineProgress ?? [], references = doc.references ?? [];
    const shortages = progress.filter(row => Number(row.shortageQtyBase) > 0);
    // The stored shortage note is replaced by the live shortage computed from current stock.
    const showNote = doc.note && !(doc.lineProgress && /^Chưa đủ hàng khả dụng/.test(doc.note));
    return <main className="operations-page p-6 space-y-4"><Button to="/orders">Yêu cầu mua hàng của khách</Button><h1 className="text-2xl font-semibold">{doc.documentNo} <Tag>{labels[doc.workflowStatus] || doc.workflowStatus}</Tag></h1><SalesInvoice doc={doc} status={labels[doc.workflowStatus] || doc.workflowStatus}/><ExcelDocumentExportButton document={doc} title={doc.documentNo}/><p>{doc.header.customerName || doc.header.recipientName}, {doc.header.customerPhone || doc.header.recipientPhone}</p><p>{doc.header.deliveryAddressSnapshot}</p><Alert type="info" message={schedule ? "Xuất kho theo lệnh giao của từng lần giao dự kiến." : "Yêu cầu mua hàng của khách → Phiếu xuất kho. Sales xác nhận khách đã nhận trên phiếu xuất theo chứng cứ bên ngoài hệ thống."}/><SourceEvidence doc={doc}/><Lines items={doc.items} currencyCode={doc.currencyCode}/><div className="flex gap-3">{schedule && edit && doc.canEdit && mode !== 'edit-request' && <Button onClick={() => setMode('edit-request')}>Sửa yêu cầu</Button>}{schedule && cancelScheduled && doc.workflowStatus === "OPEN" && <Button onClick={() => setMode("cancel-schedule")}>Hủy đơn và lịch giao</Button>}{!schedule && edit && <><Button onClick={() => setMode('edit')}>Sửa phần còn lại</Button><Button onClick={() => setMode('cancel')}>Hủy phần còn lại</Button></>}{issue && doc.workflowStatus !== 'CANCELLED' && progress.some(row => Number(row.remainingQtyBase) > 0) || !schedule && issue ? <Button to={'/goods-issues/create?salesOrderId=' + encodeURIComponent(id)}>Lập phiếu xuất kho</Button> : null}</div>
 {showNote && <Alert type="warning" message={doc.note}/>}
 {!!shortages.length && <Alert type="warning" message="Kho chưa đủ hàng cho yêu cầu này. Chủ cửa hàng và Kế toán đã được báo để nhập bổ sung." description={<ul className="m-0 pl-5">{shortages.map(row => <li key={row.lineId}>{row.productName}{row.lotCode ? `, lô ${row.lotCode}` : ''}: thiếu {formatQuantity(inUnit(row.shortageQtyBase, row.baseUnitsPerUnit), row.enteredUnit)} ({formatQuantity(row.shortageQtyBase, row.baseUnit)})</li>)}</ul>}/>}
 {canReturn && progress.some(row => row.issues.length > 0) && <Button to={`/returns/create?salesOrderId=${encodeURIComponent(id)}`}>Tạo đề nghị khách trả hàng</Button>}
 {schedule && doc.workflowStatus === 'OPEN' && !!references.length && <Alert type="info" message="Đã có chứng từ tham chiếu nên yêu cầu bị khóa sửa." description={<ul className="m-0 pl-5">{references.map(r => <li key={r.type + r.id}>{r.label} <Link className="font-mono" to={r.path}>{r.documentNo}</Link>, {labels[r.workflowStatus] || r.workflowStatus}</li>)}</ul>}/>}
 {!!progress.length && <LineProgressTable rows={progress}/>}
 {schedule && mode === 'edit-request' && doc.canEdit && <><EditSalesOrderForm doc={doc} onDone={() => setMode('')}/><Button variant="ghost" onClick={() => setMode('')}>Đóng form sửa</Button></>}
 {schedule && <section className="space-y-2"><h2>Lịch giao dự kiến, {schedule.documentNo}</h2>
 <ul>{schedule.deliveries.map(delivery => <li key={delivery.id}>Lần {delivery.seq}, {new Date(delivery.plannedOn).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}, {delivery.warehouseName || 'Kho chưa xác định'}, {({ PLANNED: 'Dự kiến', DO_CREATED: 'Đã lập lệnh giao', ON_HOLD: 'Tạm dừng', ISSUED: 'Đã xuất kho', HANDED_OVER: 'Đã bàn giao', CANCELLED: 'Đã hủy' } as Record<string, string>)[delivery.status] || delivery.status}</li>)}</ul></section>}
 {schedule && mode === 'cancel-schedule' && <ActionForm title="Xác nhận hủy đơn và lịch giao" url={`/sales-orders/${id}/cancel`} version={doc.version} onDone={() => setMode('')}><Field name="reason" label="Lý do hủy"/></ActionForm>}
 {!schedule && mode === 'edit' && <ActionForm key={'edit' + doc.version} title="Lưu thay đổi" url={`/sales-orders/${id}/update-remainder`} version={doc.version} onDone={() => setMode('')} prepare={v => ({ reason: v.reason, lines: [{ lineId: v.lineId, quantity: v.quantity, ...(v.unitSellingPrice ? { unitSellingPrice: v.unitSellingPrice } : {}) }] })}><Field name="lineId" label="Dòng cần sửa" options={opts}/><Field name="quantity" label="Tổng lượng mới của dòng (đơn vị bán)"/><Form.Item name="unitSellingPrice" label={`Giá mới${doc.currencyCode ? ` (${currencyLabel(doc.currencyCode)})` : ''} (chỉ khi chưa lập phiếu xuất)`}><Input /></Form.Item><Field name="reason" label="Lý do"/></ActionForm>}
 {!schedule && mode === 'cancel' && <ActionForm key={'cancel' + doc.version} title="Xác nhận hủy phần còn lại" url={`/sales-orders/${id}/cancel-remainder`} version={doc.version} onDone={() => setMode('')} prepare={v => ({ reason: v.reason, lines: [{ lineId: v.lineId, qtyBase: v.qtyBase, ...(v.reopeningReceiptLineId ? { reopeningReceiptLineId: v.reopeningReceiptLineId } : {}) }] })}><Form.Item name="reopeningReceiptLineId" label="Nguồn hàng chưa giao đã nhập lại (nếu hủy phần này)"><Select allowClear options={doc.reopenedSources?.map(r => ({ value: r.receiptLineId, label: r.receiptDocumentNo + ', còn ' + r.availableQtyBase }))}/></Form.Item><Field name="lineId" label="Dòng cần hủy" options={opts}/><Field name="qtyBase" label="Lượng hủy theo đơn vị gốc"/><Field name="reason" label="Lý do"/></ActionForm>}
 {!!doc.cancellations?.length && <section><h2>Lịch sử hủy</h2>{doc.cancellations.map((c, i) => <p key={i}>{c.cancelledQtyBase}, {c.reason}</p>)}</section>}
 <ExecutionHistory doc={doc}/>
 </main>;
}
export function OutboundOrderPage() {
    const { id = '' } = useParams(), query = useExecutionDocumentQuery({ resource: '/outbound-deliveries', id }), allowed = useHasPermission('goods_issue:create');
    const doc = query.data;
    if (query.error) return <Alert type="error" message={errorText(query.error)}/>;
    if (!doc) return <p>Đang tải lệnh giao…</p>;
    return <main className="operations-page p-6 space-y-4"><Button to="/outbound-deliveries">Lệnh giao</Button><h1 className="text-2xl font-semibold">{doc.documentNo}</h1><p>{doc.header.recipientName}, {doc.header.recipientPhone}, {doc.header.deliveryAddress}</p><Lines items={doc.items}/>{doc.salesOrder && <Link to={'/orders/' + encodeURIComponent(doc.salesOrder.id)}>Yêu cầu mua hàng của khách: {doc.salesOrder.documentNo}</Link>}{doc.issueRequest && <p>Yêu cầu xuất: {doc.issueRequest.documentNo}</p>}<ExecutionHistory doc={doc}/><h2>Nhiệm vụ soạn</h2>{doc.tasks?.map(t => <p key={t.id}><Link to={'/picking-tasks/' + encodeURIComponent(t.id)}>{t.documentNo}</Link></p>)}{allowed && !['CANCELLED', 'COMPLETED', 'CLOSED', 'DELIVERED'].includes(doc.workflowStatus) && <Button to={'/goods-issues/create?deliveryOrderId=' + encodeURIComponent(id)}>Tạo phiếu xuất kho</Button>}</main>;
}
export function PickingTaskPage() {
    const { id = '' } = useParams(), query = useExecutionDocumentQuery({ resource: '/picking-tasks', id }), allowed = useHasPermission('picking_task:confirm');
    const doc = query.data;
    if (query.error)
        return <Alert type="error" message={errorText(query.error)}/>;
    if (!doc)
        return <p>Đang tải nhiệm vụ…</p>;
    return <main className="operations-page p-6 space-y-4"><Button to="/picking-tasks">Nhiệm vụ soạn</Button><h1 className="text-2xl font-semibold">{doc.documentNo}, {labels[doc.workflowStatus] || doc.workflowStatus}</h1><p>Xác nhận lượng thực tế đã chuyển ra tập kết. Bước này chưa ghi xuất bán.</p><Lines items={doc.items}/>{allowed && ['OPEN', 'PARTIAL'].includes(doc.workflowStatus) && <ActionForm key={doc.version} title="Xác nhận soạn thực tế" url={`/picking-tasks/${id}/confirm`} version={doc.version} prepare={v => ({ lines: [{ lineId: v.lineId, qtyBase: v.qtyBase }] })}><Field name="lineId" label="Dòng soạn" options={doc.items.map(i => ({ value: i._id, label: `${i.productNameSnapshot}, kế hoạch ${i.qtyBase}, đã soạn ${i.actualQtyBase || '0'}` }))}/><Field name="qtyBase" label="Lượng vừa soạn thêm (đơn vị gốc)"/></ActionForm>}</main>;
}
