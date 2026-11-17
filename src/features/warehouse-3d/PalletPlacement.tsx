import { useState } from 'react';
import { AimOutlined } from '@ant-design/icons';
import { Button, Input, Select } from '@shared/ui';
import { findPallet, type PalletSelection } from './pallet-placement';
import type { Layout, Point } from './types';

export function PalletPlacement({layout,selected,onSelect,onMove,editable}:{layout:Layout;selected?:PalletSelection;
  onSelect:(value:PalletSelection)=>void;onMove:(value:PalletSelection,position:Point)=>boolean;editable:boolean}) {
  const options=(layout.zones??[]).flatMap(zone=>zone.slots.flatMap(slot=>(slot.pallets??[]).map(pallet=>({
    value:pallet.id,label:`${pallet.code} · ${zone.name} / ${slot.name}`,selection:{zoneId:zone.id,slotId:slot.id,palletId:pallet.id},
  }))));
  const current=findPallet(layout,selected);
  if(!options.length)return null;
  return <section className="space-y-4" aria-label="Bố trí pallet">
    <label className="grid gap-2">Pallet đang chọn<Select aria-label="Pallet đang chọn" showSearch optionFilterProp="label"
      placeholder="Chọn từ danh sách hoặc bấm pallet trên bản vẽ" value={current?.pallet.id} options={options}
      onChange={id=>{const choice=options.find(option=>option.value===id);if(choice)onSelect(choice.selection);}} /></label>
    <p>Kéo pallet để đổi vị trí trong ô, bước 0,05 m. Chuột phải hoặc Ctrl + kéo để di chuyển góc nhìn. Esc hủy lần kéo.</p>
    {current&&selected&&<PositionForm key={`${current.pallet.id}:${current.pallet.x}:${current.pallet.y}`} position={current.pallet}
      editable={editable} onMove={position=>onMove(selected,position)} />}
    {!editable&&<p>Chế độ xem: có thể chọn pallet, không thể thay đổi vị trí.</p>}
  </section>;
}
function PositionForm({position,editable,onMove}:{position:Point;editable:boolean;onMove:(position:Point)=>boolean}) {
  const [point,setPoint]=useState({x:position.x,y:position.y});
  return <form className="grid grid-cols-1 items-end gap-4 sm:grid-cols-3" onSubmit={event=>{event.preventDefault();onMove(point);}}>
    {(['x','y'] as const).map(axis=><label key={axis} className="grid gap-2">{axis.toUpperCase()} pallet trong ô (m)
      <Input type="number" min={0} max={1000} step="any" required disabled={!editable} value={point[axis]}
        onChange={event=>setPoint({...point,[axis]:Number(event.target.value)})}/></label>)}
    {editable&&<Button htmlType="submit" variant="outline" className="w-full sm:w-auto" leftIcon={<AimOutlined aria-hidden/>}>Đặt vị trí pallet</Button>}
  </form>;
}
