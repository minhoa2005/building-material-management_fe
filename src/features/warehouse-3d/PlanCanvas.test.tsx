import { fireEvent,render,screen } from '@testing-library/react';
import { afterEach,expect,it,vi } from 'vitest';
import { PlanCanvas } from './PlanCanvas';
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
