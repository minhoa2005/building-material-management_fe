import { expect,it } from 'vitest';
import { findPallet,palletDragPosition,placePallet } from './pallet-placement';
import type { Layout } from './types';
it('transforms world drag into local coordinates with rotation and a 5 cm snap',()=>{
  expect(palletDragPosition({x:1,y:2},90,{x:2,y:3})).toEqual({x:4,y:0});
  expect(palletDragPosition({x:0,y:0},0,{x:0.126,y:0.023})).toEqual({x:0.15,y:0});
});
it('moves only the selected pallet and preserves layers, slot and original layout',()=>{
  const layout:Layout={points:[],height:4,doors:[],zones:[{id:'z',name:'Z',x:3,y:2,width:5,length:5,rotation:45,color:'#ffffff',functionId:'f',
    slots:[{id:'s',name:'S',x:1,y:1,width:3,length:3,pallets:[{id:'p',code:'P1',x:0,y:0,width:1,length:1,baseHeight:0.15,stackHeight:1}]}]}]};
  const selected={zoneId:'z',slotId:'s',palletId:'p'};
  const position={x:0.5,y:1,stackHeight:999};
  const next=placePallet(layout,selected,position);
  expect(findPallet(next,selected)?.pallet).toMatchObject({x:0.5,y:1,stackHeight:1});
  expect(findPallet(layout,selected)?.pallet.x).toBe(0);
  expect(findPallet(next,selected)?.slot.x).toBe(1);
  expect(findPallet(next,{...selected,palletId:'missing'})).toBeUndefined();
});
