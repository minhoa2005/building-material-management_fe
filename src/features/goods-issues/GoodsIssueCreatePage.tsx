import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Button, Form, Input, Select } from '@shared/ui';
import { PageContainer, PageHeader, SectionCard } from '@shared/components';
import { useHasPermission } from '@shared/hooks';
import { compareDecimal } from '@shared/lib/decimal';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { useGoodsIssueOptionsQuery, useCreateGoodsIssueMutation, type IssueOptions } from './api';
import { errorText, issuePath } from './presentation';
import { quantityError, convertedQuantity } from './QuantityField';
import { NativeIssueForm } from './NativeIssueForm';

type Reason = 'SUPPLIER_RETURN' | 'OTHER';
type Values = { warehouseId: string; referenceNo: string; reasonText: string; note?: string; lines: { productId: string; quantity: string; conversionId?: string; note?: string }[] };
export function GoodsIssueCreatePage() {
  const canCreate = useHasPermission('goods_issue:create');
  const canDispatch = useHasPermission('supplier_return:dispatch');
  const canReadSupplier = useHasPermission('supplier_return:read');
  const supplier = canDispatch && canReadSupplier;
  const [params] = useSearchParams();
  const [reason, setReason] = useState<Reason>(() => supplier && params.get('reason') === 'SUPPLIER_RETURN' ? 'SUPPLIER_RETURN' : 'OTHER');
  const [locked, setLocked] = useState(false);
  const selected = reason === 'SUPPLIER_RETURN' && supplier ? reason : 'OTHER';
  const catalogue = useGoodsIssueOptionsQuery({}, { skip: !canCreate || selected !== 'OTHER' });
  const reasons = [{ value: 'OTHER', label: 'Xuất khác' }, ...(supplier ? [{ value: 'SUPPLIER_RETURN', label: 'Trả nhà cung cấp' }] : [])];
  const reasonSelector = <Form.Item label="Lý do xuất" required>
    <Select aria-label="Lý do xuất" value={selected} disabled={locked} options={reasons} onChange={value => setReason(value as Reason)} />
  </Form.Item>;

  return <PageContainer>
    <PageHeader title="Tạo phiếu xuất kho" extra={<Button variant="outline" to="/goods-issues">Danh sách phiếu xuất</Button>} />
    {!canCreate ? <Alert type="error" title="Bạn không có quyền tạo phiếu xuất." />
      : selected === 'SUPPLIER_RETURN'
        ? <NativeIssueForm reason={selected} locked={locked} setLocked={setLocked} reasonSelector={reasonSelector} />
        : catalogue.isError ? <Alert type="error" title="Chưa tải được danh mục tạo phiếu."
          action={<Button onClick={() => void catalogue.refetch()}>Thử lại</Button>} />
        : catalogue.isLoading ? <p role="status">Đang tải danh mục tạo phiếu…</p>
        : <ManualIssueForm options={catalogue.currentData} reasonSelector={reasonSelector} setLocked={setLocked} />}
  </PageContainer>;
}

