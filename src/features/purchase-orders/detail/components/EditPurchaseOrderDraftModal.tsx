import { PurchaseCoverageReview, purchaseCoverageConflict, type PurchaseCoverageEvaluation } from '../../components/PurchaseCoverageReview';
import { useRef, useState } from 'react';
import { Alert, Button, Dialog, Form, Input, Select, message } from '@shared/ui';
import { useGetSupplierNamesQuery } from '@features/suppliers';
import {
  useUpdatePurchaseOrderMutation,
  type PurchaseOrderDetail,
  type UpdatePurchaseOrderInput,
} from '../../api/purchaseOrdersApi';
import { commandErrorMessage, commandResultUncertain } from './purchaseOrderCommandErrors';

interface Values {
  supplierId: string;
  expectedOn: string;
  quantities: Record<string, string>;
}

const dateInput = (value: string | null) => value
  ? new Date(value).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }) : '';

export function EditPurchaseOrderDraftModal({ order, onClose }: {
  order: PurchaseOrderDetail;
  onClose: () => void;
}) {
  const [form] = Form.useForm<Values>();
  const [update, { isLoading }] = useUpdatePurchaseOrderMutation();
  const suppliers = useGetSupplierNamesQuery();
  const [error, setError] = useState('');
  const [coverageRows,setCoverageRows]=useState<PurchaseCoverageEvaluation[]>([]);
  const [coverageAcknowledgments,setCoverageAcknowledgments]=useState<Array<{lineId:string;evaluationKey:string}>>([]);
  const [uncertain, setUncertain] = useState(false);
  const pending = useRef<UpdatePurchaseOrderInput | null>(null);
  const submitting = useRef(false);
  const lines = order.draftEdit?.lines ?? [];
  const missingSource = !lines.length || lines.some(line => !line.rrLineId || !line.approvalId);
  const initialDate = dateInput(order.expectedOn);
  const options = suppliers.data?.data.map(supplier => ({ value: supplier.id, label: supplier.name })) ?? [];
  if (order.supplier && !options.some(option => option.value === order.supplier?.id)) {
    options.unshift({ value: order.supplier.id, label: order.supplier.name });
  }

  const save = async () => {
    if (submitting.current || missingSource) return;
    submitting.current = true;
    setError('');
    let payload = pending.current;
    if (!payload) {
      let values: Values;
      try { values = await form.validateFields(); } catch { submitting.current = false; return; }
      payload = {
        id: order.id,
        ...(coverageAcknowledgments.length && {evaluations:coverageAcknowledgments}),
        expectedVersion: order.version,
        operationKey: crypto.randomUUID(),
        warehouseId: order.warehouse!.id,
        supplierId: values.supplierId,
        ...(values.expectedOn && { expectedOn: values.expectedOn === initialDate && order.expectedOn
          ? order.expectedOn : new Date(`${values.expectedOn}T00:00:00+07:00`).toISOString() }),
        lines: lines.map(line => ({ id: line.id, rrLineId: line.rrLineId!, approvalId: line.approvalId!,
          enteredQty: values.quantities[line.id].trim() })),
      };
    }
    pending.current = payload;
    try {
      await update(payload).unwrap();
      pending.current = null;
      message.success('Đã lưu PO nháp. Bạn có thể xác nhận PO khi thông tin đã đúng.');
      onClose();
    } catch (failure) {
      setCoverageRows(purchaseCoverageConflict(failure));
      const unknown = commandResultUncertain(failure);
      setUncertain(unknown);
      if (!unknown) pending.current = null;
      setError(commandErrorMessage(failure));
    } finally { submitting.current = false; }
  };

  const locked = isLoading || uncertain;
  return <Dialog open title={`Sửa PO nháp ${order.documentNo}`} width={720}
    onClose={() => { if (!submitting.current && !uncertain) onClose(); }}
    footer={<div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
      <Button variant="outline" disabled={locked} onClick={onClose}>Hủy</Button>
      <Button type="primary" loading={isLoading} disabled={missingSource}
        aria-label={uncertain ? 'Thử lưu lại cùng yêu cầu' : 'Lưu thay đổi'}
        onClick={() => void save()}>{uncertain ? 'Thử lưu lại cùng yêu cầu' : 'Lưu thay đổi'}</Button>
    </div>}>
    <div className="space-y-4 py-4">
      <p>Kho nhận: <strong>{order.warehouse?.name}</strong>. Lưu thay đổi vẫn giữ PO ở trạng thái Nháp.</p>
      {missingSource && <Alert type="warning" showIcon message="Thiếu liên kết RR hoặc phê duyệt. Đóng form và tải lại PO để kiểm tra nguồn." />}
      {error && <Alert type="error" showIcon message={error} />}
      <PurchaseCoverageReview rows={coverageRows} onConfirm={rows=>{setCoverageAcknowledgments(rows);setCoverageRows([]);setError('');}}/>
      {uncertain && <Alert type="warning" showIcon message="Chưa xác định kết quả lưu. Thử lại cùng yêu cầu trước khi sửa tiếp hoặc đóng form." />}
      <Form form={form} layout="vertical" disabled={locked} initialValues={{
        supplierId: order.supplier?.id, expectedOn: initialDate,
        quantities: Object.fromEntries(lines.map(line => [line.id, line.enteredQty])),
      }}>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Form.Item name="supplierId" label="Nhà cung cấp" rules={[{ required: true, message: 'Chọn nhà cung cấp.' }]}>
            <Select loading={suppliers.isLoading} options={options} showSearch optionFilterProp="label" />
          </Form.Item>
          <Form.Item name="expectedOn" label="Ngày dự kiến giao">
            <Input type="date" />
          </Form.Item>
        </div>
        {suppliers.isError && <Alert type="warning" message="Không tải được danh sách nhà cung cấp. Có thể giữ NCC hiện tại hoặc thử tải lại."
          action={<Button onClick={() => void suppliers.refetch()}>Tải lại NCC</Button>} />}
        <h3 className="mb-4 font-semibold">Số lượng đặt mua</h3>
        <div className="max-h-[45vh] overflow-y-auto">
          {lines.map(line => {
            const product = order.lines.find(item => item.lineId === line.id)?.product;
            return <Form.Item key={line.id} name={['quantities', line.id]}
              label={`${product?.name ?? product?.sku ?? line.id} (${line.enteredUomCode ?? 'đơn vị đặt mua'})`}
              rules={[{ validator: async (_, value: string) => {
                if (!/^\d+(?:\.\d+)?$/.test(value?.trim() ?? '') || !/[1-9]/.test(value)) {
                  throw new Error('Nhập số lượng lớn hơn 0, dùng dấu chấm cho phần thập phân.');
                }
              } }]}>
              <Input inputMode="decimal" aria-label={`Số lượng đặt mua ${product?.name ?? line.id}`} />
            </Form.Item>;
          })}
        </div>
      </Form>
    </div>
  </Dialog>;
}
