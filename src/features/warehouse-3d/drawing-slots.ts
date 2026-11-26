import type { Layout, Zone } from './types';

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
