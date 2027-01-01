import { useAccessibleHref } from '@app/useAccessibleHref';
import { useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Button, Form, Input, Modal, Select, Table } from '@shared/ui';
import { PageContainer, PageHeader, SectionCard } from '@shared/components';
import { IssueVoucher } from './IssueVoucher';
import { ExcelDocumentExportButton } from '@shared/components/ExcelExportButton';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { EvidenceUpload, RecordPicker, receiptPortions, receiptPackagingOptions, useWorkflowCommandMutation, volumeError } from '@features/return-workflows';
import { useDirectIssueOptionsQuery, useUpdateGoodsIssueMutation, type DirectOptions, type GoodsIssue, type IssueItem } from './api';
import { addDecimal, compareDecimal } from '@shared/lib/decimal';
import { useUnitName } from '@shared/lib/useUnitName';
import { errorText, issuePath, dateLabel } from './presentation';
import { convertedQuantity, quantityError } from './QuantityField';

const required = [{ required: true, message: 'Vui lòng nhập thông tin.' }];
const qtyRules = [...required, { validator: async (_: unknown, value: string) => { const error = quantityError(value || ''); if (error) throw new Error(error); } }];
const localDateTimeNow = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 19);
};
type CreateValues = { salesOrderId: string; warehouseId: string; note?: string; lines: { salesOrderLineId?: string; sourceBalanceId?: string; quantity?: string }[] };
type DirectLine = DirectOptions['orders'][number]['lines'][number];
/** Line quantity in its own unit (cartons) from base units. */
const inLineUnit = (qtyBase: string, line?: DirectLine) => {
  const per = Number(line?.baseUnitsPerUnit || '1'), value = Number(qtyBase) / per;
  return Number.isFinite(value) && per > 0 ? String(Number(value.toFixed(6))) : qtyBase;
};
const toBase = (quantity: string | undefined, line?: DirectLine) => convertedQuantity(quantity || '', line?.baseUnitsPerUnit || '1');

/**
 * Sales goods issue from a customer purchase request (26/11/2026): pick the request, see what is still to deliver
 * and issue at most that much now; the rest stays open for later issues, so the request is delivered in one or more rounds.
 */
