import type { Location } from '../warehouse-stock/api';
import type { Layout, Slot } from './types';

/**
 * The rack cells a delete removes: each picked cell and every cell above it in the same bay (same rack code and bay,
 * higher level), sorted by code. `full` lists the ones holding stock; one such cell blocks the whole delete.
 */
export function cellsToDelete(locations: Location[], ids: string[]) {
  const picked = locations.filter(row => row.rack && ids.includes(row.id));
  const cells = locations.filter(row => row.rack && picked.some(cell =>
    cell.rack!.code === row.rack!.code && cell.rack!.bay === row.rack!.bay && row.rack!.level >= cell.rack!.level))
    .sort((a, b) => a.code.localeCompare(b.code));
  return { cells, full: cells.filter(cell => cell.contents) };
}

/**
 * 2D delete (user decision 07/12/2026): a drawing cell linked to a rack deletes the whole rack, every bay and tier
 * of the same rack code. `starts` is the lowest cell of each bay, enough for the server to delete the bay upwards.
 */
export function wholeRacks(locations: Location[], anchorIds: string[]) {
  const codes = new Set(locations.filter(row => row.rack && anchorIds.includes(row.id)).map(row => row.rack!.code));
  const cells = locations.filter(row => row.rack && codes.has(row.rack.code)).sort((a, b) => a.code.localeCompare(b.code));
  const lowest = new Map<string, Location>();
  for (const cell of cells) {
    const key = cell.rack!.code + '|' + cell.rack!.bay, current = lowest.get(key);
    if (!current || cell.rack!.level < current.rack!.level) lowest.set(key, cell);
  }
  return { codes: [...codes], cells, full: cells.filter(cell => cell.contents), starts: [...lowest.values()] };
}

/** Same rule as the server's locationTypeForFunction: a zone whose function names staging, quarantine, custody or receiving is not storage. */
export function storageZone(layout: Layout, functionId?: string) {
  const name = (layout.functions?.find(item => item.id === functionId)?.name ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
  return !['tap ket', 'cach ly', 'ky gui', 'giu ho', 'nhan'].some(word => name.includes(word));
}

/**
 * Splits the selection for "Tạo kệ": cells linked to an empty-rack storage location (ready), cells in a storage zone with no
 * location yet (pending: the draft is saved to create them first) and the rest with the reason. Bays follow the row order.
 */
export function rackCandidates(layout: Layout, locations: Location[], slotIds: string[]) {
  const ready: { slot: Slot; location: Location }[] = [], pending: Slot[] = [], skipped: string[] = [];
  for (const zone of layout.zones ?? []) for (const slot of zone.slots) {
    if (!slotIds.includes(slot.id)) continue;
    const location = locations.find(row => row.id === slot.locationId);
    if (!location) {
      if (slot.locationId) skipped.push(`${slot.name} (vị trí đã gắn không còn, hãy tải lại)`);
      else if (storageZone(layout, zone.functionId)) pending.push(slot);
      else skipped.push(`${slot.name} (khu ${zone.name} không phải khu lưu trữ)`);
    } else if (location.rack) skipped.push(`${slot.name} (đã thuộc kệ ${location.rack.code})`);
    else if (location.locationType !== 'STORAGE' || !location.isActive) skipped.push(`${slot.name} (không phải ô lưu trữ đang hoạt động)`);
    else ready.push({ slot, location });
  }
  // Bays follow the row: front to back, then left to right, in each zone's own axes.
  const order = (a: Slot, b: Slot) => Math.round(a.y * 10) - Math.round(b.y * 10) || a.x - b.x;
  const bays = [...ready.map(item => item.slot), ...pending].sort(order);
  return { ready, pending, skipped, bays };
}
