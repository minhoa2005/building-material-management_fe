import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShoppingCartOutlined } from '@ant-design/icons';

import { useCurrentRole } from '@shared/hooks';
import { Alert, Button, Dialog, Form, Input, Select, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { formatCurrency, VND_ONLY } from '@shared/lib/format';
import { ownerStore } from '@shared/lib';
import { purchaseOrderStore } from '@features/purchase-orders/purchaseOrderStore';
import type { ReplenishmentItem, ReplenishmentOrder } from '@features/replenishments/types';
import type { PurchaseOrder } from '@features/purchase-orders/purchaseOrderTypes';
import { eligiblePurchaseLines, formatQuantity } from '../../components/replenishmentUtils';

interface PurchaseFormValues {
  lines: Record<string, { supplierId?: string; unitPrice: string }>;
  groups: Record<string, { expectedDeliveryDate: string; paymentTerms: string }>;
}

interface Props {
  order: ReplenishmentOrder;
  onClose: () => void;
  onCreated: () => void;
}

export function CreatePurchaseOrdersDialog({ order, onClose, onCreated }: Props) {
  const role = useCurrentRole();
  const navigate = useNavigate();
  const [form] = Form.useForm<PurchaseFormValues>();
  const [suppliers] = useState(() => ownerStore.getSuppliers().filter((supplier) => supplier.status === 'active'));
  const eligibleLines = eligiblePurchaseLines(order);
  const [selectedIds, setSelectedIds] = useState<React.Key[]>(() => eligibleLines.map((line) => line.id));
  const [error, setError] = useState('');
  const [createdOrders, setCreatedOrders] = useState<PurchaseOrder[]>([]);
  const [saving, setSaving] = useState(false);
  const initialLines = Object.fromEntries(eligibleLines.map((line) => [line.id, {
    supplierId: suppliers.find((supplier) => supplier.id === line.supplierId)?.id || suppliers.find((supplier) => supplier.name === line.supplierName)?.id || suppliers.find((supplier) => supplier.name === ownerStore.getProductById(line.productId)?.defaultSupplier)?.id,
    unitPrice: String(line.estUnitPrice || ''),
  }]));
  const watchedLines = Form.useWatch('lines', form) as PurchaseFormValues['lines'] | undefined;
  const lineValues = watchedLines || initialLines;
  const selectedLines = eligibleLines.filter((line) => selectedIds.includes(line.id));
  const groupedLines = new Map<string, ReplenishmentItem[]>();
  selectedLines.forEach((line) => {
    const supplierId = lineValues[line.id]?.supplierId;
    if (supplierId) groupedLines.set(supplierId, [...(groupedLines.get(supplierId) || []), line]);
  });

  const handleConfirm = async () => {
    if (role !== 'accountant' || saving || createdOrders.length > 0) return;
    setError('');
    if (selectedLines.length === 0) {
      setError('Vui lòng chọn ít nhất một mặt hàng đã duyệt chưa được lập đơn mua.');
      return;
    }
    try {
      const values = await form.validateFields();
      let hasLineError = false;
      const lines = selectedLines.map((line) => {
        const val = values.lines?.[line.id];
        const supplierId = val?.supplierId || '';
        const unitPrice = Number(val?.unitPrice);
        if (!supplierId) {
          form.setFields([{ name: ['lines', line.id, 'supplierId'], errors: ['Vui lòng chọn nhà cung cấp.'] }]);
          hasLineError = true;
        }
        if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
          form.setFields([{ name: ['lines', line.id, 'unitPrice'], errors: ['Đơn giá phải lớn hơn 0.'] }]);
          hasLineError = true;
        }
        return {
          lineId: line.id,
          supplierId,
          unitPrice,
        };
      });
      if (hasLineError) {
        return;
      }
      const groups = Array.from(new Set(lines.map((line) => line.supplierId))).map((supplierId) => ({
        supplierId,
        expectedDeliveryDate: values.groups?.[supplierId]?.expectedDeliveryDate || '',
        paymentTerms: values.groups?.[supplierId]?.paymentTerms || '',
      }));
      setSaving(true);
      const results = purchaseOrderStore.createFromReplenishment(order.id, lines, groups);
      setCreatedOrders(results);
      onCreated();
    } catch (cause) {
      if (cause instanceof Error) setError(cause.message);
    } finally {
      setSaving(false);
    }
  };

  const columns: ColumnsType<ReplenishmentItem> = [
    { title: 'Sản phẩm', key: 'product', width: 240, render: (_, line) => <div><strong>{line.productSku}</strong><div className="text-text-secondary">{line.productName}</div></div> },
    { title: 'SL đã duyệt', key: 'quantity', width: 180, align: 'right', className: 'tabular-nums', render: (_, line) => formatQuantity(line, line.approvedQty || 0) },
    { title: 'Nhà cung cấp', key: 'supplier', width: 260, render: (_, line) => <Form.Item name={['lines', line.id, 'supplierId']} className="mb-0!"><Select aria-label={`Nhà cung cấp ${line.productSku}`} placeholder="Chọn nhà cung cấp" className="w-full" options={suppliers.map((supplier) => ({ value: supplier.id, label: supplier.name }))} /></Form.Item> },
    { title: 'Đơn giá (đ/m²)', key: 'price', width: 180, render: (_, line) => <Form.Item name={['lines', line.id, 'unitPrice']} className="mb-0!"><Input aria-label={`Đơn giá ${line.productSku}`} type="number" min={1} step="1" className="text-right tabular-nums" /></Form.Item> },
  ];

  return (
    <Dialog open onClose={onClose} title="Tạo đơn mua hàng" icon={<ShoppingCartOutlined />} width={960} footer={createdOrders.length ? <Button onClick={onClose}>Đóng</Button> : <div className="flex flex-wrap justify-end gap-4"><Button variant="outline" onClick={onClose}>Huỷ</Button><Button onClick={() => void handleConfirm()} loading={saving}>Xác nhận tạo</Button></div>}>
      {createdOrders.length > 0 ? (
        <div className="space-y-6 py-4">
          <p>Đã tạo {createdOrders.length} đơn mua hàng ở trạng thái Nháp. Các mặt hàng đã chọn đã được liên kết với đơn mua hàng và không thể lập lại.</p>
          <div className="flex flex-wrap gap-4">{createdOrders.map((purchaseOrder) => <Button key={purchaseOrder.id} variant="outline" onClick={() => navigate(`/purchase-orders/${purchaseOrder.id}`)}>{purchaseOrder.code} · Nháp</Button>)}</div>
        </div>
      ) : (
        <Form form={form} layout="vertical" initialValues={{ lines: initialLines }} className="space-y-6 py-4">
          <p className="text-text-secondary">Chọn các mặt hàng chưa lập đơn mua. Mỗi nhà cung cấp sẽ được lập một đơn mua hàng riêng.</p>
          {error && <Alert type="error" message={error} showIcon />}
          <div className="min-w-0 overflow-hidden">
            <Table columns={columns} dataSource={eligibleLines} rowKey="id" pagination={false} scroll={{ x: 860 }} rowSelection={{ selectedRowKeys: selectedIds, onChange: setSelectedIds }} />
          </div>
          <div className="space-y-6">
            <h3 className="font-semibold text-brand">Xem trước: sẽ tạo {groupedLines.size} đơn mua hàng</h3>
            {Array.from(groupedLines.entries()).map(([supplierId, lines]) => {
              const supplier = suppliers.find((candidate) => candidate.id === supplierId);
              const total = lines.reduce((sum, line) => sum + (line.approvedQty || 0) * (line.sqmPerBox || 1) * (Number(lineValues[line.id]?.unitPrice) || 0), 0);
              return (
                <div key={supplierId} className="rounded-lg bg-bg-neutral p-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-4"><strong>{supplier?.name}</strong><Tag>Nháp · {lines.length} dòng · {formatCurrency(total, undefined, VND_ONLY)}</Tag></div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Form.Item name={['groups', supplierId, 'expectedDeliveryDate']} label="Ngày giao dự kiến" rules={[{ required: true, message: 'Chọn ngày giao dự kiến.' }]}><Input type="date" aria-label={`Ngày giao dự kiến ${supplier?.name}`} min={new Date().toISOString().slice(0, 10)} /></Form.Item>
                    <Form.Item name={['groups', supplierId, 'paymentTerms']} label="Điều khoản thanh toán" initialValue={supplier?.paymentTerms || 'Thanh toán trong 30 ngày'} rules={[{ required: true, whitespace: true, message: 'Nhập điều khoản thanh toán.' }]}><Input maxLength={500} /></Form.Item>
                  </div>
                </div>
              );
            })}
          </div>
        </Form>
      )}
    </Dialog>
  );
}



