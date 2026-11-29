import { quantityLabel, WorkflowQuantityInput } from '@features/return-workflows/WorkflowQuantity';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RollbackOutlined } from '@ant-design/icons';
import { Alert, Button, Form, Input, Modal, Table } from '@shared/ui';
import type { ReceivingDocument, ReceivingDocumentLine } from '@features/receiving/api/receivingApi';
import { useWorkflowCommandMutation } from '@features/return-workflows/api';
import { quantityError } from '@features/return-workflows/quantity';
import { errorText } from '@features/return-workflows/workflow-ui';

export function CustodySupplierReturnAction({ document, line }: { document: ReceivingDocument; line: ReceivingDocumentLine }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [form] = Form.useForm<{ quantity: string; reason: string }>();
  const [create, { isLoading }] = useWorkflowCommandMutation();
  const pending = useRef({ fingerprint: '', key: '' });
  const available = line.returnAvailableQty ?? '0';
  if (document.workflowStatus !== 'POSTED' || !document.capabilities?.createSupplierReturn || !line.custodyBalanceId || available === '0') return null;

  const submit = async ({ quantity, reason }: { quantity: string; reason: string }, saveDraft = false) => {
    const fingerprint = JSON.stringify({ quantity, reason, saveDraft });
    if (pending.current.fingerprint !== fingerprint) pending.current = { fingerprint, key: crypto.randomUUID() };
    setError('');
    try {
      const response = await create({ path: 'supplier-returns', body: {
        warehouseId: document.header.warehouseId, supplierId: document.header.supplierId, inspectionRequired: true,
        idempotencyKey: pending.current.key, note: reason, ...(saveDraft && { saveDraft: true }),
        lines: [{ originLineId: line._id, balanceId: line.custodyBalanceId, qtyBase: quantity }],
      } }).unwrap();
      const id = response.data?.id || response.data?.documentId || response.data?._id;
      navigate(id ? `/supplier-returns/${encodeURIComponent(id)}` : '/supplier-returns');
    } catch (failure) { setError(errorText(failure)); }
  };

  return <>
    <Button leftIcon={<RollbackOutlined />} onClick={() => setOpen(true)}>Trả NCC</Button>
    <Modal title="Trả hàng tạm giữ cho nhà cung cấp" width="var(--size-modal-xl)" open={open} onCancel={() => { if (!isLoading) setOpen(false); }}
      footer={(_, { OkBtn, CancelBtn }) => <><CancelBtn /><Button disabled={isLoading} onClick={() => void form.validateFields().then(values => submit(values, true), () => undefined)}>Lưu nháp</Button><OkBtn /></>}
      onOk={() => form.submit()} confirmLoading={isLoading} okText="Gửi trả" cancelText="Đóng">
      <Form form={form} layout="vertical" className="flex flex-col gap-4" onFinish={values => void submit(values)}>
        <div>{document.header.supplierName}, {line.holdingLocationCode}</div>
        <Table bordered size="small" rowKey="_id" pagination={false} scroll={{ x: 900 }} dataSource={[line]}
          columns={[
            { title: 'Dòng chứng từ nguồn', width: 280, render: () => <div>
              <div className="font-medium">{document.documentNo}</div>
              <div>{line.productNameSnapshot}</div>
            </div> },
            { title: 'Lô hàng', width: 160, render: () => line.lotLabelSnapshot || line.lotId || '—' },
            { title: 'Số lượng trả', width: 220, render: () => (
              <Form.Item name="quantity" className="mb-0" extra={'Còn đề nghị ' + quantityLabel(available, line)} rules={[
                { required: true, message: 'Nhập số lượng trả' },
                { validator: async (_, value: string) => {
                  const message = quantityError(value, available);
                  if (message) throw new Error(message);
                } },
              ]}>
                <WorkflowQuantityInput line={line} label={'Số lượng trả (' + (line.baseUnitSnapshot || 'đơn vị cơ bản') + ')'} disabled={isLoading} />
              </Form.Item>
            ) },
            { title: 'Lý do trả', width: 240, render: () => (
              <Form.Item name="reason" className="mb-0" rules={[{ required: true, whitespace: true, message: 'Nhập lý do trả' }]}>
                <Input.TextArea aria-label="Lý do trả" autoSize={{ minRows: 2, maxRows: 6 }} disabled={isLoading} />
              </Form.Item>
            ) },
          ]} />
        {error && <Alert type="error" message={error} />}
      </Form>
    </Modal>
  </>;
}
