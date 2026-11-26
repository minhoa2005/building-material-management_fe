import { Input } from '@shared/ui';

/** Typed name of the person who will pick and hand over. Empty = not recorded; the task stays assigned to the warehouse keeper or the creator. */
export function PickerNameInput({ value, onChange, disabled }: { value?: string; onChange: (name?: string) => void; disabled?: boolean }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-semibold text-text-main">Người lấy hàng & bàn giao</span>
      <Input aria-label="Người lấy hàng và bàn giao" className="w-full sm:w-72" maxLength={160} disabled={disabled}
        placeholder="Nhập tên người lấy hàng" value={value ?? ''} onChange={(event) => onChange(event.target.value || undefined)} />
    </label>
  );
}
