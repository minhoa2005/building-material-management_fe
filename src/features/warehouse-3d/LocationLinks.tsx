import { Link } from 'react-router-dom';
import { Button } from '@shared/ui';
import type { Location } from '../warehouse-stock/api';
import type { drawingSlots } from './drawing-slots';

type DrawnSlot = ReturnType<typeof drawingSlots>[number];
type Props = {
  locations: Location[];
  zones: { id: string; name: string }[];
  byLocation: Map<string, DrawnSlot[]>;
  unlinked: DrawnSlot[];
  current?: DrawnSlot;
  target: string;
  canAssign: boolean;
  busy: boolean;
  open: boolean;
  onSlot: (slot: DrawnSlot) => void;
  onLink: (slotId: string, locationId: string) => void;
  onPlace: (locationId: string) => void;
};

/**
 * Storage locations of this warehouse grouped by the zone their slot sits in, each zone also listing its slots
 * that still have no location; locations without any slot come last.
 */
export function LocationLinks({ locations, zones, byLocation, unlinked, current, target, canAssign, busy, open, onSlot, onLink, onPlace }: Props) {
  const slotLink = (slot: DrawnSlot) => (
    <Button key={slot.id} size="sm" variant="link" className="design-inline-link" onClick={() => onSlot(slot)}>{slot.name}</Button>
  );
  const zoneOf = (location: Location) => byLocation.get(location.id)?.[0]?.zoneId;
  const row = (location: Location, slotsInZone?: DrawnSlot[]) => (
    <li key={location.id} className="design-location">
      <Link className="design-link" to={`/warehouses/locations/${location.id}`} target="_blank" rel="noreferrer">
        {location.code} · {location.name}
      </Link>
      {!location.isActive && <span className="design-row-muted">Ngừng hoạt động</span>}
      <div>{slotsInZone?.length ? slotsInZone.map(slotLink) : <span className="design-row-muted">Chưa gán ô</span>}</div>
      {canAssign && location.isActive && (
        <div className="warehouse3d-actions">
          {current && current.locationId !== location.id && (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => onLink(current.id, location.id)}>
              Gán vào ô đang chọn ({current.label})
            </Button>
          )}
          {!byLocation.has(location.id) && target !== location.id && (
            <Button size="sm" variant="outline" onClick={() => onPlace(location.id)}>Vẽ ô cho vị trí này</Button>
          )}
        </div>
      )}
    </li>
  );
  const withoutSlot = locations.filter(location => !byLocation.has(location.id));
  return (
    <details className="design-disclosure warehouse3d-location-list" open={open || undefined}>
      <summary>Danh sách vị trí ({locations.length}, {byLocation.size} đã gán ô)</summary>
      {!locations.length && <p className="design-empty">Kho chưa có vị trí lưu trữ.</p>}
      {zones.map(zone => {
        const linked = locations.filter(location => zoneOf(location) === zone.id);
        const waiting = unlinked.filter(slot => slot.zoneId === zone.id);
        if (!linked.length && !waiting.length) return null;
        return (
          <section key={zone.id} className="design-location-group" aria-label={`Vị trí trong ${zone.name}`}>
            <h3 className="design-subtitle">{zone.name} <span className="design-row-muted">· {linked.length} vị trí{waiting.length ? `, ${waiting.length} ô chưa gán` : ''}</span></h3>
            {!!linked.length && <ul className="design-rows">{linked.map(location => row(location, byLocation.get(location.id)?.filter(slot => slot.zoneId === zone.id)))}</ul>}
            {!!waiting.length && (
              <p className="design-location-open">
                <span className="design-row-warn">Ô chưa gán vị trí:</span> {waiting.map(slotLink)}
              </p>
            )}
          </section>
        );
      })}
      {!!withoutSlot.length && (
        <section className="design-location-group" aria-label="Vị trí chưa có ô trên bản vẽ">
          <h3 className="design-subtitle">Chưa có ô trên bản vẽ <span className="design-row-muted">· {withoutSlot.length} vị trí</span></h3>
          <ul className="design-rows">{withoutSlot.map(location => row(location))}</ul>
        </section>
      )}
    </details>
  );
}
