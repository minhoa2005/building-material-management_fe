import { useState, type FormEvent } from 'react';
import { Alert, Button, Input, SectionCard, Select } from '@shared/ui';
import { useDebounce, useHasPermission } from '@shared/hooks';
import { formatQuantity, vnToday } from '@shared/lib/format';
import { commandError } from '@shared/lib/commandReceipt';
import { type Detail, type Draft, type DraftLine, useCustomerRequestAvailabilityMutation,
  useCustomerRequestProductsQuery, useCustomerRequestProductQuery } from './api';

type Line = DraftLine & { key: string; label?: string; baseUnit?: string };
const blankLine = (): Line => ({ key: crypto.randomUUID(), productId: '', enteredUnit: '', enteredQty: '' });
export const validQty = (value: string) => /^\d{1,14}(\.\d{1,6})?$/.test(value) && /[1-9]/.test(value);

export function storeDay(value: string) {
  if (!value || !Number.isFinite(Date.parse(value))) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
}

function DraftLineFields({ line, number, disabled, canSelectProduct, change, remove }: {
  line: Line; number: number; disabled: boolean; canSelectProduct: boolean;
  change: (change: Partial<Line>) => void; remove?: () => void;
}) {
  const [search, setSearch] = useState('');
  const term = useDebounce(search.trim(), 250);
  const searchResult = useCustomerRequestProductsQuery(term, { skip: !canSelectProduct || term.length < 2 || disabled });
  const selected = useCustomerRequestProductQuery(line.productId, { skip: !canSelectProduct || !line.productId });
  const matches = searchResult.currentData?.items ?? [];
  const units = selected.currentData?.units ?? [];
  const unit = line.enteredUnit || selected.currentData?.baseUnit || '';
  const productOptions = matches.map(item => ({ value: item._id, label: `${item.sku} · ${item.name}` }));
  if (line.productId && !productOptions.some(item => item.value === line.productId)) {
    productOptions.push({ value: line.productId, label: line.label ?? selected.currentData?.name ?? line.productId });
  }
  const unitOptions = units.map(item => ({ value: item.code, label: item.name }));
  if (unit && !unitOptions.some(item => item.value === unit)) unitOptions.push({ value: unit, label: unit });

  return <fieldset className="grid gap-4 rounded-md border border-border-divider p-4 md:grid-cols-2 xl:grid-cols-4">
    <legend className="px-2 font-semibold">Dòng {number}</legend>
    <label className="flex flex-col gap-2">Sản phẩm
      <Select aria-label={`Sản phẩm dòng ${number}`} showSearch filterOption={false} placeholder="Nhập mã hoặc tên sản phẩm"
        value={line.productId || undefined} options={productOptions} onSearch={setSearch}
        notFoundContent={searchResult.isError ? 'Không tải được sản phẩm' : 'Nhập ít nhất hai ký tự để tìm sản phẩm'}
        loading={searchResult.isFetching} disabled={disabled || !canSelectProduct}
        onChange={value => {
          const product = matches.find(item => item._id === value);
          if (product) change({ productId: value, id: undefined, label: product.name, enteredUnit: product.baseUnit, baseUnit: product.baseUnit });
        }} />
    </label>
    <label className="flex flex-col gap-2">Đơn vị
      <Select aria-label={`Đơn vị dòng ${number}`} value={unit || undefined} options={unitOptions}
        loading={selected.isFetching} disabled={disabled || !line.productId} onChange={value => change({ enteredUnit: value })} />
    </label>
    <label className="flex flex-col gap-2">Số lượng
      <Input aria-label={`Số lượng dòng ${number}`} required inputMode="decimal" value={line.enteredQty}
        disabled={disabled} onChange={event => change({ enteredQty: event.target.value })} />
    </label>
    {remove && <div className="self-end"><Button variant="outline" onClick={remove} disabled={disabled}>Bỏ dòng {number}</Button></div>}
    {selected.isError && <div className="md:col-span-2"><Alert type="error" title="Không tải được các đơn vị của sản phẩm." /></div>}
  </fieldset>;
}

