import { useState } from 'react';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { getCurrentUser, useCurrentRole } from '@shared/hooks';
import { Alert, Button, Form, Input, Select } from '@shared/ui';
import { ownerStore } from '@shared/lib';
import type { ReplenishmentItem, ReplenishmentOrder } from '@features/replenishments/types';
import type { TileProductDetail } from '@features/products/types';

interface DraftLine {
  id?: string;
  productId?: string;
  requestedQty?: number | string;
  supplierId?: string;
  colorTone?: string;
  notes?: string;
}

interface DraftValues {
  createdAt: string;
  warehouseName: string;
  priority: 'normal' | 'urgent' | 'high';
  notes: string;
  items: DraftLine[];
}

interface Props {
  order?: ReplenishmentOrder;
  onSaved: (order: ReplenishmentOrder) => void;
  onCancel: () => void;
}

function productToItem(product: TileProductDetail, line: DraftLine): ReplenishmentItem {
  // shortcut: Drafts use boxes to match PO quantities; add pallet conversion with the M-K08 workflow.
  const packaging = product.packaging.find((unit) => unit.name === 'Hộp');
  return {
    id: line.id || crypto.randomUUID(),
    productId: product.id,
    productSku: product.sku,
    productName: product.name,
    requestedQty: Number(line.requestedQty),
    unit: packaging?.name || 'Hộp',
    sqmPerBox: packaging?.sqm || 1,
    currentStockSqm: product.currentStockSqm,
    minStockSqm: product.minStockSqm,
    incomingPOQty: 0,
    avgSale30Days: 0,
    supplierId: line.supplierId,
    estUnitPrice: product.refPrice,
    colorTone: line.colorTone?.trim(),
    notes: line.notes?.trim(),
  };
}

