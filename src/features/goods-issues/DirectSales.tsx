import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Button, Form, Input, Modal, Select, Table } from '@shared/ui';
import { PageContainer, PageHeader, SectionCard } from '@shared/components';
import { ExcelDocumentExportButton } from '@shared/components/ExcelExportButton';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { EvidenceUpload, RecordPicker, receiptPortions, receiptPackagingOptions, useWorkflowCommandMutation } from '@features/return-workflows';
import { useDirectIssueOptionsQuery, type GoodsIssue, type IssueItem } from './api';
import { errorText, issuePath, dateLabel } from './presentation';
import { quantityError } from './QuantityField';

const required = [{ required: true, message: 'Vui lòng nhập thông tin.' }];
const qtyRules = [...required, { validator: async (_: unknown, value: string) => { const error = quantityError(value || ''); if (error) throw new Error(error); } }];
const localDateTimeNow = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 19);
};
type CreateValues = { salesOrderId: string; warehouseId: string; note?: string; lines: { salesOrderLineId: string; sourceBalanceId: string; qtyBase: string }[] };

export function DirectIssueForm({ setLocked }: { setLocked: (value: boolean) => void }) {
  const query = useDirectIssueOptionsQuery(), [params] = useSearchParams(), navigate = useNavigate();
  const [form] = Form.useForm<CreateValues>(), [mutate, state] = useWorkflowCommandMutation(), retry = useRetryableCommand(), [error, setError] = useState('');
  const orderId = Form.useWatch('salesOrderId', form), warehouseId = Form.useWatch('warehouseId', form), lines = Form.useWatch('lines', form) as CreateValues['lines'] | undefined;
  const order = query.currentData?.orders.find(o => o.id === orderId), locked = state.isLoading || retry.uncertain;
  const submit = async (values: CreateValues) => {
    if (!order && !retry.uncertain) return;
    try {
      setError(''); setLocked(true);
      const body = { ...values, expectedVersion: order?.version || 1, idempotencyKey: crypto.randomUUID() };
      const result = await retry.run('create', body, payload => mutate({ path: 'goods-issues', body: payload }).unwrap()) as { data: { id: string } };
      setLocked(false); navigate(issuePath(result.data.id));
    } catch (cause) { setError(errorText(cause)); const status = (cause as {status?: number}).status; setLocked(!(typeof status === 'number' && status < 500)); }
  };
  if (query.error && !retry.uncertain) return <Alert type="error" title="Chưa tải được yêu cầu mua hàng của khách và tồn kho." action={<Button onClick={() => void query.refetch()}>Thử lại</Button>} />;
  return <Form className="space-y-6" form={form} layout="vertical" disabled={locked} onFinish={submit} initialValues={{ salesOrderId: params.get('salesOrderId') || undefined, lines: [{}] }}>
    {query.currentData?.orders.length === 0 && <Alert type="info" title="Chưa có yêu cầu mua hàng của khách còn số lượng được xuất. Sales cần lập yêu cầu mua hàng của khách trước." />}<Button variant="outline" disabled={locked} onClick={() => void query.refetch()}>Làm mới nguồn</Button>
    <SectionCard title="Yêu cầu mua hàng của khách và kho xuất"><div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Form.Item name="salesOrderId" label="Yêu cầu khách" rules={required}><Select aria-label="Yêu cầu khách" loading={query.isFetching} showSearch optionFilterProp="label" options={query.currentData?.orders.map(o => ({ value: o.id, label: o.documentNo }))} onChange={() => form.setFieldValue('lines', [{}])} /></Form.Item>
      <Form.Item name="warehouseId" label="Kho xuất" rules={required}><Select aria-label="Kho xuất" options={query.currentData?.warehouses.map(w => ({ value: w.id, label: `${w.code}, ${w.name}` }))} onChange={() => form.setFieldValue('lines', [{}])} /></Form.Item>
    </div><p>Kho chọn lô và vị trí thực xuất. Tạo nháp chưa trừ tồn; ghi xuất sẽ trừ tồn trực tiếp.</p></SectionCard>
    <SectionCard title="Hàng thực xuất"><Form.List name="lines">{(fields, { add, remove }) => <div className="space-y-6">{fields.map(({ key, name }) => {
      const line = order?.lines.find(l => l.id === lines?.[name]?.salesOrderLineId);
      return <div key={key} className="grid grid-cols-1 gap-x-6 gap-y-4 lg:grid-cols-2">
        <Form.Item name={[name, 'salesOrderLineId']} label={`Dòng yêu cầu mua hàng của khách ${name + 1}`} rules={required}><Select aria-label={`Dòng yêu cầu mua hàng của khách ${name + 1}`} options={order?.lines.map(l => ({ value: l.id, label: `${l.name}, còn ${l.remainingQtyBase} ${l.unit}` }))} onChange={() => form.setFieldValue(['lines', name, 'sourceBalanceId'], undefined)} /></Form.Item>
        <Form.Item name={[name, 'sourceBalanceId']} label={`Lô và vị trí ${name + 1}`} rules={required}><Select aria-label={`Lô và vị trí ${name + 1}`} options={query.currentData?.stockSources.filter(b => b.warehouseId === warehouseId && b.productId === line?.productId && (!line.lotId || b.lotId === line.lotId)).map(b => ({ value: b.id, label: b.label }))} /></Form.Item>
        <Form.Item name={[name, 'qtyBase']} label={`Số lượng ${name + 1} (${line?.unit || 'đơn vị gốc'})`} rules={qtyRules}><Input aria-label={`Số lượng ${name + 1}`} inputMode="decimal" /></Form.Item>
        {fields.length > 1 && <div><Button variant="outline" onClick={() => remove(name)}>Bỏ dòng {name + 1}</Button></div>}
      </div>;
    })}<Button variant="outline" disabled={fields.length >= 100} onClick={() => add({})}>Thêm dòng xuất</Button></div>}</Form.List></SectionCard>
    <Form.Item name="note" label="Ghi chú"><Input.TextArea maxLength={2000} /></Form.Item>
    {error && <Alert type="error" title={error} />}{retry.uncertain && <Alert type="warning" title="Chưa rõ kết quả. Thử lại giữ nguyên mã thao tác." />}
    <Button htmlType={retry.uncertain ? 'button' : 'submit'} onClick={retry.uncertain ? () => void submit(form.getFieldsValue()) : undefined} loading={state.isLoading}>Tạo phiếu xuất nháp</Button>
  </Form>;
}

