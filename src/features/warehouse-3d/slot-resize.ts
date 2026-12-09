import type { Point, Slot, Zone } from './types';

/** Which slot sides a resize handle moves: -1 = left/bottom edge, 1 = right/top edge, 0 = unchanged. */
export type SlotHandle = { sx: -1 | 0 | 1; sy: -1 | 0 | 1 };
export type SlotRect = Pick<Slot, 'x' | 'y' | 'width' | 'length'>;

export const SLOT_HANDLES: SlotHandle[] = [
  { sx: -1, sy: 0 }, { sx: 1, sy: 0 }, { sx: 0, sy: -1 }, { sx: 0, sy: 1 },
  { sx: -1, sy: -1 }, { sx: 1, sy: -1 }, { sx: 1, sy: 1 }, { sx: -1, sy: 1 },
];
export const MIN_SLOT_SIZE = 0.1;
const STEP = 0.01;
const snap = (value: number) => Math.round(Math.round(value / STEP) * STEP * 1000) / 1000;

/** Local (zone axis) position of a handle, so it can be drawn on the slot outline. */
export function handlePoint(rect: SlotRect, handle: SlotHandle): Point {
  return { x: rect.x + rect.width * (handle.sx + 1) / 2, y: rect.y + rect.length * (handle.sy + 1) / 2 };
}

/**
 * Resizes a slot by dragging one handle a world-space distance. The opposite side stays fixed,
 * sizes snap to 1 cm, never drop below 10 cm and never leave the zone.
 */
export function resizeSlot(zone: Pick<Zone, 'width' | 'length' | 'rotation'>, slot: SlotRect, handle: SlotHandle, delta: Point): SlotRect {
  const r = (zone.rotation * Math.PI) / 180;
  const local = { x: delta.x * Math.cos(r) + delta.y * Math.sin(r), y: -delta.x * Math.sin(r) + delta.y * Math.cos(r) };
  const axis = (start: number, size: number, side: number, move: number, limit: number) => {
    if (side > 0) return { start, size: snap(Math.min(limit - start, Math.max(MIN_SLOT_SIZE, size + move))) };
    if (side < 0) {
      const end = start + size;
      const next = snap(Math.max(0, Math.min(end - MIN_SLOT_SIZE, start + move)));
      return { start: next, size: Math.round((end - next) * 1000) / 1000 };
    }
    return { start, size };
  };
  const x = axis(slot.x, slot.width, handle.sx, local.x, zone.width);
  const y = axis(slot.y, slot.length, handle.sy, local.y, zone.length);
  return { x: x.start, y: y.start, width: x.size, length: y.size };
}

type Box = { x: number; y: number; width: number; length: number };
const overlaps = (a: Box, b: Box) => a.x < b.x + b.width - 1e-7 && b.x < a.x + a.width - 1e-7 && a.y < b.y + b.length - 1e-7 && b.y < a.y + a.length - 1e-7;
const inside = (zone: Pick<Zone, 'width' | 'length'>, box: Box) => box.x >= -1e-7 && box.y >= -1e-7 && box.x + box.width <= zone.width + 1e-7 && box.y + box.length <= zone.length + 1e-7;
const round3 = (value: number) => Math.round(value * 1000) / 1000;

/**
 * Where a copy of `source` fits in its zone without covering another slot: right beside it, then below, left, above,
 * then the first free spot scanning the zone row by row (10 cm steps). Null when the zone has no room for that size.
 */
export function freeSpotForCopy(zone: Pick<Zone, 'width' | 'length' | 'slots'>, source: Box): Box | null {
  const size = { width: source.width, length: source.length };
  const free = (x: number, y: number) => {
    const box = { x: round3(x), y: round3(y), ...size };
    return inside(zone, box) && !zone.slots.some(slot => overlaps(box, slot)) ? box : null;
  };
  const beside = [
    [source.x + source.width, source.y], [source.x, source.y + source.length],
    [source.x - source.width, source.y], [source.x, source.y - source.length],
  ];
  for (const [x, y] of beside) { const box = free(x, y); if (box) return box; }
  const step = 0.1;
  for (let y = 0; y + size.length <= zone.length + 1e-7; y += step)
    for (let x = 0; x + size.width <= zone.width + 1e-7; x += step) { const box = free(x, y); if (box) return box; }
  return null;
}

/**
 * Resizes a zone by one of its 8 handles (world-space drag). The opposite side stays put, sizes use a 1 cm grid,
 * never drop below 10 cm and never cut through a slot; slots keep their place on the floor.
 */
