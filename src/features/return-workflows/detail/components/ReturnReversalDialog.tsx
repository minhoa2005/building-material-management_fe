import { useRef, useState } from 'react';
import { Alert, Button, Checkbox, Form, Input, Modal, Select } from '@shared/ui';
import { useReturnReversalPreflightQuery, useWorkflowCommandMutation, type WorkflowDocument } from '../../api';
import { ReturnConfirmationReferences } from '../../ReturnConfirmationReferences';
import { supplierInspectionIssues } from './inspectionDocuments';
import { errorText, required } from '../../workflow-ui';

export function ReturnReversalDialog({ doc, posting, supplier, onClose, onDone }: {
  doc: WorkflowDocument; posting: WorkflowDocument; supplier: boolean; onClose: () => void; onDone: () => void;
}) {
  const resource = supplier ? 'supplier-returns' : 'customer-returns';
  const [form] = Form.useForm<{ note: string; evidenceIds: string[]; confirmedOnSite?: boolean }>();
  const preflight = useReturnReversalPreflightQuery({ resource, id: doc._id, documentId: posting._id }, { refetchOnMountOrArgChange: true });
  const [reverse, { isLoading }] = useWorkflowCommandMutation();
  const [error, setError] = useState('');
  const pending = useRef({ fingerprint: '', key: '' });
  const eligible = !preflight.isFetching && preflight.data?.eligible && preflight.data.version === doc.version;

  async function submit() {
    if (!eligible) return;
    const values = await form.validateFields().catch(() => undefined);
    if (!values) return;
    const body = { ...values, expectedVersion: doc.version, documentId: posting._id };
    const fingerprint = JSON.stringify(body);
    if (fingerprint !== pending.current.fingerprint) pending.current = { fingerprint, key: crypto.randomUUID() };
    setError('');
    try {
      await reverse({ path: `${resource}/${encodeURIComponent(doc._id)}/${supplier ? 'reverse-dispatch' : 'reverse-receipt'}`,
        body: { ...body, idempotencyKey: pending.current.key } }).unwrap();
      onDone();
    } catch (failure) { setError(errorText(failure)); }
  }

  const inspections = supplier ? (doc.preDispatchInspections ?? []).flatMap((record, index) =>
    supplierInspectionIssues(doc, record).some(issue => issue._id === posting._id)
      ? [{ id: record._id, sequence: index + 1 }] : []) : [];

  return <Modal title={`Hoàn tác ${posting.documentNo}`} open confirmLoading={isLoading}
    onCancel={() => { if (!isLoading) onClose(); }} onOk={() => void submit()} okText="Hoàn tác"
    okButtonProps={{ danger: true, disabled: !eligible }}>
    {supplier && <ReturnConfirmationReferences request={doc} issues={[posting]} inspections={inspections} />}
    <Form form={form} layout="vertical" disabled={isLoading}>
      {preflight.isFetching && <Alert type="info" message="Đang kiểm tra điều kiện hoàn tác" />}
      {preflight.isError && <Alert type="error" message={errorText(preflight.error)} action={<Button onClick={() => void preflight.refetch()}>Thử lại</Button>} />}
      {preflight.data?.eligible === false && <Alert type="warning" message={preflight.data.reason} />}
      {eligible && <Alert type="info" message={supplier
        ? 'Hoàn tác sẽ trả lượng thực xuất về đúng tồn nguồn và mở lại phần cần xử lý của đề nghị.'
        : 'Hoàn tác sẽ trừ lượng đã nhập trên phiếu này và mở lại lượng được nhận còn thiếu.'} />}
      {error && <Alert type="error" message={error} />}
      {supplier && <Form.Item name="confirmedOnSite" valuePropName="checked" rules={[{
        validator: async (_, checked) => { if (!checked) throw new Error('Xác nhận hàng còn tại kho'); },
      }]}><Checkbox>Hàng vẫn tại kho và chưa bàn giao cho NCC</Checkbox></Form.Item>}
      <Form.Item name="note" label="Lý do hoàn tác" rules={required}><Input.TextArea /></Form.Item>
      <Form.Item name="evidenceIds" label="Chứng cứ (tùy chọn)"><Select mode="multiple"
        options={doc.evidence?.map(file => ({ value: file._id || file.id, label: file.originalName }))} /></Form.Item>
    </Form>
  </Modal>;
}
