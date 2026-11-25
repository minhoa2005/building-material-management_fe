import * as THREE from 'three';
import { fireEvent } from '@testing-library/react';
import { afterEach,expect,it,vi } from 'vitest';
import { bindPalletInteraction,type ScenePallet } from './scene-pallet-interaction';
import type { PalletSelection } from './pallet-placement';
import type { Point } from './types';
afterEach(()=>vi.unstubAllGlobals());
function setup(editable=true) {
  vi.stubGlobal('PointerEvent',MouseEvent);
  const canvas=document.createElement('canvas');
  Object.assign(canvas,{getBoundingClientRect:()=>({left:0,top:0,width:400,height:400}),
    setPointerCapture:vi.fn(),hasPointerCapture:()=>true,releasePointerCapture:vi.fn()});
  const camera=new THREE.PerspectiveCamera(45,1,0.1,100);camera.position.set(0,0,10);camera.lookAt(0,0,0);
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial());mesh.position.z=0.5;
  const outline=new THREE.LineSegments();
  const target:ScenePallet={mesh,outline,selection:{zoneId:'z',slotId:'s',palletId:'p'},origin:{x:0,y:0},rotation:0};
  const controls={enabled:true},onSelect=vi.fn(),onMove=vi.fn<(selection:PalletSelection,position:Point)=>boolean>(()=>true);
  const onSelectSlot=vi.fn();
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(5,5),new THREE.MeshBasicMaterial());
  const cleanup=bindPalletInteraction(canvas,camera,controls,[target],()=>({editable,onSelect,onMove,onSelectSlot}),
    [{mesh:floor,zoneId:'zone',slotId:'slot'}]);
  return {canvas,controls,mesh,onSelect,onMove,onSelectSlot,cleanup};
}
it('picks the 3D mesh, previews movement and commits once on release',()=>{
  const test=setup();
  fireEvent.pointerDown(test.canvas,{clientX:200,clientY:200,button:0});
  expect(test.controls.enabled).toBe(false);
  fireEvent.pointerMove(test.canvas,{clientX:230,clientY:200});expect(test.mesh.position.x).toBeGreaterThan(0);
  fireEvent.pointerUp(test.canvas,{clientX:230,clientY:200});
  expect(test.onMove).toHaveBeenCalledTimes(1);expect(test.onMove.mock.calls[0][1].x).toBeGreaterThan(0);
  expect(test.controls.enabled).toBe(true);expect(test.mesh.position.x).toBe(0);
  test.cleanup();
});
it('selects on a click without issuing a move',()=>{
  const test=setup();fireEvent.pointerDown(test.canvas,{clientX:200,clientY:200,button:0});
  fireEvent.pointerUp(test.canvas,{clientX:200,clientY:200});
  expect(test.onSelect).toHaveBeenCalledTimes(1);expect(test.onMove).not.toHaveBeenCalled();expect(test.controls.enabled).toBe(true);
  test.cleanup();
});
it('selects an empty slot on click and leaves floor drags to the camera',()=>{
  const test=setup();
  fireEvent.pointerDown(test.canvas,{clientX:270,clientY:200,button:0});
  fireEvent.pointerUp(test.canvas,{clientX:300,clientY:200});
  expect(test.onSelectSlot).not.toHaveBeenCalled();
  fireEvent.pointerDown(test.canvas,{clientX:270,clientY:200,button:0});
  fireEvent.pointerUp(test.canvas,{clientX:270,clientY:200});
  expect(test.onSelectSlot).toHaveBeenCalledWith('zone','slot');
  expect(test.controls.enabled).toBe(true);
  test.cleanup();
});
it.each(['Escape','pointercancel'])('cancels a 3D preview with %s without committing',action=>{
  const test=setup();fireEvent.pointerDown(test.canvas,{clientX:200,clientY:200,button:0});
  fireEvent.pointerMove(test.canvas,{clientX:230,clientY:200});
  if(action==='Escape')fireEvent.keyDown(test.canvas,{key:'Escape'});else fireEvent.pointerCancel(test.canvas);
  expect(test.onMove).not.toHaveBeenCalled();expect(test.mesh.position.x).toBe(0);expect(test.controls.enabled).toBe(true);
  test.cleanup();
});
it('allows read-only selection and camera gestures without changing layout',()=>{
  const test=setup(false);fireEvent.pointerDown(test.canvas,{clientX:200,clientY:200,button:0});
  fireEvent.pointerMove(test.canvas,{clientX:230,clientY:200});fireEvent.pointerUp(test.canvas,{clientX:230,clientY:200});
  expect(test.onSelect).toHaveBeenCalled();expect(test.onMove).not.toHaveBeenCalled();expect(test.controls.enabled).toBe(true);
  test.cleanup();
});
it.each([{button:2},{button:0,ctrlKey:true}])('leaves camera gesture %o to OrbitControls',gesture=>{
  const test=setup();fireEvent.pointerDown(test.canvas,{clientX:200,clientY:200,...gesture});
  fireEvent.pointerUp(test.canvas,{clientX:230,clientY:200,...gesture});
  expect(test.onMove).not.toHaveBeenCalled();expect(test.onSelect).not.toHaveBeenCalled();expect(test.controls.enabled).toBe(true);
  test.cleanup();
});