export function resizeZone(zone: Zone, handle: SlotHandle, delta: Point, fullZoneSlot = false): Zone {
  const r = (zone.rotation * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  const local = { x: delta.x * c + delta.y * s, y: -delta.x * s + delta.y * c };
  const cm = (value: number) => Math.round(value * 100) / 100;
  const axis = (size: number, side: number, move: number, lo: number, hi: number) => {
    if (side > 0) return { start: 0, end: cm(Math.max(hi, MIN_SLOT_SIZE, size + move)) };
    if (side < 0) return { start: cm(Math.min(lo, size - MIN_SLOT_SIZE, move)), end: size };
    return { start: 0, end: size };
  };
  const slots = fullZoneSlot ? [] : zone.slots;
  const x = axis(zone.width, handle.sx, local.x, Math.min(...slots.map(slot => slot.x)), Math.max(...slots.map(slot => slot.x + slot.width)));
  const y = axis(zone.length, handle.sy, local.y, Math.min(...slots.map(slot => slot.y)), Math.max(...slots.map(slot => slot.y + slot.length)));
  const fix = (value: number) => Math.round(value * 1000) / 1000;
  return {
    ...zone,
    x: fix(zone.x + x.start * c - y.start * s),
    y: fix(zone.y + x.start * s + y.start * c),
    width: fix(x.end - x.start),
    length: fix(y.end - y.start),
    slots: fullZoneSlot ? zone.slots.map(slot => ({...slot, x: 0, y: 0, width: fix(x.end - x.start), length: fix(y.end - y.start)})) : x.start || y.start ? slots.map(slot => ({ ...slot, x: fix(slot.x - x.start), y: fix(slot.y - y.start) })) : slots,
  };
}

const round2 = (value: number) => Math.round(value * 100) / 100;
/**
 * Moves several slots by one shift. `delta` is a world-space drag unless `local` is set (arrow keys use the zone's
 * own axes). Each zone's shift is clamped so every selected slot in it stays inside, so the group keeps its shape.
 */
export function moveSlotGroup(zones: Zone[], ids: ReadonlySet<string>, delta: Point, local = false) {
  const positions = new Map<string, Point>();
  for (const zone of zones) {
    const members = zone.slots.filter(slot => ids.has(slot.id));
    if (!members.length) continue;
    const r = (zone.rotation * Math.PI) / 180;
    let dx = local ? delta.x : delta.x * Math.cos(r) + delta.y * Math.sin(r);
    let dy = local ? delta.y : -delta.x * Math.sin(r) + delta.y * Math.cos(r);
    dx = Math.min(Math.max(dx, ...members.map(s => -s.x)), ...members.map(s => zone.width - s.width - s.x));
    dy = Math.min(Math.max(dy, ...members.map(s => -s.y)), ...members.map(s => zone.length - s.length - s.y));
    for (const slot of members) positions.set(slot.id, { x: round2(slot.x + dx), y: round2(slot.y + dy) });
  }
  return positions;
}

/**
 * 08/12/2026: turns the selected slots of each zone a quarter turn (counter-clockwise in the zone's axes) about the
 * centre of that zone's selection, so a rack row becomes a column. Each slot swaps width and length; its pallets turn
 * with it. The group is then shifted back inside the zone; a zone whose turned group is larger than the zone is left
 * as it was and named in `tooLarge`.
 */
export function rotateSlotGroup(zones: Zone[], ids: ReadonlySet<string>) {
  const tooLarge: string[] = [];
  let changed = false;
  const next = zones.map(zone => {
    const members = zone.slots.filter(slot => ids.has(slot.id));
    if (!members.length) return zone;
    const gx = (Math.min(...members.map(s => s.x)) + Math.max(...members.map(s => s.x + s.width))) / 2;
    const gy = (Math.min(...members.map(s => s.y)) + Math.max(...members.map(s => s.y + s.length))) / 2;
    const turned = new Map(members.map(slot => {
      const cx = slot.x + slot.width / 2, cy = slot.y + slot.length / 2;
      const ncx = gx - (cy - gy), ncy = gy + (cx - gx);
      const pallets = slot.pallets?.map(pallet => ({ ...pallet, x: round3(slot.length - pallet.y - pallet.length), y: pallet.x, width: pallet.length, length: pallet.width }));
      return [slot.id, { ...slot, x: ncx - slot.length / 2, y: ncy - slot.width / 2, width: slot.length, length: slot.width, ...(pallets && { pallets }) }];
    }));
    const rows = [...turned.values()];
    const minX = Math.min(...rows.map(s => s.x)), maxX = Math.max(...rows.map(s => s.x + s.width));
    const minY = Math.min(...rows.map(s => s.y)), maxY = Math.max(...rows.map(s => s.y + s.length));
    if (maxX - minX > zone.width + 1e-6 || maxY - minY > zone.length + 1e-6) { tooLarge.push(zone.name); return zone; }
    const dx = minX < 0 ? -minX : maxX > zone.width ? zone.width - maxX : 0;
    const dy = minY < 0 ? -minY : maxY > zone.length ? zone.length - maxY : 0;
    changed = true;
    return { ...zone, slots: zone.slots.map(slot => {
      const item = turned.get(slot.id);
      return item ? { ...item, x: round3(item.x + dx), y: round3(item.y + dy) } : slot;
    }) };
  });
  return { zones: next, tooLarge, changed };
}
