import type { ReactNode } from 'react';
import { Select, Tag } from '@shared/ui';
import { useHasPermission } from '@shared/hooks';
import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import type { Location, Warehouse } from '../warehouse-stock/api';
import { BinInventory } from './BinInventory';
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
      <div className="rack-cell-head"><strong>{location.code}</strong><Tag>{load ? 'Có hàng' : 'Ô trống'}</Tag></div>
      <BinInventory key={location.id} warehouseId={warehouse.id} location={location} />
      <dl>
        {load ? <>
          <dt>Lô</dt><dd>{load.lot}</dd>
          <dt>Số {packaging} nguyên</dt><dd>{load.cartons}</dd>
          <dt>Đã dùng</dt><dd>{load.occupiedVolumeMm3 ? (Number(load.occupiedVolumeMm3)/1e9).toLocaleString('vi-VN',{maximumFractionDigits:6})+' m³' : 'Chưa rõ kích thước'}</dd>
          <dt>Tối đa theo thể tích</dt><dd>{load.maxQuantityBase ?? '—'} {load.baseUnit}</dd>
          <dt>Còn chứa được</dt><dd>{load.remainingQuantityBase ?? '—'} {load.baseUnit}</dd>
        </> : <>
          <dt>Cao dùng được</dt><dd>{Number(rack.heightMm)} mm</dd>
          <dt>Mặt đáy ô</dt><dd>{location.usableLengthMm} × {location.usableWidthMm} mm</dd>
        </>}
      </dl>
      <p className="text-sm text-text-secondary">Thể tích ô {(Number(location.usableLengthMm)*Number(location.usableWidthMm)*Number(rack.heightMm)/1e9).toLocaleString('vi-VN',{maximumFractionDigits:6})} m³. Sức chứa lý thuyết, cần kiểm tra cách xếp thực tế.</p>
      {children}
    </div>}
  </section>;
}
