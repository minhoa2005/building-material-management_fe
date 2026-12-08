import { lazy, Suspense, useState } from 'react';
import { Button, Select } from '@shared/ui';
import { slotCapacity, fitsSlot, type ProductDimensions } from '@shared/lib/rackFit';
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
  productDimensions?: ProductDimensions;
  measured?: MeasuredLoad;
  disabled: boolean;
  reserved: string[];
  onChange: (id: string) => void;
  /** Optional control of the 3D map, so a warning can reopen it ("Chọn ô khác"). */
  mapOpen?: boolean;
  onMapOpenChange?: (open: boolean) => void;
};

/** Why a bin cannot take this putaway line; '' when it can. Locked bins are never selectable.
 * 09/12/2026: a bin that already holds stock (any product or lot) stays selectable; its stock only uses volume. */
function unavailable(_packaging: string, slot: TransferOptions['locations'][number] | undefined, reserved: string[], quantity: string, perCarton?: string | null, productDimensions?: ProductDimensions, measured?: MeasuredLoad) {
  if (!slot || slot.locationType !== 'STORAGE' || !slot.isActive) return 'Ô này không phải ô lưu trữ đang hoạt động.';
  if (slot.lockedByStocktake) return `Ô ${slot.code} đang khóa kiểm kê.`;
  if (reserved.includes(slot.id)) return `Ô ${slot.code} đã chọn cho dòng này.`;
  if (slot.rackSetupPending) return `Ô ${slot.code} chưa cấu hình kệ.`;
  if (!fitsSlot(slot, Number(quantity), Number(perCarton), productDimensions, measured, true)) return `Ô chưa sẵn sàng để cất hàng.`;
  return '';
}

export function PutawayLocationField({warehouse, locations, label, value, quantity, perCarton, productDimensions, measured, disabled, reserved, onChange, mapOpen, onMapOpenChange}: Props) {
  const packaging = usePackagingUnit().name.toLocaleLowerCase('vi');
  const [ownOpen, setOwnOpen] = useState(false);
  const open = mapOpen ?? ownOpen;
  const setOpen = (next: boolean) => { setOwnOpen(next); onMapOpenChange?.(next); };
  const reason = (id: string) => unavailable(packaging, locations.find(slot => slot.id === id), reserved, quantity, perCarton, productDimensions, measured);
  const capacity=value?slotCapacity(locations.find(row=>row.id===value)??{},productDimensions,Number(perCarton)):undefined;
  const options = locations.filter(slot => fitsSlot(slot, Number(quantity), Number(perCarton), productDimensions, measured, true)).map(slot => {
    const why = reason(slot.id);
    const holds = slot.rackOccupied ? ' · Đang có hàng' : '';
    const suffix = slot.lockedByStocktake ? ' · Đang khóa kiểm kê' : why ? ' · Đã chọn cho dòng này' :
      slot.id !== value && !fitsSlot(slot, Number(quantity), Number(perCarton), productDimensions, measured) ? holds + ' · Có thể vượt sức chứa' : holds;
    return {value:slot.id, label:slot.code + suffix, disabled:!!why};
  });
  return <div className="w-80 space-y-2">
    <Select aria-label={label} className="min-w-40" showSearch optionFilterProp="label" placeholder="Chọn ô lưu trữ"
      disabled={disabled} value={value || undefined} onChange={id=>onChange(String(id))} options={options}/>
    <Button htmlType="button" variant="link" disabled={disabled} onClick={()=>setOpen(true)}>Chọn vị trí bằng bản đồ 3D</Button>
    {value && <span className="block basis-full max-w-72 whitespace-normal text-sm text-text-secondary">{capacity ? 'Tối đa theo thể tích: '+capacity.max+' '+(productDimensions?.baseUnit??'đơn vị')+(capacity.maxCartons!==undefined?' · '+capacity.maxCartons+' '+packaging+' nguyên':'')+'. Còn '+capacity.remaining+' '+(productDimensions?.baseUnit??'đơn vị') : 'Thiếu kích thước để tính sức chứa'}</span>}
    {open && !disabled && <Suspense fallback={<p role="status">Đang mở bản đồ…</p>}><SlotMap warehouse={warehouse} field="destination"
      current={value || ''} pickEmptyOnClick allowed={id=>!reason(id)} reason={reason}
      onPick={id=>{onChange(id);setOpen(false);}} onClose={()=>setOpen(false)}/></Suspense>}
  </div>;
}
