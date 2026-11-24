import { Button, Form, Input, Select } from '@shared/ui';

const required = [{ required: true, message: 'Vui lòng nhập thông tin' }];

type OrderLine = { sourceLineKey?: string; enteredUnit?: string };
type Warehouse = { id: string; code: string; name: string };

export function DeliveryPlanFields({ warehouses }: { warehouses: Warehouse[] }) {
  const form = Form.useFormInstance();
  const lines = (Form.useWatch('lines', form) as OrderLine[] | undefined) ?? [];
  const lineOptions = lines.flatMap(line => {
    const key = line?.sourceLineKey?.trim();
    return key ? [{ value: key, label: [key, line.enteredUnit].filter(Boolean).join(' · ') }] : [];
  });
  const warehouseOptions = warehouses.map(warehouse => ({
    value: warehouse.id,
    label: [warehouse.code, warehouse.name].join(' · '),
  }));
  return <section className="space-y-3">
    <h3>Lịch giao dự kiến</h3>
    <p>Phân bổ đủ số lượng từng dòng đơn vào các lần giao. Nhập theo đơn vị bán của dòng.</p>
    <Form.List name="deliveries">{(deliveries, { add, remove }) => <>
      {deliveries.map(({ key, name }, index) => <fieldset key={key} className="space-y-3">
        <legend>Lần giao {index + 1}</legend>
        <div className="grid gap-3 md:grid-cols-2">
          <Form.Item name={[name, 'plannedOn']} label="Ngày giao dự kiến" rules={required}><Input type="date" /></Form.Item>
          <Form.Item name={[name, 'warehouseId']} label="Kho giao" rules={required}><Select options={warehouseOptions} showSearch optionFilterProp="label" /></Form.Item>
        </div>
        <Form.List name={[name, 'lines']}>{(fields, actions) => <>
          {fields.map(line => <div key={line.key} className="grid gap-3 md:grid-cols-3">
            <Form.Item name={[line.name, 'lineKey']} label="Dòng đơn bán" rules={required}><Select options={lineOptions} showSearch optionFilterProp="label" /></Form.Item>
            <Form.Item name={[line.name, 'quantity']} label="Số lượng giao" rules={required}><Input inputMode="decimal" /></Form.Item>
            <Button onClick={() => actions.remove(line.name)} disabled={fields.length === 1}>Bỏ dòng giao</Button>
          </div>)}
          <Button onClick={() => actions.add({})}>Thêm dòng giao</Button>
        </>}</Form.List>
        <Button onClick={() => remove(name)} disabled={deliveries.length === 1}>Bỏ lần giao</Button>
      </fieldset>)}
      <Button onClick={() => add({ lines: [{}] })}>Thêm lần giao</Button>
    </>}</Form.List>
  </section>;
}
