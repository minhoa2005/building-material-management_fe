import { describe, expect, it } from 'vitest';
import { freeSpotForCopy, resizeSlot, resizeZone } from './slot-resize';
const zone={width:4,length:3,rotation:0};
const slot={x:1,y:1,width:2,length:1};
it('moves only the dragged edge and snaps to 1 cm',()=>{
  expect(resizeSlot(zone,slot,{sx:1,sy:0},{x:0.523,y:5})).toEqual({x:1,y:1,width:2.52,length:1});
  expect(resizeSlot(zone,slot,{sx:-1,sy:-1},{x:-0.5,y:-0.5})).toEqual({x:0.5,y:0.5,width:2.5,length:1.5});
});
it('keeps the slot inside the zone and above the minimum size',()=>{
  expect(resizeSlot(zone,slot,{sx:1,sy:1},{x:10,y:10})).toEqual({x:1,y:1,width:3,length:2});
  expect(resizeSlot(zone,slot,{sx:-1,sy:0},{x:5,y:0})).toEqual({x:2.9,y:1,width:0.1,length:1});
  expect(resizeSlot(zone,slot,{sx:-1,sy:0},{x:-5,y:0})).toEqual({x:0,y:1,width:3,length:1});
});
it('follows the zone rotation',()=>{
  expect(resizeSlot({...zone,rotation:90},slot,{sx:1,sy:0},{x:0,y:0.5})).toEqual({x:1,y:1,width:2.5,length:1});
});

describe('freeSpotForCopy', () => {
  const zone = { width: 4, length: 4, slots: [{ id: 'a', name: 'A', x: 0, y: 0, width: 1, length: 2 }] };
  it('puts the copy right beside the source when there is room', () => {
    expect(freeSpotForCopy(zone, zone.slots[0])).toEqual({ x: 1, y: 0, width: 1, length: 2 });
  });
  it('falls back below, then scans the zone, and gives up when nothing fits', () => {
    const full = { ...zone, slots: [...zone.slots, { id: 'b', name: 'B', x: 1, y: 0, width: 3, length: 2 }] };
    expect(freeSpotForCopy(full, zone.slots[0])).toEqual({ x: 0, y: 2, width: 1, length: 2 });
    const packed = { ...full, slots: [...full.slots, { id: 'c', name: 'C', x: 0, y: 2, width: 4, length: 2 }] };
    expect(freeSpotForCopy(packed, zone.slots[0])).toBeNull();
  });
});

describe('resizeZone', () => {
  const zone = { id: 'z', name: 'Z', x: 2, y: 2, width: 4, length: 3, rotation: 0, color: '#ffffff', functionId: '', slots: [{ id: 's', name: 'S', x: 1, y: 1, width: 1, length: 1 }] };
  it('grows from the left edge, moving the origin but keeping slots where they are on the floor', () => {
    const next = resizeZone(zone, { sx: -1, sy: 0 }, { x: -1.004, y: 0 });
    expect(next).toMatchObject({ x: 1, y: 2, width: 5, length: 3 });
    expect(next.slots[0]).toMatchObject({ x: 2, y: 1 });
  });
  it('never shrinks through a slot or below 10 cm', () => {
    expect(resizeZone(zone, { sx: 1, sy: 1 }, { x: -10, y: -10 })).toMatchObject({ width: 2, length: 2 });
    expect(resizeZone({ ...zone, slots: [] }, { sx: 1, sy: 0 }, { x: -10, y: 0 })).toMatchObject({ width: 0.1 });
  });
});
