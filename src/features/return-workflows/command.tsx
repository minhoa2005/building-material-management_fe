import { useRef, useState } from 'react';
import { Alert, Button, Card, Form, Input, Modal, Select, Typography, message } from '@shared/ui';
import { type WorkflowDocument, type WorkflowOptions, useWorkflowCommandMutation } from './api';
import { RecordPicker } from './RecordPicker';
import { quantityError } from './quantity';
import { EvidenceUpload, errorText, required, status, type Resource, type Values } from './workflow-ui';
export type Action = 'proposals' | 'decision' | 'exception-decision' | 'execute' | 'inspect' | 'reassess' | 'handback' | 'receipt' | 'agreement' | 'dispatch' | 'acknowledgement' | 'close';
export function CommandForm({ resource, doc, action, onDone }: { resource: Resource; doc: WorkflowDocument; action: Action; o: WorkflowOptions; onDone: () => void }) {
  const [form] = Form.useForm<Values>(); const [mutate, state] = useWorkflowCommandMutation(); const pending = useRef({ fingerprint: '', key: '', version: doc.version });
  const [submitError, setSubmitError] = useState(''); const [review, setReview] = useState<Values>();
  const liveLines = Form.useWatch('lines', form) as Record<string, string>[] | undefined;
  const effects: Partial<Record<Action, string>> = { execute: 'Ghi nhận thực hiện theo phương án được duyệt; tồn hoặc phẩm cấp sẽ thay đổi.', receipt: resource === 'failed-deliveries' ? 'Nhập lượng thực quay về và mở lại nhu cầu nguồn cùng giao dịch.' : 'Chuyển lượng được nhận từ giữ hộ khách sang sở hữu cửa hàng.', inspect: resource === 'customer-returns' ? 'Ghi nhận lượng thực đến vào khu giữ hộ khách; chưa nhận sở hữu.' : 'Lưu kết quả kiểm tra thực tế.', dispatch: 'Trừ lượng thực bàn giao khỏi tồn nguồn. Xác nhận người nhận và chứng cứ trước khi gửi.', handback: 'Xuất lượng thực bàn giao khỏi hàng đang giữ hộ khách.', decision: 'Lưu quyết định theo phiên bản chứng từ và lượng được xác nhận.', 'exception-decision': 'Lưu quyết định ngoại lệ và căn cứ kiểm tra hiện tại.', close: 'Đối chiếu và đóng đề nghị trả hàng NCC. Thao tác này không ghi thêm biến động tồn.' };
  const lines = (action === 'execute' || action === 'decision' && resource === 'defects') ? doc.dispositions?.[0]?.lines || [] : action === 'acknowledgement' ? (doc.linkedDocuments || []).filter((x) => x.relationCode === 'SUPPLIER_RETURN_DISPATCH').flatMap((x) => x.lines || []) : doc.lines || [];
  const lineAction = ['inspect', 'reassess', 'handback', 'receipt', 'agreement', 'dispatch', 'acknowledgement', 'execute', 'decision', 'exception-decision', 'proposals'].includes(action);
  const evidenceNeeded = !['decision', 'exception-decision', 'close'].includes(action);
  const submit = async (values: Values) => {
    setSubmitError('');
    try {
      const fingerprint = JSON.stringify(values);
      if (pending.current.fingerprint !== fingerprint) pending.current = { fingerprint, key: crypto.randomUUID(), version: doc.version };
      const prepared = { ...values, lines: values.lines?.map(({ packagingState, measuredVolumeMm3, ...line }) => ({ ...line, lineId: line.lineId, qtyBase: line.qtyBase, ...((packagingState === 'OPEN' || packagingState === 'LOOSE') && { portions: [{ packagingState, quantityBase: line.qtyBase, measuredVolumeMm3 }] }) })) };
      let body: Record<string, unknown> = { ...prepared, expectedVersion: pending.current.version, idempotencyKey: pending.current.key };
      if (action === 'decision' || action === 'exception-decision') {
        body = { expectedVersion: pending.current.version, idempotencyKey: pending.current.key, reason: values.note, decision: values.decision || 'APPROVE', lines: values.lines?.map(({ lineId, qtyBase }) => ({ lineId, qtyBase })) };
      }
      if (action === 'execute') body = { expectedVersion: pending.current.version, idempotencyKey: pending.current.key, evidenceIds: values.evidenceIds, note: values.note, lines: values.lines?.map(({ lineId, qtyBase, locationId }) => ({ lineId, qtyBase, ...(locationId && { locationId }) })) };
      if (action === 'close') body = { expectedVersion: pending.current.version, idempotencyKey: pending.current.key, note: values.note };
      if (['inspect', 'reassess'].includes(action) && resource === 'customer-returns') body.lines = prepared.lines?.map(({ lineId, qtyBase, ...facts }) => ({ returnLineId: lineId, qtyReceived: qtyBase, ...facts }));
      await mutate({ path: `${resource}/${doc._id}/${action}`, body }).unwrap(); message.success('Đã ghi nhận thao tác'); onDone();
    } catch (error) { if ((error as { status?: number }).status === 409) pending.current.fingerprint = ''; setReview(undefined); setSubmitError(errorText(error)); }
  };
  return <><Form form={form} layout="vertical" onFinish={values => effects[action] ? setReview(values) : submit(values)} scrollToFirstError initialValues={{ decision: 'APPROVE', lines: lineAction ? lines.map((x) => ({ lineId: x._id, ...(['inspect', 'reassess'].includes(action) && resource === 'customer-returns' ? { packagingCondition: 'UNKNOWN', installationStatus: 'UNKNOWN', damageCause: 'UNKNOWN', deadlineStatus: 'UNKNOWN' } : action === 'inspect' ? { packagingCondition: 'UNKNOWN' } : {}) })) : undefined }}
    onValuesChange={changed => { setSubmitError(''); if ('decision' in changed) form.setFieldValue('lines', (form.getFieldValue('lines') || []).map((line: Record<string, string>) => ({ ...line, qtyBase: changed.decision === 'REJECT' ? '0' : undefined }))); }}>
    <Alert type="info" className="mb-4" showIcon message={`${doc.documentNo} · phiên bản ${doc.version}`} description="Nhập lượng thực tế của lần xử lý này. Hạn mức còn lại được kiểm tra lại khi gửi; không tự dùng toàn bộ lượng trên chứng từ." />
    {['decision', 'exception-decision'].includes(action) && <Form.Item name="decision" label="Quyết định" rules={required}><Select options={[{ value: 'APPROVE', label: 'Chấp nhận' }, { value: 'REJECT', label: 'Từ chối' }]} /></Form.Item>}
    {evidenceNeeded && <Form.Item name="evidenceIds" label="Bằng chứng của chứng từ" rules={required}><Select mode="multiple" options={doc.evidence?.map((x, i) => ({ value: x._id || x.id, label: `Ảnh ${i + 1} · ${x.uploadedAt || ''}` }))} /></Form.Item>}
    {evidenceNeeded && <div className="mb-4"><EvidenceUpload documentId={doc._id} onUploaded={id => { if (id) form.setFieldValue('evidenceIds', [...(form.getFieldValue('evidenceIds') || []), id]); }} /></div>}
    {['dispatch', 'handback'].includes(action) && <Form.Item name="recipientName" label="Người thực nhận bàn giao" rules={required}><Input /></Form.Item>}
    {action === 'acknowledgement' && <Form.Item name="supersedesAcknowledgementId" label="Đính chính biên nhận trước (giữ nguyên lịch sử và số lượng nguồn)"><Select allowClear options={doc.linkedDocuments?.flatMap(d => d.document?.acknowledgements || []).filter(a => a.workflowStatus !== 'SUPERSEDED').map(a => ({ value: a._id, label: a.documentNo }))} /></Form.Item>}
    {action === 'agreement' && <Form.Item name="reference" label="Số / nội dung thỏa thuận NCC" rules={required}><Input /></Form.Item>}
    {action === 'inspect' && resource === 'customer-returns' && <Form.Item name="custodyLocationId" label="Vị trí giữ hộ hàng khách" rules={required}><RecordPicker kind="locations" title="Vị trí giữ hộ" filters={{ warehouseId: doc.header?.warehouseId, locationKinds: 'CUSTODY' }} /></Form.Item>}
    {lineAction && <Form.List name="lines" rules={[{ validator: async (_, rows) => { if (!rows?.length) throw new Error('Giữ ít nhất một dòng để thực hiện.'); } }]}>{(fields, { remove }, { errors }) => <div className="space-y-4">{fields.map(({ key, name }) => { const original = lines.find(line => line._id === form.getFieldValue(['lines', name, 'lineId'])) || lines[name]; return <Card key={key} size="small" title={original?.productNameSnapshot || `Dòng ${name + 1}`}>
      <Form.Item name={[name, 'lineId']} hidden><Input /></Form.Item>
      <Typography.Paragraph>Số lượng trên chứng từ: {original?.qtyBase} {original?.baseUnitSnapshot || 'đơn vị gốc'}</Typography.Paragraph>
      <Form.Item name={[name, 'qtyBase']} label={['decision', 'exception-decision'].includes(action) ? 'Số lượng chấp nhận (0 để từ chối dòng)' : `Số lượng thực tế (${original?.baseUnitSnapshot || 'đơn vị gốc'})`} rules={[...required, { validator: async (_, value: string) => { const error = quantityError(value, original?.qtyBase, ['decision', 'exception-decision', 'agreement', 'inspect', 'reassess'].includes(action) && resource !== 'failed-deliveries', original?.wholeBaseUnits); if (error) throw new Error(error); } }]}><Input inputMode="decimal" /></Form.Item>
      {(action === 'receipt' && resource === 'failed-deliveries' || action === 'inspect' && resource === 'customer-returns') && <>
        <Form.Item name={[name, 'packagingState']} label="Quy cách thực nhận" initialValue="SEALED"><Select options={[{ value: 'SEALED', label: 'Thùng nguyên (đúng số viên mỗi thùng)' }, { value: 'OPEN', label: 'Thùng đã mở, đo thể tích thực' }, { value: 'LOOSE', label: 'Hàng lẻ, đo thể tích thực' }]} /></Form.Item>
        {['OPEN', 'LOOSE'].includes(liveLines?.[name]?.packagingState || '') && <Form.Item name={[name, 'measuredVolumeMm3']} label="Thể tích chiếm chỗ thực đo (mm³)" rules={[...required, { validator: async (_, value: string) => { const error = quantityError(value); if (error) throw new Error(error); } }]}><Input inputMode="decimal" /></Form.Item>}
      </>}
      {action === 'execute' && <Form.Item name={[name, 'locationId']} label="Vị trí thực tế sau đổi phẩm cấp (nếu có)"><RecordPicker kind="locations" title="Vị trí xử lý" filters={{ warehouseId: doc.header?.warehouseId, locationKinds: 'RECEIVING,STORAGE,QUARANTINE' }} /></Form.Item>}
      {action === 'proposals' && <><Form.Item name={[name, 'outcome']} label="Hướng xử lý" rules={required}><Select options={[{ value: 'SCRAP', label: 'Hủy' }, { value: 'REGRADE', label: 'Đổi phẩm cấp' }, { value: 'RELEASE', label: 'Giải phóng' }]} /></Form.Item><Form.Item name={[name, 'targetQuality']} label="Phẩm cấp đích khi đổi/giải phóng"><Select options={['GOOD', 'DAMAGED', 'BLOCKED'].map(value => ({ value, label: status(value) }))} /></Form.Item></>}
      {['receipt'].includes(action) && <Form.Item name={[name, 'locationId']} label="Vị trí nhận" rules={required}><RecordPicker kind="locations" title="Vị trí nhận" filters={{ warehouseId: doc.header?.warehouseId, locationKinds: 'RECEIVING,STORAGE,QUARANTINE' }} /></Form.Item>}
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
      {!['inspect', 'reassess', 'agreement', 'decision', 'exception-decision'].includes(action) && <Button type="default" onClick={() => remove(name)}>Bỏ dòng khỏi lần xử lý này</Button>}
    </Card>; })}<Form.ErrorList errors={errors} /></div>}</Form.List>}
    <Form.Item name="note" label="Lý do / ghi chú" rules={required}><Input.TextArea rows={3} /></Form.Item>
    {submitError && <Alert type="error" className="mb-4" showIcon message={submitError} description="Dữ liệu đã nhập được giữ lại. Kiểm tra phiên bản, chứng cứ và lượng còn lại trước khi gửi lại." />}
    <Button htmlType="submit" type="primary" loading={state.isLoading}>{effects[action] ? 'Kiểm tra trước khi xác nhận' : 'Lưu kết quả'}</Button>
  </Form><Modal title="Xác nhận phạm vi thực hiện" open={!!review} onCancel={() => setReview(undefined)} onOk={() => review && submit(review)} confirmLoading={state.isLoading} okText="Xác nhận thực hiện" cancelText="Quay lại chỉnh sửa" width="min(640px, calc(100vw - 32px))">
    <div className="space-y-4"><Typography.Text strong>{doc.documentNo}</Typography.Text><Alert type="warning" showIcon message={effects[action]} />
      {review?.lines?.map(line => <p key={line.lineId}>{lines.find(item => item._id === line.lineId)?.productNameSnapshot} · {line.qtyBase} {lines.find(item => item._id === line.lineId)?.baseUnitSnapshot || 'đơn vị gốc'}</p>)}<p>{String(review?.note || '')}</p>
    </div>
  </Modal></>;
}

