import { DeleteOutlined } from '@ant-design/icons';
import { Button, Input } from '@shared/ui';
import { FunctionsEditor } from './ZonesPanel';
import { area, type Layout } from './types';

const QUICK_STEPS = [-1, -0.5, 0.5, 1];
const fmt = (value: number) => value.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
export const edgeLengthOf = (layout: Layout, index: number) => {
  const a = layout.points[index], b = layout.points[(index + 1) % layout.points.length];
  return a && b ? Math.round(Math.hypot(b.x - a.x, b.y - a.y) * 1000) / 1000 : 0;
};

/** While the outline is open: add an edge by length and angle, or close it. */
export function OutlineDraft({ layout, length, angle, onLength, onAngle, onAppend, onClose, editable }: {
  layout: Layout; length: number; angle: number; onLength: (value: number) => void; onAngle: (value: number) => void;
  onAppend: () => void; onClose: () => void; editable: boolean;
}) {
  return (
    <section className="design-section">
      <h3>Đường bao đang vẽ · {layout.points.length} đỉnh</h3>
      <p className="design-note">Bấm lên lưới để đặt từng đỉnh, bấm lại đỉnh đầu tiên để khép kín. Hoặc nhập từng cạnh theo kích thước bên dưới.</p>
      <fieldset disabled={!editable} className="design-form">
        <div className="design-grid-2">
          <label>Chiều dài cạnh (m)<input type="number" min="0.01" step="any" value={Number.isNaN(length) ? '' : length}
            onChange={e => onLength(e.target.value === '' ? Number.NaN : Number(e.target.value))} /></label>
          <label>Góc cạnh (độ)<input type="number" step="1" value={angle} onChange={e => onAngle(Number(e.target.value))} /></label>
        </div>
        <p className="design-note">Góc 0° hướng sang phải, 90° hướng lên.</p>
        <div className="warehouse3d-actions">
          <Button variant="outline" disabled={layout.points.length >= 100} onClick={onAppend}>Thêm cạnh theo kích thước</Button>
          <Button disabled={layout.points.length < 3} onClick={onClose}>Khép kín mặt bằng</Button>
        </div>
      </fieldset>
    </section>
  );
}

/** One wall: exact length with quick nudges. */
export function EdgeDetails({ edge, length, current, onLength, onApply, onClear, editable }: {
  edge: number; length: number; current: number; onLength: (value: number) => void; onApply: (value: number) => void; onClear: () => void; editable: boolean;
}) {
  return (
    <section className="design-section" aria-label="Chỉnh độ dài cạnh đang chọn">
      <div className="design-section-head"><h3>Cạnh T{edge + 1} · {fmt(current)} m</h3><Button size="sm" variant="ghost" onClick={onClear}>Bỏ chọn cạnh</Button></div>
      <fieldset disabled={!editable} className="design-form">
        <label>Độ dài cạnh đang chọn (m)<input type="number" min="0.01" max="1000" step="any" value={Number.isNaN(length) ? '' : length}
          onChange={e => onLength(e.target.value === '' ? Number.NaN : Number(e.target.value))}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onApply(length); } }} /></label>
        <div className="warehouse3d-actions">
          {QUICK_STEPS.map(delta => (
            <Button key={delta} size="sm" variant="outline" aria-label={`Nhanh ${delta > 0 ? '+' : ''}${delta} m`} disabled={current + delta < 0.01}
              onClick={() => onApply(Math.round((current + delta) * 1000) / 1000)}>{delta > 0 ? `+${delta}` : delta} m</Button>
          ))}
        </div>
        <Button onClick={() => onApply(length)}>Cập nhật độ dài cạnh</Button>
        <p className="design-note">Có thể kéo thẳng cạnh trên sơ đồ để dời cả bức tường.</p>
      </fieldset>
    </section>
  );
}

/** Door on a wall: the wall comes from the canvas click or the select, the offset from the wall start. */
export function DoorForm({ layout, edge, onEdge, offset, onOffset, width, onWidth, height, onHeight, onAdd, editable }: {
  layout: Layout; edge: number; onEdge: (edge: number) => void; offset: string; onOffset: (value: string) => void;
  width: number; onWidth: (value: number) => void; height: number; onHeight: (value: number) => void; onAdd: () => void; editable: boolean;
}) {
  return (
    <section className="design-section">
      <h3>Thêm cửa nhập / xuất</h3>
      <p className="design-note">{edge < 0 ? 'Bấm vào một bức tường trên sơ đồ, hoặc chọn tường bên dưới.' : `Nét đứt xanh trên tường ${edge + 1} là vị trí cửa dự kiến.`}</p>
      <fieldset disabled={!editable} className="design-form">
        <label>Chọn cạnh tường<select value={edge} onChange={e => onEdge(Number(e.target.value))}>
          <option value={-1}>Chưa chọn tường</option>
          {layout.points.map((_, i) => <option key={i} value={i}>Tường {i + 1}, {fmt(edgeLengthOf(layout, i))} m</option>)}
        </select></label>
        <label>Cách đầu cạnh (m)<Input inputMode="decimal" value={offset} onChange={e => onOffset(e.target.value)} placeholder="Ví dụ: 1,25" /></label>
        <div className="design-grid-2">
          <label>Rộng cửa (m)<input type="number" min="0.1" step="any" value={width} onChange={e => onWidth(Number(e.target.value))} /></label>
          <label>Cao cửa (m)<input type="number" min="0.1" step="any" value={height} onChange={e => onHeight(Number(e.target.value))} /></label>
        </div>
        <Button disabled={edge < 0} onClick={onAdd}>Thêm cửa</Button>
      </fieldset>
    </section>
  );
}

