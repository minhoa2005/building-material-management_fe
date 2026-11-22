import { Select } from '@shared/ui';
import { usePickAssigneesQuery } from './api';

/** Who will pick and hand over. Empty = server default (the warehouse keeper of the source warehouse, else the creator). */
export function PickAssigneeSelect({ warehouseId, value, onChange, disabled }: { warehouseId?: string; value?: string; onChange: (id?: string) => void; disabled?: boolean }) {
  const staff = usePickAssigneesQuery(warehouseId ?? '', { skip: !warehouseId });
  return (
    <label className="block space-y-1">
      <span className="text-xs font-semibold text-text-main">Người lấy hàng & bàn giao</span>
      <Select aria-label="Người lấy hàng và bàn giao" className="w-full sm:w-72" allowClear disabled={disabled} loading={staff.isFetching}
        placeholder="Mặc định: thủ kho của kho nguồn" value={value} onChange={(next) => onChange(next || undefined)}
        options={(staff.data ?? []).map((row) => ({ value: row.id, label: row.fullName }))} />
    </label>
  );
}
