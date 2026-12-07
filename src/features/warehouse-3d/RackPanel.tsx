import type { ReactNode } from 'react';
import { Select, Tag } from '@shared/ui';
import { useHasPermission } from '@shared/hooks';
import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import type { Location, Warehouse } from '../warehouse-stock/api';
import { AddRackTier } from './AddRackTier';

type Props = {
  warehouse: Warehouse & { locations: Location[] };
  /** The cell (tier × bay) the user is on. */
  location: Location;
  /** False when only the rack was chosen (a column on the 2D plan): the cell details stay hidden. */
  cellSelected: boolean;
  onSelect: (locationId: string) => void;
  /** Hides "Thêm tầng" while another task (e.g. choosing a move destination) is running. */
  hideAddTier?: boolean;
  children?: ReactNode;
};

/**
 * 07/12/2026: one compact panel for the selected rack. Rack code, selected tier and "Thêm tầng" first;
 * the cell code, empty/occupied state and pallet facts only when a cell is selected.
 */
export function RackPanel({ warehouse, location, cellSelected, onSelect, hideAddTier, children }: Props) {
  const packaging = usePackagingUnit().name.toLocaleLowerCase('vi');
  const canAddTier = useHasPermission('warehouse_location:create');
  const rack = location.rack!;
  const tiers = warehouse.locations.filter(row => row.rack?.code === rack.code && row.rack.bay === rack.bay)
    .sort((a, b) => a.rack!.level - b.rack!.level);
  const load = location.contents;
  return <section className="rack-panel" aria-label={`Kệ ${rack.code}`}>
    <div className="rack-panel-head">
      <h2>Kệ {rack.code}</h2>
      {canAddTier && !hideAddTier && <AddRackTier key={rack.code} warehouse={warehouse} rackCode={rack.code} onCreated={onSelect} />}
    </div>
    <label>Tầng đang chọn
      <Select aria-label="Tầng đang chọn" value={location.id} onChange={value => onSelect(String(value))}
        options={tiers.map(row => ({ value: row.id, label: `Tầng ${row.rack!.level}` }))} />
    </label>
    {cellSelected && <div className="rack-cell" aria-live="polite">
      <div className="rack-cell-head"><strong>{location.code}</strong><Tag>{load ? 'Có pallet' : 'Ô trống'}</Tag></div>
      <dl>
        {load ? <>
          <dt>Lô</dt><dd>{load.lot}</dd>
          <dt>Số {packaging} nguyên</dt><dd>{load.cartons}</dd>
          {!!load.cartonsPerLayer && <><dt>Cách xếp</dt><dd>{Math.ceil(load.cartons / load.cartonsPerLayer)} lớp × {load.cartonsPerLayer} {packaging}</dd></>}
          <dt>Pallet gồm đế</dt><dd>{load.lengthMm} × {load.widthMm} × {load.heightMm} mm</dd>
        </> : <>
          <dt>Cao dùng được</dt><dd>{Number(rack.heightMm) - Number(rack.liftMm)} mm</dd>
          <dt>Mặt đáy ô</dt><dd>{location.usableLengthMm} × {location.usableWidthMm} mm</dd>
        </>}
      </dl>
      {children}
    </div>}
  </section>;
}
