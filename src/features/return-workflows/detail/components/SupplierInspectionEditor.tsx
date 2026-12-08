import { useRef, useState } from 'react';
import { CheckOutlined, SaveOutlined } from '@ant-design/icons';
import { ReturnConfirmationReferences } from '../../ReturnConfirmationReferences';
import { Alert, Button, Card, Form, Input, Modal, Select, Table } from '@shared/ui';
import { useWorkflowCommandMutation, type Line, type SupplierInspection, type SupplierInspectionPart, type WorkflowDocument, type WorkflowCommandResult } from '../../api';
import { quantityError, quantityUnits } from '../../quantity';
import { useReturnQuantityDisplay } from '../../WorkflowQuantity';
import { EvidenceUpload, errorText, required, useEvidenceCommandVersion } from '../../workflow-ui';
import { ReturnProductCell } from '../../ReturnProductCell';
import { InspectionQuantityInput } from './InspectionQuantityInput';
import { ReturnInspectionOverview } from './ReturnInspectionOverview';
import { inspectionPackagingOptions, inspectionQualityOptions } from './returnInspectionFields';
import { compareDecimal } from '@shared/lib/decimal';
import { useIsMobile } from '@shared/hooks';
import { SupplierLineMobileCards, type SupplierLineColumn } from '../../SupplierLineMobileCards';

type InspectionRow = Line & { key: number; fieldIndex: number; partNumber: number };
type Part = SupplierInspectionPart & { lineId: string };
type Values = { note: string; evidenceIds: string[]; parts: Part[] };

function combinedQuantity(parts: SupplierInspectionPart[]) {
  const scaled = parts.reduce((total, part) => total + (quantityUnits(part.qtyBase) ?? 0n), 0n);
  const fraction = (scaled % 1000000n).toString().padStart(6, '0').replace(/0+$/, '');
  return `${scaled / 1000000n}${fraction ? '.' + fraction : ''}`;
}