type Action = 'post' | 'cancel' | 'customer-receipt' | 'receive-undelivered';
type Values = { packagingState?: string; measuredVolumeMm3?: string; recipientName?: string; receivedAt?: string; reason?: string; evidenceId?: string; lineId?: string; qtyBase?: string; locationId?: string; qualityCode?: string };
export function DirectIssueWorkspace({ doc, refresh, readError }: { doc: GoodsIssue; refresh: () => void; readError?: boolean }) {
  const [action, setAction] = useState<Action>(), [form] = Form.useForm<Values>(), [review, setReview] = useState<Values>();
  const [mutate, state] = useWorkflowCommandMutation(), retry = useRetryableCommand(), [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const title: Record<Action, string> = { post: 'Ghi xuất kho', cancel: 'Hủy phiếu nháp', 'customer-receipt': 'Xác nhận khách đã nhận', 'receive-undelivered': 'Nhận lại hàng chưa giao' };
  const packaging = Form.useWatch('packagingState', form), quality = Form.useWatch('qualityCode', form), lineId = Form.useWatch('lineId', form);
  const selected = doc.items.find(i => i._id === lineId);
  const stockAction = action === 'post' || action === 'receive-undelivered';
  const submit = async (values: Values) => {
    if (!action) return;
    const base = { expectedVersion: doc.version, idempotencyKey: crypto.randomUUID() };
    const body = action === 'post' ? { ...base, recipientName: values.recipientName } : action === 'cancel' ? { ...base, reason: values.reason } : {
      ...base, evidenceIds: [values.evidenceId], ...(action === 'customer-receipt' ? { recipientName: values.recipientName, receivedAt: new Date(values.receivedAt!).toISOString() } : { reason: values.reason }),
      lines: [{ lineId: values.lineId, qtyBase: values.qtyBase, ...(action === 'receive-undelivered' && { locationId: values.locationId, qualityCode: values.qualityCode, portions: receiptPortions(values.packagingState, values.qtyBase!, values.measuredVolumeMm3) }) }],
    };
    try {
      setError(''); await retry.run(action, body, payload => mutate({ path: `goods-issues/${encodeURIComponent(doc.id)}/${action}`, body: payload }).unwrap());
      setReview(undefined); setAction(undefined); form.resetFields(); setSuccess('Đã lưu thao tác.'); refresh();
    } catch (cause) { setError(errorText(cause)); }
  };
  return <PageContainer><PageHeader title={doc.documentNo} subtitle={`${doc.warehouse.name}, ${doc.workflowStatus === 'POSTED' ? 'Đã ghi xuất' : doc.workflowStatus === 'CANCELLED' ? 'Đã hủy' : 'Nháp'}`} extra={<><Button variant="outline" to="/goods-issues">Danh sách phiếu xuất</Button><ExcelDocumentExportButton document={doc} title={doc.documentNo} /></>} />
    {doc.salesOrder && <Button variant="outline" to={`/orders/${encodeURIComponent(doc.salesOrder.id)}`}>Yêu cầu mua hàng của khách: {doc.salesOrder.documentNo}</Button>}
    {doc.header.issuedToName && <p>Người nhận hàng rời kho: {doc.header.issuedToName}, {dateLabel(doc.postedAt)}</p>}
    <Alert type="info" title="Ghi xuất kho xác nhận hàng rời kho. Sales ghi nhận khách đã nhận sau khi kiểm tra bằng chứng từ bên ngoài hệ thống." />
    {readError && <Alert type="warning" title="Chưa tải được bản mới nhất. Hãy làm mới trước thao tác tiếp theo." />}{success && <Alert type="success" title={success} />}
    <SectionCard title="Số lượng theo dòng"><Table<IssueItem & { customerReceivedQtyBase?: string; undeliveredReturnedQtyBase?: string; unconfirmedQtyBase?: string }> rowKey="_id" dataSource={doc.items} pagination={false} scroll={{ x: 'max-content' }} columns={[
      { title: 'Sản phẩm / Lô', render: (_, i) => <div>{i.productNameSnapshot}<p>{i.lotLabel}, {i.sourceLocations.join(', ')}</p></div> },
      ...([['qtyBase', 'Phiếu xuất'], ['issuedQtyBase', 'Đã xuất'], ['customerReceivedQtyBase', 'Khách đã nhận'], ['undeliveredReturnedQtyBase', 'Chưa giao đã nhập lại'], ['unconfirmedQtyBase', 'Chưa xác nhận']] as const).map(([key, label]) => ({ title: label, align: 'right' as const, render: (_: unknown, i: IssueItem & Record<string, unknown>) => `${i[key] || '0'} ${i.baseUnitSnapshot}` })),
    ]} /></SectionCard>
    <div className="flex flex-wrap gap-3">{([['post', doc.capabilities.canPost], ['cancel', doc.capabilities.canCancel], ['customer-receipt', doc.capabilities.canConfirmCustomer], ['receive-undelivered', doc.capabilities.canReceiveUndelivered]] as const).filter(([, can]) => can).map(([a]) => <Button key={a} disabled={state.isLoading || retry.uncertain} onClick={() => { form.resetFields(); if (a === 'customer-receipt') form.setFieldValue('receivedAt', localDateTimeNow()); setAction(a); setError(''); }}>{title[a]}</Button>)}<Button variant="outline" onClick={refresh}>Làm mới</Button></div>
    {action && <SectionCard title={title[action]}><Form form={form} layout="vertical" className="space-y-4" disabled={state.isLoading || retry.uncertain} onFinish={setReview}>
      {['post', 'customer-receipt'].includes(action) && <Form.Item name="recipientName" label={action === 'post' ? 'Người nhận hàng rời kho' : 'Khách / người nhận thực tế'} rules={required}><Input maxLength={160} /></Form.Item>}
      {action === 'customer-receipt' && <Form.Item name="receivedAt" label="Thời điểm khách nhận" help="Mặc định là thời điểm hiện tại; thời điểm khách nhận phải sau khi ghi xuất kho." rules={required}><Input type="datetime-local" step={1} /></Form.Item>}
      {['cancel', 'receive-undelivered'].includes(action) && <Form.Item name="reason" label="Lý do" rules={required}><Input.TextArea maxLength={2000} /></Form.Item>}
      {['customer-receipt', 'receive-undelivered'].includes(action) && <>
        <Form.Item name="lineId" label="Dòng phiếu xuất" rules={required}><Select aria-label="Dòng phiếu xuất" options={doc.items.map(i => ({ value: i._id, label: `${i.productNameSnapshot}, ${i.lotLabel}` }))} /></Form.Item>
        <Form.Item name="qtyBase" label={`Số lượng (${selected?.baseUnitSnapshot || 'đơn vị gốc'})`} rules={qtyRules}><Input inputMode="decimal" /></Form.Item>
        {action === 'receive-undelivered' && <><Form.Item name="qualityCode" label="Phẩm cấp thực nhận" rules={required}><Select aria-label="Phẩm cấp thực nhận" onChange={() => form.setFieldValue('locationId', undefined)} options={[{ value: 'GOOD', label: 'Đạt' }, { value: 'DAMAGED', label: 'Hỏng' }, { value: 'BLOCKED', label: 'Bị chặn' }]} /></Form.Item>
          <Form.Item name="packagingState" label="Bao bì thực nhận" rules={required}><Select aria-label="Bao bì thực nhận" options={[...receiptPackagingOptions]} /></Form.Item>
          {packaging && packaging !== 'SEALED' && <Form.Item name="measuredVolumeMm3" label="Thể tích đo thực tế (mm³, nếu có)" rules={[{ validator: async (_, value: string) => { if (value && quantityError(value)) throw new Error(quantityError(value)); } }]}><Input inputMode="decimal" /></Form.Item>}
          <Form.Item name="locationId" label="Vị trí nhập" rules={required}><RecordPicker kind="locations" title="Vị trí nhập" filters={{ warehouseId: doc.warehouse.id, locationKinds: quality === 'GOOD' ? 'STORAGE,RECEIVING' : 'QUARANTINE' }} /></Form.Item></>}
        <EvidenceUpload documentId={doc.id} onUploaded={id => form.setFieldValue('evidenceId', id)} />
        <Form.Item name="evidenceId" label="Chứng cứ" rules={required}><RecordPicker kind="evidence" title="Chứng cứ" filters={{ documentId: doc.id }} /></Form.Item>
      </>}
      {error && <Alert type="error" title={error} />}<Button htmlType="submit">Xem lại và xác nhận</Button>
    </Form></SectionCard>}
    <Modal open={!!review} title={action && title[action]} cancelText="Quay lại" confirmLoading={state.isLoading} closable={!state.isLoading && !retry.uncertain} maskClosable={false} onCancel={() => { if (!retry.uncertain) setReview(undefined); }} onOk={() => review && void submit(review)} okText={retry.uncertain ? 'Kiểm tra / thử lại' : 'Xác nhận'} cancelButtonProps={{ disabled: state.isLoading || retry.uncertain }}>
      <p>{stockAction ? action === 'post' ? 'Trừ hàng thực xuất khỏi tồn kho.' : 'Nhập lại hàng chưa giao vào tồn cửa hàng. Lượng này được xuất lại theo yêu cầu mua hàng của khách.' : action === 'customer-receipt' ? 'Sales xác nhận khách đã nhận số lượng này theo chứng cứ. Thao tác không thay đổi tồn kho.' : 'Hủy phiếu nháp.'}</p>
      {review && <p>{review.recipientName || review.reason} {review.qtyBase && `, ${review.qtyBase} ${selected?.baseUnitSnapshot}`}</p>}{error && <Alert type="error" title={error} />}
    </Modal>
    {!!doc.customerReceipts?.length && <SectionCard title="Lịch sử khách nhận">{doc.customerReceipts.map(r => <p key={r._id}>{r.recipientName}, {doc.items.find(i => i._id === r.issueLineId)?.productNameSnapshot}, {r.quantityBase} {doc.items.find(i => i._id === r.issueLineId)?.baseUnitSnapshot}, {dateLabel(r.receivedAt)}</p>)}</SectionCard>}
    {!!doc.undeliveredReceipts?.length && <SectionCard title="Phiếu nhập hàng chưa giao">{doc.undeliveredReceipts.map(r => <p key={r.id}><Button variant="outline" to={`/receipts/${encodeURIComponent(r.id)}`}>{r.documentNo}</Button></p>)}</SectionCard>}
  </PageContainer>;
}
