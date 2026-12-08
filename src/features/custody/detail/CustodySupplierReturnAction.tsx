import { normalizeReturnRequestQuantity, ReturnQuantityField, ReturnRequestProductCell, ReturnUnitField } from '@features/return-workflows';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RollbackOutlined } from '@ant-design/icons';
import { Alert, Button, Form, Input, Modal, Table } from '@shared/ui';
import type { ReceivingDocument, ReceivingDocumentLine } from '@shared/types/receiving/receiving.types';
import { useWorkflowCommandMutation } from '@features/return-workflows/api';
import { errorText, ReturnPlannedDateField } from '@features/return-workflows/workflow-ui';
import { CustodyStockSummary } from './CustodyStockSummary';
import { formatCartons } from '@shared/components';

type ReturnFields = { enteredQty: string; enteredUnit?: string; reason: string; plannedDate?: string };

export function CustodySupplierReturnAction({ document, line }: { document: ReceivingDocument; line: ReceivingDocumentLine }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [review, setReview] = useState<{ values: ReturnFields; quantity: string; draft: boolean }>();
  const [form] = Form.useForm<ReturnFields>();
  const [create, { isLoading }] = useWorkflowCommandMutation();
  const pending = useRef({ fingerprint: '', key: '' });
  const available = line.returnAvailableQty ?? '0';
  if (document.workflowStatus !== 'POSTED' || !document.capabilities?.createSupplierReturn || !line.custodyBalanceId || available === '0') return null;
  const quantitySource = { ...line, availableQty: available };

  const submit = async (values: ReturnFields, saveDraft = false, confirmed = false) => {
    const { enteredQty, enteredUnit, reason, plannedDate } = values;
    const { qtyBase: quantity, error } = normalizeReturnRequestQuantity(enteredQty, enteredUnit, quantitySource);
    if (error) { setError(error); return; }
    if (!confirmed && (!saveDraft || Number(line.custodyBalanceQty) > Number(available))) {
      setError('');
      setReview({ values, quantity, draft: saveDraft });
      return;
    }
    const fingerprint = JSON.stringify({ quantity, reason, plannedDate, saveDraft });
    if (pending.current.fingerprint !== fingerprint) pending.current = { fingerprint, key: crypto.randomUUID() };
    setError('');
    try {
      const response = await create({ path: 'supplier-returns', body: {
        warehouseId: document.header.warehouseId, supplierId: document.header.supplierId, inspectionRequired: true,
        idempotencyKey: pending.current.key, note: reason, ...(saveDraft && { saveDraft: true }), ...(plannedDate && { plannedDate }),
        lines: [{ originLineId: line._id, balanceId: line.custodyBalanceId, qtyBase: quantity }],
      } }).unwrap();
      const id = response.data?.id || response.data?.documentId || response.data?._id;
      navigate(id ? `/supplier-returns/${encodeURIComponent(id)}` : '/supplier-returns');
    } catch (failure) { setError(errorText(failure)); }
  };

  return <>
    <Button leftIcon={<RollbackOutlined />} onClick={() => setOpen(true)}>Trả NCC</Button>
    <Modal title={review ? (review.draft ? 'Kiểm tra trước khi lưu nháp' : 'Kiểm tra trước khi gửi') : 'Trả hàng tạm giữ cho nhà cung cấp'}
      width="var(--size-modal-xl)" open={open} onCancel={() => {
        if (!isLoading) { if (review) { setReview(undefined); setError(''); } else setOpen(false); }
      }}
      footer={(_, { OkBtn, CancelBtn }) => <><CancelBtn />{!review && <Button disabled={isLoading} onClick={() => void form.validateFields().then(values => submit(values, true), () => undefined)}>Lưu nháp</Button>}<OkBtn /></>}
      onOk={() => { if (review) void submit(review.values, review.draft, true); else form.submit(); }}
      confirmLoading={isLoading} okText={review ? (review.draft ? 'Xác nhận lưu nháp' : 'Xác nhận gửi chủ cửa hàng') : 'Gửi chủ cửa hàng duyệt'} cancelText={review ? 'Quay lại' : 'Đóng'}>
      <Form form={form} layout="vertical" className={review ? 'hidden' : 'min-w-0 space-y-4'} onFinish={values => void submit(values)}>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {document.header.supplierName && <div><span className="text-text-secondary">Nhà cung cấp </span><strong>{document.header.supplierName}</strong></div>}
          {line.holdingLocationCode && <div><span className="text-text-secondary">Vị trí giữ hộ </span><strong>{line.holdingLocationCode}</strong></div>}
        </div>
        <ReturnPlannedDateField supplier />
        <section className="min-w-0 space-y-4 rounded-xl border border-border-divider bg-bg-card p-4">
          <h3 className="border-b border-border-divider pb-3 text-base font-semibold">Danh sách sản phẩm</h3>
          <Table bordered size="small" rowKey="_id" pagination={false} scroll={{ x: 980 }} dataSource={[line]}
            className="[&_tbody>tr>td.ant-table-cell]:align-top!"
            columns={[
              { title: 'Sản phẩm', width: 220, render: (_, row) => <ReturnRequestProductCell sku={row.productSkuSnapshot}
                name={row.productNameSnapshot} unit={row.baseUnitSnapshot || row.productSpec?.baseUnit || undefined} productSpec={row.productSpec} /> },
              { title: 'Dòng chứng từ nguồn', width: 218, render: () => <span className="break-words font-medium">{document.documentNo}</span> },
              { title: 'Lô hàng', width: 184, render: (_, row) => <div className="space-y-2">
                <div>{row.lotLabelSnapshot || row.lotSpec?.manufacturerLot || row.lotId || '—'}</div>
                <CustodyStockSummary line={row} returnFlow />
              </div> },
              { title: 'Số lượng trả', width: 132, render: () => <ReturnQuantityField source={quantitySource} disabled={isLoading} /> },
              { title: 'Đơn vị nhập', width: 110, render: () => <ReturnUnitField source={quantitySource} disabled={isLoading} /> },
              { title: 'Lý do trả', render: () => (
                <Form.Item name="reason" className="mb-0" rules={[{ required: true, whitespace: true, message: 'Nhập lý do trả' }]}>
                  <Input.TextArea aria-label="Lý do trả" autoSize={{ minRows: 2, maxRows: 6 }} disabled={isLoading} />
                </Form.Item>
              ) },
            ]} />
        </section>
      </Form>
      {review && <div className="space-y-3">
        <strong>{document.documentNo} · {line.lotLabelSnapshot || line.lotSpec?.manufacturerLot || line.lotId} · {line.holdingLocationCode}</strong>
        <CustodyStockSummary line={line} returnFlow />
        <p>Lần này đề nghị trả {formatCartons(review.quantity, line.packagingSnapshot?.baseUnitsPerPackage ?? line.lotSpec?.piecesPerCarton ?? undefined, line.baseUnitSnapshot || line.productSpec?.baseUnit || 'đơn vị gốc')}</p>
        <p>{review.values.reason}</p>
      </div>}
      {error && <Alert type="error" message={error} />}
    </Modal>
  </>;
}
