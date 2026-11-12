import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Button } from '@shared/ui';
import { useHasPermission } from '@shared/hooks';
import { useWarehouseDetailQuery, type Warehouse } from '../warehouse-stock/api';
import { useSaveWarehouseLayoutMutation } from './api';
import { Scene } from './Scene';
import { PlanCanvas } from './PlanCanvas';
import { layoutProblem } from './validation';
import { ZonesPanel,type DrawnRect,type DrawnSlot } from './ZonesPanel';
import { containmentIssues,applicationIssues } from './layout-geometry';
import { area, type Layout } from './types';
import './warehouse3d.css';

function Editor({warehouse}:{warehouse:Warehouse & {layout3d?:Layout;layout3dApplied?:Layout;layout3dAppliedAt?:string}}) {
  const navigate=useNavigate();
  const editable=useHasPermission('warehouse_location:update');
  const [layout,setLayout]=useState<Layout>(warehouse.layout3d??{points:[],height:Number(warehouse.clearHeightMm)/1000||4,doors:[]});
  const [closed,setClosed]=useState(!!warehouse.layout3d);
  const [history,setHistory]=useState<{layout:Layout;closed:boolean}[]>([]);
  const [stamp,setStamp]=useState(warehouse.updatedAt);
  const [mode,setMode]=useState<'2d'|'3d'>('2d');
  const [length,setLength]=useState(5),[angle,setAngle]=useState(0),[edge,setEdge]=useState(-1);
  const [panel,setPanel]=useState<'floor'|'zones'>('floor');
  const [selectedZone,setSelectedZone]=useState('');
  const [drawingSlot,setDrawingSlot]=useState('');
  const [drawnSlot,setDrawnSlot]=useState<DrawnSlot|null>(null);
  const [drawingZone,setDrawingZone]=useState(false);
  const [drawn,setDrawn]=useState<DrawnRect|null>(null);
  const [applied,setApplied]=useState(warehouse.layout3dApplied?JSON.stringify(warehouse.layout3dApplied):'');
  const [placingDoor,setPlacingDoor]=useState(false);
  const [offset,setOffset]=useState(0),[width,setWidth]=useState(2),[doorHeight,setDoorHeight]=useState(3);
  const [error,setError]=useState(''),[message,setMessage]=useState(''),[dirty,setDirty]=useState(false);
  const [save,{isLoading}]=useSaveWarehouseLayoutMutation();
  const commit=(next:Layout,nextClosed=closed)=>{setHistory(old=>[...old.slice(-49),{layout,closed}]);setLayout(next);setClosed(nextClosed);if(!nextClosed){setEdge(-1);setPlacingDoor(false);setDrawingZone(false);setDrawingSlot('');setDrawnSlot(null);setDrawn(null);}setDirty(true);setMessage('');setError('');};
  const problem=closed?layoutProblem(layout):'Khép kín mặt bằng để tiếp tục.';
  const spatialIssues=closed?applicationIssues(layout):[];
  const canApply=editable&&closed&&!problem&&!spatialIssues.length&&!isLoading&&applied!==JSON.stringify(layout);
  const editZones=(next:Layout)=>{const issue=layoutProblem(next);if(issue){setError(issue);return false;}const outside=containmentIssues(next);if(outside.length){setError(outside.join(' '));return false;}commit(next);return true;};
  const canSave=editable&&closed&&dirty&&!problem&&!isLoading;
  const step=!closed?0:problem?1:mode==='3d'?3:panel==='zones'?2:1;
  const startZone=()=>{setPanel('zones');setMode('2d');setPlacingDoor(false);setSelectedZone('');setDrawingZone(true);setDrawingSlot('');setDrawn(null);setDrawnSlot(null);};
  const startSlot=(zoneId:string)=>{setPanel('zones');setMode('2d');setPlacingDoor(false);setDrawingZone(false);setDrawingSlot(zoneId);setSelectedZone(zoneId);setDrawn(null);setDrawnSlot(null);};
  const append=()=>{
    const previous=layout.points.at(-1)??{x:0,y:0};
    const next={x:Math.round((previous.x+length*Math.cos(angle*Math.PI/180))*1000)/1000,y:Math.round((previous.y+length*Math.sin(angle*Math.PI/180))*1000)/1000};
    if(length<=0||!Number.isFinite(length)||next.x<0||next.y<0||next.x>1000||next.y>1000){setError('Cạnh phải có chiều dài dương, tọa độ từ 0 đến 1000 m.');return;}
    commit({...layout,points:layout.points.length?[...layout.points,next]:[previous,next]},false);
  };
  const submit=async(apply=false)=>{if(apply?!canApply:!canSave)return;try{const result=await save({id:warehouse.id,layout,expectedUpdatedAt:stamp,...(apply&&{apply:true})}).unwrap();setStamp(result.data.updatedAt);setDirty(false);if(apply)setApplied(JSON.stringify(layout));setMessage(apply?'Đã áp dụng thiết kế kho.':'Đã lưu bản nháp thiết kế kho.');setError('');}catch(cause){setError((cause as {data?:{message?:string}})?.data?.message??'Không lưu được thiết kế. Dữ liệu đang vẽ vẫn được giữ lại.');}};
  return <main className="warehouse3d-page">
    <header className="warehouse3d-header"><div><span>THIẾT KẾ KHO</span><h1>{warehouse.name}</h1><p>Vẽ mặt bằng 2D và xem mô hình 3D. Kích thước tính bằng mét.</p></div><div className="warehouse3d-actions"><Button variant="outline" onClick={()=>{if(!dirty||window.confirm('Thiết kế có thay đổi chưa lưu. Bạn muốn rời trang?'))navigate('/warehouses/'+warehouse.id);}}>Về chi tiết kho</Button>{editable&&<Button className="warehouse3d-save" loading={isLoading} disabled={!canSave} onClick={()=>void submit()}>Lưu bản nháp</Button>}{editable&&<Button variant="outline" disabled={!canApply} onClick={()=>void submit(true)}>Áp dụng thiết kế</Button>}</div></header>
    <ol className="warehouse3d-steps" aria-label="Các bước thiết kế">{['Vẽ đường bao','Cửa và kích thước','Khu vực và ô pallet','Kiểm tra và áp dụng'].map((label,index)=><li key={label} aria-current={index===step?'step':undefined} className={index<step?'complete':''}><strong>{index+1}</strong><span>{label}</span></li>)}</ol>
    <div className="warehouse3d-guide" role="status">{!closed?'Bước 1: Bấm lần lượt quanh mép kho. Đặt ít nhất 3 đỉnh, rồi bấm điểm đầu hoặc Khép kín mặt bằng.':problem?problem:mode==='3d'?'Bước 4: Xoay kiểm tra mô hình, rồi bấm Lưu thiết kế.':panel==='zones'?'Bước 3: Chọn chức năng, vẽ khu vực và tạo các ô pallet. Các vùng không được chồng lấn.':'Bước 2: Kiểm tra kích thước và thêm cửa nếu cần, rồi chọn Khu vực & ô để bố trí.'}</div>
    {error&&<Alert type="error" message={error}/>}{message&&<Alert type="success" message={message}/>}
    {!!spatialIssues.length&&<Alert type="warning" message={'Lưu bản nháp được, chưa thể áp dụng: '+spatialIssues.join(' ')}/>}
    {!editable&&<Alert type="info" message="Bạn đang xem thiết kế. Cần quyền cập nhật kho để chỉnh sửa."/>}
    <div className="warehouse3d-layout"><aside className="warehouse3d-tools">
      <div className="warehouse3d-actions"><Button variant={panel==='floor'?'primary':'outline'} onClick={()=>setPanel('floor')}>Mặt bằng & cửa</Button><Button disabled={!closed} variant={panel==='zones'?'primary':'outline'} onClick={()=>{setPanel('zones');setPlacingDoor(false);}}>Khu vực & ô</Button></div>
      <h2>{panel==='floor'?'1. Vẽ mặt bằng':'Khu vực và ô đặt pallet'}</h2><p>{panel==='floor'?'Bấm trên lưới để đặt các đỉnh, hoặc nhập từng cạnh. Góc 0° hướng phải, 90° hướng lên.':'Chọn vùng trên bản vẽ để sửa hoặc tạo khu vực mới bên dưới.'}</p>
      <fieldset disabled={!editable||isLoading}><div className="zone-tools-grid" hidden={panel!=='floor'}>
        <div className="warehouse3d-actions"><Button variant="outline" onClick={()=>commit({...layout,points:[{x:0,y:0},{x:Number(warehouse.lengthMm)/1000||10,y:0},{x:Number(warehouse.lengthMm)/1000||10,y:Number(warehouse.widthMm)/1000||8},{x:0,y:Number(warehouse.widthMm)/1000||8}],doors:[]},true)}>Tạo hình chữ nhật theo kho</Button>
        <Button variant="outline" onClick={()=>{if(window.confirm('Xóa bản vẽ hiện tại để vẽ lại?'))commit({...layout,points:[],doors:[]},false);}}>Vẽ lại từ đầu</Button></div>
        <label>Chiều dài cạnh (m)<input type="number" min="0.01" step="any" value={length} onChange={e=>setLength(Number(e.target.value))}/></label>
        <label>Góc cạnh (độ)<input type="number" step="1" value={angle} onChange={e=>setAngle(Number(e.target.value))}/></label>
        <Button disabled={closed||layout.points.length>=100} variant="outline" onClick={append}>Thêm cạnh theo kích thước</Button>
        <div className="warehouse3d-actions"><Button variant="outline" disabled={layout.points.length<3||closed} onClick={()=>commit(layout,true)}>Khép kín mặt bằng</Button><Button variant="outline" disabled={!history.length} onClick={()=>{const previous=history.at(-1)!;setLayout(previous.layout);setClosed(previous.closed);setHistory(history.slice(0,-1));setDirty(true);}}>Hoàn tác</Button></div>
        <label>Chiều cao tường (m)<input type="number" min="0.1" max="100" step="any" value={layout.height} onChange={e=>{const height=Number(e.target.value);if(height>0)commit({...layout,height});}}/></label>
        <h2>2. Cửa nhập / xuất hàng</h2>
        <Button variant="outline" disabled={!closed||!!problem} onClick={()=>{setMode('2d');setPlacingDoor(true);setDrawingZone(false);setEdge(-1);}}>Chọn vị trí cửa trên bản vẽ</Button>
        <p>{edge<0?'Chưa chọn tường. Bấm nút trên, sau đó bấm vị trí trên một tường.':`Đang đặt cửa trên tường ${edge+1}. Nét đứt xanh là vị trí cửa dự kiến.`}</p>
        <label>Chọn cạnh tường<select value={edge} onChange={e=>{setEdge(Number(e.target.value));setOffset(0);setPlacingDoor(false);}}><option value={-1}>Chưa chọn tường</option>{layout.points.map((p,i)=>{const next=layout.points[(i+1)%layout.points.length];return <option key={i} value={i}>Tường {i+1} · {Math.hypot(p.x-next.x,p.y-next.y).toFixed(2)} m</option>;})}</select></label>
        <label>Cách đầu cạnh (m)<input type="number" min="0" step="any" value={offset} onChange={e=>setOffset(Number(e.target.value))}/></label>
        <div className="warehouse3d-input-pair"><label>Rộng cửa (m)<input type="number" min="0.1" step="any" value={width} onChange={e=>setWidth(Number(e.target.value))}/></label><label>Cao cửa (m)<input type="number" min="0.1" step="any" value={doorHeight} onChange={e=>setDoorHeight(Number(e.target.value))}/></label></div>
        <Button variant="outline" disabled={!closed||edge<0} onClick={()=>{
          const a=layout.points[edge],b=layout.points[(edge+1)%layout.points.length];
          if(!a||!b||offset<0||width<=0||doorHeight<=0||doorHeight>layout.height||offset+width>Math.hypot(b.x-a.x,b.y-a.y)||layout.doors.some(d=>d.edge===edge&&offset<d.offset+d.width&&d.offset<offset+width)){setError('Cửa phải nằm trong tường và không đè lên cửa đã có.');return;}
          commit({...layout,doors:[...layout.doors,{edge,offset,width,height:doorHeight}]});setEdge(-1);setPlacingDoor(false);
        }}>Thêm cửa</Button>
        {layout.doors.map((door,i)=><div className="warehouse3d-door" key={i}><span>Cửa {i+1} · Tường {door.edge+1} · {door.width} × {door.height} m</span><Button size="sm" variant="danger-outline" onClick={()=>commit({...layout,doors:layout.doors.filter((_,index)=>index!==i)})}>Xóa</Button></div>)}
        </div><div hidden={panel!=='zones'}>{closed&&<ZonesPanel layout={layout} editable={editable&&!isLoading} selected={selectedZone} onSelect={id=>{setSelectedZone(id);setDrawn(null);setDrawingZone(false);}} onChange={editZones} drawn={drawn} onConsumeDrawing={()=>{setDrawn(null);setDrawingZone(false);}} onDraw={startZone} onDrawSlot={startSlot} drawnSlot={drawnSlot} onConsumeSlot={()=>{setDrawnSlot(null);setDrawingSlot('');}}/>}
      </div></fieldset>
    </aside><section className="warehouse3d-workspace">
      <div className="warehouse3d-toolbar"><div className="warehouse3d-actions"><Button variant={mode==='2d'?'primary':'outline'} onClick={()=>setMode('2d')}>Mặt bằng 2D</Button><Button disabled={!closed||!!problem} variant={mode==='3d'?'primary':'outline'} onClick={()=>setMode('3d')}>Mô hình 3D</Button></div><span>{closed?`${area(layout.points).toFixed(2)} m²`:`${layout.points.length} đỉnh · Chưa khép kín`} · {dirty?'Chưa lưu':warehouse.layout3d||message?'Đã lưu':'Chưa có thiết kế'}</span></div>
      {mode==='3d'?<><Scene layout={layout}/><p className="warehouse3d-hint">Kéo chuột để xoay · Cuộn để phóng to/thu nhỏ · Chuột phải để di chuyển góc nhìn.</p></>:<PlanCanvas onCancelRectangle={()=>{setDrawn(null);setDrawnSlot(null);setDrawingZone(false);setDrawingSlot('');}} onStartZone={startZone} onStartSlot={()=>startSlot(selectedZone)} drawingSlot={drawingSlot} pendingZone={drawn} pendingSlot={drawnSlot} onSlotRectangle={(zoneId,rect)=>{setDrawnSlot({zoneId,rect});setDrawingSlot('');}} onSlotMove={(zoneId,slotId,x,y)=>editZones({...layout,zones:layout.zones?.map(zone=>zone.id===zoneId?{...zone,slots:zone.slots.map(slot=>slot.id===slotId?{...slot,x,y}:slot)}:zone)})} drawingZone={drawingZone} selectedZone={selectedZone} onRectangle={rect=>{setDrawn(rect);setDrawingZone(false);}} onZoneSelect={id=>{setSelectedZone(id);setDrawn(null);}} onZoneMove={(id,x,y)=>editZones({...layout,zones:layout.zones?.map(zone=>zone.id===id?{...zone,x,y}:zone)})} layout={layout} closed={closed} placingDoor={placingDoor} selectedEdge={edge} doorOffset={offset} doorWidth={width} onDoorPosition={(wall,position)=>{setEdge(wall);setOffset(Math.round(position*1000)/1000);setPlacingDoor(false);}} editable={editable&&!isLoading} onPoint={point=>commit({...layout,points:[...layout.points,point]},false)} onMove={(index,point)=>commit({...layout,points:layout.points.map((p,i)=>i===index?point:p)})} onClose={()=>commit(layout,true)}/>}
      {editable&&<p className="warehouse3d-save-status">{!dirty?(warehouse.layout3d||message?'Thiết kế đã được lưu.':'Chưa có thiết kế để lưu.'):problem||'Thiết kế hợp lệ. Bạn có thể lưu.'}</p>}
    </section></div>
  </main>;
}
export default function Warehouse3DPage() {
  const {id=''}=useParams();const query=useWarehouseDetailQuery(id);
  if(query.error)return <Alert type="error" message="Không tải được kho hoặc bạn không có quyền xem kho này."/>;
  if(!query.data)return <p role="status">Đang tải thiết kế kho…</p>;
  return <Editor key={id} warehouse={query.data}/>;
}
