import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShoppingCartOutlined } from '@ant-design/icons';

import { useHasPermission } from '@shared/hooks';
import { Button, DatePicker, Dialog, Input, Select, Table, Tag, message } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { formatCurrency, VND_ONLY } from '@shared/lib/format';
import { FieldError, focusFirstFieldError } from '@shared/components/FieldError';
import { ownerStore, vnToday } from '@shared/lib';
import { purchaseOrderStore } from '@features/purchase-orders/purchaseOrderStore';
import type { ReplenishmentItem, ReplenishmentOrder } from '@shared/types/replenishments/replenishment-legacy.types';
import type { PurchaseOrder } from '@shared/types/purchase-orders/purchase-order-legacy.types';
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
  const canCreate = useHasPermission('purchase_order:create');
  const navigate = useNavigate();
  const [suppliers] = useState(() => ownerStore.getSuppliers().filter((supplier) => supplier.status === 'active'));
  const eligibleLines = eligiblePurchaseLines(order);
  const [selectedIds, setSelectedIds] = useState<React.Key[]>(() => eligibleLines.map((line) => line.id));
  const [submitted, setSubmitted] = useState(false);
  const [createdOrders, setCreatedOrders] = useState<PurchaseOrder[]>([]);
  const [saving, setSaving] = useState(false);
  const [lineValues, setLineValues] = useState<PurchaseFormValues["lines"]>(() => Object.fromEntries(eligibleLines.map((line) => [line.id, {
    supplierId: suppliers.find((supplier) => supplier.id === line.supplierId)?.id || suppliers.find((supplier) => supplier.name === line.supplierName)?.id || suppliers.find((supplier) => supplier.name === ownerStore.getProductById(line.productId)?.defaultSupplier)?.id,
    unitPrice: String(line.estUnitPrice || ''),
  }])));
  const [groupValues, setGroupValues] = useState<PurchaseFormValues['groups']>({});
  const selectedLines = eligibleLines.filter((line) => selectedIds.includes(line.id));
  const groupedLines = new Map<string, ReplenishmentItem[]>();
  selectedLines.forEach((line) => {
    const supplierId = lineValues[line.id]?.supplierId;
    if (supplierId) groupedLines.set(supplierId, [...(groupedLines.get(supplierId) || []), line]);
  });

  const groupValue = (supplierId: string) => groupValues[supplierId] ?? {
    expectedDeliveryDate: '',
    paymentTerms: suppliers.find((item) => item.id === supplierId)?.paymentTerms || 'Thanh toán trong 30 ngày',
  };
  const lineError = (line: ReplenishmentItem) => {
    if (!selectedIds.includes(line.id)) return {};
    const value = lineValues[line.id];
    return {
      supplier: !value?.supplierId ? 'Vui lòng chọn nhà cung cấp.' : undefined,
      price: !Number.isFinite(Number(value?.unitPrice)) || !(Number(value?.unitPrice) > 0) ? 'Đơn giá phải lớn hơn 0.' : undefined,
    };
  };
  const groupError = (supplierId: string) => {
    const value = groupValue(supplierId);
    return {
      date: !value.expectedDeliveryDate ? 'Chọn ngày giao dự kiến.'
        : value.expectedDeliveryDate < vnToday() ? 'Ngày giao dự kiến không được trước hôm nay.' : undefined,
      terms: !value.paymentTerms.trim() ? 'Nhập điều khoản thanh toán.'
        : value.paymentTerms.trim().length > 500 ? 'Điều khoản thanh toán tối đa 500 ký tự.' : undefined,
    };
  };
  const selectionError = !selectedLines.length ? 'Vui lòng chọn ít nhất một mặt hàng đã duyệt chưa được lập đơn mua.' : undefined;
  const handleConfirm = () => {
    if (!canCreate || saving || createdOrders.length > 0) return;
    setSubmitted(true);
    if (selectionError || selectedLines.some((line) => Object.values(lineError(line)).some(Boolean)) ||
      Array.from(groupedLines.keys()).some((id) => Object.values(groupError(id)).some(Boolean))) {
      focusFirstFieldError();
      return;
    }
    try {
      const lines = selectedLines.map((line) => ({
        lineId: line.id, supplierId: lineValues[line.id].supplierId!, unitPrice: Number(lineValues[line.id].unitPrice),
      }));
      const groups = Array.from(groupedLines.keys()).map((supplierId) => ({
        supplierId,
        expectedDeliveryDate: groupValue(supplierId).expectedDeliveryDate,
        paymentTerms: groupValue(supplierId).paymentTerms.trim(),
      }));
      setSaving(true);
      const results = purchaseOrderStore.createFromReplenishment(order.id, lines, groups);
      setCreatedOrders(results);
      onCreated();
    } catch (cause) {
      if (cause instanceof Error) message.error(cause.message);
    } finally {
      setSaving(false);
    }
  };

  const columns: ColumnsType<ReplenishmentItem> = [
    { title: 'Sản phẩm', key: 'product', width: 240, render: (_, line) => <div><strong>{line.productSku}</strong><div className="text-text-secondary">{line.productName}</div></div> },
    { title: 'SL đã duyệt', key: 'quantity', width: 180, align: 'right', className: 'tabular-nums', render: (_, line) => formatQuantity(line, line.approvedQty || 0) },
    { title: 'Nhà cung cấp', key: 'supplier', width: 260, render: (_, line) => (
      <FieldError error={submitted ? lineError(line).supplier : undefined} compact>{(aria) => <Select
        {...aria} status={aria["aria-invalid"] ? 'error' : undefined} aria-label={`Nhà cung cấp ${line.productSku}`}
        placeholder="Chọn nhà cung cấp" className="w-full" value={lineValues[line.id]?.supplierId}
        options={suppliers.map((supplier) => ({ value: supplier.id, label: supplier.name }))}
        onChange={(supplierId) => setLineValues({ ...lineValues, [line.id]: { ...lineValues[line.id], supplierId } })}
      />}</FieldError>
    ) },
    { title: 'Đơn giá (đ/m²)', key: 'price', width: 180, render: (_, line) => (
      <FieldError error={submitted ? lineError(line).price : undefined} compact>{(aria) => <Input
        {...aria} status={aria["aria-invalid"] ? 'error' : undefined} aria-label={`Đơn giá ${line.productSku}`}
        type="number" min={1} step="1" className="text-right tabular-nums" value={lineValues[line.id]?.unitPrice ?? ''}
        onChange={(event) => setLineValues({ ...lineValues, [line.id]: { ...lineValues[line.id], unitPrice: event.target.value } })}
      />}</FieldError>
    ) },
  ];

  return (
    <Dialog open onClose={onClose} title="Tạo đơn mua hàng" icon={<ShoppingCartOutlined />} width={960} footer={createdOrders.length ? <Button onClick={onClose}>Đóng</Button> : <div className="flex flex-wrap justify-end gap-4"><Button variant="outline" onClick={onClose}>Huỷ</Button><Button onClick={() => void handleConfirm()} loading={saving}>Xác nhận tạo</Button></div>}>
      {createdOrders.length > 0 ? (
        <div className="space-y-6 py-4">
          <p>Đã tạo {createdOrders.length} đơn mua hàng ở trạng thái Nháp. Các mặt hàng đã chọn đã được liên kết với đơn mua hàng và không thể lập lại.</p>
          <div className="flex flex-wrap gap-4">{createdOrders.map((purchaseOrder) => <Button key={purchaseOrder.id} variant="outline" onClick={() => navigate(`/purchase-orders/${purchaseOrder.id}`)}>{purchaseOrder.code}, Nháp</Button>)}</div>
        </div>
      ) : (
        <div className="space-y-6 py-4">
          <p className="text-text-secondary">Chọn các mặt hàng chưa lập đơn mua. Mỗi nhà cung cấp sẽ được lập một đơn mua hàng riêng.</p>
          <FieldError error={submitted ? selectionError : undefined} />
          <div className="min-w-0 overflow-hidden">
            <Table columns={columns} dataSource={eligibleLines} rowKey="id" pagination={false} scroll={{ x: 860 }} rowSelection={{ selectedRowKeys: selectedIds, onChange: setSelectedIds }} />
          </div>
          <div className="space-y-6">
            <h3 className="font-semibold text-brand">Xem trước: sẽ tạo {groupedLines.size} đơn mua hàng</h3>
            {Array.from(groupedLines.entries()).map(([supplierId, lines]) => {
              const supplier = suppliers.find((candidate) => candidate.id === supplierId);
              const total = lines.reduce((sum, line) => sum + (line.approvedQty || 0) * (line.sqmPerBox || 1) * (Number(lineValues[line.id]?.unitPrice) || 0), 0);
              return (
                <div key={supplierId} className="rounded-md bg-bg-neutral p-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-4"><strong>{supplier?.name}</strong><Tag>Nháp, {lines.length} dòng, {formatCurrency(total, undefined, VND_ONLY)}</Tag></div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-sm" htmlFor={`legacy-po-date-${supplierId}`}>Ngày giao dự kiến</label>
                      <FieldError error={submitted ? groupError(supplierId).date : undefined}>{(aria) => <DatePicker
                        {...aria} status={aria["aria-invalid"] ? 'error' : undefined} id={`legacy-po-date-${supplierId}`}
                        aria-label={`Ngày giao dự kiến ${supplier?.name}`} minDate={vnToday()}
                        value={groupValue(supplierId).expectedDeliveryDate} className="w-full"
                        onValueChange={(expectedDeliveryDate) => setGroupValues({ ...groupValues, [supplierId]: { ...groupValue(supplierId), expectedDeliveryDate } })}
                      />}</FieldError>
                    </div>
                    <div>
                      <label className="mb-1 block text-sm" htmlFor={`legacy-po-terms-${supplierId}`}>Điều khoản thanh toán</label>
                      <FieldError error={submitted ? groupError(supplierId).terms : undefined}>{(aria) => <Input
                        {...aria} status={aria["aria-invalid"] ? 'error' : undefined} id={`legacy-po-terms-${supplierId}`}
                        maxLength={500} value={groupValue(supplierId).paymentTerms}
                        onChange={(event) => setGroupValues({ ...groupValues, [supplierId]: { ...groupValue(supplierId), paymentTerms: event.target.value } })}
                      />}</FieldError>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Dialog>
  );
}