export function DirectIssueForm({ setLocked, reasonSelector }: { setLocked: (value: boolean) => void; reasonSelector?: ReactNode }) {
  const unitName = useUnitName();
  const lineUnit = (line?: DirectLine) => unitName(line?.enteredUnit || line?.unit) || 'đơn vị gốc';
  const query = useDirectIssueOptionsQuery(), [params] = useSearchParams(), navigate = useNavigate();
  const [form] = Form.useForm<CreateValues>(), [mutate, state] = useWorkflowCommandMutation(), retry = useRetryableCommand(), [error, setError] = useState('');
  const orderId = Form.useWatch('salesOrderId', form), warehouseId = Form.useWatch('warehouseId', form), lines = Form.useWatch('lines', form) as CreateValues['lines'] | undefined;
  const order = query.currentData?.orders.find(o => o.id === orderId), locked = state.isLoading || retry.uncertain;
  const sources = (line?: DirectLine) => (query.currentData?.stockSources ?? []).filter(b => b.warehouseId === warehouseId && b.productId === line?.productId && (!line?.lotId || b.lotId === line.lotId))
    .map(b => ({ ...b, usable: addDecimal(b.availableQtyBase, line?.heldByBalance?.[b.id] ?? '0') })).filter(b => compareDecimal(b.usable, '0') > 0);
  /** One row per open line, full remainder by default; lower it to deliver in several rounds. */
  const fill = (id?: string, warehouse?: string) => {
    const picked = query.currentData?.orders.find(o => o.id === id);
    form.setFieldValue('lines', picked ? picked.lines.map(line => {
      const first = (query.currentData?.stockSources ?? []).find(b => b.warehouseId === warehouse && b.productId === line.productId && (!line.lotId || b.lotId === line.lotId) && compareDecimal(addDecimal(b.availableQtyBase, line.heldByBalance?.[b.id] ?? '0'), '0') > 0);
      return { salesOrderLineId: line.id, sourceBalanceId: first?.id, quantity: inLineUnit(line.remainingQtyBase, line) };
    }) : []);
  };
  const plannedFor = (lineId?: string) => (lines ?? []).filter(row => row?.salesOrderLineId === lineId).reduce((total, row) => addDecimal(total, toBase(row?.quantity, order?.lines.find(l => l.id === lineId)) ?? '0'), '0');
  const submit = async (values: CreateValues) => {
    if (!order && !retry.uncertain) return;
    try {
      setError(''); setLocked(true);
      const body = { salesOrderId: values.salesOrderId, warehouseId: values.warehouseId, note: values.note || undefined, expectedVersion: order?.version || 1, idempotencyKey: crypto.randomUUID(),
        lines: values.lines.map(row => ({ salesOrderLineId: row.salesOrderLineId, sourceBalanceId: row.sourceBalanceId, qtyBase: toBase(row.quantity, order?.lines.find(l => l.id === row.salesOrderLineId)) })) };
      const result = await retry.run('create', body, payload => mutate({ path: 'goods-issues', body: payload }).unwrap()) as { data: { id: string } };
      setLocked(false); navigate(issuePath(result.data.id));
    } catch (cause) { setError(errorText(cause)); const status = (cause as {status?: number}).status; setLocked(!(typeof status === 'number' && status < 500)); }
  };
  if (query.error && !retry.uncertain) return <Alert type="error" title="Chưa tải được yêu cầu mua hàng của khách và tồn kho." action={<Button onClick={() => void query.refetch()}>Thử lại</Button>} />;
  return <Form className="space-y-6" form={form} layout="vertical" disabled={locked} onFinish={submit} initialValues={{ salesOrderId: params.get('salesOrderId') || undefined, lines: [] }}>
    <SectionCard title="Yêu cầu mua hàng của khách và kho xuất"><div className="grid grid-cols-1 gap-x-6 lg:grid-cols-2">
      {reasonSelector}
      <Form.Item name="salesOrderId" label="Yêu cầu khách" rules={required}><Select aria-label="Yêu cầu khách" loading={query.isFetching} showSearch optionFilterProp="label" placeholder="Chọn yêu cầu còn hàng phải giao" options={query.currentData?.orders.map(o => ({ value: o.id, label: [o.documentNo, o.customerName].filter(Boolean).join(', ') }))} onChange={(id: string) => fill(id, warehouseId)} /></Form.Item>
      <Form.Item name="warehouseId" label="Kho xuất" rules={required}><Select aria-label="Kho xuất" options={query.currentData?.warehouses.map(w => ({ value: w.id, label: `${w.code}, ${w.name}` }))} onChange={(id: string) => fill(orderId, id)} /></Form.Item>
    </div>
    {query.currentData?.orders.length === 0 && <Alert type="info" title="Chưa có yêu cầu mua hàng của khách còn hàng phải giao." />}
    <p className="text-text-secondary">Mỗi phiếu xuất là một đợt giao. Xuất ít hơn số còn lại thì phần còn lại chờ đợt sau. Tạo nháp chưa trừ tồn; ghi xuất mới trừ tồn.</p></SectionCard>
    {order && <SectionCard title="Hàng xuất đợt này"><Form.List name="lines" rules={[{ validator: async (_, rows: CreateValues['lines']) => {
      if (!rows?.length) throw new Error('Thêm ít nhất một dòng xuất.');
      for (const line of order.lines) if (compareDecimal(plannedFor(line.id), line.remainingQtyBase) > 0) throw new Error(`${line.name}: tổng xuất vượt số còn phải giao (${inLineUnit(line.remainingQtyBase, line)} ${lineUnit(line)}).`);
    } }]}>{(fields, { add, remove }, { errors }) => <div className="space-y-4">
      <Table rowKey="key" size="small" pagination={false} dataSource={fields} scroll={{ x: 'max-content' }} columns={[
        { title: 'Dòng yêu cầu', key: 'line', width: 280, render: (_: unknown, field) => <Form.Item name={[field.name, 'salesOrderLineId']} className="mb-0" rules={required}><Select aria-label={`Dòng yêu cầu ${field.name + 1}`} options={order.lines.map(l => ({ value: l.id, label: [l.name, l.lotCode && `lô ${l.lotCode}`].filter(Boolean).join(', ') }))} onChange={() => form.setFieldValue(['lines', field.name, 'sourceBalanceId'], undefined)} /></Form.Item> },
        { title: 'Còn phải giao', key: 'remaining', align: 'right' as const, render: (_: unknown, field) => { const line = order.lines.find(l => l.id === lines?.[field.name]?.salesOrderLineId); return line ? <span className="whitespace-nowrap tabular-nums">{inLineUnit(line.remainingQtyBase, line)} {lineUnit(line)}<span className="block text-text-secondary">{line.remainingQtyBase} {line.unit}</span></span> : '—'; } },
        { title: 'Vị trí lấy hàng', key: 'source', width: 260, render: (_: unknown, field) => { const line = order.lines.find(l => l.id === lines?.[field.name]?.salesOrderLineId); return <Form.Item name={[field.name, 'sourceBalanceId']} className="mb-0" rules={[{ required: true, message: 'Chọn vị trí lấy hàng' }]}><Select aria-label={`Vị trí lấy hàng ${field.name + 1}`} disabled={!line || !warehouseId} placeholder={warehouseId ? 'Chọn vị trí' : 'Chọn kho trước'} options={sources(line).map(b => ({ value: b.id, label: `${b.label.split(' · ').slice(0, 2).join(' · ')}, dùng được ${b.usable} ${line?.unit ?? ''}` }))} /></Form.Item>; } },
        { title: 'Xuất đợt này', key: 'quantity', width: 200, render: (_: unknown, field) => { const line = order.lines.find(l => l.id === lines?.[field.name]?.salesOrderLineId); return <Form.Item name={[field.name, 'quantity']} className="mb-0" dependencies={[['lines', field.name, 'salesOrderLineId'], ['lines', field.name, 'sourceBalanceId']]} extra={line && toBase(lines?.[field.name]?.quantity, line) ? `= ${toBase(lines?.[field.name]?.quantity, line)} ${line.unit}` : undefined} rules={[{ required: true, message: 'Nhập số lượng' }, { validator: async (_r, value: string) => {
          const message = quantityError(value || ''); if (message) throw new Error(message);
          const base = toBase(value, line); if (!base) throw new Error('Số lượng không quy đổi chính xác sang đơn vị gốc.');
          if (line && compareDecimal(base, line.remainingQtyBase) > 0) throw new Error(`Tối đa ${inLineUnit(line.remainingQtyBase, line)} ${lineUnit(line)}.`);
          const source = sources(line).find(b => b.id === lines?.[field.name]?.sourceBalanceId);
          if (source && compareDecimal(base, source.usable) > 0) throw new Error(`Vị trí này chỉ còn ${source.usable} ${line?.unit ?? ''}.`);
        } }]}><Input aria-label={`Số lượng xuất ${field.name + 1}`} inputMode="decimal" className="text-right" suffix={<span className="text-text-secondary">{lineUnit(line)}</span>} /></Form.Item>; } },
        { title: '', key: 'remove', width: 72, render: (_: unknown, field) => <Button variant="ghost" size="sm" aria-label={`Bỏ dòng xuất ${field.name + 1}`} onClick={() => remove(field.name)}>Bỏ</Button> },
      ]} />
      <Button variant="outline" size="sm" disabled={fields.length >= 100} onClick={() => add({})}>Thêm dòng lấy ở vị trí khác</Button>
      <Form.ErrorList errors={errors} />
    </div>}</Form.List></SectionCard>}
    <Form.Item name="note" label="Ghi chú"><Input.TextArea maxLength={2000} /></Form.Item>
    {error && <Alert type="error" title={error} />}{retry.uncertain && <Alert type="warning" title="Chưa rõ kết quả. Thử lại giữ nguyên mã thao tác." />}
    <Button htmlType={retry.uncertain ? 'button' : 'submit'} onClick={retry.uncertain ? () => void submit(form.getFieldsValue()) : undefined} loading={state.isLoading}>Tạo phiếu xuất nháp</Button>
  </Form>;
}

