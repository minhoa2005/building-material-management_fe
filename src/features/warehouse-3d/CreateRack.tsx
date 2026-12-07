import { useState } from 'react';
import { AppstoreAddOutlined } from '@ant-design/icons';
import { Alert, Button, Dialog, Input, message } from '@shared/ui';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { errorText } from '@shared/lib/documentError';
import { useCreateRackMutation, type Location, type Warehouse } from '../warehouse-stock/api';
import type { Layout } from './types';
import { rackCandidates } from './rack-cells';

type Field = 'code' | 'height' | 'lift';
type Errors = Partial<Record<Field | 'form', string>>;
type Props = {
  warehouse: Warehouse & { locations: Location[] };
  layout: Layout;
  /** Selected drawing cells; the eligible ones become the rack's bays in plan order. */
  slotIds: string[];
  disabled?: boolean;
  /**
   * Saves the draft and creates a location for each given cell (storage zone, no location yet); resolves with the saved
   * layout, or the reason it failed. Missing when the user may not create locations.
   */
  prepare?: (slotIds: string[]) => Promise<Layout | string>;
  /** New code of each converted location, by location id. */
  onCreated: (codes: Map<string, string>) => void;
};

const whole = (value: string) => /^\d+$/.test(value.trim()) ? Number(value.trim()) : NaN;
const pad = (n: number) => String(n).padStart(2, '0');

/**
 * 07/12/2026: "Tạo kệ" turns the selected storage cells into tier 1 of a rack in one command
 * (POST /warehouse-locations/rack). Tiers are added afterwards with "Thêm tầng".
 */
