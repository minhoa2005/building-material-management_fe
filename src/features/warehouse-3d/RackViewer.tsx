import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useHasPermission } from '@shared/hooks';
import { Alert, Button, Select } from '@shared/ui';
import type { Location, Warehouse } from '../warehouse-stock/api';
import { RackMoveDialog } from './RackMoveDialog';
import { RackPanel } from './RackPanel';
import { Scene } from './Scene';
import type { Layout } from './types';

export function RackViewer({warehouse,layout,refresh}:{refresh:()=>void;warehouse:Warehouse & {locations:Location[]};layout:Layout}){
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
    <header>
      <h1>{warehouse.name}</h1>
      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label="Tìm ô theo mã" className="min-w-48" showSearch optionFilterProp="label" placeholder="Tìm ô theo mã" value={id}
          onChange={value=>pick(String(value))} options={slots.map(s=>({value:s.id,label:s.code}))}/>
        <Button variant="outline" onClick={()=>setView(v=>v+1)}>Toàn cảnh</Button>
        <Link className="design-link" to={'/warehouses/'+warehouse.id+'/design?view=3d'}>Mở bản thiết kế</Link>
      </div>
    </header>
    <div className="rack-workspace"><Scene key={view} rackViewer selectedLocationId={id} layout={layout} locations={warehouse.locations} showWalls={false}
      isAvailable={source ? candidate=>{const slot=slots.find(row=>row.id===candidate);return !!slot && !slot.contents && slot.isActive;} : undefined}
      onSelectSlot={(_zone,_slot,locationId)=>{if(locationId)pick(locationId);}}/>
      <aside aria-label="Chi tiết kệ">
        {completed && <Alert type="success" showIcon title={completed}/>}
        {source && <div className="space-y-2"><strong>Nguồn: {source.code}</strong><p>Bấm một ô trống trên sơ đồ để chọn đích.</p>
          <Button variant="outline" onClick={()=>{setSource(undefined);setMessage('');}}>Hủy chọn nguồn</Button></div>}
        {message && <Alert type="warning" showIcon title={message}/>}
        {bin ? <RackPanel warehouse={warehouse} location={bin} cellSelected onSelect={pick} hideAddTier={!!source}>
          {load && move && canConfirm && !source && <Button variant="primary" onClick={()=>{setSource(bin);setCompleted('');setMessage('');}}>Chọn pallet nguồn</Button>}
          {load && move && !source && <Link className="movement-create-link" to={'/location-moves/create?'+params}>Lập phiếu chuyển theo số lượng</Link>}
        </RackPanel> : <p>Bấm vào một kệ trên sơ đồ để xem ô và tầng.</p>}
        <details className="design-disclosure"><summary>Cách xem 3D</summary>
          <p className="rack-guide">Kéo để xoay, cuộn hoặc chụm hai ngón để phóng to. Giữ Shift và kéo (hoặc kéo hai ngón) để dời góc nhìn. Bấm hoặc chạm một lần vào ô để chọn.</p></details>
      </aside></div>
      {source && destination && <RackMoveDialog warehouseId={warehouse.id} source={source} destination={destination} onClose={()=>setDestination(undefined)}
        onDone={doc=>{setCompleted(`Đã chuyển pallet từ ${source.code} tới ${destination.code} · ${doc}`);setSource(undefined);setDestination(undefined);refresh();}}/>}
    </main>;
}