export function RequestDraftForm({ document, busy, uncertain, onSave, onCancel }: {
  document?: Detail; busy: boolean; uncertain: boolean; onSave: (draft: Draft) => void; onCancel: () => void;
}) {
  const canSelectProduct = useHasPermission('customer_request:create');
  const [header, setHeader] = useState<Omit<Draft, 'lines'>>(() => ({
    customerName: document?.header.customerName ?? '', customerPhone: document?.header.customerPhone ?? '',
    neededOn: document ? storeDay(document.header.neededOn) : vnToday(),
    deliveryAddress: document?.header.deliveryAddressSnapshot ?? '', note: document?.note ?? '',
  }));
  const [lines, setLines] = useState<Line[]>(() => document?.items.map(item => ({
    key: item._id, id: item._id, productId: item.productId, label: item.productNameSnapshot,
    enteredUnit: item.enteredUnit, enteredQty: String(item.enteredQty), baseUnit: item.baseUnitSnapshot,
  })) ?? [blankLine()]);
  const [validation, setValidation] = useState('');
  const [availability, preview] = useCustomerRequestAvailabilityMutation();
  const locked = busy || uncertain;
  const editHeader = (key: keyof typeof header, value: string) => setHeader(current => ({ ...current, [key]: value }));
  const linePayload = (line: Line) => ({
    ...(line.id && { id: line.id }), productId: line.productId, enteredUnit: line.enteredUnit, enteredQty: line.enteredQty.trim(),
  });
  const incomplete = lines.findIndex(line => !line.productId || !line.enteredUnit || !validQty(line.enteredQty.trim()));
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!uncertain && (incomplete >= 0 || !header.customerName.trim() || !header.customerPhone.trim() || !header.neededOn)) {
      setValidation(incomplete >= 0 ? `Kiểm tra sản phẩm, đơn vị và số lượng ở dòng ${incomplete + 1}.` : 'Nhập đầy đủ tên khách, số điện thoại và ngày cần hàng.');
      return;
    }
    setValidation('');
    onSave({ ...header, lines: lines.map(linePayload) });
  };

  return <SectionCard title={document ? 'Sửa yêu cầu khách' : 'Thông tin yêu cầu'}>
    <form onSubmit={save} className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-2">Tên khách hàng<Input required maxLength={160} disabled={locked}
          value={header.customerName} onChange={event => editHeader('customerName', event.target.value)} /></label>
        <label className="flex flex-col gap-2">Số điện thoại<Input type="tel" required maxLength={30} disabled={locked}
          value={header.customerPhone} onChange={event => editHeader('customerPhone', event.target.value)} /></label>
        <label className="flex flex-col gap-2">Ngày cần hàng<Input type="date" required disabled={locked}
          value={header.neededOn} onChange={event => editHeader('neededOn', event.target.value)} /></label>
        <label className="flex flex-col gap-2">Địa chỉ giao hàng<Input maxLength={500} disabled={locked}
          value={header.deliveryAddress} onChange={event => editHeader('deliveryAddress', event.target.value)} /></label>
      </div>
      {lines.map((line, index) => <DraftLineFields key={line.key} line={line} number={index + 1} disabled={locked}
        canSelectProduct={canSelectProduct} change={value => {
          setLines(current => current.map(entry => entry.key === line.key ? { ...entry, ...value } : entry));
          preview.reset();
        }} remove={lines.length > 1 ? () => { setLines(current => current.filter(entry => entry.key !== line.key)); preview.reset(); } : undefined} />)}
      <div className="flex flex-wrap gap-2">
        {canSelectProduct && <Button variant="outline" disabled={locked || lines.length >= 100} onClick={() => setLines(current => [...current, blankLine()])}>Thêm sản phẩm</Button>}
        {canSelectProduct && <Button variant="outline" disabled={locked || incomplete >= 0} loading={preview.isLoading}
          onClick={() => void availability({ lines: lines.map(({ productId, enteredUnit, enteredQty }) => ({ productId, enteredUnit, enteredQty: enteredQty.trim() })),
            ...(document && { excludeOrderId: document._id ?? document.id ?? document.documentNo }) })}>Kiểm tra khả dụng</Button>}
      </div>
      {preview.isError && <Alert type="error" title={commandError(preview.error, 'Không kiểm tra được khả dụng.')} />}
      {preview.data && <ul className="space-y-2" aria-label="Kết quả khả dụng">{preview.data.map(result => {
        const line = lines.find(item => item.productId === result.productId);
        return <li key={result.productId}>{line?.label ?? result.productId} · Khả dụng {formatQuantity(result.availableBase, line?.baseUnit)} · Còn thiếu {formatQuantity(result.shortageBase, line?.baseUnit)}</li>;
      })}</ul>}
      <label className="flex flex-col gap-2">Ghi chú<Input.TextArea maxLength={2000} rows={3} disabled={locked}
        value={header.note} onChange={event => editHeader('note', event.target.value)} /></label>
      {validation && <Alert type="error" title={validation} />}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={locked} onClick={onCancel}>Quay lại</Button>
        <Button variant="primary" htmlType="submit" loading={busy}>{uncertain ? 'Kiểm tra / thử lại' : 'Lưu bản nháp'}</Button>
      </div>
    </form>
  </SectionCard>;
}