export function CreateRack({ warehouse, layout, slotIds, disabled, prepare, onCreated }: Props) {
  const racks = [...new Set(warehouse.locations.filter(row => row.rack).map(row => row.rack!.code))];
  const nextCode = () => { for (let n = 1; ; n++) if (!racks.includes(`K${pad(n)}`)) return `K${pad(n)}`; };
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ code: '', height: '', lift: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [save, state] = useCreateRackMutation();
  const retry = useRetryableCommand();
  const found = rackCandidates(layout, warehouse.locations, slotIds);
  const { ready } = found;
  // Cells without a location need the create permission: their locations are made by saving the draft first.
  const pending = prepare ? found.pending : [];
  const skipped = prepare ? found.skipped : [...found.skipped, ...found.pending.map(slot => `${slot.name} (chưa có vị trí và bạn không có quyền tạo vị trí)`)];
  const bays = found.bays.filter(slot => prepare || !found.pending.includes(slot));
  const code = draft.code.trim().toUpperCase();
  const existing = warehouse.locations.filter(row => row.rack?.code === code);
  const firstBay = 1 + Math.max(0, ...existing.map(row => row.rack!.bay));
  const fixedHeight = existing.find(row => row.rack!.level === 1)?.rack?.heightMm;
  const used = new Map<number, number>();
  for (const row of existing) used.set(row.rack!.level, Number(row.rack!.heightMm));
  const room = Number(warehouse.clearHeightMm) - [...used.entries()].filter(([level]) => level !== 1).reduce((sum, [, height]) => sum + height, 0);
  const [preparing, setPreparing] = useState(false);
  const locked = state.isLoading || preparing || retry.uncertain;
  if (!slotIds.length) return null;
  if (!bays.length) return <span className="tier-help" role="note">Không tạo được kệ từ ô đã chọn: {skipped.join('; ')}.</span>;

  const check = (): Errors => {
    const height = whole(draft.height), lift = whole(draft.lift), next: Errors = {};
    if (!/^[A-Za-z0-9_.]{1,40}$/.test(draft.code.trim())) next.code = 'Nhập mã kệ gồm chữ, số, dấu chấm hoặc gạch dưới (tối đa 40 ký tự).';
    if (!(Number(warehouse.clearHeightMm) > 0)) next.form = 'Kho chưa có chiều cao thông thủy. Hãy nhập chiều cao kho trước khi tạo kệ.';
    if (!(height > 0)) next.height = 'Nhập chiều cao tầng 1 là số nguyên dương (mm).';
    else if (fixedHeight && height !== Number(fixedHeight)) next.height = `Kệ ${code} đang dùng tầng 1 cao ${fixedHeight} mm.`;
    else if (height > room) next.height = `Kho còn ${room} mm chiều cao cho tầng 1.`;
    if (!(lift > 0)) next.lift = 'Nhập khoảng nâng là số nguyên dương (mm).';
    else if (height > 0 && lift >= height) next.lift = 'Khoảng nâng phải nhỏ hơn chiều cao tầng.';
    return next;
  };
  const submit = async () => {
    const found = retry.uncertain ? {} : check();
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      // A retry after an unclear result resends the first body, so the locations are only created once.
      let ids = retry.uncertain ? [] : bays.map(slot => ready.find(item => item.slot.id === slot.id)?.location.id ?? '');
      if (!retry.uncertain && pending.length) {
        setPreparing(true);
        const saved = await prepare!(pending.map(slot => slot.id)).finally(() => setPreparing(false));
        if (typeof saved === 'string') { setErrors({ form: `Chưa tạo được vị trí cho ô mới nên chưa tạo kệ: ${saved}` }); return; }
        const linked = new Map((saved.zones ?? []).flatMap(zone => zone.slots).map(slot => [slot.id, slot.locationId]));
        ids = bays.map((slot, index) => ids[index] || linked.get(slot.id) || '');
        if (ids.some(id => !id)) { setErrors({ form: 'Bản nháp đã lưu nhưng có ô chưa được tạo vị trí. Tải lại trang rồi thử lại.' }); return; }
      }
      const body = await retry.run('create-rack', () => ({ warehouseId: warehouse.id, rackCode: draft.code.trim(), locationIds: ids,
        heightMm: whole(draft.height), liftMm: whole(draft.lift), idempotencyKey: crypto.randomUUID() }), next => save(next).unwrap().then(() => next)) as { locationIds: string[] };
      const codes = new Map(body.locationIds.map((id, index) => [id, `${code}-T01-O${pad(firstBay + index)}`]));
      message.success(`Đã tạo kệ ${code} với ${body.locationIds.length} khoang. Chọn một ô của kệ để Thêm tầng.`);
      setOpen(false);
      onCreated(codes);
    } catch (cause) {
      const text = errorText(cause), lower = text.toLocaleLowerCase('vi');
      setErrors(lower.includes('khoảng nâng') ? { lift: text } : lower.includes('chiều cao') ? { height: text } : { form: text });
    }
  };
  const field = (key: Field, label: string, help?: string) => {
    const id = `rack-${key}`;
    const described = [errors[key] && `${id}-error`, help && `${id}-help`].filter(Boolean).join(' ') || undefined;
    return <label htmlFor={id}>
      <span>{label} <span aria-hidden="true">*</span></span>
      <Input id={id} inputMode={key === 'code' ? 'text' : 'numeric'} autoComplete="off" disabled={locked} value={draft[key]} status={errors[key] ? 'error' : undefined}
        aria-required="true" aria-invalid={errors[key] ? true : undefined} aria-describedby={described}
        onChange={event => { setDraft({ ...draft, [key]: event.target.value }); if (errors[key]) setErrors({ ...errors, [key]: undefined }); }} />
      {help && <span id={`${id}-help`} className="tier-help">{help}</span>}
      {errors[key] && <span id={`${id}-error`} className="tier-error" role="alert">{errors[key]}</span>}
    </label>;
  };

  return <>
    <Button htmlType="button" size="sm" variant="primary" leftIcon={<AppstoreAddOutlined aria-hidden />} disabled={disabled}
      onClick={() => { setErrors({}); setDraft(current => current.code ? current : { ...current, code: nextCode() }); setOpen(true); }}>
      Tạo kệ từ {bays.length} ô
    </Button>
    {open && <Dialog open title="Tạo kệ từ ô đã chọn" onClose={() => { if (!locked) setOpen(false); }}
      footer={<div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button htmlType="button" variant="outline" disabled={locked} onClick={() => setOpen(false)}>Hủy</Button>
        <Button htmlType="submit" form="create-rack" variant="primary" loading={state.isLoading || preparing}>{retry.uncertain ? 'Kiểm tra / thử lại' : 'Tạo kệ'}</Button>
      </div>}>
      <form id="create-rack" className="tier-form" noValidate onSubmit={event => { event.preventDefault(); void submit(); }}>
        {field('code', 'Mã kệ', existing.length ? `Kệ ${code} đã có ${new Set(existing.map(row => row.rack!.bay)).size} khoang; ô đã chọn nối tiếp từ khoang ${firstBay}.` : 'Mã mới; các ô thành khoang 1, 2, 3… của tầng 1.')}
        {field('height', 'Chiều cao tầng 1 (mm)', fixedHeight ? `Phải bằng tầng 1 hiện có: ${fixedHeight} mm.` : `Còn tối đa ${room} mm trong chiều cao kho.`)}
        {field('lift', 'Khoảng nâng (mm)', 'Phần chừa cho xe nâng, nhỏ hơn chiều cao tầng.')}
        <div className="tier-help">
          <strong>Ô sẽ đổi mã:</strong> {bays.map((slot, index) => `${slot.name} → ${code || '…'}-T01-O${pad(firstBay + index)}`).join(', ')}
        </div>
        {pending.length > 0 && <Alert type="info" showIcon title={`${pending.length} ô chưa có vị trí: bản nháp sẽ được lưu để tạo vị trí cho các ô này trước khi tạo kệ.`} />}
        {skipped.length > 0 && <Alert type="warning" showIcon title={`Bỏ qua ${skipped.length} ô: ${skipped.join('; ')}`} />}
        {errors.form && <Alert type="error" showIcon title={errors.form} />}
        {retry.uncertain && <Alert type="warning" showIcon title="Chưa rõ kết quả. Thử lại giữ nguyên số liệu và mã thao tác đã gửi." />}
      </form>
    </Dialog>}
  </>;
}
