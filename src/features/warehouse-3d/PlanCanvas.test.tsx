import { fireEvent,render,screen } from '@testing-library/react';
import { afterEach,expect,it,vi } from 'vitest';
import { PlanCanvas } from './PlanCanvas';
import type { Layout } from './types';
const layout={points:[{x:0,y:0},{x:10,y:0},{x:10,y:8},{x:0,y:8}],height:4,doors:[]};
afterEach(()=>vi.unstubAllGlobals());
it('zooms and fits the drawing without changing geometry',()=>{
  const onPoint=vi.fn();render(<PlanCanvas layout={layout} closed editable onPoint={onPoint} onMove={vi.fn()} onClose={vi.fn()}/>);
  const canvas=screen.getByRole('img',{name:'Bản vẽ mặt bằng kho'}),initial=canvas.getAttribute('viewBox');
  fireEvent.click(screen.getByRole('button',{name:'Phóng to'}));expect(canvas.getAttribute('viewBox')).not.toBe(initial);
  fireEvent.click(screen.getByRole('button',{name:'Vừa bản vẽ'}));expect(canvas.getAttribute('viewBox')).toBe(initial);expect(onPoint).not.toHaveBeenCalled();
});
it('pans by pointer drag without inserting a vertex',()=>{
  vi.stubGlobal('PointerEvent',MouseEvent);
  vi.stubGlobal('DOMPoint',class {constructor(public x:number,public y:number){} matrixTransform(){return this;}});
  const onPoint=vi.fn();render(<PlanCanvas layout={layout} closed={false} editable onPoint={onPoint} onMove={vi.fn()} onClose={vi.fn()}/>);
  const canvas=screen.getByRole('img',{name:'Bản vẽ mặt bằng kho'});
  Object.assign(canvas,{getScreenCTM:()=>({inverse:()=>({})}),setPointerCapture:vi.fn(),releasePointerCapture:vi.fn()});
  const initial=canvas.getAttribute('viewBox');fireEvent.click(screen.getByRole('button',{name:/Kéo khung nhìn/}));
  fireEvent.pointerDown(canvas,{clientX:10,clientY:10,button:0});fireEvent.pointerMove(canvas,{clientX:30,clientY:40});fireEvent.pointerUp(canvas,{clientX:30,clientY:40});
  expect(canvas.getAttribute('viewBox')).not.toBe(initial);expect(onPoint).not.toHaveBeenCalled();
});
it.each([{button:2,ctrlKey:false},{button:0,ctrlKey:true}])('pans with mouse shortcut %o without adding points',gesture=>{
  vi.stubGlobal('PointerEvent',MouseEvent);
  vi.stubGlobal('DOMPoint',class {constructor(public x:number,public y:number){} matrixTransform(){return this;}});
  const onPoint=vi.fn(),onMove=vi.fn();render(<PlanCanvas layout={layout} closed={false} editable onPoint={onPoint} onMove={onMove} onClose={vi.fn()}/>);
  const canvas=screen.getByRole('img',{name:'Bản vẽ mặt bằng kho'});Object.assign(canvas,{getScreenCTM:()=>({inverse:()=>({})}),setPointerCapture:vi.fn(),releasePointerCapture:vi.fn()});
  const initial=canvas.getAttribute('viewBox');fireEvent.pointerDown(canvas,{clientX:10,clientY:10,...gesture});fireEvent.pointerMove(canvas,{clientX:30,clientY:40,...gesture});fireEvent.pointerUp(canvas,{clientX:30,clientY:40,...gesture});
  expect(canvas.getAttribute('viewBox')).not.toBe(initial);expect(onPoint).not.toHaveBeenCalled();expect(onMove).not.toHaveBeenCalled();
});
it('selects the clicked wall and projects the door position onto it',()=>{
  vi.stubGlobal('PointerEvent',MouseEvent);
  vi.stubGlobal('DOMPoint',class {constructor(public x:number,public y:number){} matrixTransform(){return this;}});
  const position=vi.fn();render(<PlanCanvas layout={layout} closed editable placingDoor onDoorPosition={position} onPoint={vi.fn()} onMove={vi.fn()} onClose={vi.fn()}/>);
  const canvas=screen.getByRole('img',{name:'Bản vẽ mặt bằng kho'});Object.assign(canvas,{getScreenCTM:()=>({inverse:()=>({})}),setPointerCapture:vi.fn(),releasePointerCapture:vi.fn()});
  fireEvent.pointerDown(screen.getByRole('button',{name:'Đặt cửa trên tường 2'}),{clientX:10,clientY:11,button:0});fireEvent.pointerUp(canvas,{clientX:10,clientY:11,button:0});
  expect(position).toHaveBeenCalledWith(1,4);
});
it('draws a rectangle by dragging in world coordinates without adding floor vertices',()=>{
  vi.stubGlobal('PointerEvent',MouseEvent);
  vi.stubGlobal('DOMPoint',class {constructor(public x:number,public y:number){} matrixTransform(){return this;}});
  const draw=vi.fn(),onPoint=vi.fn();render(<PlanCanvas layout={layout} closed editable drawingZone onRectangle={draw} onPoint={onPoint} onMove={vi.fn()} onClose={vi.fn()}/>);
  const canvas=screen.getByRole('img',{name:'Bản vẽ mặt bằng kho'});Object.assign(canvas,{getScreenCTM:()=>({inverse:()=>({})}),setPointerCapture:vi.fn(),releasePointerCapture:vi.fn()});
  fireEvent.pointerDown(canvas,{clientX:1,clientY:14,button:0});fireEvent.pointerMove(canvas,{clientX:5,clientY:8});fireEvent.pointerUp(canvas,{clientX:5,clientY:8});
  expect(draw).toHaveBeenCalledWith({x:1,y:1,width:4,length:6});expect(onPoint).not.toHaveBeenCalled();
});
const palletLayout:Layout={...layout,zones:[{id:'z',name:'Zone',x:4,y:1,width:3,length:3,rotation:90,color:'#ffffff',functionId:'f',
  slots:[{id:'s',name:'Slot',x:0,y:0,width:2,length:2,pallets:[{id:'p',code:'P1',x:0,y:0,width:1,length:1,baseHeight:0.15,stackHeight:1}]}]}]};
