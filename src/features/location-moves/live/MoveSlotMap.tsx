import { useState } from 'react';
import { Alert, Button, Dialog } from '@shared/ui';
import { useWarehouseDetailQuery } from '../../warehouse-stock/api';
import { Scene } from '../../warehouse-3d/Scene';
import '../../warehouse-3d/warehouse3d.css';

type Props = {
  warehouse: string; current: string; field: 'source'|'destination';
  allowed: (id:string)=>boolean; warning?: (id:string)=>string;
  pickEmptyOnClick?: boolean;
  onPick:(id:string)=>void; onClose:()=>void;
};

export default function MoveSlotMap({warehouse,current,field,allowed,warning,pickEmptyOnClick,onPick,onClose}:Props) {
  const {currentData:data,isError}=useWarehouseDetailQuery(warehouse,{refetchOnMountOrArgChange:true});
  const [id,select]=useState(current);
  const layout=data?.layout3dApplied ?? data?.layout3d;
  const slot=data?.locations.find(row=>row.id===id);
  const available = (candidate:string) => allowed(candidate) && (!pickEmptyOnClick || !data?.locations.find(row=>row.id===candidate)?.contents);
  const message=slot && warning?.(slot.id);
  return <Dialog open onClose={onClose} width={960} title={field==='source'?'Chọn vị trí nguồn trên bản đồ':'Chọn vị trí đích trên bản đồ'}>
    {isError ? <Alert type="error" title="Không tải được bản đồ kho."/> : !data ? <p role="status">Đang tải bản đồ kho…</p> :
      !layout ? <p>Kho này chưa có sơ đồ 3D. Hãy chọn vị trí từ danh sách.</p> :
      <div className="move-map"><Scene layout={layout} locations={data.locations} selectedLocationId={id} rackViewer showWalls={false}
        onSelectSlot={(zoneId,slotId,locationId)=>{
          const next=locationId ?? layout.zones?.find(zone=>zone.id===zoneId)?.slots.find(cell=>cell.id===slotId)?.locationId;
          if (!next) return;
          if (pickEmptyOnClick && available(next)) onPick(next);
          else select(next);
        }}/></div>}
    {slot && !available(id) && <Alert type="warning" title="Vị trí này không khả dụng cho lần chuyển đã chọn."/>}
    {message && <Alert type="warning" title={message}/>}
    <div className="mt-3 flex justify-end gap-2"><Button onClick={onClose}>Quay lại</Button>
      {!pickEmptyOnClick && <Button variant="primary" disabled={!slot || !layout || !available(id)} onClick={()=>onPick(id)}>Chọn {slot?.code || 'vị trí'}</Button>}</div>
  </Dialog>;
}
