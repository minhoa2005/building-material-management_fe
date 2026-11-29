import { useRef, useState } from 'react';
import { Alert, Button, Card, Form, Input, Select, Table } from '@shared/ui';
import { useWorkflowCommandMutation, type Line, type SupplierInspection, type WorkflowDocument } from '../../api';
import { quantityError } from '../../quantity';
import { quantityLabel, WorkflowQuantityInput } from '../../WorkflowQuantity';
import { EvidenceUpload, errorText, required } from '../../workflow-ui';
import { ReturnProductCell } from '../../ReturnProductCell';

type Values = { note: string; evidenceIds: string[]; quantities: string[]; conditions: string[] };

export function SupplierInspectionEditor({ doc, inspection, onSaved }: {
  doc: WorkflowDocument; inspection?: SupplierInspection; onSaved: () => void;
}) {
  const [form] = Form.useForm<Values>();
  const [run, { isLoading }] = useWorkflowCommandMutation();
  const [error, setError] = useState('');
  const prior = useRef({ fingerprint: '', key: '' });
  const lines = (doc.lines ?? []).filter(line => Number(line.progress?.remaining || '0') > 0);
  const confirmed = inspection?.status === 'CONFIRMED';
  if (!lines.length && !inspection) return null;

  async function submit(action: 'draft' | 'confirm' | 'undo' | 'cancel') {
    const inProgress = action === 'draft' || action === 'confirm';
    const values = await form.validateFields(inProgress ? undefined : ['note']).catch(() => undefined);
    if (!values) return;
    const payload = {
      expectedVersion: doc.version, note: values.note,
      ...(action === 'draft' && { saveDraft: true }),
      ...(inProgress && { evidenceIds: values.evidenceIds, lines: lines.map((line, index) => ({
        lineId: line._id, qtyBase: values.quantities[index], condition: values.conditions[index],
      })) }),
    };
    const fingerprint = JSON.stringify({ action, payload });
    if (prior.current.fingerprint !== fingerprint) prior.current = { fingerprint, key: crypto.randomUUID() };
    setError('');
    try {
      await run({
        path: `supplier-returns/${encodeURIComponent(doc._id)}/inspection${inProgress ? '' : '/' + action}`,
        body: { ...payload, idempotencyKey: prior.current.key },
      }).unwrap();
      onSaved();
    } catch (failure) { setError(errorText(failure)); }
  }

  const previous = (line: Line) => inspection?.lines.find(value => value.itemId === line._id);
  return <Card title="Phiếu kiểm trước khi trả NCC" extra={inspection && <span>{confirmed ? 'Đã chốt kiểm' : 'Bản nháp'}</span>}>
    <Form layout="vertical" form={form} className="space-y-4" disabled={isLoading} initialValues={{
      note: confirmed ? '' : inspection?.note, evidenceIds: inspection?.evidenceIds,
      quantities: lines.map(line => previous(line)?.qtyBase), conditions: lines.map(line => previous(line)?.condition),
    }}>
      <Table<Line> rowKey="_id" dataSource={lines} pagination={false} columns={[
        { title: 'Hàng hóa', render: (_, line) => <ReturnProductCell line={line} /> },
        { title: 'Nguồn / Vị trí', render: (_, line) => <div>
          <div>{line.sources?.[0]?.documentId || '—'}</div>
          {line.sourceBinCode && <div className="text-text-secondary">{line.sourceBinCode}</div>}
        </div> },
        { title: 'Lô', dataIndex: 'lotCode' },
        { title: 'Còn theo thỏa thuận', render: (_, line) => quantityLabel(line.progress?.remaining, line) },
        { title: 'Thực kiểm', render: (_, line, index) => <Form.Item name={['quantities', index]} rules={[...required, {
          validator: async (_, value) => { const error = quantityError(value, line.progress?.remaining, true, line.wholeBaseUnits); if (error) throw new Error(error); },
        }]}><WorkflowQuantityInput disabled={confirmed} line={line} label="Thực kiểm" /></Form.Item> },
        { title: 'Tình trạng', render: (_, _line, index) => <Form.Item name={['conditions', index]} rules={required}>
          <Input disabled={confirmed} aria-label="Tình trạng" />
        </Form.Item> },
      ]} />
      <Form.Item name="evidenceIds" label="Chứng cứ kiểm hàng" rules={required}>
        <Select mode="multiple" disabled={confirmed} options={doc.evidence?.map(file => ({ value: file._id, label: file.originalName }))} />
      </Form.Item>
      {!confirmed && <EvidenceUpload documentId={doc._id} onUploaded={id => {
        if (id) form.setFieldValue('evidenceIds', [...(form.getFieldValue('evidenceIds') ?? []), id]);
      }} />}
      <Form.Item name="note" label={confirmed ? 'Lý do hoàn tác kiểm' : 'Ghi chú phiếu kiểm'} rules={required}><Input.TextArea /></Form.Item>
      {error && <Alert type="error" message={error} showIcon />}
      <div className="flex flex-wrap gap-2">
        {confirmed ? <Button onClick={() => void submit('undo')}>Hoàn tác chốt kiểm</Button> : <>
          <Button onClick={() => void submit('draft')}>Lưu nháp phiếu kiểm</Button>
          <Button type="primary" onClick={() => void submit('confirm')}>Chốt kiểm</Button>
          {inspection && <Button onClick={() => void submit('cancel')}>Hủy phiếu kiểm nháp</Button>}
        </>}
      </div>
    </Form>
  </Card>;
}
