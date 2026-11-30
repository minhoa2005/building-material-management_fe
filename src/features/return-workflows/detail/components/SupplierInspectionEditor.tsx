import { useRef, useState } from 'react';
import { CheckOutlined, SaveOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Form, Input, Modal, Select, Table } from '@shared/ui';
import { useWorkflowCommandMutation, type Line, type SupplierInspection, type WorkflowDocument, type WorkflowCommandResult } from '../../api';
import { quantityError, quantityUnits } from '../../quantity';
import { quantityLabel } from '../../WorkflowQuantity';
import { EvidenceUpload, errorText, required, useEvidenceCommandVersion } from '../../workflow-ui';
import { ReturnProductCell } from '../../ReturnProductCell';
import { InspectionQuantityInput } from './InspectionQuantityInput';
import { ReturnInspectionOverview } from './ReturnInspectionOverview';
import { compareDecimal } from '@shared/lib/decimal';

type Part = { qtyBase: string; condition: string };
type Values = { note: string; evidenceIds: string[]; quantities: string[]; conditions: string[]; extraParts?: Part[][] };

function combinedQuantity(parts: Part[]) {
  const scaled = parts.reduce((total, part) => total + (quantityUnits(part.qtyBase) ?? 0n), 0n);
  const fraction = (scaled % 1000000n).toString().padStart(6, '0').replace(/0+$/, '');
  return `${scaled / 1000000n}${fraction ? '.' + fraction : ''}`;
}