/**
 * Draft: change the quantity to issue. After the driver handover and before completion: record what the customer
 * really takes (26/11/2026). Quantities are in base units, as stored on the issue lines.
 */
type EditRow = IssueItem & { unconfirmedQtyBase?: string; saleUnitName?: string; baseUnitsPerSaleUnit?: string };
/** Base quantity shown in the request's unit (cartons). */
const inCartons = (qtyBase: string, row: EditRow) => {
  const per = Number(row.baseUnitsPerSaleUnit || '1'), value = Number(qtyBase) / per;
  return Number.isFinite(value) && per > 0 ? String(Number(value.toFixed(6))) : qtyBase;
};
function DirectQuantityEditor({ doc, refresh }: { doc: GoodsIssue; refresh: () => void }) {
  const unitName = useUnitName();
  const draft = doc.workflowStatus === 'DRAFT';
  const [update, updateState] = useUpdateGoodsIssueMutation(), [mutate, state] = useWorkflowCommandMutation(), retry = useRetryableCommand();
  const [values, setValues] = useState<Record<string, string>>({}), [error, setError] = useState(''), [saved, setSaved] = useState('');
  const rows = doc.items as EditRow[];
  const unit = (row: EditRow) => unitName(row.saleUnitName || row.baseUnitSnapshot) || 'đơn vị gốc';
  // Quantities are typed in cartons; the lines store base units.
  const current = (row: EditRow) => values[row._id] ?? inCartons(draft ? row.qtyBase : row.deliveredQtyBase ?? row.unconfirmedQtyBase ?? row.issuedQtyBase, row);
  const base = (row: EditRow) => { const value = current(row); return value === '0' && !draft ? '0' : convertedQuantity(value, row.baseUnitsPerSaleUnit || '1'); };
  const busy = updateState.isLoading || state.isLoading || retry.uncertain;
  const save = async () => {
    const lines = rows.map(row => ({ lineId: row._id, qtyBase: base(row) }));
    if (rows.some(row => quantityError(current(row)) && !(current(row) === '0' && !draft)) || lines.some(line => !line.qtyBase)) { setError('Kiểm tra lại số lượng các dòng.'); return; }
    try {
      setError(''); setSaved('');
      const command = { expectedVersion: doc.version, idempotencyKey: crypto.randomUUID() };
      if (draft) await retry.run('update', { ...command, note: doc.note ?? '', lines }, payload => update({ id: doc.id, body: payload as typeof payload & { lines: { lineId: string; qtyBase: string }[] } }).unwrap());
      else await retry.run('delivered', { ...command, lines }, payload => mutate({ path: `goods-issues/${encodeURIComponent(doc.id)}/delivered-quantities`, body: payload }).unwrap());
      setValues({}); setSaved(draft ? 'Đã lưu số lượng xuất.' : 'Đã lưu số lượng thực giao.'); refresh();
    } catch (cause) { setError(errorText(cause)); }
  };
  return <SectionCard title={draft ? 'Sửa số lượng xuất' : 'Số lượng thực giao cho khách'}>
    <p className="text-text-secondary">{draft ? 'Phiếu nháp chưa trừ tồn. Không vượt số còn phải giao của yêu cầu và tồn của vị trí.' : 'Hàng đã rời kho cùng tài xế. Nếu khách không lấy hết, sửa số lượng khách thực nhận; phần còn lại được nhập lại kho khi bấm Hoàn tất.'}</p>
    <Table<EditRow> rowKey="_id" size="small" dataSource={rows} pagination={false} scroll={{ x: 'max-content' }} columns={[
      { title: 'Sản phẩm / Lô', render: (_, i) => <span>{i.productNameSnapshot}<span className="block text-text-secondary">{i.lotLabel}</span></span> },
      { title: draft ? 'Đang lập' : 'Đã bàn giao', align: 'right' as const, render: (_, i) => { const qty = draft ? i.qtyBase : i.unconfirmedQtyBase ?? i.issuedQtyBase; return <span className="whitespace-nowrap tabular-nums">{inCartons(qty, i)} {unit(i)}<span className="block text-text-secondary">{qty} {i.baseUnitSnapshot}</span></span>; } },
      { title: draft ? 'Số lượng xuất' : 'Khách thực nhận', render: (_, i) => <div><Input aria-label={`${draft ? 'Số lượng xuất' : 'Khách thực nhận'} ${i.productNameSnapshot}`} inputMode="decimal" className="text-right" disabled={busy} value={current(i)} suffix={<span className="text-text-secondary">{unit(i)}</span>} onChange={e => setValues(v => ({ ...v, [i._id]: e.target.value }))} /><span className="block text-right text-text-secondary">{base(i) ? `= ${base(i)} ${i.baseUnitSnapshot}` : 'Không quy đổi chính xác sang đơn vị gốc'}</span></div> },
    ]} />
    {error && <Alert type="error" title={error} />}{saved && <Alert type="success" title={saved} />}
    <Button className="mt-3" loading={busy} onClick={() => void save()}>{draft ? 'Lưu số lượng xuất' : 'Lưu số lượng thực giao'}</Button>
  </SectionCard>;
}

