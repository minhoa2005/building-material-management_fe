import { useState } from 'react';
import { Alert,Button } from '@shared/ui';
import { useHasPermission } from '@shared/hooks';
import { arrangementSize } from './layout-geometry';
import type { Layout,Zone,Slot,PalletPlan,Pallet } from './types';
export type DrawnRect={x:number;y:number;width:number;length:number};
export type DrawnSlot={zoneId:string;rect:DrawnRect};
type Props={layout:Layout;editable:boolean;selected:string;onSelect:(id:string)=>void;onChange:(layout:Layout)=>boolean;onDraw:()=>void;drawn:DrawnRect|null;onConsumeDrawing:()=>void;onDrawSlot:(zoneId:string)=>void;drawnSlot:DrawnSlot|null;onConsumeSlot:()=>void};
export function ZonesPanel({layout,editable,selected,onSelect,onChange,onDraw,drawn,onConsumeDrawing,onDrawSlot,drawnSlot,onConsumeSlot}:Props){
  const canManage=useHasPermission('warehouse_layout_function:update');
  const [functionName,setFunctionName]=useState(''),[error,setError]=useState(''),[creating,setCreating]=useState(false);
  const zone=layout.zones?.find(z=>z.id===selected);
  return <div className="zones-panel">
    <h2>3. Khu vực và ô pallet</h2><p>Vẽ vùng chữ nhật hoặc nhập kích thước. Bấm một vùng trên mặt bằng để chọn; kéo vùng để di chuyển cả các ô bên trong.</p>
    <label>Giới hạn xếp hàng của kho (m)<input type="number" min="0.01" max={layout.height} step="any" disabled={!editable} value={layout.maxStackHeight??layout.height} onChange={e=>onChange({...layout,maxStackHeight:Number(e.target.value)})}/></label>
    <details><summary>Chức năng khu vực ({layout.functions?.length??0})</summary>
      <ul>{layout.functions?.map(f=><li key={f.id}>{f.name}{canManage&&editable&&<Button size="sm" variant="outline" disabled={layout.zones?.some(z=>z.functionId===f.id)} onClick={()=>onChange({...layout,functions:layout.functions?.filter(item=>item.id!==f.id)})}>Xóa</Button>}</li>)}</ul>
      {canManage&&editable?<><label>Tên chức năng mới<input value={functionName} maxLength={120} onChange={e=>setFunctionName(e.target.value)} placeholder="Ví dụ: lưu trữ, nhận hàng, lối đi"/></label><Button variant="outline" disabled={!functionName.trim()} onClick={()=>{if(layout.functions?.some(f=>f.name.toLocaleLowerCase('vi')===functionName.trim().toLocaleLowerCase('vi'))){setError('Tên chức năng đã tồn tại.');return;}if(onChange({...layout,functions:[...(layout.functions??[]),{id:crypto.randomUUID(),name:functionName.trim()}]})){setFunctionName('');setError('');}}}>Thêm chức năng</Button></>:<p>Người có quyền quản trị phân quyền cấu hình danh mục chức năng cho kho.</p>}
    </details>
    {error&&<Alert type="error" message={error}/>}
    {editable&&<div className="warehouse3d-actions"><Button variant="outline" onClick={()=>{setCreating(true);onDraw();}}>Vẽ khu vực trên mặt bằng</Button><Button variant="outline" onClick={()=>{onConsumeDrawing();setCreating(true);onSelect('');}}>Nhập khu vực</Button></div>}
    {!layout.functions?.length&&<p>Chưa có chức năng: bạn vẫn có thể vẽ và lưu bản nháp. Cần gán chức năng trước khi áp dụng thiết kế.</p>}
    <label>Khu vực đang chọn<select value={selected} onChange={e=>{onConsumeDrawing();setCreating(false);onSelect(e.target.value);}}><option value="">Chọn khu vực</option>{layout.zones?.map(z=><option key={z.id} value={z.id}>{z.name} · {z.slots.length} ô</option>)}</select></label>
    {(creating||drawn)&&!zone&&editable?<ZoneForm key={JSON.stringify(drawn)} layout={layout} initial={undefined} drawn={drawn} onSave={value=>{if(onChange({...layout,zones:[...(layout.zones??[]),value]})){setCreating(false);onConsumeDrawing();onSelect(value.id);}}} onCancel={()=>{setCreating(false);onConsumeDrawing();}}/>:zone?<>
      <ZoneForm key={JSON.stringify(zone)} layout={layout} initial={zone} drawn={null} readOnly={!editable} onSave={value=>onChange({...layout,zones:layout.zones?.map(z=>z.id===value.id?value:z)})} onCancel={()=>onSelect('')}/>
      <p>Giới hạn hiệu lực: <strong>{zone.maxHeight??layout.maxStackHeight??layout.height} m</strong></p>
      {editable&&<Button variant="danger-outline" onClick={()=>{if(window.confirm(`Xóa khu vực ${zone.name} và ${zone.slots.length} ô trong bản thiết kế?`)){if(onChange({...layout,zones:layout.zones?.filter(z=>z.id!==zone.id)}))onSelect('');}}}>Xóa khu vực</Button>}
      <SlotsEditor key={zone.id} zone={zone} editable={editable} drawn={drawnSlot?.zoneId===zone.id?drawnSlot.rect:null} onDraw={()=>onDrawSlot(zone.id)} onConsume={onConsumeSlot} onSave={value=>onChange({...layout,zones:layout.zones?.map(z=>z.id===zone.id?value:z)})}/>
    </>:null}
  </div>;
}
function ZoneForm({layout,initial,drawn,onSave,onCancel,readOnly=false}:{layout:Layout;initial?:Zone;drawn:DrawnRect|null;onSave:(zone:Zone)=>void;onCancel:()=>void;readOnly?:boolean}){
  const [zone,setZone]=useState<Zone>(initial??{id:crypto.randomUUID(),name:`Khu ${1+(layout.zones?.length??0)}`,x:drawn?.x??1,y:drawn?.y??1,width:drawn?.width??4,length:drawn?.length??3,rotation:0,color:'#60a5fa',functionId:layout.functions?.[0]?.id??'',slots:[]});
  return <form id={initial?undefined:'new-zone-form'} className="zone-property-form" onSubmit={e=>{e.preventDefault();onSave({...zone,name:zone.name.trim()});}}><h3>{initial?'Thuộc tính khu vực':'Khu vực mới'}</h3><fieldset disabled={readOnly}>
    <label>Tên khu vực<input required maxLength={120} value={zone.name} onChange={e=>setZone({...zone,name:e.target.value})}/></label>
    <label>Chức năng<select value={zone.functionId} onChange={e=>setZone({...zone,functionId:e.target.value})}><option value="">Chưa gán (bản nháp)</option>{layout.functions?.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
    <div className="warehouse3d-input-pair">{(['x','y','width','length','rotation'] as const).map(key=><label key={key}>{({x:'X (m)',y:'Y (m)',width:'Rộng khu (m)',length:'Dài khu (m)',rotation:'Góc xoay (độ)'})[key]}<input type="number" required min={key==='rotation'?-360:key==='width'||key==='length'?0.01:-1000} max={key==='rotation'?360:1000} step="any" value={zone[key]} onChange={e=>setZone({...zone,[key]:Number(e.target.value)})}/></label>)}</div>
    <label>Giới hạn riêng (m, để trống dùng giới hạn kho)<input type="number" min="0.01" max={layout.maxStackHeight??layout.height} step="any" value={zone.maxHeight??''} onChange={e=>setZone({...zone,maxHeight:e.target.value?Number(e.target.value):undefined})}/></label>
    <label>Màu khu vực<input type="color" value={zone.color} onChange={e=>setZone({...zone,color:e.target.value})}/></label>
    {!readOnly&&<div className="warehouse3d-actions"><Button htmlType="submit">{initial?'Cập nhật khu vực':'Thêm khu vực'}</Button><Button variant="outline" onClick={onCancel}>Đóng</Button></div>}
  </fieldset></form>;
}
function SlotsEditor({zone,editable,onSave,drawn,onDraw,onConsume}:{zone:Zone;editable:boolean;drawn:DrawnRect|null;onDraw:()=>void;onConsume:()=>void;onSave:(zone:Zone)=>boolean}){
  const [selected,setSelected]=useState('new');
  const initial=drawn?undefined:zone.slots.find(slot=>slot.id===selected);
  return <section><h3>Ô trong {zone.name}</h3>{editable&&<Button variant="outline" onClick={()=>{setSelected('new');onDraw();}}>Vẽ ô pallet trong khu vực</Button>}{drawn&&<p>Đã vẽ khung ô. Kiểm tra tên/kích thước rồi bấm Thêm ô để xác nhận.</p>}<label>Chọn ô<select value={drawn?'new':selected} onChange={e=>{onConsume();setSelected(e.target.value);}}><option value="new">Thêm ô mới</option>{zone.slots.map(slot=><option key={slot.id} value={slot.id}>{slot.name} · {slot.width} × {slot.length} m</option>)}</select></label>
    <SlotForm key={drawn?JSON.stringify(drawn):JSON.stringify(initial)??'new'} initial={initial} drawn={drawn} zone={zone} readOnly={!editable} onSave={slot=>{const slots=initial?zone.slots.map(s=>s.id===slot.id?slot:s):[...zone.slots,slot];if(onSave({...zone,slots})){onConsume();setSelected(slot.id);}}}/>
    {initial&&<PalletsEditor slot={initial} editable={editable} onSave={slot=>onSave({...zone,slots:zone.slots.map(s=>s.id===slot.id?slot:s)})}/>} 
    {editable&&initial&&<Button variant="danger-outline" onClick={()=>{if(onSave({...zone,slots:zone.slots.filter(s=>s.id!==initial.id)}))setSelected('new');}}>Xóa ô</Button>}
  </section>;
}
function PalletsEditor({slot,editable,onSave}:{slot:Slot;editable:boolean;onSave:(slot:Slot)=>void}){
  const [pallet,setPallet]=useState<Pallet>({id:crypto.randomUUID(),code:`P-${(slot.pallets?.length??0)+1}`,x:0,y:0,width:1,length:1.2,baseHeight:0.15,stackHeight:0.8,planned:true});
  const [selected,setSelected]=useState('new'); const current=slot.pallets?.find(item=>item.id===selected);
  const value=current??pallet;
  return <section className="pallet-editor"><h4>Pallet trong {slot.name}</h4><select value={selected} onChange={e=>setSelected(e.target.value)}><option value="new">Thêm pallet mới</option>{slot.pallets?.map(item=><option key={item.id} value={item.id}>{item.code}</option>)}</select>
    <div className="warehouse3d-input-pair"><label>Mã pallet<input disabled={!editable} value={value.code} onChange={e=>setPallet({...value,code:e.target.value})}/></label><label>Rộng (m)<input disabled={!editable} type="number" step="any" value={value.width} onChange={e=>setPallet({...value,width:Number(e.target.value)})}/></label><label>Dài (m)<input disabled={!editable} type="number" step="any" value={value.length} onChange={e=>setPallet({...value,length:Number(e.target.value)})}/></label><label>Cao đế (m)<input disabled={!editable} type="number" step="any" value={value.baseHeight} onChange={e=>setPallet({...value,baseHeight:Number(e.target.value)})}/></label><label>Cao hàng (m)<input disabled={!editable} type="number" step="any" value={value.stackHeight} onChange={e=>setPallet({...value,stackHeight:Number(e.target.value)})}/></label></div>
    <div className="warehouse3d-actions"><Button disabled={!editable} onClick={()=>{const items=current?(slot.pallets??[]).map(item=>item.id===current.id?value:item):[...(slot.pallets??[]),value];onSave({...slot,pallets:items});setSelected('new');}}>Lưu pallet</Button>{current&&<Button variant="danger-outline" disabled={!editable} onClick={()=>onSave({...slot,pallets:slot.pallets?.filter(item=>item.id!==current.id)})}>Xóa pallet</Button>}</div>
    {slot.pallets?.map(item=><p key={item.id} className={(item.actualHeight??item.baseHeight+item.stackHeight)>(slot.palletPlan?.palletLength??999)?'pallet-warning':''}>{item.code}: {(item.actualHeight??item.baseHeight+item.stackHeight).toFixed(2)} m</p>)}
  </section>;
}
function SlotForm({initial,zone,readOnly,onSave,drawn}:{initial?:Slot;zone:Zone;readOnly:boolean;drawn:DrawnRect|null;onSave:(slot:Slot)=>void}){
  const [slot,setSlot]=useState<Slot>(initial??{id:crypto.randomUUID(),name:`Ô ${zone.slots.length+1}`,x:drawn?.x??0,y:drawn?.y??0,width:drawn?.width??1.1,length:drawn?.length??1.3});
  const [plan,setPlan]=useState<PalletPlan>(initial?.palletPlan??{rows:1,columns:1,palletWidth:1,palletLength:1.2,gap:0.1,margin:0.05});
  return <form id={initial?undefined:'new-slot-form'} className="zone-property-form" onSubmit={e=>{e.preventDefault();onSave({...slot,name:slot.name.trim()});}}><fieldset disabled={readOnly}><label>Tên ô<input required maxLength={120} value={slot.name} onChange={e=>setSlot({...slot,name:e.target.value})}/></label>
    <div className="warehouse3d-input-pair">{(['x','y','width','length'] as const).map(key=><label key={key}>{({x:'X trong khu (m)',y:'Y trong khu (m)',width:'Rộng ô (m)',length:'Dài ô (m)'})[key]}<input type="number" required min={key==='x'||key==='y'?0:0.01} max="1000" step="any" value={slot[key]} onChange={e=>setSlot({...slot,[key]:Number(e.target.value)})}/></label>)}</div>
    <details><summary>Tính kích thước ô theo pallet</summary><div className="warehouse3d-input-pair">{(['rows','columns','palletWidth','palletLength','gap','margin'] as const).map(key=><label key={key}>{({rows:'Số hàng',columns:'Số cột',palletWidth:'Rộng pallet (m)',palletLength:'Dài pallet (m)',gap:'Hở giữa pallet (m)',margin:'Cách mép ô (m)'})[key]}<input type="number" min={key==='rows'||key==='columns'?1:0} max={key==='rows'||key==='columns'?100:1000} step={key==='rows'||key==='columns'?1:0.05} value={plan[key]} onChange={e=>setPlan({...plan,[key]:Number(e.target.value)})}/></label>)}</div><Button variant="outline" onClick={()=>{if(plan.rows>=1&&plan.columns>=1&&plan.palletWidth>0&&plan.palletLength>0&&plan.gap>=0&&plan.margin>=0)setSlot({...slot,...arrangementSize(plan),palletPlan:plan});}}>Tính kích thước ô</Button></details>
    <p>Tọa độ ô tính từ góc gốc của khu vực; ô di chuyển và xoay cùng khu vực.</p>
    {!readOnly&&<Button htmlType="submit">{initial?'Cập nhật ô':'Thêm ô'}</Button>}
  </fieldset></form>;
}
