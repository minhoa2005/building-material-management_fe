import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useHasPermission } from '@shared/hooks';
import { Button } from '@shared/ui';
import type { Location, Warehouse } from '../warehouse-stock/api';
import { Scene } from './Scene';
import type { Layout } from './types';

export function RackViewer({warehouse,layout}:{warehouse:Warehouse & {locations:Location[]};layout:Layout}){
  const slots=warehouse.locations.filter(row=>row.rack);
  const [id,setId]=useState(slots.find(row=>row.contents)?.id);
  const [view,setView]=useState(0);
  const bin=slots.find(row=>row.id===id), load=bin?.contents;
  const move=useHasPermission('stock_relocation:create');
  const params=new URLSearchParams({warehouseId:warehouse.id,fromLocationId:id??'',balanceIds:load?.balanceIds?.join(',')??''});
  return <main className="rack-viewer">
    <header><div><h1>{warehouse.name}</h1><p>{new Set(slots.map(row=>row.rack!.code)).size} kệ · {slots.length} ô · {slots.filter(row=>!row.contents).length} ô trống</p></div>
      <Button onClick={()=>setView(v=>v+1)}>Toàn cảnh</Button></header>
    <div className="rack-workspace"><Scene key={view} layout={layout} locations={warehouse.locations} showWalls={false}
      onSelectSlot={(_zone,_slot,locationId)=>{if(locationId)setId(locationId);}}/>
      <aside><label>Vị trí đang xem<select value={id??''} onChange={e=>setId(e.target.value)}>
        {slots.map(s=><option key={s.id} value={s.id}>{s.code} · {s.contents?'Có hàng':'Trống'}</option>)}</select></label>
        {bin && <><h2>{bin.code}</h2><p>Kệ {bin.rack!.code} · Tầng {bin.rack!.level} · Ô {bin.rack!.bay}</p>
        <dl><dt>Trạng thái</dt><dd>{load?'Có hàng':'Ô trống'}</dd>
          {load && <><dt>Lô gạch</dt><dd>{load.lot}</dd><dt>Số thùng nguyên</dt><dd>{load.cartons}</dd>
          {load.cartonsPerLayer && <><dt>Cách xếp</dt><dd>{Math.ceil(load.cartons/load.cartonsPerLayer)} lớp · {load.cartonsPerLayer} thùng/lớp</dd></>}
          <dt>Kích thước gồm đế</dt><dd>{load.lengthMm} × {load.widthMm} × {load.heightMm} mm</dd></>}
        </dl>{load&&move&&<Link className="movement-create-link" to={'/location-moves/create?'+params}>Chuyển hàng từ ô này</Link>}</>}
        <p className="rack-guide">Kéo để xoay, cuộn để phóng gần. Giữ Shift và kéo để di chuyển góc nhìn. Bấm vào pallet hoặc kệ để chọn ô.</p>
        <Link to={'/warehouses/'+warehouse.id+'/design?view=3d'}>Mở bản thiết kế</Link>
      </aside></div></main>;
}
