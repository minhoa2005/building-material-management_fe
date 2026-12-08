import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useHasPermission } from '@shared/hooks';
import { Alert, Button, Select } from '@shared/ui';
import type { Location, Warehouse } from '../warehouse-stock/api';
import { BinInventory } from './BinInventory';
import { RackMoveDialog } from './RackMoveDialog';
import { RackPanel } from './RackPanel';
import { destinationProblem } from './rackMoveFit';
import { Scene } from './Scene';
import type { Layout } from './types';

export function RackViewer({warehouse,layout,refresh}:{refresh:()=>void;warehouse:Warehouse & {locations:Location[]};layout:Layout}){
  const slots=warehouse.locations.filter(row=>row.rack);
  const [id,setId]=useState(slots.find(row=>row.contents)?.id);
  const [view,setView]=useState(0);
  const bin=warehouse.locations.find(row=>row.id===id), load=bin?.contents;
  const move=useHasPermission('stock_relocation:create');
  const canConfirm = useHasPermission('stock_relocation:confirm');
  const [source,setSource] = useState<Location>();
  const [destination,setDestination] = useState<Location>();
  const [message,setMessage] = useState('');
  const [completed,setCompleted] = useState('');
  function pick(next:string) {
    if (destination) return;
    if (!source) { setMessage(''); setId(next); return; }
    // 09/12/2026: an occupied location is a valid destination too (mixed products and lots); capacity is checked in the dialog.
    const slot=slots.find(row=>row.id===next);
    const problem=destinationProblem(source,slot);
    if (problem || !slot) {
      setMessage(problem ?? 'Hãy chọn một ô lưu trữ trên kệ.');
      return;
    }
    setMessage('');
    setId(next);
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
      isAvailable={source ? candidate=>!destinationProblem(source,slots.find(row=>row.id===candidate)) : undefined}
      onSelectSlot={(zoneId,slotId,locationId)=>{
        const linked = locationId ?? layout.zones?.find(z => z.id === zoneId)?.slots.find(s => s.id === slotId)?.locationId;
        if (linked) pick(linked);
        else if (!source) { setId(undefined); setMessage('Ô này chưa gắn vị trí kho.'); }
      }}
      onSelect={selection=>{
        const linked=layout.zones?.find(z=>z.id===selection.zoneId)?.slots.find(s=>s.id===selection.slotId)?.locationId;
        if(linked)pick(linked);
      }}/>
      <aside aria-label="Chi tiết kệ">
        {completed && <Alert type="success" showIcon title={completed}/>}
        {source && <div className="space-y-2"><strong>Nguồn: {source.code}</strong><p>Bấm một ô trên sơ đồ để chọn đích, ô trống hoặc ô đang có hàng còn đủ chỗ.</p>
          <Button variant="outline" onClick={()=>{setSource(undefined);setMessage('');}}>Hủy chọn nguồn</Button></div>}
        {message && <Alert type="warning" showIcon title={message}/>}
        {bin?.rack ? <RackPanel warehouse={warehouse} location={bin} cellSelected onSelect={pick} hideAddTier={!!source}>
          {load && move && canConfirm && !source && <Button variant="primary" onClick={()=>{setSource(bin);setCompleted('');setMessage('');}}>Chọn hàng nguồn</Button>}
          {load && move && !source && <Link className="movement-create-link" to={'/location-moves/create?'+params}>Lập phiếu chuyển theo số lượng</Link>}
        </RackPanel> : bin ? <BinInventory key={bin.id} warehouseId={warehouse.id} location={bin} /> : <p>Bấm vào một kệ trên sơ đồ để xem ô và tầng.</p>}
        <details className="design-disclosure"><summary>Cách xem 3D</summary>
          <p className="rack-guide">Kéo để xoay, cuộn hoặc chụm hai ngón để phóng to. Giữ Shift và kéo (hoặc kéo hai ngón) để dời góc nhìn. Bấm hoặc chạm một lần vào ô để chọn.</p></details>
      </aside></div>
      {source && destination && <RackMoveDialog warehouseId={warehouse.id} source={source} destination={destination} onClose={()=>setDestination(undefined)}
        onDone={doc=>{setCompleted(`Đã chuyển hàng từ ${source.code} tới ${destination.code} · ${doc}`);setSource(undefined);setDestination(undefined);refresh();}}/>}
    </main>;
}