it('drags only the pallet inside a rotated zone instead of moving its slot',()=>{
  vi.stubGlobal('PointerEvent',MouseEvent);
  vi.stubGlobal('DOMPoint',class {constructor(public x:number,public y:number){} matrixTransform(){return {x:this.x/10,y:this.y/10};}});
  const move=vi.fn(()=>true),slot=vi.fn();
  render(<PlanCanvas layout={palletLayout} closed editable onPalletMove={move} onSlotMove={slot} onPoint={vi.fn()} onMove={vi.fn()} onClose={vi.fn()}/>);
  const canvas=screen.getByRole('img',{name:'Bản vẽ mặt bằng kho'});Object.assign(canvas,{getScreenCTM:()=>({inverse:()=>({})}),setPointerCapture:vi.fn(),releasePointerCapture:vi.fn()});
  fireEvent.pointerDown(screen.getByRole('button',{name:'Pallet P1'}),{clientX:30,clientY:120,button:0});
  fireEvent.pointerMove(canvas,{clientX:30,clientY:115});fireEvent.pointerUp(canvas,{clientX:30,clientY:115});
  expect(move).toHaveBeenCalledWith({zoneId:'z',slotId:'s',palletId:'p'},{x:0.5,y:0});expect(slot).not.toHaveBeenCalled();
});
it('selects pallets by keyboard without moving them',()=>{
  const select=vi.fn(),move=vi.fn();
  render(<PlanCanvas layout={palletLayout} closed editable={false} onPalletSelect={select} onPalletMove={move} onPoint={vi.fn()} onMove={vi.fn()} onClose={vi.fn()}/>);
  fireEvent.keyDown(screen.getByRole('button',{name:'Pallet P1'}),{key:'Enter'});
  expect(select).toHaveBeenCalledWith({zoneId:'z',slotId:'s',palletId:'p'});expect(move).not.toHaveBeenCalled();
});
it('selects an edge on click and pushes/pulls a wall on drag without adding vertices',()=>{
  vi.stubGlobal('PointerEvent',MouseEvent);
  vi.stubGlobal('DOMPoint',class {constructor(public x:number,public y:number){} matrixTransform(){return this;}});
  const onEdgeSelect=vi.fn(),onWallMove=vi.fn(),onPoint=vi.fn();
  render(<PlanCanvas layout={layout} closed editable onEdgeSelect={onEdgeSelect} onWallMove={onWallMove} onPoint={onPoint} onMove={vi.fn()} onClose={vi.fn()}/>);
  const canvas=screen.getByRole('img',{name:'Bản vẽ mặt bằng kho'});
  Object.assign(canvas,{getScreenCTM:()=>({inverse:()=>({})}),setPointerCapture:vi.fn(),releasePointerCapture:vi.fn()});
  const wall2Badge=screen.getByRole('button',{name:'Chọn cạnh 2'});
  fireEvent.pointerDown(wall2Badge,{clientX:10,clientY:11,button:0});
  fireEvent.pointerUp(canvas,{clientX:10,clientY:11,button:0});
  expect(onEdgeSelect).toHaveBeenCalledWith(1);
  expect(onWallMove).not.toHaveBeenCalled();
  expect(onPoint).not.toHaveBeenCalled();

  fireEvent.pointerDown(wall2Badge,{clientX:10,clientY:11,button:0});
  fireEvent.pointerMove(canvas,{clientX:15,clientY:11});
  fireEvent.pointerUp(canvas,{clientX:15,clientY:11});
  expect(onWallMove).toHaveBeenCalledWith([{x:0,y:0},{x:15,y:0},{x:15,y:8},{x:0,y:8}]);
  expect(onPoint).not.toHaveBeenCalled();
});
it('draws a line by dragging from an empty canvas and allows downward drawing past y=0',()=>{
  vi.stubGlobal('PointerEvent',MouseEvent);
  vi.stubGlobal('DOMPoint',class {constructor(public x:number,public y:number){} matrixTransform(){return this;}});
  const onPoint=vi.fn(),onSegment=vi.fn();
  const emptyLayout={points:[],height:4,doors:[]};
  const {rerender}=render(<PlanCanvas layout={emptyLayout} closed={false} editable onPoint={onPoint} onSegment={onSegment} onMove={vi.fn()} onClose={vi.fn()}/>);
  const canvas=screen.getByRole('img',{name:'Bản vẽ mặt bằng kho'});
  Object.assign(canvas,{getScreenCTM:()=>({inverse:()=>({})}),setPointerCapture:vi.fn(),releasePointerCapture:vi.fn()});
  fireEvent.pointerDown(canvas,{clientX:2,clientY:10,button:0});
  fireEvent.pointerMove(canvas,{clientX:8,clientY:10});
  fireEvent.pointerUp(canvas,{clientX:8,clientY:10});
  expect(onSegment).toHaveBeenCalledWith({x:2,y:5},{x:8,y:5});

  const openLayout={points:[{x:2,y:5},{x:8,y:5}],height:4,doors:[]};
  rerender(<PlanCanvas layout={openLayout} closed={false} editable onPoint={onPoint} onSegment={onSegment} onMove={vi.fn()} onClose={vi.fn()}/>);
  const lastVertex=canvas.querySelector('[data-vertex="1"]')!;
  fireEvent.pointerDown(lastVertex,{clientX:8,clientY:10,button:0});
  fireEvent.pointerMove(canvas,{clientX:8,clientY:19});
  fireEvent.pointerUp(canvas,{clientX:8,clientY:19});
  expect(onPoint).toHaveBeenCalledWith({x:8,y:-4});
});
it('resizes the selected slot by dragging an edge handle',()=>{
  vi.stubGlobal('PointerEvent',MouseEvent);
  vi.stubGlobal('DOMPoint',class {constructor(public x:number,public y:number){} matrixTransform(){return {x:this.x/10,y:this.y/10};}});
  const resize=vi.fn(),move=vi.fn();
  const {container}=render(<PlanCanvas layout={{...palletLayout,zones:[{...palletLayout.zones![0],rotation:0}]}} closed editable selectedZone="z" selectedSlot="s" onSlotResize={resize} onSlotMove={move} onPoint={vi.fn()} onMove={vi.fn()} onClose={vi.fn()}/>);
  const canvas=screen.getByRole('img',{name:'Bản vẽ mặt bằng kho'});Object.assign(canvas,{getScreenCTM:()=>({inverse:()=>({})}),setPointerCapture:vi.fn(),releasePointerCapture:vi.fn()});
  expect(screen.getByText('2.00 × 2.00 m')).toBeInTheDocument();
  fireEvent.pointerDown(container.querySelector('[data-slot-handle="1,0"]')!,{clientX:100,clientY:100,button:0});
  fireEvent.pointerMove(canvas,{clientX:105,clientY:100});
  expect(screen.getByText('2.50 × 2.00 m')).toBeInTheDocument();
  fireEvent.pointerUp(canvas,{clientX:105,clientY:100});
  expect(resize).toHaveBeenCalledWith('z','s',{x:0,y:0,width:2.5,length:2});expect(move).not.toHaveBeenCalled();
});
it('shows no resize handles when the design is read-only',()=>{
  const {container}=render(<PlanCanvas layout={palletLayout} closed editable={false} selectedZone="z" selectedSlot="s" onPoint={vi.fn()} onMove={vi.fn()} onClose={vi.fn()}/>);
  expect(container.querySelector('[data-slot-handle]')).toBeNull();
});
it('names the cursor mode after the active tool and keeps the resize arrow while dragging a handle',()=>{
  vi.stubGlobal('PointerEvent',MouseEvent);
  vi.stubGlobal('DOMPoint',class {constructor(public x:number,public y:number){} matrixTransform(){return {x:this.x/10,y:this.y/10};}});
  const base={layout:{...palletLayout,zones:[{...palletLayout.zones![0],rotation:0}]},closed:true,onPoint:vi.fn(),onMove:vi.fn(),onClose:vi.fn(),selectedZone:'z',selectedSlot:'s'};
  const {container,rerender}=render(<PlanCanvas {...base} editable={false}/>);
  const canvas=screen.getByRole('img',{name:'Bản vẽ mặt bằng kho'});
  expect(canvas).toHaveAttribute('data-mode','select');
  rerender(<PlanCanvas {...base} editable tool="pan"/>);expect(canvas).toHaveAttribute('data-mode','pan');
  rerender(<PlanCanvas {...base} editable drawingSlot="z"/>);expect(canvas).toHaveAttribute('data-mode','draw');
  rerender(<PlanCanvas {...base} editable placingDoor/>);expect(canvas).toHaveAttribute('data-mode','door');
  rerender(<PlanCanvas {...base} editable={false} closed={false}/>);expect(canvas).toHaveAttribute('data-mode','select');
  rerender(<PlanCanvas {...base} editable closed={false}/>);expect(canvas).toHaveAttribute('data-mode','outline');
  rerender(<PlanCanvas {...base} editable/>);expect(canvas).toHaveAttribute('data-mode','edit');
  const corner=container.querySelector<SVGElement>('[data-slot-handle="1,1"]')!;
  expect(corner.style.cursor).toBe('nesw-resize');
  expect(container.querySelector<SVGElement>('[data-slot-handle="1,-1"]')!.style.cursor).toBe('nwse-resize');
  Object.assign(canvas,{getScreenCTM:()=>({inverse:()=>({})}),setPointerCapture:vi.fn(),releasePointerCapture:vi.fn()});
  fireEvent.pointerDown(corner,{clientX:100,clientY:100,button:0});
  fireEvent.pointerMove(canvas,{clientX:110,clientY:90});
  expect(canvas).toHaveClass('dragging-nesw-resize');
  fireEvent.pointerUp(canvas,{clientX:110,clientY:90});
  expect(canvas).not.toHaveClass('dragging-nesw-resize');
});
it('moves a dragged slot with the pointer before release and commits once inside the zone',()=>{
  vi.stubGlobal('PointerEvent',MouseEvent);
  vi.stubGlobal('DOMPoint',class {constructor(public x:number,public y:number){} matrixTransform(){return {x:this.x/10,y:this.y/10};}});
  const move=vi.fn();
  const {container}=render(<PlanCanvas layout={{...palletLayout,zones:[{...palletLayout.zones![0],rotation:0,slots:palletLayout.zones![0].slots.map(slot=>({...slot,pallets:[]}))}]}} closed editable selectedZone="z" selectedSlot="s" onSlotMove={move} onPoint={vi.fn()} onMove={vi.fn()} onClose={vi.fn()}/>);
  const canvas=screen.getByRole('img',{name:'Bản vẽ mặt bằng kho'});Object.assign(canvas,{getScreenCTM:()=>({inverse:()=>({})}),setPointerCapture:vi.fn(),releasePointerCapture:vi.fn()});
  const shape=container.querySelector('[data-slot="s"] polygon')!;
  const before=shape.getAttribute('points');
  fireEvent.pointerDown(shape,{clientX:100,clientY:100,button:0});
  fireEvent.pointerMove(canvas,{clientX:107,clientY:100});
  expect(shape.getAttribute('points')).not.toBe(before);
  expect(screen.getByText(/^X 0\.70 · Y/)).toBeInTheDocument();
  expect(move).not.toHaveBeenCalled();
  fireEvent.pointerMove(canvas,{clientX:900,clientY:100});
  fireEvent.pointerUp(canvas,{clientX:900,clientY:100});
  expect(move).toHaveBeenCalledTimes(1);
  const [, , x]=move.mock.calls[0];
  const zone=palletLayout.zones![0],slot=zone.slots[0];
  expect(x).toBe(zone.width-slot.width);
});
it('draws doors as slim fixed-width lines and previews a new door only while placing one',()=>{
  const withDoor={...layout,doors:[{edge:0,offset:1,width:2,height:3}]};
  const props={layout:withDoor,closed:true,editable:true,selectedEdge:0,onPoint:vi.fn(),onMove:vi.fn(),onClose:vi.fn()};
  const {container,rerender}=render(<PlanCanvas {...props}/>);
  const door=container.querySelector('[data-door="0"]')!;
  door.querySelectorAll('line').forEach(line=>{expect(line).toHaveAttribute('vector-effect','non-scaling-stroke');expect(Number(line.getAttribute('stroke-width'))).toBeLessThanOrEqual(5);});
  expect(container.querySelector('[data-door-preview]')).toBeNull();
  rerender(<PlanCanvas {...props} placingDoor doorOffset={4} doorWidth={2}/>);
  expect(container.querySelector('[data-door-preview]')).toHaveAttribute('stroke-width','4');
});
