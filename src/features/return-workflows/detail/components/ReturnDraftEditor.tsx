import { useRef, useState } from 'react';
import { Alert, Button, Card, Form, Input, Modal, Table } from '@shared/ui';
import { useWorkflowCommandMutation, type Line, type WorkflowDocument } from '../../api';
import { WorkflowQuantityInput } from '../../WorkflowQuantity';
import { errorText, required, type Resource } from '../../workflow-ui';
import { quantityError } from '../../quantity';
import { ReturnProductCell } from '../../ReturnProductCell';

type DraftForm = { note: string; quantities: string[]; reasons: string[] };
type DraftAction = 'edit' | 'submit' | 'cancel';

export function ReturnDraftEditor({ doc, resource, onSaved }: {
  doc: WorkflowDocument; resource: Resource; onSaved: () => void;
}) {
  const [form] = Form.useForm<DraftForm>();
  const [command, { isLoading }] = useWorkflowCommandMutation();
  const [confirm, setConfirm] = useState<'submit' | 'cancel'>();
  const [failure, setFailure] = useState('');
  const pending = useRef({ fingerprint: '', key: '' });
  const supplier = resource === 'supplier-returns';
  const lines = doc.lines ?? [];

  async function save(action: DraftAction) {
    const values = action === 'cancel' ? await form.validateFields(['note']).catch(() => undefined)
      : await form.validateFields().catch(() => undefined);
    if (!values) return;
    const payload = {
      expectedVersion: doc.version, ...((supplier || action === 'cancel') && { note: values.note }),
      ...(action !== 'cancel' && {
        warehouseId: doc.header?.warehouseId,
        ...(supplier ? { supplierId: doc.header?.supplierId } : {
          customerName: doc.header?.customerName, customerPhone: doc.header?.customerPhone,
          salesOrderReference: doc.header?.salesOrderReference,
        }),
        lines: lines.map((line, index) => ({
          qtyBase: values.quantities[index],
          ...(supplier ? {
            originLineId: line.details?.originLineId, balanceId: line.details?.sourceBalanceId,
            defectHoldId: line.details?.defectHoldId,
          } : {
            historicalExternalLineId: line.details?.historicalExternalLineId,
            salesIssueLineId: line.details?.originalIssueLineId,
            lotId: doc.header?.intakeMode === 'DIRECT' && line.details?.originalIssueLineId ? line.lotId : undefined,
            reason: values.reasons[index],
          }),
        })),
      }),
    };
    const fingerprint = JSON.stringify({ action, payload });
    if (pending.current.fingerprint !== fingerprint) pending.current = { fingerprint, key: crypto.randomUUID() };
    setFailure('');
    try {
      await command({ path: `${resource}/${encodeURIComponent(doc._id)}/draft/${action}`, body: { ...payload, idempotencyKey: pending.current.key } }).unwrap();
      setConfirm(undefined);
      onSaved();
    } catch (error) { setFailure(errorText(error)); setConfirm(undefined); }
  }

  return <Card title="Sửa bản nháp">
    <Form form={form} layout="vertical" disabled={isLoading} initialValues={{
      note: doc.note || '', quantities: lines.map(line => line.qtyBase), reasons: lines.map(line => line.details?.reason),
    }} className="space-y-4">
      <Table<Line> rowKey="_id" dataSource={lines} pagination={false} columns={[
        { title: 'Hàng hóa', render: (_, line) => <ReturnProductCell line={line} /> },
        { title: 'Lô', dataIndex: 'lotCode' },
        { title: 'Số lượng đề nghị', render: (_, line, index) => <Form.Item name={['quantities', index]} rules={[...required, {
          validator: async (_, value) => { const error = quantityError(value, undefined, false, line.wholeBaseUnits); if (error) throw new Error(error); },
        }]}><WorkflowQuantityInput line={line} label="Số lượng đề nghị" /></Form.Item> },
        ...(!supplier ? [{ title: 'Lý do trả', render: (_: unknown, _line: Line, index: number) =>
          <Form.Item name={['reasons', index]} rules={required}><Input aria-label="Lý do trả" /></Form.Item> }] : []),
      ]} />
      <Form.Item name="note" label="Ghi chú / lý do hủy" rules={confirm === 'cancel' || supplier ? required : undefined}>
        <Input.TextArea />
      </Form.Item>
      {failure && <Alert type="error" showIcon message={failure} />}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => void save('edit')}>Lưu chỉnh sửa</Button>
        <Button type="primary" onClick={() => setConfirm('submit')}>Gửi đề nghị</Button>
        <Button variant="outline" onClick={() => setConfirm('cancel')}>Hủy bản nháp</Button>
      </div>
      <Modal title={confirm === 'cancel' ? 'Hủy bản nháp' : 'Gửi đề nghị'} open={Boolean(confirm)} confirmLoading={isLoading}
        onCancel={() => { if (!isLoading) setConfirm(undefined); }} onOk={() => confirm && void save(confirm)}>
        {confirm === 'cancel' ? 'Nhập lý do trong ô ghi chú trước khi xác nhận hủy.' : 'Kiểm tra số lượng và giữ phần hàng có thể trả theo chứng từ nguồn.'}
      </Modal>
    </Form>
  </Card>;
}
