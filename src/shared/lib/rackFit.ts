import type { MeasuredLoad } from '../components/MeasuredLoadFields';

export type Stacking = { cartonsPerLayer:number; maxLayers:number; lengthMm:string; widthMm:string; baseHeightMm:string; layerHeightMm:string };
export type SlotDimensions = { rack?: { heightMm:string; liftMm:string }; usableWidthMm?:string; usableLengthMm?:string; rackSetupPending?:boolean; rackOccupied?:boolean };
function loadSize(qty:number, perCarton:number, spec?:Stacking, measured?:MeasuredLoad) {
  if (measured) return measured;
  if (!spec || !(perCarton > 0)) return undefined;
  const layers = Math.ceil(qty / perCarton / spec.cartonsPerLayer);
  return {lengthMm:spec.lengthMm, widthMm:spec.widthMm, heightMm:Number(spec.baseHeightMm)+layers*Number(spec.layerHeightMm)};
}

export function slotSizeWarning(slot:SlotDimensions & {code:string}, qty:number, perCarton:number, spec?:Stacking, measured?:MeasuredLoad) {
  const size = loadSize(qty, perCarton, spec, measured);
  if (!slot.rack || !size || !(qty > 0)) return '';
  const available = Number(slot.rack.heightMm) - Number(slot.rack.liftMm);
  const deficit = Number((Number(size.heightMm) - available).toFixed(3));
  if (deficit > 0) return `Ô ${slot.code} thiếu ${deficit} mm khoảng nâng. Pallet cao ${size.heightMm} mm, ô còn ${available} mm sau khi trừ ${slot.rack.liftMm} mm cho xe nâng.`;
  const w=Number(size.widthMm), l=Number(size.lengthMm), width=Number(slot.usableWidthMm), length=Number(slot.usableLengthMm);
  return ((w<=width && l<=length)||(w<=length && l<=width)) ? '' : `Đáy pallet ${l} × ${w} mm vượt kích thước ô ${slot.code} (${length} × ${width} mm).`;
}

export function putawayFitWarning(slot:(SlotDimensions & {code:string}) | undefined, qty:number, perCarton:number, spec?:Stacking, measured?:MeasuredLoad) {
  if (!slot?.rack) return;
  const text = slotSizeWarning(slot, qty, perCarton, spec, measured);
  return text || undefined;
}

/**
 * 07/12/2026 BF04 putaway: a pallet whose footprint fits but that eats into the forklift lift clearance is a
 * warning the user may accept ("lift"); a footprint that does not fit cannot be accepted ("base").
 */
export type PutawayFit = { kind:'lift'|'base'; locationId:string; code:string; deficitMm?:number; text:string };
export function putawayFit(slot:(SlotDimensions & {id:string; code:string}) | undefined, qty:number, perCarton:number, spec?:Stacking, measured?:MeasuredLoad): PutawayFit | undefined {
  if (!slot?.rack || !(qty > 0)) return;
  const size = loadSize(qty, perCarton, spec, measured);
  if (!size) return;
  const w=Number(size.widthMm), l=Number(size.lengthMm), width=Number(slot.usableWidthMm), length=Number(slot.usableLengthMm);
  if (!((w<=width && l<=length)||(w<=length && l<=width)))
    return {kind:'base', locationId:slot.id, code:slot.code, text:`Đáy pallet ${l} × ${w} mm vượt kích thước ô ${slot.code} (${length} × ${width} mm). Chọn ô khác.`};
  const height = Number(slot.rack.heightMm), lift = Number(slot.rack.liftMm), available = height - lift;
  const deficitMm = Number((Number(size.heightMm) - available).toFixed(3));
  if (deficitMm <= 0) return;
  return {kind:'lift', locationId:slot.id, code:slot.code, deficitMm,
    text:`Tầng cao ${height} mm, chừa ${lift} mm cho xe nâng, còn ${available} mm. Pallet cao ${size.heightMm} mm gồm cả đế.`};
}

export function fitsSlot(slot:SlotDimensions, qty:number, perCarton:number, spec?:Stacking, measured?:MeasuredLoad, allowSizeWarning = false) {
  if (slot.rackSetupPending || slot.rackOccupied) return false;
  if (!slot.rack || qty<=0) return true;
  const layers = spec ? Math.ceil(qty / perCarton / spec.cartonsPerLayer) : 0;
  if (spec && layers>spec.maxLayers) return false;
  if (allowSizeWarning) return true;
  const size = loadSize(qty, perCarton, spec, measured);
  if (!size) return true; // The worker can enter a measured load at confirmation.
  const width=Number(slot.usableWidthMm), length=Number(slot.usableLengthMm);
  const w=Number(size.widthMm), l=Number(size.lengthMm);
  return ((w<=width && l<=length)||(w<=length && l<=width)) &&
    Number(size.heightMm)+Number(slot.rack.liftMm)<=Number(slot.rack.heightMm);
}
