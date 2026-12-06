import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useHasPermission } from '@shared/hooks';
import { RackMoveDialog } from './RackMoveDialog';
import { Alert, Button } from '@shared/ui';
import type { Location, Warehouse } from '../warehouse-stock/api';
import { Scene } from './Scene';
import type { Layout } from './types';

export function RackViewer({warehouse,layout,refresh}:{refresh:()=>void;warehouse:Warehouse & {locations:Location[]};layout:Layout}){
  const {name: packagingName} = usePackagingUnit();

  const slots=warehouse.locations.filter(row=>row.rack);
  const [id,setId]=useState(slots.find(row=>row.contents)?.id);
  const [view,setView]=useState(0);
  const bin=slots.find(row=>row.id===id), load=bin?.contents;
  const move=useHasPermission('stock_relocation:create');
  const canConfirm = useHasPermission('stock_relocation:confirm');
  const [source,setSource] = useState<Location>();
  const [destination,setDestination] = useState<Location>();
  const [message,setMessage] = useState('');
  const [completed,setCompleted] = useState('');
  function pick(next:string) {
    if (destination) return;
    setId(next);
    if (!source) return;
    const slot=slots.find(row=>row.id===next);
    if (!slot || slot.contents || !slot.isActive) {
      setMessage('Hãy chọn một ô trống đang hoạt động.');
      return;
    }
    setMessage('');
    setDestination(slot);
  }
  const params=new URLSearchParams({warehouseId:warehouse.id,fromLocationId:id??'',balanceIds:load?.balanceIds?.join(',')??''});
  return <main className="rack-viewer">
    <header><div><h1>{warehouse.name}</h1><p>{new Set(slots.map(row=>row.rack!.code)).size} kệ · {slots.length} ô · {slots.filter(row=>!row.contents).length} ô trống</p></div>
      <Button onClick={()=>setView(v=>v+1)}>Toàn cảnh</Button></header>
    <div className="rack-workspace"><Scene key={view} rackViewer selectedLocationId={id} layout={layout} locations={warehouse.locations} showWalls={false}
      onSelectSlot={(_zone,_slot,locationId)=>{if(locationId)pick(locationId);}}/>
      <aside>
        {completed && <Alert type="success" title={completed}/>}
        {source && <div className="space-y-2"><strong>Nguồn: {source.code}</strong><p>Bấm vào ô trống trên sơ đồ để chọn đích.</p>
          <Button onClick={()=>{setSource(undefined);setMessage('');}}>Hủy chọn nguồn</Button></div>}
        {message && <Alert type="warning" title={message}/>}
        <label>Ô đang chọn<select value={id??''} onChange={e=>pick(e.target.value)}>
        {slots.map(s=><option key={s.id} value={s.id}>{s.code} · {s.contents?'Có hàng':'Trống'}</option>)}</select></label>
        {bin && <><h2>{bin.code}</h2><p>Kệ {bin.rack!.code} · Tầng {bin.rack!.level} · Ô {bin.rack!.bay}</p>
        <dl><dt>Trạng thái</dt><dd>{load?'Có hàng':'Ô trống'}</dd>
          {load && <><dt>Lô gạch</dt><dd>{load.lot}</dd><dt>Số {packagingName.toLocaleLowerCase('vi')} nguyên</dt><dd>{load.cartons}</dd>
          {load.cartonsPerLayer && <><dt>Cách xếp</dt><dd>{Math.ceil(load.cartons/load.cartonsPerLayer)} lớp · {load.cartonsPerLayer} {packagingName.toLocaleLowerCase('vi')}/lớp</dd></>}
          <dt>Kích thước gồm đế</dt><dd>{load.lengthMm} × {load.widthMm} × {load.heightMm} mm</dd></>}
        </dl>{load && move && canConfirm && !source && <Button variant="primary" onClick={()=>{setSource(bin);setCompleted('');setMessage('');}}>Chọn pallet nguồn</Button>}
        {load&&move&&!source&&<Link className="movement-create-link" to={'/location-moves/create?'+params}>Lập phiếu chuyển theo số lượng</Link>}</>}
        <p className="rack-guide">Kéo để xoay, cuộn để phóng gần. Giữ Shift và kéo để di chuyển góc nhìn. Bấm vào pallet hoặc kệ để chọn ô.</p>
        <Link to={'/warehouses/'+warehouse.id+'/design?view=3d'}>Mở bản thiết kế</Link>
      </aside></div>
      {source && destination && <RackMoveDialog warehouseId={warehouse.id} source={source} destination={destination} onClose={()=>setDestination(undefined)}
        onDone={doc=>{setCompleted(`Đã chuyển pallet từ ${source.code} tới ${destination.code} · ${doc}`);setSource(undefined);setDestination(undefined);refresh();}}/>}
    </main>;
}