export function SupplierInspectionEditor({ doc, warehouse, inspection, onSaved }: {
  doc: WorkflowDocument; warehouse: string; inspection?: SupplierInspection; onSaved: (result?: WorkflowCommandResult) => void;
}) {
  const [form] = Form.useForm<Values>();
  const [run, { isLoading }] = useWorkflowCommandMutation();
  const [error, setError] = useState('');
  const [review, setReview] = useState<Values>();
  const prior = useRef({ fingerprint: '', key: '' });
  const { commandVersion, recordUpload } = useEvidenceCommandVersion(doc.version);
  const lines = (doc.lines ?? []).filter(line => Number(line.progress?.remaining || '0') > 0);
  const confirmed = inspection?.status === 'CONFIRMED';
  const quantities = Form.useWatch('quantities', form);
  if (!lines.length && !inspection) return null;

  async function submit(action: 'draft' | 'confirm' | 'undo' | 'cancel') {
    const inProgress = action === 'draft' || action === 'confirm';
    const values = action === 'confirm' ? review : await form.validateFields(inProgress ? undefined : ['note']).catch(() => undefined);
    if (!values) return;
    const rows = inProgress ? lines.map((line, index) => {
      const first = { qtyBase: values.quantities[index], condition: values.conditions[index] };
      const extra = values.extraParts?.[index] ?? [];
      if (!extra.length) return { lineId: line._id, ...first };
      const parts = [first, ...extra];
      const qtyBase = combinedQuantity(parts);
      if (parts.some(part => quantityError(part.qtyBase, undefined, false, line.wholeBaseUnits)) ||
          quantityError(qtyBase, limit(line), false, line.wholeBaseUnits)) return null;
      return { lineId: line._id, qtyBase, condition: first.condition, parts };
    }) : undefined;
    if (rows?.some(row => row == null)) { setError('Mỗi phần phải lớn hơn 0 và tổng các phần không được vượt giới hạn dòng nguồn.'); return; }
    const payload = {
      expectedVersion: commandVersion(), note: values.note,
      ...(action === 'draft' && { saveDraft: true }),
      ...(inProgress && { evidenceIds: values.evidenceIds, lines: rows }),
    };
    const fingerprint = JSON.stringify({ action, payload });
    if (prior.current.fingerprint !== fingerprint) prior.current = { fingerprint, key: crypto.randomUUID() };
    setError('');
    try {
      const result = await run({
        path: `supplier-returns/${encodeURIComponent(doc._id)}/inspection${inProgress ? '' : '/' + action}`,
        body: { ...payload, idempotencyKey: prior.current.key },
      }).unwrap();
      setReview(undefined);
      onSaved(action === 'confirm' ? result?.data : undefined);
    } catch (failure) { setError(errorText(failure)); }
  }

  const previous = (line: Line) => inspection?.lines.find(value => value.itemId === line._id);
  const limit = (line: Line) => line.sourcePhysicalQty !== undefined &&
    compareDecimal(line.sourcePhysicalQty, line.progress?.remaining ?? '0') < 0 ? line.sourcePhysicalQty : line.progress?.remaining;
  return <Form layout="vertical" form={form} className="flex min-w-0 flex-col gap-6" disabled={isLoading} initialValues={{
      note: confirmed ? '' : inspection?.note, evidenceIds: inspection?.evidenceIds,
      quantities: lines.map(line => previous(line)?.parts?.[0]?.qtyBase ?? previous(line)?.qtyBase),
      conditions: lines.map(line => previous(line)?.parts?.[0]?.condition ?? previous(line)?.condition),
      extraParts: lines.map(line => previous(line)?.parts?.slice(1) ?? []),
    }}>
      <ReturnInspectionOverview doc={doc} warehouse={warehouse} supplier confirmed={confirmed}
        quantities={quantities ?? lines.map(line => previous(line)?.qtyBase)} lineCount={lines.length} />
      <Card title="Chi tiết kiểm hàng" className="min-w-0">
      <Table<Line> aria-label="Các dòng kiểm hàng trả" rowKey="_id" dataSource={lines} pagination={false} bordered size="small" scroll={{ x: 1048 }} columns={[
        { title: 'STT', width: 42, render: (_, _line, index) => index + 1 },
        { title: 'Mặt hàng', width: 148, render: (_, line) => <ReturnProductCell line={line} /> },
        { title: 'Số lô', width: 110, render: (_, line) => line.lotCode || '—' },
        { title: 'Nguồn / Vị trí', width: 105, render: (_, line) => <div className="break-words">
          <div className="font-medium">{line.sourceBinCode || '—'}</div>
          {line.details?.ownerType && <div className="text-sm text-text-secondary">
            {line.details.ownerType === 'SUPPLIER' ? 'Giữ hộ NCC' : 'Tồn cửa hàng'}
          </div>}
        </div> },
        { title: 'NCC đã đồng ý nhận', width: 128, render: (_, line) => <div className="tabular-nums">
          <div className="font-medium">{quantityLabel(line.progress?.agreed, line)}</div>
          <div className="text-sm text-text-secondary">Còn theo thỏa thuận {quantityLabel(line.progress?.remaining, line)}</div>
        </div> },
        { title: 'Lý do trả', width: 104, render: (_, line) => <span className="break-words">{line.details?.reason || doc.note || '—'}</span> },
        { title: 'Thực kiểm đợt này', width: 185, render: (_, line, index) => <Form.Item className="mb-0" name={['quantities', index]} rules={[...required, {
          validator: async (_, value) => { const error = quantityError(value, limit(line), true, line.wholeBaseUnits); if (error) throw new Error(error); },
        }]}><InspectionQuantityInput disabled={confirmed || isLoading} line={line} label="Thực kiểm" index={index} limit={limit(line)} /></Form.Item> },
        { title: 'Tình trạng', width: 118, render: (_, _line, index) => <Form.Item className="mb-0" name={['conditions', index]} rules={required}>
          <Input size="small" disabled={confirmed} aria-label="Tình trạng" />
        </Form.Item> },
        { title: 'Thao tác', width: 108, render: (_, line, index) => <Form.List name={['extraParts', index]}>
          {(parts, { add, remove }) => <div className="space-y-2">
            {parts.map(part => <div key={part.key} className="space-y-1 border-b border-border-divider pb-2">
              <Form.Item className="mb-0" name={[part.name, 'qtyBase']} rules={required}>
                <InspectionQuantityInput disabled={confirmed || isLoading} line={line} label={`Thực kiểm phần ${part.name + 2}`} index={index} stacked />
              </Form.Item>
              <Form.Item className="mb-0" name={[part.name, 'condition']} rules={required}>
                <Input size="small" aria-label={`Tình trạng phần ${part.name + 2}`} disabled={confirmed} />
              </Form.Item>
              {!confirmed && <Button variant="ghost" size="small" onClick={() => remove(part.name)}>Bỏ phần</Button>}
            </div>)}
            {!confirmed && parts.length < 19 && <Button variant="outline" size="small" onClick={() => add({ qtyBase: '', condition: '' })}>Tách dòng</Button>}
          </div>}
        </Form.List> },
      ]} />
      </Card>
      <Card title="Chứng cứ và ghi chú" className="min-w-0">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="min-w-0">
            <Form.Item name="evidenceIds" label="Chứng cứ kiểm hàng" rules={required}>
              <Select mode="multiple" disabled={confirmed} options={doc.evidence?.map(file => ({ value: file._id, label: file.originalName }))} />
            </Form.Item>
            {!confirmed && <EvidenceUpload documentId={doc._id} onUploaded={(id, ownerRevision) => {
              recordUpload(ownerRevision);
              if (id) form.setFieldValue('evidenceIds', [...(form.getFieldValue('evidenceIds') ?? []), id]);
            }} />}
          </div>
          <Form.Item name="note" label={confirmed ? 'Lý do hoàn tác kiểm' : 'Ghi chú phiếu kiểm'} rules={required}><Input.TextArea /></Form.Item>
        </div>
      </Card>
      {error && <Alert type="error" message={error} showIcon />}
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        {confirmed ? <Button onClick={() => void submit('undo')}>Hoàn tác chốt kiểm</Button> : <>
          {inspection && <Button onClick={() => void submit('cancel')}>Hủy phiếu kiểm nháp</Button>}
          <Button variant="outline" leftIcon={<SaveOutlined aria-hidden />} onClick={() => void submit('draft')}>Lưu nháp phiếu kiểm</Button>
          <Button type="primary" leftIcon={<CheckOutlined aria-hidden />} onClick={() => {
            setError('');
            void form.validateFields().then(setReview, () => undefined);
          }}>Chốt kiểm</Button>
        </>}
      </div>
      <Modal title="Xác nhận chốt kiểm" open={Boolean(review)} confirmLoading={isLoading} okText="Xác nhận chốt kiểm" cancelText="Quay lại"
        onCancel={() => { if (!isLoading) setReview(undefined); }} onOk={() => void submit('confirm')}>
        {lines.map((line, index) => <p key={line._id}>
          {[line.productNameSnapshot, line.lotCode, line.sourceBinCode].filter(Boolean).join(' · ')}
          {' — '}{review && quantityLabel(combinedQuantity([{ qtyBase: review.quantities[index], condition: review.conditions[index] },
            ...(review.extraParts?.[index] ?? [])]), line)}
        </p>)}
        <p>Lượng kiểm dương được đưa vào phiếu xuất nháp.</p>
        {error && <Alert type="error" message={error} showIcon />}
      </Modal>
    </Form>;
}
