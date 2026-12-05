import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Card, Form, Input, InputNumber, Select, Space, Typography } from 'antd';
import { message } from '@shared/ui';
import { useSdCreateOrderMutation, useSdOptionsQuery, useSdUploadEvidenceMutation } from './api';
import { errText, newKey, num, toIsoVn, trimNum } from './helpers';

export function SalesDeliveryCreatePage() {
  const {name: packagingName} = usePackagingUnit();

  const navigate = useNavigate();
  const [form] = Form.useForm();
  const options = useSdOptionsQuery();
  const [upload] = useSdUploadEvidenceMutation();
  const [createOrder] = useSdCreateOrderMutation();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const data = options.data ?? {};
  const products: any[] = data.products ?? [];
  const batches: any[] = data.batches ?? [];
  const warehouses: any[] = data.warehouses ?? [];
  const units: any[] = data.units ?? [];
  const locations: any[] = data.locations ?? [];
  const points: any[] = data.holdingPoints ?? [];
  const balances: any[] = data.balances ?? [];

  const product = (id?: string) => products.find(p => p.id === id);
  const unitChoices = (productId?: string) => {
    const p = product(productId);
    if (!p) return [];
    return [{ value: p.baseUnit, label: p.baseUnit }, ...units.filter(u => u.isCarton && u.code !== p.baseUnit).map(u => ({ value: u.code, label: u.name }))];
  };
  // How many base units one entered unit is worth (carton = pieces per carton of the lot).
  const factor = (line: any) => {
    const p = product(line?.productId);
    if (!p || !line?.enteredUnit || line.enteredUnit === p.baseUnit) return 1;
    const unit = units.find(u => u.code === line.enteredUnit);
    const lot = batches.find(b => b.id === line.lotId);
    return unit?.isCarton && lot ? Number(lot.piecesPerCarton) || 1 : 1;
  };
  // Free stock of a lot in the storage locations of a warehouse (base units); an estimate shown as a hint.
  const available = (lotId?: string, warehouseId?: string) => {
    if (!lotId || !warehouseId) return 0;
    return balances.filter(b => b.batchId === lotId && !b.lockedByStocktake).reduce((n, b) => {
      const loc = locations.find(l => l.id === points.find(p => p.id === b.holdingPointId)?.locationId);
      return loc && loc.warehouseId === warehouseId && loc.locationType === 'STORAGE' ? n + num(b.availableQtyBase) : n;
    }, 0);
  };

  async function submit() {
    setError('');
    try {
      const v = await form.validateFields();
      if (!file) { setError('Hãy chọn ảnh chứng từ nguồn (PNG, JPEG hoặc WebP, tối đa 5 MB).'); return; }
      const lines: any[] = v.lines ?? [];
      const deliveries: any[] = v.deliveries ?? [];
      for (let i = 0; i < lines.length; i++) {
        const total = deliveries.reduce((n, d) => n + num(d.qty?.[`l${i}`]), 0);
        if (Math.abs(total - num(lines[i].quantity)) > 1e-9) { setError(`Dòng hàng ${i + 1}: tổng số lượng các lần giao (${trimNum(total)}) phải bằng số lượng đặt (${lines[i].quantity}).`); return; }
      }
      // The API needs one "needed on" date; with several deliveries it is the first delivery day.
      const firstDay = deliveries.map(d => String(d.plannedOn)).sort()[0];
      setBusy(true);
      const fd = new FormData();
      fd.append('file', file);
      const { receipt } = await upload(fd).unwrap();
      const body = {
        idempotencyKey: newKey(), customerName: v.customerName, customerPhone: v.customerPhone || undefined, neededOn: toIsoVn(firstDay), deliveryAddress: v.deliveryAddress,
        evidenceReceipt: receipt, currencyCode: 'VND', source: { sourceSystem: v.sourceSystem, referenceNo: v.referenceNo },
        lines: lines.map((l, i) => ({ sourceLineKey: `L${i + 1}`, productId: l.productId, enteredUnit: l.enteredUnit, lotId: l.lotId, unitSellingPrice: String(l.unitSellingPrice), quantity: String(l.quantity) })),
        deliveries: deliveries.map(d => ({
          plannedOn: toIsoVn(d.plannedOn), warehouseId: d.warehouseId,
          lines: lines.map((_, i) => ({ lineKey: `L${i + 1}`, quantity: String(d.qty?.[`l${i}`] ?? '0') })).filter(x => num(x.quantity) > 0),
        })),
      };
      const res = await createOrder(body).unwrap();
      message.success('Đã tạo đơn bán ' + (res.documentNo ?? res.id));
      navigate('/sales-delivery/' + encodeURIComponent(res.id));
    } catch (e: any) {
      if (e?.errorFields) return;
      setError(errText(e));
    } finally { setBusy(false); }
  }

  return (
    <div style={{ padding: 16, maxWidth: 1000 }}>
      <Typography.Title level={4}>Tạo đơn bán kèm lịch giao</Typography.Title>
      {options.error && <Alert type="error" message={errText(options.error)} style={{ marginBottom: 12 }} />}
      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} />}
      <Form form={form} layout="vertical" initialValues={{ sourceSystem: 'PAPER', lines: [{}], deliveries: [{}] }}>
        <Card size="small" title="Khách hàng và chứng từ nguồn" style={{ marginBottom: 12 }}>
          <Space wrap align="start">
            <Form.Item name="customerName" label="Tên khách hàng" rules={[{ required: true, message: 'Nhập tên khách' }]}><Input style={{ width: 260 }} /></Form.Item>
            <Form.Item name="customerPhone" label="Điện thoại"><Input style={{ width: 180 }} /></Form.Item>
          </Space>
          <Form.Item name="deliveryAddress" label="Địa chỉ giao hàng" rules={[{ required: true, message: 'Nhập địa chỉ giao' }]}><Input /></Form.Item>
          <Space wrap align="start">
            <Form.Item name="sourceSystem" label="Nguồn chứng từ"><Select style={{ width: 160 }} options={[{ value: 'PAPER', label: 'Phiếu giấy' }, { value: 'MISA', label: 'MISA' }]} /></Form.Item>
            <Form.Item name="referenceNo" label="Số chứng từ nguồn" rules={[{ required: true, message: 'Nhập số chứng từ' }]}><Input style={{ width: 220 }} /></Form.Item>
            <Form.Item label="Ảnh chứng từ nguồn" required>
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => setFile(e.target.files?.[0] ?? null)} />
            </Form.Item>
          </Space>
        </Card>

        <Typography.Title level={5}>Dòng hàng</Typography.Title>
        <Form.List name="lines">
          {(fields, { add, remove }) => (
            <>
              {fields.map(field => (
                <Card key={field.key} size="small" style={{ marginBottom: 8 }} title={`Dòng hàng ${field.name + 1}`}
                  extra={fields.length > 1 ? <Button size="small" danger onClick={() => remove(field.name)}>Xóa dòng</Button> : null}>
                  <Space wrap align="start">
                    <Form.Item name={[field.name, 'productId']} label="Sản phẩm" rules={[{ required: true, message: 'Chọn sản phẩm' }]}>
                      <Select style={{ width: 280 }} showSearch optionFilterProp="label" loading={options.isLoading}
                        options={products.map(p => ({ value: p.id, label: `${p.name} (${p.sku})` }))}
                        onChange={(id: string) => { form.setFieldValue(['lines', field.name, 'lotId'], undefined); form.setFieldValue(['lines', field.name, 'enteredUnit'], product(id)?.baseUnit); }} />
                    </Form.Item>
                    <Form.Item noStyle shouldUpdate>
                      {() => {
                        const pid = form.getFieldValue(['lines', field.name, 'productId']);
                        return (
                          <>
                            <Form.Item name={[field.name, 'lotId']} label="Lô" rules={[{ required: true, message: 'Chọn lô' }]}>
                              <Select style={{ width: 240 }} showSearch optionFilterProp="label" placeholder="Chọn lô"
                                options={batches.filter(b => b.productId === pid).map(b => ({ value: b.id, label: `${b.manufacturerLot} (1 ${packagingName.toLocaleLowerCase('vi')} = ${b.piecesPerCarton})` }))} />
                            </Form.Item>
                            <Form.Item name={[field.name, 'enteredUnit']} label="Đơn vị" rules={[{ required: true, message: 'Chọn đơn vị' }]}>
                              <Select style={{ width: 130 }} options={unitChoices(pid)} />
                            </Form.Item>
                          </>
                        );
                      }}
                    </Form.Item>
                    <Form.Item name={[field.name, 'quantity']} label="Số lượng" rules={[{ required: true, message: 'Nhập số lượng' }]}><InputNumber stringMode min="0" style={{ width: 130 }} /></Form.Item>
                    <Form.Item name={[field.name, 'unitSellingPrice']} label="Đơn giá (VND/đơn vị)" rules={[{ required: true, message: 'Nhập đơn giá' }]}><InputNumber stringMode min="0" style={{ width: 160 }} /></Form.Item>
                  </Space>
                </Card>
              ))}
              <Button onClick={() => add({})} style={{ marginBottom: 16 }}>Thêm dòng hàng</Button>
            </>
          )}
        </Form.List>

        <Typography.Title level={5}>Lịch giao hàng</Typography.Title>
        <Typography.Paragraph type="secondary">Mỗi lần giao lấy từ một kho. Tổng số lượng các lần giao của mỗi dòng phải bằng số lượng đặt. Hàng được giữ ngay khi tạo đơn. Ngày "khách cần hàng" của đơn được lấy theo ngày của lần giao đầu tiên.</Typography.Paragraph>
        <Form.List name="deliveries">
          {(fields, { add, remove }) => (
            <>
              {fields.map(field => (
                <Card key={field.key} size="small" style={{ marginBottom: 8 }} title={`Lần giao ${field.name + 1}`}
                  extra={fields.length > 1 ? <Button size="small" danger onClick={() => remove(field.name)}>Xóa lần giao</Button> : null}>
                  <Space wrap align="start">
                    <Form.Item name={[field.name, 'plannedOn']} label="Ngày giao" rules={[{ required: true, message: 'Chọn ngày giao' }]}><Input type="date" style={{ width: 170 }} /></Form.Item>
                    <Form.Item name={[field.name, 'warehouseId']} label="Kho lấy hàng" rules={[{ required: true, message: 'Chọn kho' }]}>
                      <Select style={{ width: 240 }} options={warehouses.map(w => ({ value: w.id, label: `${w.name} (${w.code})` }))} />
                    </Form.Item>
                  </Space>
                  <Form.Item noStyle shouldUpdate>
                    {() => {
                      const lines: any[] = form.getFieldValue('lines') ?? [];
                      const wh = form.getFieldValue(['deliveries', field.name, 'warehouseId']);
                      return (
                        <Space wrap align="start">
                          {lines.map((l, i) => (l?.productId ? (
                            <Form.Item key={i} name={[field.name, 'qty', `l${i}`]} label={`Dòng ${i + 1}: ${product(l.productId)?.name ?? ''} (${l.enteredUnit ?? ''})`}
                              extra={l.lotId && wh ? `Khả dụng tại kho: ${trimNum(available(l.lotId, wh) / factor(l))} ${l.enteredUnit ?? ''}` : undefined}>
                              <InputNumber stringMode min="0" style={{ width: 160 }} />
                            </Form.Item>
                          ) : null))}
                        </Space>
                      );
                    }}
                  </Form.Item>
                </Card>
              ))}
              <Button onClick={() => add({})} style={{ marginBottom: 16 }}>Thêm lần giao</Button>
            </>
          )}
        </Form.List>

        <Form.Item noStyle shouldUpdate>
          {() => {
            const lines: any[] = form.getFieldValue('lines') ?? [];
            const deliveries: any[] = form.getFieldValue('deliveries') ?? [];
            const rows = lines.map((l, i) => ({ i, want: num(l?.quantity), got: deliveries.reduce((n, d) => n + num(d?.qty?.[`l${i}`]), 0) })).filter(r => r.want > 0 || r.got > 0);
            return rows.length ? <Alert style={{ marginBottom: 12 }} type={rows.every(r => Math.abs(r.want - r.got) < 1e-9) ? 'success' : 'warning'}
              message={rows.map(r => `Dòng ${r.i + 1}: đã chia ${trimNum(r.got)} / ${trimNum(r.want)}`).join(' — ')} /> : null;
          }}
        </Form.Item>
        <Space>
          <Button type="primary" loading={busy} onClick={submit}>Tạo đơn bán</Button>
          <Button onClick={() => navigate('/sales-delivery')}>Hủy</Button>
        </Space>
      </Form>
    </div>
  );
}
