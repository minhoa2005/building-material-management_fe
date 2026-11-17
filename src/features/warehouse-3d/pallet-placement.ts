import type { Layout, Point } from './types';

export type PalletSelection = { zoneId: string; slotId: string; palletId: string };
export function findPallet(layout: Layout, selection?: PalletSelection) {
  const zone=layout.zones?.find(item=>item.id===selection?.zoneId);
  const slot=zone?.slots.find(item=>item.id===selection?.slotId);
  const pallet=slot?.pallets?.find(item=>item.id===selection?.palletId);
  return zone&&slot&&pallet ? { zone,slot,pallet } : undefined;
}
export function palletDragPosition(origin: Point, rotation: number, delta: Point): Point {
  const radians=rotation*Math.PI/180,c=Math.cos(radians),s=Math.sin(radians);
  return {x:Math.round((origin.x+delta.x*c+delta.y*s)*20)/20,
    y:Math.round((origin.y-delta.x*s+delta.y*c)*20)/20};
}
export function placePallet(layout: Layout, selection: PalletSelection, position: Point): Layout {
  return {...layout,zones:layout.zones?.map(zone=>zone.id===selection.zoneId?{...zone,slots:zone.slots.map(slot=>slot.id===selection.slotId?
    {...slot,pallets:slot.pallets?.map(pallet=>pallet.id===selection.palletId?{...pallet,x:position.x,y:position.y}:pallet)}:slot)}:zone)};
}
