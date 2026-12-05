import { lazy, Suspense, useState } from 'react';
import { Button, Select } from '@shared/ui';
import { fitsSlot, type Stacking } from '@shared/lib/rackFit';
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
};

export function PutawayLocationField({warehouse, locations, label, value, quantity, perCarton, stacking, measured, disabled, reserved, onChange}: Props) {
  const [open, setOpen] = useState(false);
  const options = locations.filter(slot => fitsSlot(slot, Number(quantity), Number(perCarton), stacking, measured, true)).map(slot => {
    const locked = slot.lockedByStocktake || (!!slot.rack && reserved.includes(slot.id));
    const suffix = slot.lockedByStocktake ? ', Đang khóa kiểm kê' : locked ? ' · Đã chọn cho dòng khác' :
      slot.id !== value && !fitsSlot(slot, Number(quantity), Number(perCarton), stacking, measured) ? ' · Có thể không vừa pallet' : '';
    return {value:slot.id, label:slot.code + suffix, disabled:!!locked};
  });
  return <>
    <Select aria-label={label} className="min-w-40" showSearch optionFilterProp="label" placeholder="Chọn ô lưu trữ"
      disabled={disabled} value={value || undefined} onChange={id=>onChange(String(id))} options={options}/>
    <Button htmlType="button" variant="link" disabled={disabled} onClick={()=>setOpen(true)}>Chọn vị trí bằng bản đồ 3D</Button>
    {open && <Suspense fallback={<p role="status">Đang mở bản đồ…</p>}><SlotMap warehouse={warehouse} field="destination"
      current={value || ''} pickEmptyOnClick allowed={id=>!disabled && options.some(option=>option.value===id && !option.disabled)}
      onPick={id=>{onChange(id);setOpen(false);}} onClose={()=>setOpen(false)}/></Suspense>}
  </>;
}