export function SupplierInspectionEditor({ doc, warehouse, inspection, onSaved }: {
  doc: WorkflowDocument; warehouse: string; inspection?: SupplierInspection; onSaved: (result?: WorkflowCommandResult) => void;
}) {
  const isMobile = useIsMobile();
  const { format: quantityLabel } = useReturnQuantityDisplay();

  const [form] = Form.useForm<Values>();
  const [run, { isLoading }] = useWorkflowCommandMutation();
  const [error, setError] = useState('');
  const [review, setReview] = useState<Values>();
  const prior = useRef({ fingerprint: '', key: '' });
  const { commandVersion, recordUpload } = useEvidenceCommandVersion(doc.version);
  const lines = (doc.lines ?? []).filter(line => Number(line.progress?.remaining || '0') > 0);
  const confirmed = inspection?.status === 'CONFIRMED';
  const liveParts = Form.useWatch('parts', form);
  if (!lines.length && !inspection) return null;

  async function submit(action: 'draft' | 'confirm' | 'undo' | 'cancel') {
    const inProgress = action === 'draft' || action === 'confirm';
    const values = action === 'confirm' ? review : await form.validateFields(inProgress ? undefined : ['note']).catch(() => undefined);
    if (!values) return;
    const rows = inProgress ? lines.map(line => {
      const parts = values.parts.filter(part => part.lineId === line._id).map(({ qtyBase, condition, qualityCode, packagingCondition }) => ({
        qtyBase, condition: condition?.trim() || inspectionQualityOptions.find(option => option.value === qualityCode)?.label || 'Đã kiểm',
        qualityCode, packagingCondition,
      }));
      const [first] = parts;
      if (parts.length === 1) return { lineId: line._id, ...first };
      const qtyBase = combinedQuantity(parts);
      if (parts.some(part => quantityError(part.qtyBase, undefined, false, line.wholeBaseUnits)) ||
          quantityError(qtyBase, limit(line), false, line.wholeBaseUnits)) return null;
      return { lineId: line._id, ...first, qtyBase, parts };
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
  const initialParts = lines.flatMap(line => {
    const saved = previous(line);
    return (saved?.parts?.length ? saved.parts : saved ? [saved] : [{
      qtyBase: '0', condition: '', qualityCode: 'GOOD', packagingCondition: 'UNKNOWN',
    }]).map(({ qtyBase, condition, qualityCode, packagingCondition }) => ({
      lineId: line._id, qtyBase, condition, qualityCode, packagingCondition,
    }));
  });
  const limit = (line: Line) => line.sourcePhysicalQty !== undefined &&
    compareDecimal(line.sourcePhysicalQty, line.progress?.remaining ?? '0') < 0 ? line.sourcePhysicalQty : line.progress?.remaining;
  return <Form layout="vertical" form={form} className="flex min-w-0 flex-col gap-6" disabled={isLoading} initialValues={{
      note: confirmed ? '' : inspection?.note, evidenceIds: inspection?.evidenceIds,
      parts: initialParts,
    }}>
      <ReturnInspectionOverview doc={doc} warehouse={warehouse} supplier confirmed={confirmed}
        quantities={(liveParts ?? initialParts).map(part => part.qtyBase)} lineCount={(liveParts ?? initialParts).length} />
      <Card title="Chi tiết kiểm hàng" className="min-w-0 rounded-md border-border-divider">
        <Form.List name="parts">{(fields, { add, remove }) => {
        const rows: InspectionRow[] = fields.flatMap(field => {
          const line = lines.find(item => item._id === form.getFieldValue(['parts', field.name, 'lineId']));
          const partNumber = fields.slice(0, field.name + 1).filter(part =>
            form.getFieldValue(['parts', part.name, 'lineId']) === line?._id).length;
          return line ? [{ ...line, key: field.key, fieldIndex: field.name, partNumber }] : [];
        });
        const columns: SupplierLineColumn<InspectionRow>[] = [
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
        { title: 'Thực kiểm đợt này', width: 185, render: (_, line, index) => <>
          <Form.Item hidden name={[line.fieldIndex, 'lineId']}><Input /></Form.Item>
          <Form.Item className="mb-0" name={[line.fieldIndex, 'qtyBase']} rules={[...required, {
            validator: async (_, value) => { const error = quantityError(value, limit(line), true, line.wholeBaseUnits); if (error) throw new Error(error); },
          }]}><InspectionQuantityInput disabled={confirmed || isLoading} line={line} label={line.partNumber <= 1 ? 'Thực kiểm' : `Thực kiểm phần ${line.partNumber}`} index={index} limit={limit(line)} /></Form.Item>
        </> },
        { title: 'Chất lượng', width: 113, render: (_, line) =>
          <Form.Item className="mb-0" name={[line.fieldIndex, 'qualityCode']}>
            <Select size="small" disabled={confirmed} aria-label="Chất lượng" options={inspectionQualityOptions} />
          </Form.Item> },
        { title: 'Bao bì', width: 126, render: (_, line) =>
          <Form.Item className="mb-0" name={[line.fieldIndex, 'packagingCondition']}>
            <Select size="small" disabled={confirmed} aria-label="Bao bì" options={inspectionPackagingOptions} />
          </Form.Item> },
        { title: 'Ghi chú', width: 128, render: (_, line) => <Form.Item className="mb-0" name={[line.fieldIndex, 'condition']}>
          <Input size="small" disabled={confirmed} maxLength={2000} aria-label={line.partNumber <= 1 ? 'Ghi chú' : `Ghi chú phần ${line.partNumber}`} />
        </Form.Item> },
        { title: 'Thao tác', width: 100, render: (_, line) => {
          const parts = liveParts ?? initialParts;
          const first = line.partNumber <= 1;
          if (confirmed) return '—';
          if (!first) return <Button variant="ghost" size="small" onClick={() => remove(line.fieldIndex)}>Bỏ phần</Button>;
          if (parts.filter(part => part.lineId === line._id).length >= 20) return '—';
          return <Button variant="outline" size="small" onClick={() => add({
            lineId: line._id, qtyBase: '', condition: '', qualityCode: parts[line.fieldIndex]?.qualityCode, packagingCondition: 'LOOSE',
          }, parts.map(part => part.lineId).lastIndexOf(line._id) + 1)}>Tách dòng</Button>;
        } },
        ];
        return isMobile ? <SupplierLineMobileCards rows={rows} columns={columns} numbered emptyText="Chưa có dòng hàng kiểm nào." />
          : <Table aria-label="Các dòng kiểm hàng trả" rowKey="key" dataSource={rows} pagination={false}
              bordered size="small" scroll={{ x: 1280 }}
              className="[&_tbody>tr>td.ant-table-cell]:align-top!" columns={columns} />;
        }}</Form.List>
      </Card>
      <Card title="Chứng cứ và ghi chú" className="min-w-0">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="min-w-0">
            <Form.Item name="evidenceIds" label="Chứng cứ kiểm hàng (tùy chọn)">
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
        <ReturnConfirmationReferences request={doc} />
        {lines.map(line => <p key={line._id}>
          {[line.productNameSnapshot, line.lotCode, line.sourceBinCode].filter(Boolean).join(' · ')}
          {' — '}{review && quantityLabel(combinedQuantity(review.parts.filter(part => part.lineId === line._id)), line)}
        </p>)}
        <p>Lượng kiểm dương được đưa vào phiếu xuất nháp.</p>
        {error && <Alert type="error" message={error} showIcon />}
      </Modal>
    </Form>;
}
