import { WorkflowQuantityInput } from '@features/return-workflows/WorkflowQuantity';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RollbackOutlined } from '@ant-design/icons';
import { Alert, Button, Form, Input, Modal } from '@shared/ui';
import type { ReceivingDocument, ReceivingDocumentLine } from '@features/purchase-orders/api/receivingApi';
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

  const submit = async ({ quantity, reason }: { quantity: string; reason: string }) => {
    const fingerprint = JSON.stringify({ quantity, reason });
    if (pending.current.fingerprint !== fingerprint) pending.current = { fingerprint, key: crypto.randomUUID() };
    setError('');
    try {
      const response = await create({ path: 'supplier-returns', body: {
        warehouseId: document.header.warehouseId, supplierId: document.header.supplierId,
        idempotencyKey: pending.current.key, note: reason,
        lines: [{ originLineId: line._id, balanceId: line.custodyBalanceId, qtyBase: quantity }],
      } }).unwrap();
      const id = response.data?.id || response.data?.documentId || response.data?._id;
      navigate(id ? `/supplier-returns/${encodeURIComponent(id)}` : '/supplier-returns');
    } catch (failure) { setError(errorText(failure)); }
  };

  return <>
    <Button leftIcon={<RollbackOutlined />} onClick={() => setOpen(true)}>Trả NCC</Button>
    <Modal title="Trả hàng tạm giữ cho nhà cung cấp" open={open} onCancel={() => { if (!isLoading) setOpen(false); }}
      onOk={() => form.submit()} confirmLoading={isLoading} okText="Gửi trả" cancelText="Đóng">
      <Form form={form} layout="vertical" className="flex flex-col gap-4" onFinish={submit}>
        <div>{document.documentNo} · {line.productNameSnapshot} · {line.lotLabelSnapshot}</div>
        <div>{document.header.supplierName} · {line.holdingLocationCode}</div>
        <Form.Item name="quantity" label={`Số lượng trả (${line.baseUnitSnapshot || 'đơn vị cơ bản'})`} rules={[
          { required: true, message: 'Nhập số lượng trả' },
          { validator: async (_, value: string) => { const message = quantityError(value, available); if (message) throw new Error(message); } },
        ]}><WorkflowQuantityInput line={line} label={`Số lượng trả (${line.baseUnitSnapshot || 'đơn vị cơ bản'})`} disabled={isLoading} /></Form.Item>
        <Form.Item name="reason" label="Lý do trả" rules={[{ required: true, whitespace: true, message: 'Nhập lý do trả' }]}>
          <Input.TextArea autoSize={{ minRows: 3, maxRows: 6 }} style={{ resize: 'none' }} disabled={isLoading} />
        </Form.Item>
        {error && <Alert type="error" message={error} />}
      </Form>
    </Modal>
  </>;
}
