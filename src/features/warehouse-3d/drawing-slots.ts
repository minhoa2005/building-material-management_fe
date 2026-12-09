import type { Layout, Zone } from './types';
import { freeSpotForCopy } from './slot-resize';

/** Lower-cased slot names and location codes already used in the warehouse: a slot name becomes a location code. */
export function takenSlotNames(layout: Layout, codes: string[]) {
  return new Set([...(layout.zones ?? []).flatMap(zone => zone.slots.map(slot => slot.name)), ...codes].map(name => name.toLocaleLowerCase('vi')));
}
/** First free `<zone>-NN` slot name. */
export function nextSlotName(zone: Zone, taken: ReadonlySet<string>) {
  for (let n = zone.slots.length + 1; ; n++) {
    const name = `${zone.name.trim()}-${String(n).padStart(2, '0')}`;
    if (!taken.has(name.toLocaleLowerCase('vi'))) return name;
  }
}
/** First free `Khu N` zone name. */
export function nextZoneName(layout: Layout) {
  const used = new Set((layout.zones ?? []).map(zone => zone.name.toLocaleLowerCase('vi')));
  for (let n = (layout.zones?.length ?? 0) + 1; ; n++) if (!used.has(`khu ${n}`)) return `Khu ${n}`;
}

export function isReceivingZone(layout: Layout, zone: Zone) {
  const name = (layout.functions?.find(fn => fn.id === zone.functionId)?.name ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return !/tap ket|cach ly|ky gui|giu ho/.test(name) && /nhan|receiving/.test(name);
}

export function fitReceivingSlots(layout: Layout, codes: string[]): Layout {
  const taken = takenSlotNames(layout, codes);
  const zones = layout.zones?.map(zone => {
    if (!isReceivingZone(layout, zone)) return zone;
    const links = new Set(zone.slots.map(slot => slot.locationId).filter(Boolean));
    if (links.size > 1) return zone; // The editor asks which existing location to keep on the drawing.
    const slot = zone.slots.find(item => item.locationId) ?? zone.slots[0] ?? {
      id: crypto.randomUUID(), name: nextSlotName({...zone, name: zone.name.slice(0, 44)}, taken),
    };
    taken.add(slot.name.toLocaleLowerCase('vi'));
    return {...zone, slots: [{...slot, x: 0, y: 0, width: zone.width, length: zone.length}]};
  });
  return {...layout, zones};
}

export function drawingSlots(layout?: Layout) {
  return (layout?.zones ?? []).flatMap(zone => zone.slots.map(slot => ({
    ...slot,
    value: slot.id,
    label: `${zone.name} / ${slot.name}`,
    zoneId: zone.id,
  })));
}

export function slotDesignPath(warehouseId: string, slotId: string, view?: string | null) {
  const params = new URLSearchParams({ slotId });
  if (view === '3d' || view === 'split') params.set('view', view);
  return `/warehouses/${warehouseId}/design?${params}`;
}

/** Opens the designer focused on one storage location: its linked slot, or the "draw a slot for it" mode. */
export function locationDesignPath(warehouseId: string, locationId: string) {
  return `/warehouses/${warehouseId}/design?${new URLSearchParams({ locationId })}`;
}

export function createSlotLocationPath(warehouseId: string, slotId: string, view?: string) {
  const params = new URLSearchParams({ warehouseId, slotId });
  if (view === '3d' || view === 'split') params.set('view', view);
  return `/warehouses/locations/create?${params}`;
}

/**
 * Copies the given slots in their own zones: same size and pallet plan, a new `<zone>-NN` name, no location and no
 * pallets, each placed on the first free spot beside its source. Slots with no room left are reported, not copied.
 */
export function duplicateSlots(layout: Layout, ids: ReadonlySet<string>, codes: string[]) {
  const taken = new Set(takenSlotNames(layout, codes));
  const created: string[] = [];
  const skipped: string[] = [];
  const zones = (layout.zones ?? []).map(zone => {
    let work = zone;
    for (const source of zone.slots.filter(slot => ids.has(slot.id))) {
      const spot = freeSpotForCopy(work, source);
      if (!spot) { skipped.push(source.name); continue; }
      const name = nextSlotName(work, taken);
      taken.add(name.toLocaleLowerCase('vi'));
      const copy = { id: crypto.randomUUID(), name, ...spot, ...(source.palletPlan ? { palletPlan: source.palletPlan } : {}) };
      created.push(copy.id);
      work = { ...work, slots: [...work.slots, copy] };
    }
    return work;
  });
  return { layout: { ...layout, zones }, created, skipped };
}