function ManualIssueForm({ options, reasonSelector, setLocked }: { options?: IssueOptions; reasonSelector: ReactNode; setLocked: (value: boolean) => void }) {
  const {name: packagingName} = usePackagingUnit();

  const [form] = Form.useForm<Values>(), navigate = useNavigate(), retry = useRetryableCommand();
  const [create, state] = useCreateGoodsIssueMutation(), [error, setError] = useState('');
  const lines = Form.useWatch('lines', form) as Values['lines'] | undefined;
  const warehouseId = Form.useWatch('warehouseId', form);
  const stock = useGoodsIssueOptionsQuery({ warehouseId }, { skip: !warehouseId, refetchOnMountOrArgChange: true });
  const available = stock.isFetching || stock.isError ? undefined : stock.currentData?.availableByProduct;
  const rowStockError = (line?: Values['lines'][number]) => {
    if (!available || !line?.productId) return '';
    const maximum = available[line.productId];
    if (!maximum) return 'Sản phẩm không có tồn khả dụng tại kho này. Bỏ dòng hoặc chọn kho khác.';
    const product = options?.products?.find(item => item.id === line.productId);
    const conversion = options?.conversions?.find(item => item.productId === line.productId && item.id === line.conversionId);
    const base = convertedQuantity(line.quantity || '', conversion?.basePerUnit || '1', !!product?.wholeBaseUnits && !!conversion?.isArea);
    if (base && compareDecimal(base, maximum) > 0) return `Kho chỉ còn ${maximum} ${product?.baseUnit ?? 'đơn vị gốc'} khả dụng. Giảm số lượng hoặc chọn kho khác.`;
    return '';
  };
  const locked = state.isLoading || retry.uncertain;
  const submit = async (values: Values) => {
    setError(''); setLocked(true);
    try {
      const result = await retry.run('create', { ...values,
        lines: values.lines.map(({ conversionId, ...line }) => ({ ...line, ...(conversionId && conversionId !== 'BASE' && { conversionId }) })), issueKind: 'OTHER' as const, idempotencyKey: crypto.randomUUID(), expectedVersion: 1 }, payload => create(payload).unwrap()) as { id: string };
      setLocked(false); navigate(issuePath(result.id), { replace: true });
    } catch (cause) {
      setError(errorText(cause)); const status = (cause as { status?: number }).status;
      setLocked(!(typeof status === 'number' && status < 500));
    }
  };
  return <Form<Values> form={form} layout="vertical" className="space-y-6" disabled={locked} onFinish={submit} onFinishFailed={({ errorFields }) => { if (errorFields[0]) form.scrollToField(errorFields[0].name, { focus: true }); }} onValuesChange={changed => { if ('warehouseId' in changed) form.setFieldValue('lines', []); }} initialValues={{ lines: [] }}>
    <SectionCard title="Nguồn xuất"><div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {reasonSelector}
      <Form.Item name="warehouseId" label="Kho xuất" rules={[{ required: true, message: 'Chọn kho xuất.' }]}><Select aria-label="Kho xuất" options={(options?.warehouses || []).map(w => ({ value: w.id, label: `${w.code}, ${w.name}` }))} /></Form.Item>
    </div></SectionCard>
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      <section aria-label="Danh sách sản phẩm" className="min-w-0 xl:col-span-8 2xl:col-span-9">
    <SectionCard title="Danh sách sản phẩm"><Form.List name="lines" rules={[{ validator: async (_, rows: Values['lines']) => { if (!rows?.length) throw new Error('Thêm ít nhất một sản phẩm.'); if (new Set(rows.map(r => r.productId)).size !== rows.length) throw new Error('Mỗi sản phẩm chỉ chọn một lần.'); if (!available || rows.some(rowStockError)) throw new Error('Kiểm tra tồn khả dụng của các dòng tại kho xuất.'); } }]}>{(fields, { add, remove }, { errors }) => <div className="space-y-4">
      <label className="block space-y-2"><span>Tìm sản phẩm để thêm vào danh sách</span><Select key={warehouseId} aria-label="Tìm sản phẩm để thêm" showSearch optionFilterProp="label" value={null} placeholder="Tìm theo mã hoặc tên sản phẩm" className="w-full" loading={stock.isFetching} disabled={locked || !available || fields.length >= 100} onChange={productId => add({ productId, conversionId: 'BASE', quantity: '' })} options={(options?.products || []).filter(p => available?.[p.id] && !fields.some(field => form.getFieldValue(['lines', field.name, 'productId']) === p.id)).map(p => ({ value: p.id, label: `${p.sku} · ${p.name}` }))} /></label>
      {!warehouseId ? <p className="text-sm text-text-secondary">Chọn kho xuất để thêm sản phẩm.</p> : stock.isFetching ? <p role="status">Đang kiểm tra tồn khả dụng tại kho xuất…</p> : !available ? <Alert type="error" title="Chưa tải được tồn khả dụng tại kho xuất." action={<Button variant="outline" disabled={locked} onClick={() => void stock.refetch()}>Thử lại</Button>} /> : !options?.products?.some(product => available[product.id]) ? <p role="status">Kho xuất chưa có sản phẩm khả dụng.</p> : !fields.length && <p className="rounded-lg border border-dashed border-border-divider p-6 text-center text-sm text-text-secondary">Chưa có sản phẩm. Tìm và chọn sản phẩm ở trên để bắt đầu.</p>}
      {fields.map(({ key, name }) => {
      const product = options?.products?.find(p => p.id === lines?.[name]?.productId);
      const conversions = (options?.conversions || []).filter(c => c.productId === product?.id), conversion = conversions.find(c => c.id === lines?.[name]?.conversionId);
      const preview = convertedQuantity(lines?.[name]?.quantity || '', conversion?.basePerUnit || '1', !!product?.wholeBaseUnits && !!conversion?.isArea);
      const stockError = rowStockError(lines?.[name]);
      return <div key={key} className="space-y-2 border border-border-divider rounded-lg p-4"><div className="flex items-center justify-between gap-4"><strong>{name + 1}. {product?.sku} · {product?.name}</strong><Button variant="outline" onClick={() => remove(name)} aria-label={`Bỏ sản phẩm ${name + 1}`}>Bỏ</Button></div><Form.Item name={[name, 'productId']} hidden><Input /></Form.Item><div className="grid grid-cols-1 gap-x-6 gap-y-4 lg:grid-cols-2">
        <Form.Item name={[name, 'conversionId']} label={`Đơn vị ${name + 1}`} initialValue="BASE"><Select aria-label={`Đơn vị ${name + 1}`} options={[{ value: 'BASE', label: product?.baseUnitName || product?.baseUnit || 'Đơn vị gốc' }, ...conversions.map(c => ({ value: c.id, label: `${c.unit}, ${c.basePerUnit} ${product?.baseUnitName || product?.baseUnit}/đơn vị` }))]} /></Form.Item>
        <Form.Item name={[name, 'quantity']} label={`Số lượng ${name + 1}`} dependencies={[[ 'lines', name, 'conversionId' ], [ 'lines', name, 'productId' ]]} rules={[{ required: true, message: 'Nhập số lượng.' }, { validator: async (_, value: string) => { const error = quantityError(value || ''); if (error) throw new Error(error); const base = convertedQuantity(value, conversion?.basePerUnit || '1', !!product?.wholeBaseUnits && !!conversion?.isArea); if (!base || product?.wholeBaseUnits && !/^\d+$/.test(base)) throw new Error('Quy đổi phải ra số nguyên đơn vị gốc.'); } }]}><Input aria-label={`Số lượng ${name + 1}`} inputMode="decimal" suffix={<span>{conversion?.unit || product?.baseUnitName || product?.baseUnit || 'đơn vị gốc'}</span>} /></Form.Item>
        <div className="pb-4 lg:self-center"><p>Quy đổi: {preview ?? '—'} {product?.baseUnitName || product?.baseUnit || 'đơn vị gốc'}</p><p className="text-sm text-text-secondary">Được nhập {packagingName.toLocaleLowerCase('vi')} lẻ và mở {packagingName.toLocaleLowerCase('vi')} khi xuất.</p></div>
      </div>{stockError && <Alert type="warning" title={stockError} />}<Form.Item name={[name, 'note']} label={`Ghi chú dòng ${name + 1}`} rules={[{ max: 2000 }]}><Input aria-label={`Ghi chú dòng ${name + 1}`} maxLength={2000} /></Form.Item></div>;
    })}<Form.ErrorList errors={errors} /></div>}</Form.List></SectionCard>
      </section>
      <aside aria-label="Thông tin phiếu xuất" className="min-w-0 xl:col-span-4 2xl:col-span-3">
        <SectionCard title="Thông tin phiếu xuất">
          <div className="space-y-4">
          <Form.Item
            name="referenceNo"
            label="Mã chứng từ bên ngoài"
            extra="Nhập mã trên chứng từ gốc để đối chiếu."
            rules={[{ required: true, whitespace: true, message: 'Nhập mã chứng từ bên ngoài.' }, { max: 160 }]}
          >
            <Input aria-label="Mã chứng từ bên ngoài" maxLength={160} />
          </Form.Item>
          <Form.Item name="reasonText" label="Nội dung lý do xuất khác"
            rules={[{ required: true, whitespace: true, message: 'Nhập lý do xuất.' }, { max: 500 }]}>
            <Input.TextArea aria-label="Nội dung lý do xuất khác" maxLength={500} />
          </Form.Item>
          <Form.Item name="note" label="Ghi chú" rules={[{ max: 2000 }]}><Input.TextArea aria-label="Ghi chú" rows={3} maxLength={2000} /></Form.Item>
          {error && <Alert type="error" title={error} />}{retry.uncertain && <Alert type="warning" title="Chưa rõ kết quả. Thử lại giữ nguyên dữ liệu và mã thao tác đã gửi." />}
          <Button htmlType={retry.uncertain ? 'button' : 'submit'} disabled={state.isLoading || !retry.uncertain && (!available || lines?.some(rowStockError))} onClick={retry.uncertain ? () => void submit(form.getFieldsValue()) : undefined} loading={state.isLoading} className="w-full">{retry.uncertain ? 'Kiểm tra / thử lại' : 'Tạo phiếu xuất nháp'}</Button>
          </div>
        </SectionCard>
      </aside>
    </div>
  </Form>;
}
