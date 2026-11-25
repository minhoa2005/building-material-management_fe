import { useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Button, Form, Input, Select } from '@shared/ui';
import { PageContainer, PageHeader, SectionCard } from '@shared/components';
import { useHasPermission } from '@shared/hooks';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { useGoodsIssueOptionsQuery, useCreateGoodsIssueMutation, type IssueOptions } from './api';
import { errorText, issuePath } from './presentation';
import { quantityError, convertedQuantity } from './QuantityField';
import { NativeIssueForm } from './NativeIssueForm';

type Reason = 'SALE' | 'TRANSFER' | 'SUPPLIER_RETURN' | 'SCRAP' | 'OTHER';
type Values = { warehouseId: string; referenceNo: string; reasonText?: string; note?: string; lines: { productId: string; quantity: string; conversionId?: string; note?: string }[] };
export function GoodsIssueCreatePage() {
  const allowed = useHasPermission('goods_issue:create'), transfer = useHasPermission('stock_transfer:dispatch'), supplier = useHasPermission('supplier_return:dispatch'), scrap = useHasPermission('defect:execute');
  const [params] = useSearchParams();
  const [reason, setReason] = useState<Reason>(() => transfer && (params.get('reason') === 'TRANSFER' || !allowed) ? 'TRANSFER' : 'SALE'), [locked, setLocked] = useState(false);
  const catalogue = useGoodsIssueOptionsQuery({}, { skip: !allowed || reason === 'TRANSFER' });
  const options = catalogue.currentData || catalogue.data;
  const selected = !allowed && transfer ? 'TRANSFER' : options?.salesOnly ? 'SALE' : reason;
  const reasons = [...(allowed ? [{ value: 'SALE', label: 'Xuất bán' }] : []), ...(!options?.salesOnly ? [
    ...(transfer ? [{ value: 'TRANSFER', label: 'Xuất điều chuyển' }] : []), ...(allowed && supplier ? [{ value: 'SUPPLIER_RETURN', label: 'Trả nhà cung cấp' }] : []),
    ...(allowed && scrap ? [{ value: 'SCRAP', label: 'Hủy hàng' }] : []), ...(allowed ? [{ value: 'OTHER', label: 'Xuất khác' }] : []),
  ] : [])];
  const reasonSelector = <label className="block space-y-2"><span>Lý do xuất *</span><Select aria-label="Lý do xuất" className="w-full" value={selected} disabled={locked || catalogue.isFetching} options={reasons} onChange={value => setReason(value as Reason)} /></label>;
  return <PageContainer><PageHeader title="Tạo phiếu xuất kho" subtitle="Lập phiếu xuất bán theo chứng từ tham chiếu ngoài hệ thống, hoặc chọn lý do xuất khác." extra={<Button variant="outline" to="/goods-issues">Danh sách phiếu xuất</Button>} />
    {!allowed && !transfer ? <Alert type="error" title="Bạn không có quyền tạo phiếu xuất." /> : <>
      {catalogue.error && selected !== 'TRANSFER' ? <><SectionCard title="Lý do xuất">{reasonSelector}</SectionCard><Alert type="error" title="Chưa tải được danh mục tạo phiếu." action={<Button onClick={() => void catalogue.refetch()}>Thử lại</Button>} /></> : selected === 'SALE' || selected === 'OTHER' ? <ManualIssueForm key={selected} kind={selected} options={options} reasonSelector={reasonSelector} setLocked={setLocked} /> : <><SectionCard title="Lý do xuất">{reasonSelector}</SectionCard><NativeIssueForm key={selected + (selected === 'TRANSFER' ? params.get('transferId') || '' : '')} reason={selected} initialSourceId={selected === 'TRANSFER' ? params.get('transferId') || '' : ''} locked={locked} setLocked={setLocked} /></>}
    </>}
  </PageContainer>;
}
function ManualIssueForm({ kind, options, reasonSelector, setLocked }: { kind: 'SALE' | 'OTHER'; options?: IssueOptions; reasonSelector: ReactNode; setLocked: (value: boolean) => void }) {
  const [form] = Form.useForm<Values>(), navigate = useNavigate(), retry = useRetryableCommand();
  const [create, state] = useCreateGoodsIssueMutation(), [error, setError] = useState('');
  const lines = Form.useWatch('lines', form) as Values['lines'] | undefined;
  const locked = state.isLoading || retry.uncertain, pendingApproval = !!options?.salesOnly;
  const submit = async (values: Values) => {
    setError(''); setLocked(true);
    try {
      const result = await retry.run('create', { ...values, lines: values.lines.map(({ conversionId, ...line }) => ({ ...line, ...(conversionId && conversionId !== 'BASE' && { conversionId }) })), issueKind: kind, idempotencyKey: crypto.randomUUID(), expectedVersion: 1 }, payload => create(payload).unwrap()) as { id: string };
      setLocked(false); navigate(issuePath(result.id), { replace: true });
    } catch (cause) {
      setError(errorText(cause)); const status = (cause as { status?: number }).status;
      setLocked(!(typeof status === 'number' && status < 500));
    }
  };
  return <Form<Values> form={form} layout="vertical" className="space-y-6" disabled={locked} onFinish={submit} onFinishFailed={({ errorFields }) => { if (errorFields[0]) form.scrollToField(errorFields[0].name, { focus: true }); }} initialValues={{ lines: [] }}>
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      <section aria-label="Danh sách sản phẩm" className="min-w-0 xl:col-span-8 2xl:col-span-9">
    <SectionCard title="Danh sách sản phẩm"><Form.List name="lines" rules={[{ validator: async (_, rows: Values['lines']) => { if (!rows?.length) throw new Error('Thêm ít nhất một sản phẩm.'); if (new Set(rows.map(r => r.productId)).size !== rows.length) throw new Error('Mỗi sản phẩm chỉ chọn một lần.'); } }]}>{(fields, { add, remove }, { errors }) => <div className="space-y-4">
      <label className="block space-y-2"><span>Tìm sản phẩm để thêm vào danh sách</span><Select aria-label="Tìm sản phẩm để thêm" showSearch optionFilterProp="label" value={null} placeholder="Tìm theo mã hoặc tên sản phẩm" className="w-full" disabled={locked || fields.length >= 100} onChange={productId => add({ productId, conversionId: 'BASE', quantity: '' })} options={(options?.products || []).filter(p => !lines?.some(line => line?.productId === p.id)).map(p => ({ value: p.id, label: `${p.sku} · ${p.name}` }))} /></label>
      {!fields.length && <p className="rounded-lg border border-dashed border-border-divider p-6 text-center text-sm text-text-secondary">Chưa có sản phẩm. Tìm và chọn sản phẩm ở trên để bắt đầu.</p>}
      {fields.map(({ key, name }) => {
      const product = options?.products?.find(p => p.id === lines?.[name]?.productId);
      const conversions = (options?.conversions || []).filter(c => c.productId === product?.id), conversion = conversions.find(c => c.id === lines?.[name]?.conversionId);
      const preview = convertedQuantity(lines?.[name]?.quantity || '', conversion?.basePerUnit || '1', !!product?.wholeBaseUnits && !!conversion?.isArea);
      return <div key={key} className="space-y-2 border border-border-divider rounded-lg p-4"><div className="flex items-center justify-between gap-4"><strong>{name + 1}. {product?.sku} · {product?.name}</strong><Button variant="outline" onClick={() => remove(name)} aria-label={`Bỏ sản phẩm ${name + 1}`}>Bỏ</Button></div><Form.Item name={[name, 'productId']} hidden><Input /></Form.Item><div className="grid grid-cols-1 gap-x-6 lg:grid-cols-2">
        <Form.Item name={[name, 'conversionId']} label={`Đơn vị ${name + 1}`} initialValue="BASE"><Select aria-label={`Đơn vị ${name + 1}`} options={[{ value: 'BASE', label: product?.baseUnit || 'Đơn vị gốc' }, ...conversions.map(c => ({ value: c.id, label: `${c.unit} · ${c.basePerUnit} ${product?.baseUnit}/đơn vị` }))]} /></Form.Item>
        <Form.Item name={[name, 'quantity']} label={`Số lượng ${name + 1}`} dependencies={[[ 'lines', name, 'conversionId' ], [ 'lines', name, 'productId' ]]} rules={[{ required: true, message: 'Nhập số lượng.' }, { validator: async (_, value: string) => { const error = quantityError(value || ''); if (error) throw new Error(error); const base = convertedQuantity(value, conversion?.basePerUnit || '1', !!product?.wholeBaseUnits && !!conversion?.isArea); if (!base || product?.wholeBaseUnits && !/^\d+$/.test(base)) throw new Error('Quy đổi phải ra số nguyên đơn vị gốc.'); } }]}><Input aria-label={`Số lượng ${name + 1}`} inputMode="decimal" suffix={<span>{conversion?.unit || product?.baseUnit || 'đơn vị gốc'}</span>} /></Form.Item>
        <div className="pb-4 lg:self-center"><p>Quy đổi: {preview ?? '—'} {product?.baseUnit || 'đơn vị gốc'}</p><p className="text-sm text-text-secondary">Được nhập thùng lẻ và mở thùng khi xuất.</p></div>
      </div><Form.Item name={[name, 'note']} label={`Ghi chú dòng ${name + 1}`} rules={[{ max: 2000 }]}><Input aria-label={`Ghi chú dòng ${name + 1}`} maxLength={2000} /></Form.Item></div>;
    })}<Form.ErrorList errors={errors} /></div>}</Form.List></SectionCard>
      </section>
      <aside aria-label="Thông tin phiếu xuất" className="min-w-0 xl:col-span-4 2xl:col-span-3">
        <SectionCard title="Thông tin phiếu xuất" className="space-y-4">
          {reasonSelector}
          <Form.Item name="warehouseId" label="Kho xuất" rules={[{ required: true, message: 'Chọn kho xuất.' }]}><Select aria-label="Kho xuất" options={(options?.warehouses || []).map(w => ({ value: w.id, label: `${w.code} · ${w.name}` }))} /></Form.Item>
          <Form.Item name="referenceNo" label="Mã chứng từ tham chiếu" rules={[{ required: true, whitespace: true, message: 'Nhập mã tham chiếu.' }, { max: 160 }]}><Input aria-label="Mã tham chiếu" maxLength={160} /></Form.Item>
          {kind === 'OTHER' && <Form.Item name="reasonText" label="Nội dung lý do xuất khác" rules={[{ required: true, whitespace: true, message: 'Nhập lý do xuất.' }, { max: 500 }]}><Input.TextArea aria-label="Nội dung lý do xuất khác" maxLength={500} rows={2} /></Form.Item>}
          {kind === 'SALE' && <p className="text-sm text-text-secondary">Không cần tạo đơn bán trên hệ thống này.</p>}
          <Form.Item name="note" label="Ghi chú" rules={[{ max: 2000 }]}><Input.TextArea aria-label="Ghi chú" rows={3} maxLength={2000} /></Form.Item>
          {pendingApproval && <Alert type="info" title="Phiếu sẽ chờ Store Owner duyệt. Duyệt chỉ đổi trạng thái trên phiếu, chưa giữ hàng hoặc trừ tồn." />}
          {error && <Alert type="error" title={error} />}{retry.uncertain && <Alert type="warning" title="Chưa rõ kết quả. Thử lại giữ nguyên dữ liệu và mã thao tác đã gửi." />}
          <Button htmlType={retry.uncertain ? 'button' : 'submit'} disabled={state.isLoading} onClick={retry.uncertain ? () => void submit(form.getFieldsValue()) : undefined} loading={state.isLoading} className="w-full">{retry.uncertain ? 'Kiểm tra / thử lại' : pendingApproval ? 'Gửi phiếu chờ duyệt' : 'Tạo phiếu xuất nháp'}</Button>
        </SectionCard>
      </aside>
    </div>
  </Form>;
}
