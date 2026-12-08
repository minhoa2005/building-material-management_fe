import type { RackContents } from '../warehouse-stock/api';
import { RACK_COLORS } from './plan-colors';

/** One box in bay coordinates (metres): x along the bay, y across its depth, z up from the floor. x, y, z is the centre. */
export type RackPart = { x:number; y:number; z:number; w:number; l:number; h:number; color:string };
/** A tier of one bay: where its floor is, its configured height and the pallet stored in it. */
export type RackTier = { bottom:number; height:number; contents?:RackContents|null };

const POST = 0.07;
/** Height of a beam; a tier's beams sit just under its floor. */
export const BEAM = 0.08;
const mm = (value?:string) => Number(value ?? 0) / 1000;

/**
 * 08/12/2026 (user request): four corner uprights over the full height and open sides (no side braces). Every tier
 * level and the top carry beams on all four edges, and each tier has a solid floor deck, the ground tier included.
 */
export function bayFrame(width:number, length:number, tiers:RackTier[]):RackPart[] {
  const parts:RackPart[] = [];
  const last = tiers[tiers.length - 1];
  const top = last ? last.bottom + last.height : 0;
  const px = width / 2 - POST / 2, py = length / 2 - POST / 2;
  for (const sx of [-1, 1]) for (const sy of [-1, 1])
    parts.push({ x:sx * px, y:sy * py, z:(top + BEAM) / 2, w:POST, l:POST, h:top + BEAM, color:RACK_COLORS.upright });
  // A tier's beams sit just under its floor, so each tier keeps its configured height between two beam levels.
  const beams = [...tiers.filter(tier => tier.bottom > 0.01).map(tier => tier.bottom - BEAM / 2), top + BEAM / 2];
  for (const z of beams) {
    for (const sy of [-1, 1]) parts.push({ x:0, y:sy * py, z, w:width - POST * 2, l:0.05, h:BEAM, color:RACK_COLORS.beam });
    for (const sx of [-1, 1]) parts.push({ x:sx * px, y:0, z, w:0.05, l:length - POST * 2, h:BEAM, color:RACK_COLORS.beam });
  }
  // Floor deck of every tier, flush with the top of its beams (on the floor for the ground tier).
  for (const tier of tiers) parts.push({ x:0, y:0, z:Math.max(0.01, tier.bottom - 0.01), w:width - POST * 2, l:length - POST * 2, h:0.02, color:RACK_COLORS.deck });
  return parts;
}

/** Schematic goods volume, without a pallet base. This is not a physical packing simulation. */
export function palletParts(tier:RackTier,width:number,length:number):RackPart[]{
 const load=tier.contents;if(!load)return [];
 const h=Math.min(tier.height,Math.max(0.025,mm(load.heightMm))),w=Math.max(0.01,width-POST*2),l=Math.max(0.01,length-POST*2);
 const layers=Math.min(8,Math.max(1,Math.ceil(h/.15))),parts:RackPart[]=[];
 for(let k=0;k<layers;k++)parts.push({x:0,y:0,z:tier.bottom+(k+.5)*h/layers,w,l,h:h/layers*.94,color:k%2?RACK_COLORS.cartonAlt:RACK_COLORS.carton});
 return parts;
}
