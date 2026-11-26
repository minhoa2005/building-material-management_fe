import { Alert, Button, Form, Input, Select } from '@shared/ui';
import { quantityUnits } from '@features/return-workflows/quantity';
import type { GoodsIssue } from './api';
import { quantityError } from './QuantityField';

type Allocation = { lineId: string; sourceBalanceId: string; locationId: string; qtyBase: string };
export function ManualPickingForm({ doc, locked, onSubmit }: { doc: GoodsIssue; locked: boolean; onSubmit: (rows: Allocation[]) => void }) {
  const [form] = Form.useForm<{ allocations: Allocation[] }>();
  const watched = Form.useWatch('allocations', form) as Allocation[] | undefined;
  const submit = ({ allocations }: { allocations: Allocation[] }) => {
    for (const item of doc.items) {
      const quantity = allocations.filter(r => r.lineId === item._id).reduce((n, r) => n + (quantityUnits(r.qtyBase) ?? 0n), 0n);
      if (quantity !== quantityUnits(item.qtyBase)) {
        const index = Math.max(0, allocations.findIndex(r => r.lineId === item._id));
        form.setFields([{ name: ['allocations', index, 'qtyBase'], errors: [`Phân bổ đủ ${item.qtyBase} ${item.baseUnitSnapshot} cho ${item.productNameSnapshot}.`] }]);
        form.scrollToField(['allocations', index, 'qtyBase'], { focus: true }); return;
      }
    }
    onSubmit(allocations);
  };
  return <Form form={form} layout="vertical" disabled={locked} initialValues={{ allocations: doc.items.map(i => ({ lineId: i._id, qtyBase: i.qtyBase })) }} onFinish={submit} scrollToFirstError>
    <p className="mb-4">Chọn lô và ô nguồn thực tế. Tạo lệnh soạn mới giữ hàng, chưa trừ tổng tồn.</p>
    {!doc.stockSources?.length && <Alert type="info" title="Chưa có tồn khả dụng trong các ô nguồn của kho." />}
    <Form.List name="allocations">{(fields, { add, remove }) => <div className="space-y-6">{fields.map(({ key, name }) => {
      const line = doc.items.find(i => i._id === watched?.[name]?.lineId);
      const sources = (doc.stockSources || []).filter(s => s.productId === line?.productId);
      return <div key={key} className="grid grid-cols-1 gap-x-6 gap-y-4 lg:grid-cols-2">
        <Form.Item name={[name, 'lineId']} label={`Dòng phiếu ${name + 1}`} rules={[{ required: true }]}><Select aria-label={`Dòng phiếu ${name + 1}`} options={doc.items.map(i => ({ value: i._id, label: `${i.productNameSnapshot}, ${i.qtyBase} ${i.baseUnitSnapshot}` }))} /></Form.Item>
        <Form.Item name={[name, 'sourceBalanceId']} label={`Lô / ô nguồn ${name + 1}`} rules={[{ required: true, message: 'Chọn tồn nguồn.' }]}><Select aria-label={`Lô / ô nguồn ${name + 1}`} options={sources.map(s => ({ value: s.id, label: `${s.lotLabel}, ${s.location}, Còn ${s.availableQtyBase}` }))} /></Form.Item>
        <Form.Item name={[name, 'qtyBase']} label={`Lượng soạn ${name + 1} (${line?.baseUnitSnapshot || 'đơn vị gốc'})`} rules={[{ validator: async (_, value: string) => { const error = quantityError(value || ''); if (error) throw new Error(error); } }]}><Input aria-label={`Lượng soạn ${name + 1}`} inputMode="decimal" /></Form.Item>
        <Form.Item name={[name, 'locationId']} label={`Vị trí tập kết ${name + 1}`} rules={[{ required: true, message: 'Chọn vị trí tập kết.' }]}><Select aria-label={`Vị trí tập kết ${name + 1}`} options={doc.stagingLocations.map(l => ({ value: l.id, label: l.code }))} /></Form.Item>
        {fields.length > 1 && <Button variant="outline" onClick={() => remove(name)}>Bỏ nguồn {name + 1}</Button>}
      </div>;
    })}<Button variant="outline" disabled={locked || fields.length >= 200} onClick={() => add({})}>Thêm nguồn soạn</Button><Button htmlType="submit" disabled={locked} className="w-full min-[769px]:w-auto">Tạo lệnh soạn</Button></div>}</Form.List>
  </Form>;
}
