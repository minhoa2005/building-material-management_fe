import { lazy, Suspense, useState } from 'react';
import { Button, Select } from '@shared/ui';
import { fitsSlot, type Stacking } from '@shared/lib/rackFit';
import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import type { MeasuredLoad } from '@shared/components/MeasuredLoadFields';
import type { TransferOptions } from './api';

const SlotMap = lazy(() => import('../../location-moves/live/MoveSlotMap'));

type Props = {
  warehouse: string;
  locations: TransferOptions['locations'];
  label: string;
  value?: string;
  quantity: string;
  perCarton?: string | null;
  stacking?: Stacking;
  measured?: MeasuredLoad;
  disabled: boolean;
  reserved: string[];
  onChange: (id: string) => void;
  /** Optional control of the 3D map, so a warning can reopen it ("Chọn ô khác"). */
  mapOpen?: boolean;
  onMapOpenChange?: (open: boolean) => void;
};

/** Why a bin cannot take this putaway line; '' when it can. Occupied and locked bins are never selectable. */
function unavailable(packaging: string, slot: TransferOptions['locations'][number] | undefined, reserved: string[], quantity: string, perCarton?: string | null, stacking?: Stacking, measured?: MeasuredLoad) {
  if (!slot || slot.locationType !== 'STORAGE' || !slot.isActive) return 'Ô này không phải ô lưu trữ đang hoạt động.';
  if (slot.rackOccupied) return `Ô ${slot.code} đã có pallet.`;
  if (slot.lockedByStocktake) return `Ô ${slot.code} đang khóa kiểm kê.`;
  if (slot.rack && reserved.includes(slot.id)) return `Ô ${slot.code} đã chọn cho dòng khác.`;
  if (slot.rackSetupPending) return `Ô ${slot.code} chưa cấu hình kệ.`;
  if (!fitsSlot(slot, Number(quantity), Number(perCarton), stacking, measured, true)) return `Số ${packaging} vượt quy cách một pallet.`;
  return '';
}

export function PutawayLocationField({warehouse, locations, label, value, quantity, perCarton, stacking, measured, disabled, reserved, onChange, mapOpen, onMapOpenChange}: Props) {
  const packaging = usePackagingUnit().name.toLocaleLowerCase('vi');
  const [ownOpen, setOwnOpen] = useState(false);
  const open = mapOpen ?? ownOpen;
  const setOpen = (next: boolean) => { setOwnOpen(next); onMapOpenChange?.(next); };
  const reason = (id: string) => unavailable(packaging, locations.find(slot => slot.id === id), reserved, quantity, perCarton, stacking, measured);
  const options = locations.filter(slot => !slot.rackOccupied && fitsSlot(slot, Number(quantity), Number(perCarton), stacking, measured, true)).map(slot => {
    const why = reason(slot.id);
    const suffix = slot.lockedByStocktake ? ' · Đang khóa kiểm kê' : why ? ' · Đã chọn cho dòng khác' :
      slot.id !== value && !fitsSlot(slot, Number(quantity), Number(perCarton), stacking, measured) ? ' · Có thể không vừa pallet' : '';
    return {value:slot.id, label:slot.code + suffix, disabled:!!why};
  });
  return <>
    <Select aria-label={label} className="min-w-40" showSearch optionFilterProp="label" placeholder="Chọn ô lưu trữ"
      disabled={disabled} value={value || undefined} onChange={id=>onChange(String(id))} options={options}/>
    <Button htmlType="button" variant="link" disabled={disabled} onClick={()=>setOpen(true)}>Chọn vị trí bằng bản đồ 3D</Button>
    {open && !disabled && <Suspense fallback={<p role="status">Đang mở bản đồ…</p>}><SlotMap warehouse={warehouse} field="destination"
      current={value || ''} pickEmptyOnClick allowed={id=>!reason(id)} reason={reason}
      onPick={id=>{onChange(id);setOpen(false);}} onClose={()=>setOpen(false)}/></Suspense>}
  </>;
}
