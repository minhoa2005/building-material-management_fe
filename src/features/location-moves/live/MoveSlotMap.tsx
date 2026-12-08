import { useState } from 'react';
import { Alert, Button, Dialog } from '@shared/ui';
import { useWarehouseDetailQuery } from '../../warehouse-stock/api';
import { Scene } from '../../warehouse-3d/Scene';
import '../../warehouse-3d/warehouse3d.css';

type Props = {
  warehouse: string; current: string; field: 'source'|'destination';
  allowed: (id:string)=>boolean; warning?: (id:string)=>string;
  /** Explains why a bin cannot be chosen; shown when the user taps it. */
  reason?: (id:string)=>string;
  /** One tap on a valid empty bin picks it and closes the map. Bins holding a pallet are never picked. */
  pickEmptyOnClick?: boolean;
  onPick:(id:string)=>void; onClose:()=>void;
};

export default function MoveSlotMap({warehouse,current,field,allowed,warning,reason,pickEmptyOnClick,onPick,onClose}:Props) {
  const {currentData:data,isError}=useWarehouseDetailQuery(warehouse,{refetchOnMountOrArgChange:true});
  const [id,select]=useState(current);
  const layout=data?.layout3dApplied ?? data?.layout3d;
  const slot=data?.locations.find(row=>row.id===id);
  const occupied = (candidate:string) => !!data?.locations.find(row=>row.id===candidate)?.contents;
  const available = (candidate:string) => allowed(candidate);
  // 09/12/2026: a bin that already holds stock may still be allowed (several products/lots per bin); the caller's reason wins.
  const blocked = slot && !available(id) ? (reason?.(id) || (pickEmptyOnClick && occupied(id) ? `Ô ${slot.code} đang chứa hàng không phù hợp.` : `Ô ${slot.code} không dùng được cho lần chuyển này.`)) : '';
  const message=slot && !blocked && warning?.(slot.id);
  return <Dialog open onClose={onClose} width={960} title={field==='source'?'Chọn vị trí nguồn trên bản đồ':'Chọn vị trí đích trên bản đồ'}>
    {isError ? <Alert type="error" title="Không tải được bản đồ kho."/> : !data ? <p role="status">Đang tải bản đồ kho…</p> :
      !layout ? <p>Kho này chưa có sơ đồ 3D. Hãy chọn vị trí từ danh sách.</p> :
      <>{pickEmptyOnClick && <p className="move-map-hint">Bấm ô phù hợp để chọn vị trí cất hàng.</p>}
      <div className="move-map"><Scene layout={layout} locations={data.locations} selectedLocationId={id} rackViewer showWalls={false}
        isAvailable={pickEmptyOnClick ? available : undefined}
        onSelectSlot={(zoneId,slotId,locationId)=>{
          const next=locationId ?? layout.zones?.find(zone=>zone.id===zoneId)?.slots.find(cell=>cell.id===slotId)?.locationId;
          if (!next) return;
          if (pickEmptyOnClick && available(next)) onPick(next);
          else select(next);
        }}/></div></>}
    {blocked && <Alert type="warning" showIcon title={blocked}/>}
    {message && <Alert type="warning" title={message}/>}
    <div className="mt-3 flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Quay lại</Button>
      {!pickEmptyOnClick && <Button variant="primary" disabled={!slot || !layout || !available(id)} onClick={()=>onPick(id)}>Chọn {slot?.code || 'vị trí'}</Button>}</div>
  </Dialog>;
}
