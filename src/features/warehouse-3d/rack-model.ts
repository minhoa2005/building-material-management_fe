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

/** Uprights over the full height, side braces, beams under each upper tier and on top. Empty cells stay open. */
export function bayFrame(width:number, length:number, tiers:RackTier[]):RackPart[] {
  const parts:RackPart[] = [];
  const last = tiers[tiers.length - 1];
  const top = last ? last.bottom + last.height : 0;
  const px = width / 2 - POST / 2, py = length / 2 - POST / 2;
  for (const sx of [-1, 1]) for (const sy of [-1, 1])
    parts.push({ x:sx * px, y:sy * py, z:(top + BEAM) / 2, w:POST, l:POST, h:top + BEAM, color:RACK_COLORS.upright });
  for (let z = 0.3; z < top; z += 0.6) for (const sx of [-1, 1])
    parts.push({ x:sx * px, y:0, z, w:0.03, l:length - POST, h:0.03, color:RACK_COLORS.upright });
  // A tier's beams sit just under its floor, so each tier keeps its configured height between two beam levels.
  const beams = [...tiers.filter(tier => tier.bottom > 0.01).map(tier => tier.bottom - BEAM / 2), top + BEAM / 2];
  for (const z of beams) {
    for (const sy of [-1, 1]) parts.push({ x:0, y:sy * py, z, w:width - POST * 2, l:0.05, h:BEAM, color:RACK_COLORS.beam });
    // Two thin pallet supports across the depth; the cell itself stays see-through.
    if (z < top) for (const sx of [-1, 1]) parts.push({ x:sx * width / 4, y:0, z:z + BEAM / 2 - 0.01, w:0.04, l:length - POST * 2, h:0.02, color:RACK_COLORS.deck });
  }
  return parts;
}

/** Pallet base and carton layers from the stock in the cell: one base, layers of cartons on top. */
export function palletParts(tier:RackTier, width:number, length:number):RackPart[] {
  const load = tier.contents;
  if (!load) return [];
  const parts:RackPart[] = [];
  const height = mm(load.heightMm);
  let W = mm(load.widthMm) || width * 0.8, L = mm(load.lengthMm) || length * 0.8;
  if ((W > width || L > length) && L <= width && W <= length) [W, L] = [L, W];
  W = Math.min(W, width - POST * 2); L = Math.min(L, length - POST);
  const base = Math.min(height * 0.6, mm(load.baseHeightMm) || 0.144);
  const z0 = tier.bottom;
  const xs = [-W / 2 + 0.06, 0, W / 2 - 0.06], ys = [-L / 2 + 0.07, 0, L / 2 - 0.07];
  for (const x of xs) parts.push({ x, y:0, z:z0 + base * 0.075, w:0.1, l:L, h:base * 0.15, color:RACK_COLORS.wood });
  for (const x of xs) for (const y of ys) parts.push({ x, y, z:z0 + base * 0.425, w:0.1, l:0.14, h:base * 0.55, color:RACK_COLORS.woodDark });
  for (const y of ys) parts.push({ x:0, y, z:z0 + base * 0.76, w:W, l:0.14, h:base * 0.12, color:RACK_COLORS.woodDark });
  for (let k = 0; k < 7; k++)
    parts.push({ x:(k - 3) * W / 7, y:0, z:z0 + base * 0.91, w:W / 7 * 0.78, l:L, h:base * 0.18, color:RACK_COLORS.wood });
  const goods = height - base;
  if (goods <= 0) return parts;
  const per = load.cartonsPerLayer ?? 0;
  if (per < 1 || load.cartons < 1 || load.cartons > 200 || per > 100) {
    parts.push({ x:0, y:0, z:z0 + base + goods / 2, w:W * 0.98, l:L * 0.98, h:goods, color:RACK_COLORS.carton });
    return parts;
  }
  const cols = Math.ceil(Math.sqrt(per)), rows = Math.ceil(per / cols), layers = Math.ceil(load.cartons / per), layer = goods / layers;
  let cw = mm(load.cartonLengthMm) || W / cols, cl = mm(load.cartonWidthMm) || L / rows;
  if (cw * cols > W || cl * rows > L) [cw, cl] = [cl, cw];
  cw = Math.min(cw, W / cols); cl = Math.min(cl, L / rows);
  for (let k = 0; k < load.cartons; k++) {
    const n = k % per, level = Math.floor(k / per);
    const x = (n % cols + 0.5 - cols / 2) * cw, y = (Math.floor(n / cols) + 0.5 - rows / 2) * cl;
    const z = z0 + base + (level + 0.5) * layer;
    // Alternate shades and a small gap per layer so two layers on one base read as two.
    parts.push({ x, y, z, w:cw * 0.97, l:cl * 0.97, h:layer * 0.84, color:level % 2 ? RACK_COLORS.cartonAlt : RACK_COLORS.carton });
    parts.push({ x, y, z:z + layer * 0.425, w:cw * 0.12, l:cl * 0.975, h:layer * 0.02, color:RACK_COLORS.tape });
  }
  return parts;
}
