import { DeleteOutlined } from '@ant-design/icons';
import { Button } from '@shared/ui';
import type { Location } from '../warehouse-stock/api';
import type { Layout } from './types';
import { cellsToDelete, wholeRacks } from './rack-cells';

type Props = { warehouse: { locations: Location[] }; ids: string[]; busy: boolean; onDelete: () => void };

/** 07/12/2026: the selected rack cells, what Delete removes with them and why it may be blocked. */
export function RackCellsDelete({ warehouse, ids, busy, onDelete }: Props) {
  const { cells, full } = cellsToDelete(warehouse.locations, ids);
  const picked = cells.filter(cell => ids.includes(cell.id));
  const above = cells.filter(cell => !ids.includes(cell.id));
  return <section className="rack-delete" aria-label="Xóa ô kệ">
    <p><strong>Đã chọn {picked.length} ô:</strong> {picked.map(cell => cell.code).join(', ')}</p>
    {above.length > 0 && <p>Xóa kèm {above.length} ô phía trên: {above.map(cell => cell.code).join(', ')}</p>}
    {full.length > 0 && <p className="rack-delete-blocked" role="status">Không xóa được: ô {full.map(cell => cell.code).join(', ')} đang có hàng.</p>}
    <Button size="sm" variant="danger-outline" leftIcon={<DeleteOutlined aria-hidden />} loading={busy} disabled={full.length > 0} onClick={onDelete}>
      Xóa {cells.length} ô (Delete)
    </Button>
    <p className="design-note">Giữ Ctrl hoặc Shift và bấm để chọn thêm ô. Ô đã từng chứa hàng hoặc có trong chứng từ chỉ có thể ngừng hoạt động.</p>
  </section>;
}

type SlotsProps = { layout: Layout; locations: Location[]; ids: string[]; busy: boolean; onDelete: () => void };

/** 07/12/2026: deleting cells of the 2D plan deletes the whole racks linked to them (every bay and tier), unless one holds stock. */
export function SlotsDelete({ layout, locations, ids, busy, onDelete }: SlotsProps) {
  const anchors = (layout.zones ?? []).flatMap(zone => zone.slots).filter(slot => ids.includes(slot.id))
    .map(slot => locations.find(row => row.id === slot.locationId)).filter((row): row is Location => !!row?.rack);
  const { codes, cells, full } = wholeRacks(locations, anchors.map(row => row.id));
  return <div className="rack-delete">
    {codes.length > 0 && <p>Xóa cả kệ {codes.join(', ')}: {cells.length} ô kệ, mọi khoang và tầng.</p>}
    {full.length > 0 && <p className="rack-delete-blocked" role="status">Không xóa được: ô {full.map(cell => cell.code).join(', ')} đang có hàng.</p>}
    <Button size="sm" variant="danger-outline" leftIcon={<DeleteOutlined aria-hidden />} loading={busy} disabled={full.length > 0} onClick={onDelete}>
      Xóa {ids.length} ô (Delete)
    </Button>
  </div>;
}
