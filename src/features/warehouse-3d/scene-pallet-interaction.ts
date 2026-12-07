import * as THREE from 'three';
import { palletDragPosition, type PalletSelection } from './pallet-placement';
import type { Point } from './types';

export type ScenePallet = { mesh:THREE.Mesh; outline:THREE.LineSegments; selection:PalletSelection; origin:Point; rotation:number };
export type SceneSlot = { mesh:THREE.Mesh; zoneId:string; slotId:string; locationId?:string; instances?:SceneSlot[] };
export type PalletInteraction = { editable?:boolean; onSelect?:(selection:PalletSelection)=>void;
  onMove?:(selection:PalletSelection,position:Point)=>boolean; /** additive: Ctrl, Shift or Cmd was held, so the cell joins the selection instead of replacing it. */
  onSelectSlot?:(zoneId:string,slotId:string,locationId?:string,additive?:boolean)=>void };

/** 07/12/2026: dragging a selected cell moves every selected cell; `preview` shows the move, `drop` commits it (plan metres). */
export type SlotGroupDrag = { ids:()=>ReadonlySet<string>; enabled:()=>boolean; preview:(delta?:Point)=>void; drop:(delta:Point)=>void };

export function bindPalletInteraction(canvas:HTMLCanvasElement,camera:THREE.Camera,controls:{enabled:boolean},
  targets:ScenePallet[],getOptions:()=>PalletInteraction,slots:SceneSlot[] = [], onHover?:(slot?:SceneSlot)=>void, group?:SlotGroupDrag) {
  const raycaster=new THREE.Raycaster(),cursor=new THREE.Vector2();
  let floorPress:{pointerId:number;screen:Point;additive:boolean}|undefined;
  let groupDrag:{pointerId:number;plane:THREE.Plane;start:THREE.Vector3;screen:Point;delta:Point;slot:SceneSlot;wasEnabled:boolean}|undefined;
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
  function hitSlotAt() {
    const hit = raycaster.intersectObjects(slotMeshes, false)[0];
    if (!hit) return;
    const target = slotByMesh.get(hit.object as THREE.Mesh);
    const slot = hit.instanceId != null ? target?.instances?.[hit.instanceId] : target;
    return slot && { slot, point:hit.point };
  }
  function hitSlot() { return hitSlotAt()?.slot; }
  function endGroup() {
    if(!groupDrag)return;
    const previous=groupDrag;groupDrag=undefined;
    group?.preview();
    controls.enabled=previous.wasEnabled;
    if(canvas.hasPointerCapture(previous.pointerId))canvas.releasePointerCapture(previous.pointerId);
    return previous;
  }
  function leave() { onHover?.(); }
  function down(event:PointerEvent) {
    leave();
    if(drag||event.button!==0||!ray(event))return;
    floorPress=undefined;
    const additive=event.ctrlKey||event.shiftKey||event.metaKey;
    // A modified click only selects; it never starts a pallet drag.
    if(event.ctrlKey||event.metaKey){floorPress={pointerId:event.pointerId,screen:{x:event.clientX,y:event.clientY},additive};return;}
    for(const target of targets)target.mesh.updateMatrixWorld();
    const hit=raycaster.intersectObjects(targets.map(target=>target.mesh),false)[0];
    if(!hit){
      // A press on a selected cell starts moving the whole selection instead of turning the camera.
      const grab=group?.enabled()&&!additive&&event.pointerType!=='touch'?hitSlotAt():undefined;
      if(grab&&group!.ids().has(grab.slot.slotId)){
        event.stopImmediatePropagation();event.preventDefault();canvas.focus();
        groupDrag={pointerId:event.pointerId,plane:new THREE.Plane(new THREE.Vector3(0,0,1),-grab.point.z),start:grab.point.clone(),
          screen:{x:event.clientX,y:event.clientY},delta:{x:0,y:0},slot:grab.slot,wasEnabled:controls.enabled};
        controls.enabled=false;canvas.setPointerCapture(event.pointerId);
        return;
      }
      floorPress={pointerId:event.pointerId,screen:{x:event.clientX,y:event.clientY},additive};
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
    if(groupDrag?.pointerId===event.pointerId){
      event.stopImmediatePropagation();
      if(!ray(event))return;
      const point=raycaster.ray.intersectPlane(groupDrag.plane,new THREE.Vector3());
      if(!point)return;
      groupDrag.delta={x:point.x-groupDrag.start.x,y:point.y-groupDrag.start.y};
      if(Math.hypot(event.clientX-groupDrag.screen.x,event.clientY-groupDrag.screen.y)>4)group?.preview(groupDrag.delta);
      return;
    }
    if (onHover && !event.buttons && event.pointerType !== 'touch' && ray(event)) onHover(hitSlot());
    if(drag?.pointerId!==event.pointerId)return;
    event.stopImmediatePropagation();update(event);
  }
  function up(event:PointerEvent) {
    if(groupDrag?.pointerId===event.pointerId){
      event.stopImmediatePropagation();
      const previous=endGroup()!;
      // Barely moved: a plain click that selects the cell under the pointer.
      if(Math.hypot(event.clientX-previous.screen.x,event.clientY-previous.screen.y)<=4)
        getOptions().onSelectSlot?.(previous.slot.zoneId,previous.slot.slotId,previous.slot.locationId);
      else group?.drop(previous.delta);
      return;
    }
    if(floorPress&&floorPress.pointerId===event.pointerId){
      const {screen,additive}=floorPress;
      floorPress=undefined;
      // A finger moves more than a mouse during one tap; a larger tolerance keeps a single tap a selection.
      const tolerance=event.pointerType==='touch'||event.pointerType==='pen'?12:4;
      if(Math.hypot(event.clientX-screen.x,event.clientY-screen.y)<=tolerance&&ray(event)){
        const slot=hitSlot();
        if(slot)getOptions().onSelectSlot?.(slot.zoneId,slot.slotId,slot.locationId,additive);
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
    if(groupDrag?.pointerId===event.pointerId){endGroup();return;}
    if(floorPress&&floorPress.pointerId===event.pointerId)floorPress=undefined;
    if(drag?.pointerId===event.pointerId)stop();
  }
  function key(event:KeyboardEvent) {if(event.key==='Escape'&&(drag||groupDrag)){event.preventDefault();stop();endGroup();}}
  canvas.addEventListener('pointerleave',leave);
  canvas.addEventListener('pointerdown',down,true);canvas.addEventListener('pointermove',move,true);
  canvas.addEventListener('pointerup',up,true);canvas.addEventListener('pointercancel',cancel,true);
  canvas.addEventListener('lostpointercapture',cancel,true);canvas.addEventListener('keydown',key);
  return ()=>{
    canvas.removeEventListener('pointerleave',leave);
    stop();endGroup();canvas.removeEventListener('pointerdown',down,true);canvas.removeEventListener('pointermove',move,true);
    canvas.removeEventListener('pointerup',up,true);canvas.removeEventListener('pointercancel',cancel,true);
    canvas.removeEventListener('lostpointercapture',cancel,true);canvas.removeEventListener('keydown',key);
  };
}
