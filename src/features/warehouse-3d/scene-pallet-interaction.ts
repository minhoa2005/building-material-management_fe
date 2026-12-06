import * as THREE from 'three';
import { palletDragPosition, type PalletSelection } from './pallet-placement';
import type { Point } from './types';

export type ScenePallet = { mesh:THREE.Mesh; outline:THREE.LineSegments; selection:PalletSelection; origin:Point; rotation:number };
export type SceneSlot = { mesh:THREE.Mesh; zoneId:string; slotId:string; locationId?:string; instances?:SceneSlot[] };
export type PalletInteraction = { editable?:boolean; onSelect?:(selection:PalletSelection)=>void;
  onMove?:(selection:PalletSelection,position:Point)=>boolean; onSelectSlot?:(zoneId:string,slotId:string,locationId?:string)=>void };

export function bindPalletInteraction(canvas:HTMLCanvasElement,camera:THREE.Camera,controls:{enabled:boolean},
  targets:ScenePallet[],getOptions:()=>PalletInteraction,slots:SceneSlot[] = [], onHover?:(slot?:SceneSlot)=>void) {
  const raycaster=new THREE.Raycaster(),cursor=new THREE.Vector2();
  let floorPress:{pointerId:number;screen:Point}|undefined;
  let drag:{target:ScenePallet;pointerId:number;plane:THREE.Plane;start:THREE.Vector3;original:THREE.Vector3;
    screen:Point;position:Point;wasEnabled:boolean}|undefined;
  function ray(event:PointerEvent) {
    const rect=canvas.getBoundingClientRect();
    if(!rect.width||!rect.height)return false;
    cursor.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);
    camera.updateMatrixWorld();raycaster.setFromCamera(cursor,camera);return true;
  }
  function stop() {
    if(!drag)return;
    const previous=drag;drag=undefined;
    previous.target.mesh.position.copy(previous.original);
    controls.enabled=previous.wasEnabled;
    if(canvas.hasPointerCapture(previous.pointerId))canvas.releasePointerCapture(previous.pointerId);
    return previous;
  }
  function update(event:PointerEvent) {
    if(!drag||!ray(event))return;
    const point=raycaster.ray.intersectPlane(drag.plane,new THREE.Vector3());if(!point)return;
    drag.position=palletDragPosition(drag.target.origin,drag.target.rotation,{x:point.x-drag.start.x,y:point.y-drag.start.y});
    const dx=drag.position.x-drag.target.origin.x,dy=drag.position.y-drag.target.origin.y,r=drag.target.rotation*Math.PI/180;
    drag.target.mesh.position.set(drag.original.x+dx*Math.cos(r)-dy*Math.sin(r),drag.original.y+dx*Math.sin(r)+dy*Math.cos(r),drag.original.z);
  }
  const slotByMesh = new Map(slots.map(slot => [slot.mesh, slot]));
  const slotMeshes = [...slotByMesh.keys()];
  function hitSlot() {
    const hit = raycaster.intersectObjects(slotMeshes, false)[0];
    if (!hit) return;
    const target = slotByMesh.get(hit.object as THREE.Mesh);
    return hit.instanceId != null ? target?.instances?.[hit.instanceId] : target;
  }
  function leave() { onHover?.(); }
  function down(event:PointerEvent) {
    leave();
    if(drag||event.button!==0||event.ctrlKey||!ray(event))return;
    floorPress=undefined;
    for(const target of targets)target.mesh.updateMatrixWorld();
    const hit=raycaster.intersectObjects(targets.map(target=>target.mesh),false)[0];
    if(!hit){
      floorPress={pointerId:event.pointerId,screen:{x:event.clientX,y:event.clientY}};
      return;
    }
    const target=targets.find(item=>item.mesh===hit.object)!;
    if(!getOptions().editable){getOptions().onSelect?.(target.selection);return;}
    event.stopImmediatePropagation();event.preventDefault();canvas.focus();
    drag={target,pointerId:event.pointerId,plane:new THREE.Plane(new THREE.Vector3(0,0,1),-hit.point.z),start:hit.point,
      original:target.mesh.position.clone(),screen:{x:event.clientX,y:event.clientY},position:target.origin,wasEnabled:controls.enabled};
    controls.enabled=false;canvas.setPointerCapture(event.pointerId);
  }
  function move(event:PointerEvent) {
    if (onHover && !event.buttons && event.pointerType !== 'touch' && ray(event)) onHover(hitSlot());
    if(drag?.pointerId!==event.pointerId)return;
    event.stopImmediatePropagation();update(event);
  }
  function up(event:PointerEvent) {
    if(floorPress&&floorPress.pointerId===event.pointerId){
      const {screen}=floorPress;
      floorPress=undefined;
      if(Math.hypot(event.clientX-screen.x,event.clientY-screen.y)<=4&&ray(event)){
        const slot=hitSlot();
        if(slot?.locationId)getOptions().onSelectSlot?.(slot.zoneId,slot.slotId,slot.locationId);
        else if(slot)getOptions().onSelectSlot?.(slot.zoneId,slot.slotId);
      }
    }
    if(drag?.pointerId!==event.pointerId)return;
    event.stopImmediatePropagation();update(event);
    const previous=stop();if(!previous)return;
    getOptions().onSelect?.(previous.target.selection);
    if(Math.hypot(event.clientX-previous.screen.x,event.clientY-previous.screen.y)>4&&getOptions().editable)
      getOptions().onMove?.(previous.target.selection,previous.position);
  }
  function cancel(event:PointerEvent) {
    if(floorPress&&floorPress.pointerId===event.pointerId)floorPress=undefined;
    if(drag?.pointerId===event.pointerId)stop();
  }
  function key(event:KeyboardEvent) {if(event.key==='Escape'&&drag){event.preventDefault();stop();}}
  canvas.addEventListener('pointerleave',leave);
  canvas.addEventListener('pointerdown',down,true);canvas.addEventListener('pointermove',move,true);
  canvas.addEventListener('pointerup',up,true);canvas.addEventListener('pointercancel',cancel,true);
  canvas.addEventListener('lostpointercapture',cancel,true);canvas.addEventListener('keydown',key);
  return ()=>{
    canvas.removeEventListener('pointerleave',leave);
    stop();canvas.removeEventListener('pointerdown',down,true);canvas.removeEventListener('pointermove',move,true);
    canvas.removeEventListener('pointerup',up,true);canvas.removeEventListener('pointercancel',cancel,true);
    canvas.removeEventListener('lostpointercapture',cancel,true);canvas.removeEventListener('keydown',key);
  };
}
