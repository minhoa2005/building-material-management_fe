import { Link } from 'react-router-dom';
import { useId, useState } from 'react';
import { CopyOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { Alert,Button,Select } from '@shared/ui';
import { useCurrentRole, useHasPermission } from '@shared/hooks';
import { arrangementSize } from './layout-geometry';
import { PalletsEditor } from './PalletsEditor';
import { freeSpotForCopy } from './slot-resize';
import { nextSlotName, takenSlotNames } from './drawing-slots';
import type { Layout,Zone,Slot,PalletPlan } from './types';
import type { Location } from '../warehouse-stock/api';
export type DrawnRect={x:number;y:number;width:number;length:number};
export type DrawnSlot={zoneId:string;rect:DrawnRect};
type LocationChoice=Pick<Location,'id'|'code'|'name'|'isActive'>;

/** Catalogue of zone functions for this warehouse; only Owner or the function permission may change it. */
export function FunctionsEditor({layout,editable,onChange}:{layout:Layout;editable:boolean;onChange:(layout:Layout)=>boolean}){
  const role=useCurrentRole();
  const hasFunctionPermission=useHasPermission('warehouse_layout_function:update');
  const canManage=role==='owner'||hasFunctionPermission;
  const [functionName,setFunctionName]=useState(''),[error,setError]=useState('');
  return <details className="design-disclosure">
    <summary>Chức năng khu vực ({layout.functions?.length??0})</summary>
    <ul className="design-rows">{layout.functions?.map(f=><li key={f.id}><span>{f.name}</span>{canManage&&editable&&<Button size="sm" variant="ghost" aria-label={'Xóa chức năng '+f.name} leftIcon={<DeleteOutlined aria-hidden/>} disabled={layout.zones?.some(z=>z.functionId===f.id)} onClick={()=>onChange({...layout,functions:layout.functions?.filter(item=>item.id!==f.id)})}>Xóa</Button>}</li>)}</ul>
    {!layout.functions?.length&&<p className="design-note">Chưa có chức năng. Vẫn lưu bản nháp được; cần gán chức năng cho mọi khu vực trước khi áp dụng.</p>}
    {canManage&&editable?<div className="design-field-row"><label>Tên chức năng mới<input value={functionName} maxLength={120} onChange={e=>setFunctionName(e.target.value)} placeholder="Ví dụ: lưu trữ, nhận hàng"/></label><Button variant="outline" disabled={!functionName.trim()} onClick={()=>{if(layout.functions?.some(f=>f.name.toLocaleLowerCase('vi')===functionName.trim().toLocaleLowerCase('vi'))){setError('Tên chức năng đã tồn tại.');return;}if(onChange({...layout,functions:[...(layout.functions??[]),{id:crypto.randomUUID(),name:functionName.trim()}]})){setFunctionName('');setError('');}}}>Thêm chức năng</Button></div>:<p className="design-note">Bạn chỉ có thể xem danh mục chức năng của kho này.</p>}
    {error&&<Alert type="error" message={error}/>}
  </details>;
}

/** New-zone form, shown while a drawn rectangle or a typed zone is waiting for confirmation. */
export function NewZoneForm({layout,drawn,onSave,onCancel,onChange}:{layout:Layout;drawn:DrawnRect|null;onSave:(zone:Zone)=>void;onCancel:()=>void;onChange:(layout:Layout)=>boolean}){
  return <ZoneForm key={JSON.stringify(drawn)} layout={layout} initial={undefined} drawn={drawn} onSave={onSave} onCancel={onCancel}
    onAddFunction={fn=>onChange({...layout,functions:[...(layout.functions??[]),fn]})}/>;
}

type ZoneDetailsProps={layout:Layout;zone:Zone;locations:LocationChoice[];editable:boolean;selectedSlot:string;onSelectSlot:(id:string)=>void;onChange:(layout:Layout)=>boolean;onClose:()=>void;onDeleted:()=>void;onCreateLocation?:(layout:Layout,slotId:string)=>void;drawnSlot:DrawnSlot|null;onConsumeSlot:()=>void;presetLocationId?:string};
/** Inspector body for one zone: its properties, its slots and the selected slot's pallets. */
export function ZoneDetails({layout,zone,locations,editable,selectedSlot,onSelectSlot,onChange,onClose,onDeleted,onCreateLocation,drawnSlot,onConsumeSlot,presetLocationId}:ZoneDetailsProps){
  const withZone=(next:Zone)=>({...layout,zones:layout.zones?.map(item=>item.id===next.id?next:item)});
  const slotView=!!drawnSlot&&drawnSlot.zoneId===zone.id||zone.slots.some(slot=>slot.id===selectedSlot);
  return <>
    <details className="design-disclosure" open={!slotView||undefined}>
      <summary>Thuộc tính khu vực · {zone.width} × {zone.length} m</summary>
      <ZoneForm key={JSON.stringify(zone)} layout={layout} initial={zone} drawn={null} readOnly={!editable} onSave={value=>onChange(withZone(value))} onCancel={onClose}
        onFunction={functionId=>onChange(withZone({...zone,functionId}))}
        onAddFunction={fn=>onChange({...withZone({...zone,functionId:fn.id}),functions:[...(layout.functions??[]),fn]})}/>
      <p className="design-note">Giới hạn chiều cao hiệu lực: <strong>{zone.maxHeight??layout.maxStackHeight??layout.height} m</strong></p>
      {editable&&<Button variant="danger-outline" leftIcon={<DeleteOutlined aria-hidden/>} onClick={()=>{if(window.confirm(`Xóa khu vực ${zone.name} và ${zone.slots.length} ô trong bản thiết kế?`)){if(onChange({...layout,zones:layout.zones?.filter(z=>z.id!==zone.id)}))onDeleted();}}}>Xóa khu vực</Button>}
    </details>
    <SlotsEditor taken={takenSlotNames(layout,locations.map(location=>location.code))} presetLocationId={presetLocationId} selected={selectedSlot} setSelected={onSelectSlot} warehouseLimit={layout.maxStackHeight??layout.height} key={zone.id} zone={zone} locations={locations} editable={editable} drawn={drawnSlot?.zoneId===zone.id?drawnSlot.rect:null} onConsume={onConsumeSlot} onSave={value=>onChange(withZone(value))}
      onCreateLocation={onCreateLocation&&((value,slotId)=>onCreateLocation(withZone(value),slotId))}/>
  </>;
}
const ZONE_FIELDS={x:'X (m)',y:'Y (m)',width:'Rộng khu (m)',length:'Dài khu (m)',rotation:'Góc xoay (độ)'} as const;
type ZoneFunction=NonNullable<Layout['functions']>[number];
function ZoneForm({layout,initial,drawn,onSave,onCancel,onFunction,onAddFunction,readOnly=false}:{layout:Layout;initial?:Zone;drawn:DrawnRect|null;onSave:(zone:Zone)=>void;onCancel:()=>void;onFunction?:(functionId:string)=>boolean;onAddFunction:(fn:ZoneFunction)=>boolean;readOnly?:boolean}){
  const role=useCurrentRole();
  const canManage=useHasPermission('warehouse_layout_function:update')||role==='owner';
  const [newFunction,setNewFunction]=useState<string|null>(null),[functionError,setFunctionError]=useState('');
  const [zone,setZone]=useState<Zone>(initial??{id:crypto.randomUUID(),name:`Khu ${1+(layout.zones?.length??0)}`,x:drawn?.x??1,y:drawn?.y??1,width:drawn?.width??4,length:drawn?.length??3,rotation:0,color:'#60a5fa',functionId:layout.functions?.[0]?.id??'',slots:[]});
  return <form id={initial?undefined:'new-zone-form'} className="design-form" onSubmit={e=>{e.preventDefault();onSave({...zone,name:zone.name.trim()});}}>
    {!initial&&<h3>Khu vực mới</h3>}
    <fieldset disabled={readOnly}>
      <label>Tên khu vực<input required maxLength={120} value={zone.name} onChange={e=>setZone({...zone,name:e.target.value})}/></label>
      <label>Chức năng<select value={zone.functionId} onChange={e=>{const functionId=e.target.value;
          // An existing zone takes the new function at once; a new zone keeps it until "Thêm khu vực".
          if(!onFunction||onFunction(functionId))setZone({...zone,functionId});}}>
          <option value="">Chưa gán (bản nháp)</option>{layout.functions?.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select>
        <span className="design-note">{layout.functions?.length?'Chọn Khu tập kết nếu khu vực nằm ngoài tường kho.':canManage?'Kho này chưa có chức năng nào, thêm chức năng ngay bên dưới.':'Kho này chưa có chức năng nào. Owner hoặc người có quyền quản lý chức năng khu vực cần tạo trước.'}</span></label>
      {canManage&&!readOnly&&(newFunction===null
        ?<Button size="sm" variant="link" className="design-inline-link" onClick={()=>{setNewFunction('');setFunctionError('');}}>+ Thêm chức năng mới</Button>
        :<div className="design-field-row"><label>Tên chức năng mới<input autoFocus value={newFunction} maxLength={120} placeholder="Ví dụ: lưu trữ, tập kết" onChange={e=>setNewFunction(e.target.value)}
            onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.closest('.design-field-row')?.querySelector<HTMLButtonElement>('button')?.click();}}}/></label>
          <Button variant="outline" disabled={!newFunction.trim()} onClick={()=>{const name=newFunction.trim();
            if(layout.functions?.some(f=>f.name.toLocaleLowerCase('vi')===name.toLocaleLowerCase('vi'))){setFunctionError('Tên chức năng đã tồn tại.');return;}
            const fn={id:crypto.randomUUID(),name};
            if(onAddFunction(fn)){setZone({...zone,functionId:fn.id});setNewFunction(null);setFunctionError('');}}}>Thêm và chọn</Button>
          <Button variant="ghost" onClick={()=>{setNewFunction(null);setFunctionError('');}}>Hủy</Button></div>)}
      {functionError&&<Alert type="error" message={functionError}/>}
      <div className="design-grid-2">{(['width','length','x','y','rotation'] as const).map(key=><label key={key}>{ZONE_FIELDS[key]}<input type="number" required min={key==='rotation'?-360:key==='width'||key==='length'?0.01:-1000} max={key==='rotation'?360:1000} step="any" value={zone[key]} onChange={e=>setZone({...zone,[key]:Number(e.target.value)})}/></label>)}
        <label>Màu<input type="color" value={zone.color} onChange={e=>setZone({...zone,color:e.target.value})}/></label></div>
      <label>Giới hạn chiều cao riêng (m)<input type="number" min="0.01" max={layout.maxStackHeight??layout.height} step="any" placeholder="Trống: theo giới hạn kho" value={zone.maxHeight??''} onChange={e=>setZone({...zone,maxHeight:e.target.value?Number(e.target.value):undefined})}/></label>
      {!readOnly&&<div className="warehouse3d-actions"><Button htmlType="submit">{initial?'Cập nhật khu vực':'Thêm khu vực'}</Button>{!initial&&<Button variant="outline" onClick={onCancel}>Hủy</Button>}</div>}
    </fieldset>
  </form>;
}
function SlotsEditor({selected,setSelected,zone,locations,editable,onSave,onCreateLocation,drawn,onConsume,warehouseLimit,presetLocationId,taken}:{taken:ReadonlySet<string>;selected:string;setSelected:(id:string)=>void;warehouseLimit:number;zone:Zone;locations:LocationChoice[];editable:boolean;drawn:DrawnRect|null;onConsume:()=>void;onSave:(zone:Zone)=>boolean;onCreateLocation?:(zone:Zone,slotId:string)=>void;presetLocationId?:string}){
  // A copy of the selected slot's size, waiting in the new-slot form for its own name.
  const [copy,setCopy]=useState<{from:Slot;rect:DrawnRect;fits:boolean}|null>(null);
  const initial=drawn||copy?undefined:zone.slots.find(slot=>slot.id===selected);
  const pick=(id:string)=>{setCopy(null);onConsume();setSelected(id);};
  const duplicate=(from:Slot)=>{onConsume();const spot=freeSpotForCopy(zone,from);setCopy({from,rect:spot??{x:from.x,y:from.y,width:from.width,length:from.length},fits:!!spot});};
  const withSlot=(slot:Slot)=>({...zone,slots:initial?zone.slots.map(item=>item.id===slot.id?slot:item):[...zone.slots,slot]});
  const code=(slot:Slot)=>slot.locationId?locations.find(location=>location.id===slot.locationId)?.code??'Vị trí không còn':'Chưa gán vị trí';
  const fillZone=()=>{
    const slot:Slot={id:crypto.randomUUID(),name:nextSlotName(zone,taken),x:0,y:0,width:zone.width,length:zone.length,...(presetLocationId&&{locationId:presetLocationId})};
    if(onSave({...zone,slots:[...zone.slots,slot]})){onConsume();setSelected(slot.id);}
  };
  return <section className="design-section" aria-label={'Ô trong '+zone.name}>
    <div className="design-section-head"><h3>Ô trong khu ({zone.slots.length})</h3>
      {editable&&(initial||drawn||copy)&&<Button size="sm" variant="ghost" leftIcon={<PlusOutlined aria-hidden/>} onClick={()=>pick('new')}>Nhập ô mới</Button>}</div>
    {zone.slots.length?<ul className="design-rows">{zone.slots.map(slot=><li key={slot.id}>
      <Button variant="ghost" className="design-row" aria-pressed={slot.id===initial?.id} aria-label={`${slot.name}, ${slot.width} × ${slot.length} m, ${code(slot)}`} onClick={()=>pick(slot.id)}>
        <span className="design-row-main">{slot.name}</span><span className="tabular-nums">{slot.width} × {slot.length} m</span><span className={slot.locationId?'design-row-tag':'design-row-muted'}>{code(slot)}</span>
      </Button></li>)}</ul>
      :<div className="design-empty"><p>Khu vực chưa có ô. Dùng <strong>Vẽ ô</strong> ở cột công cụ, nhập kích thước bên dưới, hoặc tạo một ô phủ cả khu vực (hợp với khu tập kết, khu nhận hàng).</p>
        {editable&&<Button variant="outline" onClick={fillZone}>Tạo một ô phủ cả khu vực</Button>}</div>}
    <div className="design-section-head"><h3 className="design-subtitle">{initial?'Ô '+initial.name:drawn?'Ô vừa vẽ':copy?'Ô mới cùng kích thước '+copy.from.name:'Nhập ô mới'}</h3>
      {editable&&initial&&<Button size="sm" variant="outline" leftIcon={<CopyOutlined aria-hidden/>} title="Tạo ô mới cùng rộng × dài, đặt cạnh ô này" onClick={()=>duplicate(initial)}>Nhân bản kích thước</Button>}</div>
    {drawn&&<p className="design-note">Chọn vị trí trong kho rồi bấm Thêm ô.</p>}
    {copy&&<p className="design-note" role="status">{copy.fits?`Đã đặt ô mới ${copy.rect.width} × ${copy.rect.length} m vào chỗ trống gần ${copy.from.name}. Đổi tên (và vị trí nếu cần) rồi bấm Thêm ô.`:`Khu vực không còn chỗ trống đủ ${copy.rect.width} × ${copy.rect.length} m. Hãy sửa X, Y hoặc thu nhỏ ô khác trước khi thêm.`}</p>}
    <SlotForm key={drawn?JSON.stringify(drawn):copy?'copy:'+JSON.stringify(copy):JSON.stringify(initial)??'new'} defaultName={nextSlotName(zone,taken)} presetLocationId={presetLocationId} initial={initial} drawn={drawn??copy?.rect??null} plan={copy?.from.palletPlan} zone={zone} locations={locations} readOnly={!editable}
      onSave={slot=>{if(onSave(withSlot(slot)))pick(slot.id);}}
      onCreateLocation={onCreateLocation&&(slot=>onCreateLocation(withSlot(slot),slot.id))}/>
    {initial&&<details className="design-disclosure"><summary>Pallet trong ô ({initial.pallets?.length??0})</summary>
      <PalletsEditor key={initial.id} limit={zone.maxHeight??warehouseLimit} slot={initial} editable={editable} onSave={slot=>onSave({...zone,slots:zone.slots.map(s=>s.id===slot.id?slot:s)})}/></details>}
    {editable&&initial&&<Button variant="danger-outline" leftIcon={<DeleteOutlined aria-hidden/>} onClick={()=>{if(window.confirm(`Xóa ô ${initial.name} khỏi bản thiết kế?`)&&onSave({...zone,slots:zone.slots.filter(s=>s.id!==initial.id)}))setSelected('new');}}>Xóa ô</Button>}
  </section>;
}
const SLOT_FIELDS={x:'X trong khu (m)',y:'Y trong khu (m)',width:'Rộng ô (m)',length:'Dài ô (m)'} as const;
const PLAN_FIELDS={rows:'Số hàng',columns:'Số cột',palletWidth:'Rộng pallet (m)',palletLength:'Dài pallet (m)',gap:'Hở giữa pallet (m)',margin:'Cách mép ô (m)'} as const;
function SlotForm({initial,locations,readOnly,onSave,onCreateLocation,drawn,presetLocationId,defaultName,plan:copiedPlan}:{plan?:PalletPlan;defaultName:string;initial?:Slot;zone:Zone;locations:LocationChoice[];readOnly:boolean;drawn:DrawnRect|null;onSave:(slot:Slot)=>void;onCreateLocation?:(slot:Slot)=>void;presetLocationId?:string}){
  const [slot,setSlot]=useState<Slot>(initial??{id:crypto.randomUUID(),name:defaultName,x:drawn?.x??0,y:drawn?.y??0,width:drawn?.width??1.1,length:drawn?.length??1.3,...(copiedPlan&&{palletPlan:copiedPlan}),...(presetLocationId&&{locationId:presetLocationId})});
  const [plan,setPlan]=useState<PalletPlan>(initial?.palletPlan??copiedPlan??{rows:1,columns:1,palletWidth:1,palletLength:1.2,gap:0.1,margin:0.05});
  const locationFieldId=useId();
  const hasActiveLocations=locations.some(location=>location.isActive);
  const locationOptions=locations.filter(location=>location.isActive||location.id===initial?.locationId).map(location=>({
    value:location.id,
    label:[location.code,location.name,!location.isActive&&'Ngừng hoạt động'].filter(Boolean).join(', '),
  }));
  if(slot.locationId&&!locationOptions.some(option=>option.value===slot.locationId)){
    locationOptions.push({value:slot.locationId,label:'Vị trí đã gán không còn trong danh mục'});
  }
  return <form id={initial?undefined:'new-slot-form'} className="design-form" onSubmit={e=>{e.preventDefault();onSave({...slot,name:slot.name.trim()});}}><fieldset disabled={readOnly}>
    <label>Tên ô<input required maxLength={120} value={slot.name} onChange={e=>setSlot({...slot,name:e.target.value})}/></label>
    <div className="design-field">
      <label htmlFor={locationFieldId}>Vị trí trong kho</label>
      <Select<string> id={locationFieldId} className="w-full" showSearch={{optionFilterProp:'label'}} allowClear
        disabled={readOnly||(!locationOptions.length&&!slot.locationId)} value={slot.locationId} options={locationOptions}
        placeholder={hasActiveLocations?'Chọn theo mã hoặc tên':'Chưa có vị trí đang hoạt động'}
        onChange={locationId=>setSlot(current=>({...current,locationId}))}/>
      {slot.locationId&&locations.some(location=>location.id===slot.locationId)&&<Link className="design-link" to={'/warehouses/locations/'+slot.locationId} target="_blank" rel="noreferrer">Xem vị trí lưu trữ</Link>}
    </div>
    <div className="design-grid-2">{(['width','length','x','y'] as const).map(key=><label key={key}>{SLOT_FIELDS[key]}<input type="number" required min={key==='x'||key==='y'?0:0.01} max="1000" step="any" value={slot[key]} onChange={e=>setSlot({...slot,[key]:Number(e.target.value)})}/></label>)}</div>
    {!slot.locationId&&<p className="design-note">Ô mới chưa gán sẽ tự thành vị trí mã <strong>{slot.name.trim()||'(tên ô)'}</strong> khi lưu bản nháp; loại vị trí theo chức năng khu vực.</p>}
    <p className="design-note">Tọa độ tính từ góc gốc của khu vực. Khi lưu, rộng và dài được đồng bộ sang kích thước sử dụng của vị trí.</p>
    <details className="design-disclosure"><summary>Tính kích thước theo pallet</summary><div className="design-grid-2">{(['rows','columns','palletWidth','palletLength','gap','margin'] as const).map(key=><label key={key}>{PLAN_FIELDS[key]}<input type="number" min={key==='rows'||key==='columns'?1:0} max={key==='rows'||key==='columns'?100:1000} step={key==='rows'||key==='columns'?1:0.05} value={plan[key]} onChange={e=>setPlan({...plan,[key]:Number(e.target.value)})}/></label>)}</div><Button variant="outline" onClick={()=>{if(plan.rows>=1&&plan.columns>=1&&plan.palletWidth>0&&plan.palletLength>0&&plan.gap>=0&&plan.margin>=0)setSlot({...slot,...arrangementSize(plan),palletPlan:plan});}}>Tính kích thước ô</Button></details>
    {!readOnly&&<div className="warehouse3d-actions">
      <Button htmlType="submit">{initial?'Cập nhật ô':'Thêm ô'}</Button>
      {onCreateLocation&&!slot.locationId&&<Button variant="outline" title="Lưu bản nháp, tạo vị trí mã theo tên ô và gán ngay" onClick={event=>{
        if(event.currentTarget.closest('form')?.reportValidity())onCreateLocation({...slot,name:slot.name.trim()});
      }}>Tạo vị trí mới và gán</Button>}
    </div>}
  </fieldset></form>;
}
