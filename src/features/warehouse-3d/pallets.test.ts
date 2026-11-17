import { expect, it } from 'vitest';
import { applicationIssues, heightWarnings, palletCorners, palletHeight, palletIssues } from './layout-geometry';
import type { Layout, Pallet, Zone } from './types';
const pallet: Pallet={id:'p',code:'P1',x:0.2,y:0.3,width:1,length:1.2,baseHeight:0.15,stackHeight:0.8,
  layers:[{id:'a',height:0.3,items:[{id:'i',productCode:'T1',lotCode:'L1',cartons:2}]},{id:'b',height:0.25,items:[{id:'j',productCode:'T2',lotCode:'L2',cartons:3}]}]};
const zone:Zone={id:'z',name:'Khu A',x:5,y:1,width:4,length:4,rotation:90,color:'#ffffff',functionId:'f',maxHeight:0.6,
  slots:[{id:'s',name:'A01',x:1,y:1,width:2,length:2,pallets:[pallet]}]};
const layout:Layout={points:[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}],height:4,doors:[],zones:[zone]};
it('adds the base once, sums mixed layers and prioritizes measured cargo over a legacy total',()=>{
  expect(palletHeight(pallet)).toBeCloseTo(0.7);
  expect(palletHeight({...pallet,actualHeight:0.9})).toBe(0.9);
  expect(palletHeight({...pallet,actualHeight:0.9,measuredCargoHeight:0.8})).toBeCloseTo(0.95);
  expect(palletHeight({...pallet,layers:undefined})).toBeCloseTo(0.95);
});
it('reports height excess without blocking application and allows the exact limit',()=>{
  expect(heightWarnings(layout)).toHaveLength(1);
  expect(applicationIssues(layout)).toEqual([]);
  expect(heightWarnings({...layout,zones:[{...zone,maxHeight:0.7}]})).toEqual([]);
});
it('offsets by the slot then rotates the entire pallet with the zone',()=>{
  const points=palletCorners(zone,zone.slots[0],pallet);
  expect(points[0].x).toBeCloseTo(3.7);expect(points[0].y).toBeCloseTo(2.2);
  expect(points[2].x).toBeCloseTo(2.5);expect(points[2].y).toBeCloseTo(3.2);
});
it('rejects invalid quantities, missing lot, duplicate codes and out-of-slot positions',()=>{
  expect(palletIssues(layout)).toEqual([]);
  const invalids=[{...pallet,x:2},{...pallet,layers:[{...pallet.layers![0],items:[{id:'i',productCode:'T1',lotCode:'',cartons:1.5}]}]}];
  for(const item of invalids)expect(palletIssues({...layout,zones:[{...zone,slots:[{...zone.slots[0],pallets:[item]}]}]}).length).toBeGreaterThan(0);
  expect(palletIssues({...layout,zones:[{...zone,slots:[{...zone.slots[0],pallets:[pallet,{...pallet,id:'p2'}]}]}]}).length).toBeGreaterThan(0);
});
