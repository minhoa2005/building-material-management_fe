import { useState } from 'react';
import { PlusOutlined } from '@ant-design/icons';
import { Alert, Button, Dialog, Input, message } from '@shared/ui';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { errorText } from '@shared/lib/documentError';
import { useCreateRackTierMutation, type Location, type Warehouse } from '../warehouse-stock/api';

type Props = { warehouse: Warehouse & { locations: Location[] }; rackCode: string; onCreated: (id: string) => void };
type Field = 'height' | 'lift' | 'count';
type Draft = Record<Field, string>;
type Errors = Partial<Record<Field | 'form', string>>;

const whole = (value: string) => /^\d+$/.test(value.trim()) ? Number(value.trim()) : NaN;

/** Routes a server message to the field the user must correct; anything else stays a form-level error. */
function serverErrors(text: string): Errors {
  const lower = text.toLocaleLowerCase('vi');
  if (lower.includes('khoảng nâng')) return { lift: text };
  if (lower.includes('chiều cao')) return { height: text };
  if (lower.includes('số ô') || lower.includes('khoang')) return { count: text };
  return { form: text };
}

/**
 * Adds one whole tier to a rack: height, lift clearance and number of cells, created together in one
 * server transaction (POST /warehouse-locations/rack-tier). Entered values stay after any error.
 */
export function AddRackTier({ warehouse, rackCode, onCreated }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>({ height: '', lift: '', count: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [save, state] = useCreateRackTierMutation();
  const retry = useRetryableCommand();
  const rack = warehouse.locations.filter(bin => bin.rack?.code === rackCode);
  const levels = new Map(rack.map(bin => [bin.rack!.level, Number(bin.rack!.heightMm)]));
  const level = Math.max(0, ...levels.keys()) + 1;
  const bays = new Set(rack.filter(bin => bin.isActive).map(bin => bin.rack!.bay)).size;
  const remaining = Number(warehouse.clearHeightMm) - [...levels.values()].reduce((sum, height) => sum + height, 0);
  const locked = state.isLoading || retry.uncertain;
  const canAdd = warehouse.isActive && bays > 0 && remaining > 1;

  const check = (): Errors => {
    const height = whole(draft.height), lift = whole(draft.lift), count = whole(draft.count);
    const next: Errors = {};
    if (!(height > 0)) next.height = 'Nhập chiều cao tầng là số nguyên dương (mm).';
    else if (height > remaining) next.height = `Kho còn ${remaining} mm chiều cao cho tầng mới.`;
    if (!(lift > 0)) next.lift = 'Nhập khoảng nâng là số nguyên dương (mm).';
    else if (height > 0 && lift >= height) next.lift = 'Khoảng nâng phải nhỏ hơn chiều cao tầng.';
    if (!(count > 0)) next.count = 'Nhập số ô là số nguyên dương.';
    else if (count > bays) next.count = `Kệ ${rackCode} có ${bays} khoang, nhập tối đa ${bays} ô.`;
    return next;
  };
  const submit = async () => {
    const found = retry.uncertain ? {} : check();
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      const result = await retry.run('create-tier', () => ({ warehouseId: warehouse.id, rackCode, level, heightMm: whole(draft.height),
        liftMm: whole(draft.lift), bayCount: whole(draft.count), idempotencyKey: crypto.randomUUID() }), body => save(body).unwrap()) as { id: string };
      message.success(`Đã thêm tầng ${level} với ${whole(draft.count)} ô cho kệ ${rackCode}.`);
      setOpen(false);
      onCreated(result.id);
    } catch (cause) {
      setErrors(serverErrors(errorText(cause)));
    }
  };
  const field = (key: Field, label: string, help?: string) => {
    const id = `tier-${key}`;
    const described = [errors[key] && `${id}-error`, help && `${id}-help`].filter(Boolean).join(' ') || undefined;
    return <label htmlFor={id}>
      <span>{label} <span aria-hidden="true">*</span></span>
      <Input id={id} inputMode="numeric" autoComplete="off" disabled={locked} value={draft[key]} status={errors[key] ? 'error' : undefined}
        aria-required="true" aria-invalid={errors[key] ? true : undefined} aria-describedby={described}
        onChange={event => { setDraft({ ...draft, [key]: event.target.value }); if (errors[key]) setErrors({ ...errors, [key]: undefined }); }} />
      {help && <span id={`${id}-help`} className="tier-help">{help}</span>}
      {errors[key] && <span id={`${id}-error`} className="tier-error" role="alert">{errors[key]}</span>}
    </label>;
  };

  return <>
    <Button htmlType="button" variant="primary" size="sm" leftIcon={<PlusOutlined aria-hidden />} disabled={!canAdd}
      title={!canAdd ? 'Kho không còn chiều cao hoặc kệ chưa có khoang hoạt động' : undefined}
      onClick={() => { setErrors({}); setDraft(current => current.count ? current : { ...current, count: String(bays) }); setOpen(true); }}>Thêm tầng</Button>
    {open && <Dialog open title={`Thêm tầng ${level} cho kệ ${rackCode}`} onClose={() => { if (!locked) setOpen(false); }}
      footer={<div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button htmlType="button" variant="outline" disabled={locked} onClick={() => setOpen(false)}>Hủy</Button>
        <Button htmlType="submit" form="add-rack-tier" variant="primary" loading={state.isLoading}>{retry.uncertain ? 'Kiểm tra / thử lại' : 'Tạo tầng'}</Button>
      </div>}>
      <form id="add-rack-tier" className="tier-form" noValidate onSubmit={event => { event.preventDefault(); void submit(); }}>
        {field('height', 'Chiều cao tầng (mm)', `Còn tối đa ${remaining} mm trong chiều cao kho.`)}
        {field('lift', 'Khoảng nâng (mm)', 'Phần chừa cho xe nâng, nhỏ hơn chiều cao tầng.')}
        {field('count', 'Số ô', `Mỗi ô chứa tối đa một pallet của một lô. Kệ có ${bays} khoang.`)}
        {errors.form && <Alert type="error" showIcon title={errors.form} />}
        {retry.uncertain && <Alert type="warning" showIcon title="Chưa rõ kết quả. Thử lại giữ nguyên số liệu và mã thao tác đã gửi." />}
      </form>
    </Dialog>}
  </>;
}