export function ReplenishmentDraftEditor({ order, onSaved, onCancel }: Props) {
  const role = useCurrentRole();
  const [form] = Form.useForm<DraftValues>();
  const [products] = useState(() => ownerStore.getProducts().filter((product) => product.status === 'active'));
  const [suppliers] = useState(() => ownerStore.getSuppliers().filter((supplier) => supplier.status === 'active'));
  const [warehouses] = useState(() => ownerStore.getWarehouses());
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const lines = Form.useWatch('items', form) as DraftLine[] | undefined;

  const handleSave = async (submit: boolean) => {
    if (role !== 'accountant' || saving) return;
    setError('');
    try {
      const values = await form.validateFields();
      if (!values.items?.length) {
        setError('Thêm ít nhất một sản phẩm.');
        return;
      }
      if (new Set(values.items.map((line) => line.productId)).size !== values.items.length) {
        setError('Sản phẩm không được trùng trong cùng yêu cầu.');
        return;
      }
      const items = values.items.map((line) => {
        const product = products.find((candidate) => candidate.id === line.productId);
        if (!product) throw new Error('Chọn sản phẩm đang kinh doanh cho mọi dòng.');
        const item = productToItem(product, line);
        item.supplierName = suppliers.find((supplier) => supplier.id === item.supplierId)?.name;
        return item;
      });
      setSaving(true);
      const saved = ownerStore.saveReplenishmentDraft({
        ...order,
        id: order?.id || crypto.randomUUID(),
        code: order?.code || `YCBS-${Date.now()}`,
        status: 'draft',
        createdBy: order?.createdBy || getCurrentUser()?.name || 'Kế toán',
        daysPending: 0,
        createdAt: values.createdAt,
        warehouseName: values.warehouseName,
        priority: values.priority,
        notes: values.notes.trim(),
        items,
        estimatedTotalBudget: items.reduce((sum, item) => sum + item.requestedQty * (item.sqmPerBox || 1) * (item.estUnitPrice || 0), 0),
      });
      if (submit) ownerStore.submitReplenishment(saved.id);
      onSaved(ownerStore.getReplenishmentById(saved.id) || saved);
    } catch (cause) {
      if (cause instanceof Error) setError(cause.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSuggest = () => {
    const suggested = products.filter((product) => product.currentStockSqm < product.minStockSqm).map((product) => {
      const packaging = product.packaging.find((unit) => unit.name === 'Hộp');
      return {
        productId: product.id,
        requestedQty: Math.max(1, Math.ceil((product.maxStockSqm - product.currentStockSqm) / (packaging?.sqm || 1))),
        supplierId: suppliers.find((supplier) => supplier.name === product.defaultSupplier)?.id,
      };
    });
    if (!suggested.length) setError('Không có sản phẩm dưới tồn tối thiểu.');
    else form.setFieldValue('items', suggested);
  };

  return (
    <Form form={form} layout="vertical" initialValues={{ createdAt: order?.createdAt || new Date().toISOString().slice(0, 10), warehouseName: order?.warehouseName, priority: order?.priority || 'normal', notes: order?.notes, items: order?.items || [{}] }} className="space-y-6">
      {error && <Alert type="error" message={error} showIcon />}
      <div className="grid gap-4 sm:grid-cols-3">
        <Form.Item name="createdAt" label="Ngày yêu cầu" rules={[{ required: true, message: 'Chọn ngày yêu cầu.' }]}><Input type="date" /></Form.Item>
        <Form.Item name="warehouseName" label="Kho áp dụng" rules={[{ required: true, message: 'Chọn kho áp dụng.' }]}><Select placeholder="Chọn kho" options={warehouses.map((warehouse) => ({ label: warehouse.name, value: warehouse.name }))} /></Form.Item>
        <Form.Item name="priority" label="Mức ưu tiên" rules={[{ required: true }]}><Select options={[{ label: 'Thường', value: 'normal' }, { label: 'Gấp', value: 'urgent' }, { label: 'Cao', value: 'high' }]} /></Form.Item>
      </div>
      <Form.Item name="notes" label="Lý do bổ sung" rules={[{ required: true, whitespace: true, message: 'Nhập lý do bổ sung.' }, { max: 500, message: 'Lý do tối đa 500 ký tự.' }]}><Input.TextArea rows={3} maxLength={500} showCount placeholder="Mô tả lý do đề xuất bổ sung hàng (tối đa 500 ký tự)" /></Form.Item>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4"><h3 className="font-semibold text-brand">Dòng hàng</h3><Button variant="outline" onClick={handleSuggest}>Gợi ý từ tồn dưới mức tối thiểu</Button></div>
        <Form.List name="items">
          {(fields, { add, remove }) => <div className="space-y-6">
            {fields.map((field) => {
              const line = lines?.[field.name];
              const product = products.find((candidate) => candidate.id === line?.productId);
              const packaging = product?.packaging.find((unit) => unit.name === 'Hộp');
              return <div key={field.key} className="rounded-lg bg-bg-neutral p-6">
                <div className="mb-4 flex justify-between gap-4"><strong>Dòng {field.name + 1}</strong><Button variant="ghost" aria-label={`Xoá dòng ${field.name + 1}`} leftIcon={<DeleteOutlined />} onClick={() => remove(field.name)}>Xoá</Button></div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Form.Item name={[field.name, 'productId']} label="Sản phẩm" rules={[{ required: true, message: 'Chọn sản phẩm.' }]}><Select showSearch optionFilterProp="label" placeholder="Chọn sản phẩm" options={products.map((candidate) => ({ value: candidate.id, label: `${candidate.sku} · ${candidate.name} · ${candidate.grade}` }))} /></Form.Item>
                  <Form.Item name={[field.name, 'requestedQty']} label={`SL đề xuất (${packaging?.name || 'Hộp'})`} rules={[{ required: true, message: 'Nhập số lượng.' }, { validator: (_, value) => Number.isInteger(Number(value)) && Number(value) > 0 ? Promise.resolve() : Promise.reject(new Error('Số lượng phải là số nguyên lớn hơn 0.')) }]}><Input type="number" min={1} step={1} /></Form.Item>
                  <Form.Item name={[field.name, 'supplierId']} label="NCC đề xuất"><Select allowClear placeholder="Chọn nhà cung cấp" options={suppliers.map((supplier) => ({ label: supplier.name, value: supplier.id }))} /></Form.Item>
                  <Form.Item name={[field.name, 'colorTone']} label="Tone yêu cầu"><Input maxLength={100} placeholder="Ví dụ: Tone 01, Tone B" /></Form.Item>
                </div>
                {product && (
                  <div className="mb-4 rounded bg-white p-3 border border-border-divider flex flex-wrap gap-4 text-xs text-text-secondary">
                    <span>ĐVT: <strong className="text-text-main">{packaging?.name || 'Hộp'}</strong></span>
                    <span>Tồn hiện tại: <strong className="text-text-main">{product.currentStockSqm.toLocaleString('vi-VN')} m²</strong></span>
                    <span>Tồn tối thiểu: <strong className="text-text-main">{product.minStockSqm.toLocaleString('vi-VN')} m²</strong></span>
                    <span>Quy đổi m²: <strong className="text-brand">{(Number(line?.requestedQty || 0) * (packaging?.sqm || 1)).toLocaleString('vi-VN')} m²</strong></span>
                  </div>
                )}
                <Form.Item name={[field.name, 'notes']} label="Ghi chú dòng" rules={[{ max: 200, message: 'Ghi chú tối đa 200 ký tự.' }]}><Input maxLength={200} placeholder="Ghi chú đặc thù cho dòng hàng (tối đa 200 ký tự)" /></Form.Item>
              </div>;
            })}
            <Button variant="outline" leftIcon={<PlusOutlined />} onClick={() => add({})}>Thêm dòng hàng</Button>
          </div>}
        </Form.List>
      </div>
      <div className="flex flex-wrap justify-end gap-4"><Button variant="outline" onClick={onCancel}>Huỷ</Button><Button variant="outline" loading={saving} onClick={() => void handleSave(false)}>Lưu nháp</Button><Button loading={saving} onClick={() => void handleSave(true)}>Gửi duyệt</Button></div>
    </Form>
  );
}