type Action = 'post' | 'cancel' | 'customer-receipt' | 'receive-undelivered' | 'complete';
type Values = { packagingState?: string; measuredVolumeMm3?: string; recipientName?: string; receivedAt?: string; reason?: string; evidenceId?: string; lineId?: string; qtyBase?: string; locationId?: string; qualityCode?: string };
export function DirectIssueWorkspace({ doc, refresh, readError }: { doc: GoodsIssue; refresh: () => void; readError?: boolean }) {
  const [action, setAction] = useState<Action>(), [form] = Form.useForm<Values>(), [review, setReview] = useState<Values>();
  const [mutate, state] = useWorkflowCommandMutation(), retry = useRetryableCommand(), [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const title: Record<Action, string> = { post: 'Bàn giao cho tài xế', cancel: 'Hủy phiếu nháp', 'customer-receipt': 'Xác nhận khách đã nhận', 'receive-undelivered': 'Nhận lại hàng chưa giao', complete: 'Hoàn tất' };
  const accessibleHref = useAccessibleHref();
  const requestHref = doc.salesOrder && accessibleHref('/orders/' + encodeURIComponent(doc.salesOrder.id));
  const packaging = Form.useWatch('packagingState', form), quality = Form.useWatch('qualityCode', form), lineId = Form.useWatch('lineId', form);
  const selected = doc.items.find(i => i._id === lineId);
  const stockAction = action === 'post' || action === 'receive-undelivered';
  const submit = async (values: Values) => {
    if (!action) return;
    const base = { expectedVersion: doc.version, idempotencyKey: crypto.randomUUID() };
    const body = action === 'post' ? { ...base, recipientName: values.recipientName } : action === 'complete' ? base : action === 'cancel' ? { ...base, reason: values.reason } : {
      ...base, evidenceIds: [values.evidenceId], ...(action === 'customer-receipt' ? { recipientName: values.recipientName, receivedAt: new Date(values.receivedAt!).toISOString() } : { reason: values.reason }),
      lines: [{ lineId: values.lineId, qtyBase: values.qtyBase, ...(action === 'receive-undelivered' && { locationId: values.locationId, qualityCode: values.qualityCode, portions: receiptPortions(values.packagingState, values.qtyBase!, values.measuredVolumeMm3) }) }],
    };
    try {
      setError(''); await retry.run(action, body, payload => mutate({ path: `goods-issues/${encodeURIComponent(doc.id)}/${action}`, body: payload }).unwrap());
      setReview(undefined); setAction(undefined); form.resetFields(); setSuccess('Đã lưu thao tác.'); refresh();
    } catch (cause) { setError(errorText(cause)); }
  };
  return <PageContainer><PageHeader title={doc.documentNo} subtitle={`${doc.warehouse.name}, ${doc.header.completedAt ? 'Hoàn tất' : doc.workflowStatus === 'POSTED' ? 'Đang giao cho khách' : doc.workflowStatus === 'CANCELLED' ? 'Đã hủy' : 'Nháp'}`} extra={<><Button variant="outline" to="/goods-issues">Danh sách phiếu xuất</Button><IssueVoucher doc={doc} /><ExcelDocumentExportButton document={doc} title={doc.documentNo} /></>} />
    {doc.salesOrder && requestHref && <Button variant="outline" to={requestHref}>Yêu cầu mua hàng của khách: {doc.salesOrder.documentNo}</Button>}
    {doc.header.issuedToName && <p>Tài xế nhận hàng: {doc.header.issuedToName}, {dateLabel(doc.postedAt)}</p>}{doc.header.completedAt && <Alert type="success" title={`Phiếu đã hoàn tất lúc ${dateLabel(doc.header.completedAt)}, không sửa được nữa.`} />}
    <Alert type="info" title="Bàn giao cho tài xế thì hàng rời kho và đang tới tay khách. Trước khi Hoàn tất vẫn sửa được số lượng khách thực nhận; Hoàn tất thì khóa phiếu." />
    {readError && <Alert type="warning" title="Chưa tải được bản mới nhất. Hãy làm mới trước thao tác tiếp theo." />}{success && <Alert type="success" title={success} />}
    <SectionCard title="Số lượng theo dòng"><Table<IssueItem & { customerReceivedQtyBase?: string; undeliveredReturnedQtyBase?: string; unconfirmedQtyBase?: string }> rowKey="_id" dataSource={doc.items} pagination={false} scroll={{ x: 'max-content' }} columns={[
      { title: 'Sản phẩm / Lô', render: (_, i) => <div>{i.productNameSnapshot}<p>{i.lotLabel}, {i.sourceLocations.join(', ')}</p></div> },
      ...([['qtyBase', 'Phiếu xuất'], ['issuedQtyBase', 'Đã xuất'], ['customerReceivedQtyBase', 'Khách đã nhận'], ['undeliveredReturnedQtyBase', 'Chưa giao đã nhập lại'], ['unconfirmedQtyBase', 'Chưa xác nhận']] as const).map(([key, label]) => ({ title: label, align: 'right' as const, render: (_: unknown, i: IssueItem & Record<string, unknown>) => `${i[key] || '0'} ${i.baseUnitSnapshot}` })),
    ]} /></SectionCard>
    {(doc.capabilities.canEdit || doc.capabilities.canSetDelivered) && <DirectQuantityEditor key={doc.version} doc={doc} refresh={refresh} />}
    <div className="flex flex-wrap gap-3">{([['post', doc.capabilities.canPost], ['complete', doc.capabilities.canComplete], ['cancel', doc.capabilities.canCancel], ['customer-receipt', doc.capabilities.canConfirmCustomer], ['receive-undelivered', doc.capabilities.canReceiveUndelivered]] as const).filter(([, can]) => can).map(([a]) => <Button key={a} disabled={state.isLoading || retry.uncertain} onClick={() => { form.resetFields(); if (a === 'customer-receipt') form.setFieldValue('receivedAt', localDateTimeNow()); setAction(a); setError(''); }}>{title[a]}</Button>)}<Button variant="outline" onClick={refresh}>Làm mới</Button></div>
    {action && <SectionCard title={title[action]}><Form form={form} layout="vertical" className="space-y-4" disabled={state.isLoading || retry.uncertain} onFinish={values => action === 'post' ? void submit(values) : setReview(values)}>
      {['post', 'customer-receipt'].includes(action) && <Form.Item name="recipientName" label={action === 'post' ? 'Tên tài xế' : 'Khách / người nhận thực tế'} rules={required}><Input maxLength={160} /></Form.Item>}
      {action === 'customer-receipt' && <Form.Item name="receivedAt" label="Thời điểm khách nhận" help="Mặc định là thời điểm hiện tại; thời điểm khách nhận phải sau khi ghi xuất kho." rules={required}><Input type="datetime-local" step={1} /></Form.Item>}
      {['cancel', 'receive-undelivered'].includes(action) && <Form.Item name="reason" label="Lý do" rules={required}><Input.TextArea maxLength={2000} /></Form.Item>}
      {['customer-receipt', 'receive-undelivered'].includes(action) && <>
        <Form.Item name="lineId" label="Dòng phiếu xuất" rules={required}><Select aria-label="Dòng phiếu xuất" options={doc.items.map(i => ({ value: i._id, label: `${i.productNameSnapshot}, ${i.lotLabel}` }))} /></Form.Item>
        <Form.Item name="qtyBase" label={`Số lượng (${selected?.baseUnitSnapshot || 'đơn vị gốc'})`} rules={qtyRules}><Input inputMode="decimal" /></Form.Item>
        {action === 'receive-undelivered' && <><Form.Item name="qualityCode" label="Phẩm cấp thực nhận" rules={required}><Select aria-label="Phẩm cấp thực nhận" onChange={() => form.setFieldValue('locationId', undefined)} options={[{ value: 'GOOD', label: 'Đạt' }, { value: 'DAMAGED', label: 'Hỏng' }, { value: 'BLOCKED', label: 'Bị chặn' }]} /></Form.Item>
          <Form.Item name="packagingState" label="Bao bì thực nhận" rules={required}><Select aria-label="Bao bì thực nhận" options={[...receiptPackagingOptions]} /></Form.Item>
          {packaging && packaging !== 'SEALED' && <Form.Item name="measuredVolumeMm3" label="Thể tích đo thực tế (m³, nếu có)" rules={[{ validator: async (_, value: string) => { if (value && volumeError(value)) throw new Error(volumeError(value)); } }]}><Input inputMode="decimal" /></Form.Item>}
          <Form.Item name="locationId" label="Vị trí nhập" rules={required}><RecordPicker kind="locations" title="Vị trí nhập" filters={{ warehouseId: doc.warehouse.id, locationKinds: quality === 'GOOD' ? 'STORAGE,RECEIVING' : 'QUARANTINE' }} /></Form.Item></>}
        <EvidenceUpload documentId={doc.id} onUploaded={id => form.setFieldValue('evidenceId', id)} />
        <Form.Item name="evidenceId" label="Chứng cứ" rules={required}><RecordPicker kind="evidence" title="Chứng cứ" filters={{ documentId: doc.id }} /></Form.Item>
      </>}
      {error && <Alert type="error" title={error} />}{retry.uncertain && action === 'post' && <Alert type="warning" title="Chưa rõ kết quả. Bấm lại để kiểm tra đúng thao tác vừa gửi." />}<Button htmlType="submit" loading={action === 'post' && state.isLoading}>{action === 'post' ? 'Bàn giao' : 'Xem lại và xác nhận'}</Button>
    </Form></SectionCard>}
    <Modal open={!!review} title={action && title[action]} cancelText="Quay lại" confirmLoading={state.isLoading} closable={!state.isLoading && !retry.uncertain} maskClosable={false} onCancel={() => { if (!retry.uncertain) setReview(undefined); }} onOk={() => review && void submit(review)} okText={retry.uncertain ? 'Kiểm tra / thử lại' : 'Xác nhận'} cancelButtonProps={{ disabled: state.isLoading || retry.uncertain }}>
      <p>{action === 'complete' ? 'Ghi nhận khách đã nhận theo số lượng thực giao, nhập lại phần khách không lấy vào vị trí lấy hàng và khóa phiếu.' : stockAction ? action === 'post' ? 'Bàn giao cho tài xế: trừ hàng khỏi tồn kho, hàng đang tới tay khách.' : 'Nhập lại hàng chưa giao vào tồn cửa hàng. Lượng này được xuất lại theo yêu cầu mua hàng của khách.' : action === 'customer-receipt' ? 'Sales xác nhận khách đã nhận số lượng này theo chứng cứ. Thao tác không thay đổi tồn kho.' : 'Hủy phiếu nháp.'}</p>
      {review && <p>{review.recipientName || review.reason} {review.qtyBase && `, ${review.qtyBase} ${selected?.baseUnitSnapshot}`}</p>}{error && <Alert type="error" title={error} />}
    </Modal>
    {!!doc.customerReceipts?.length && <SectionCard title="Lịch sử khách nhận">{doc.customerReceipts.map(r => <p key={r._id}>{r.recipientName}, {doc.items.find(i => i._id === r.issueLineId)?.productNameSnapshot}, {r.quantityBase} {doc.items.find(i => i._id === r.issueLineId)?.baseUnitSnapshot}, {dateLabel(r.receivedAt)}</p>)}</SectionCard>}
    {!!doc.undeliveredReceipts?.length && <SectionCard title="Phiếu nhập hàng chưa giao">{doc.undeliveredReceipts.map(r => <p key={r.id}><Button variant="outline" to={`/receipts/${encodeURIComponent(r.id)}`}>{r.documentNo}</Button></p>)}</SectionCard>}
  </PageContainer>;
}