type OverviewProps = {
  layout: Layout; editable: boolean; onHeight: (height: number) => void; onChange: (layout: Layout) => boolean;
  onEdge: (edge: number) => void; onZone: (zoneId: string) => void; onDeleteDoor: (index: number) => void;
  /** The floor itself is selected: show its size and walls, not the zones and function catalogue. */
  floorOnly?: boolean;
};
/** Nothing selected: the warehouse's own dimensions, walls, doors, zones and function catalogue. */
export function WarehouseOverview({ layout, editable, onHeight, onChange, onEdge, onZone, onDeleteDoor, floorOnly = false }: OverviewProps) {
  const functionName = (id: string) => layout.functions?.find(f => f.id === id)?.name ?? 'Chưa gán chức năng';
  const xs = layout.points.map(p => p.x), ys = layout.points.map(p => p.y);
  const perimeter = layout.points.reduce((sum, _, i) => sum + edgeLengthOf(layout, i), 0);
  return (
    <>
      {floorOnly && (
        <section className="design-section" aria-label="Kích thước mặt bằng">
          <h3>Kích thước mặt bằng</h3>
          <dl className="design-facts">
            <dt>Diện tích</dt><dd>{fmt(area(layout.points))} m²</dd>
            <dt>Chu vi</dt><dd>{fmt(perimeter)} m</dd>
            <dt>Khung bao</dt><dd>{fmt(Math.max(...xs) - Math.min(...xs))} × {fmt(Math.max(...ys) - Math.min(...ys))} m</dd>
            <dt>Số đỉnh</dt><dd>{layout.points.length}</dd>
          </dl>
          <p className="design-note">Ở chế độ Chỉnh sửa: kéo đỉnh hoặc tường trên sơ đồ, chọn một tường bên dưới để nhập độ dài chính xác, phím mũi tên đẩy tường đang chọn.</p>
        </section>
      )}
      <section className="design-section">
        <h3>Kho</h3>
        <fieldset disabled={!editable} className="design-form">
          <div className="design-grid-2">
            <label>Chiều cao tường (m)<input type="number" min="0.1" max="100" step="any" value={layout.height}
              onChange={e => { const height = Number(e.target.value); if (height > 0) onHeight(height); }} /></label>
            <label>Giới hạn xếp hàng (m)<input type="number" min="0.01" max={layout.height} step="any" value={layout.maxStackHeight ?? layout.height}
              onChange={e => onChange({ ...layout, maxStackHeight: Number(e.target.value) })} /></label>
          </div>
        </fieldset>
      </section>

      {!floorOnly && <section className="design-section">
        <h3>Khu vực ({layout.zones?.length ?? 0})</h3>
        {layout.zones?.length ? <ul className="design-rows">{layout.zones.map(zone => <li key={zone.id}>
          <Button variant="ghost" className="design-row" aria-label={`${zone.name}, ${zone.width} × ${zone.length} m, ${functionName(zone.functionId)} · ${zone.slots.length} ô`} onClick={() => onZone(zone.id)}>
            <span className="design-row-main"><span className="design-swatch" style={{ background: zone.color }} aria-hidden />{zone.name}</span>
            <span className="tabular-nums">{zone.width} × {zone.length} m</span>
            <span className={zone.functionId ? 'design-row-muted' : 'design-row-warn'}>{functionName(zone.functionId)} · {zone.slots.length} ô</span>
          </Button></li>)}</ul>
          : <p className="design-empty">Chưa có khu vực. Dùng <strong>Vẽ khu vực</strong> ở cột công cụ.</p>}
      </section>}

      <section className="design-section">
        <h3>Tường ({layout.points.length}) · {fmt(area(layout.points))} m²</h3>
        <ul className="design-rows">{layout.points.map((_, i) => <li key={i}>
          <Button variant="ghost" className="design-row" aria-label={`Tường T${i + 1}, ${fmt(edgeLengthOf(layout, i))} m`} onClick={() => onEdge(i)}>
            <span className="design-row-main">T{i + 1}</span><span className="tabular-nums">{fmt(edgeLengthOf(layout, i))} m</span>
            <span className="design-row-muted">{layout.doors.filter(door => door.edge === i).length || ''}{layout.doors.some(door => door.edge === i) ? ' cửa' : ''}</span>
          </Button></li>)}</ul>
      </section>

      <section className="design-section">
        <h3>Cửa ({layout.doors.length})</h3>
        {layout.doors.length ? <ul className="design-rows">{layout.doors.map((door, i) => (
          <li key={i} className="design-row-static">
            <span className="design-row-main">Cửa {i + 1}</span>
            <span className="tabular-nums">Tường {door.edge + 1}, {door.width} × {door.height} m</span>
            {editable && <Button size="sm" variant="ghost" aria-label={`Xóa cửa ${i + 1}`} leftIcon={<DeleteOutlined aria-hidden />} onClick={() => onDeleteDoor(i)}>Xóa</Button>}
          </li>))}</ul>
          : <p className="design-empty">Chưa có cửa. Dùng <strong>Đặt cửa</strong> ở cột công cụ.</p>}
      </section>

      {!floorOnly && <FunctionsEditor layout={layout} editable={editable} onChange={onChange} />}
    </>
  );
}
