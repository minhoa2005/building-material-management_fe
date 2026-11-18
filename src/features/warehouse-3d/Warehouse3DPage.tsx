import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Alert, Button, Input } from '@shared/ui';
import { useHasPermission } from '@shared/hooks';
import { useWarehouseDetailQuery, type Location, type Warehouse } from '../warehouse-stock/api';
import { useSaveWarehouseLayoutMutation } from './api';
import { Scene } from './Scene';
import { PlanCanvas } from './PlanCanvas';
import { PalletPlacement } from './PalletPlacement';
import { findPallet, placePallet, type PalletSelection } from './pallet-placement';
import { layoutProblem } from './validation';
import { ZonesPanel, type DrawnRect, type DrawnSlot } from './ZonesPanel';
import { applicationIssues, containmentIssues, heightWarnings, resizeEdge } from './layout-geometry';
import { area, type Layout, type Point } from './types';
import './warehouse3d.css';

const QUICK_STEPS = [-1, -0.5, 0.5, 1];
const round3 = (value: number) => Math.round(value * 1000) / 1000;

function normalizeLayout(next: Layout): Layout {
  if (!next.points.length) return next;
  const minX = Math.min(...next.points.map((p) => p.x));
  const minY = Math.min(...next.points.map((p) => p.y));
  const shiftX = minX < 0 ? round3(-minX) : 0;
  const shiftY = minY < 0 ? round3(-minY) : 0;
  if (shiftX === 0 && shiftY === 0) return next;
  return {
    ...next,
    points: next.points.map((p) => ({
      x: round3(p.x + shiftX) || 0,
      y: round3(p.y + shiftY) || 0,
    })),
    zones: next.zones?.map((z) => ({
      ...z,
      x: round3(z.x + shiftX) || 0,
      y: round3(z.y + shiftY) || 0,
    })),
  };
}

function edgeLength(points: Point[], index: number, closed: boolean): number | null {
  const count = closed ? points.length : Math.max(0, points.length - 1);
  if (index < 0 || index >= count) return null;
  const a = points[index];
  const b = points[(index + 1) % points.length];
  if (!a || !b) return null;
  return Math.round(Math.hypot(b.x - a.x, b.y - a.y) * 1000) / 1000;
}

function Editor({
  warehouse,
}: {
  warehouse: Warehouse & { locations: Location[]; layout3d?: Layout; layout3dApplied?: Layout; layout3dAppliedAt?: string };
}) {
  const navigate = useNavigate();
  const editable = useHasPermission('warehouse_location:update');
  const [layout, setLayout] = useState<Layout>(
    warehouse.layout3d ?? { points: [], height: Number(warehouse.clearHeightMm) / 1000 || 4, doors: [] },
  );
  const [closed, setClosed] = useState(!!warehouse.layout3d);
  const [history, setHistory] = useState<{ layout: Layout; closed: boolean }[]>([]);
  const [stamp, setStamp] = useState(warehouse.updatedAt);
  const [mode, setMode] = useState<'2d' | '3d' | 'split'>('2d');
  const [showWalls, setShowWalls] = useState(true);
  const [length, setLength] = useState(5);
  const [angle, setAngle] = useState(0);
  const [edge, setEdge] = useState(-1);
  const [params]=useSearchParams();
  const requestedSlot=params.get('slotId');
  const initialZone=warehouse.layout3d?.zones?.find(zone=>zone.slots.some(slot=>slot.id===requestedSlot));
  const [selectedSlot,setSelectedSlot]=useState(initialZone&&requestedSlot?requestedSlot:'new');
  const [panel, setPanel] = useState<'floor' | 'zones'>(initialZone?'zones':'floor');
  const [selectedZone, setSelectedZone] = useState(initialZone?.id??'');
  const [selectedPallet, setSelectedPallet] = useState<PalletSelection>();
  const [drawingSlot, setDrawingSlot] = useState('');
  const [drawnSlot, setDrawnSlot] = useState<DrawnSlot | null>(null);
  const [drawingZone, setDrawingZone] = useState(false);
  const [drawn, setDrawn] = useState<DrawnRect | null>(null);
  const [applied, setApplied] = useState(warehouse.layout3dApplied ? JSON.stringify(warehouse.layout3dApplied) : '');
  const [placingDoor, setPlacingDoor] = useState(false);
  const [offsetInput, setOffsetInput] = useState('0');
  const offset = /^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(offsetInput.trim())
    ? Number(offsetInput.trim().replace(',', '.'))
    : NaN;
  const [width, setWidth] = useState(2);
  const [doorHeight, setDoorHeight] = useState(3);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [dirty, setDirty] = useState(false);
  const [save, { isLoading }] = useSaveWarehouseLayoutMutation();

  const edgeCount = closed ? layout.points.length : Math.max(0, layout.points.length - 1);
  const hasSelectedEdge = edge >= 0 && edge < edgeCount;
  const currentEdgeLength = hasSelectedEdge ? edgeLength(layout.points, edge, closed) : null;

  const commit = (next: Layout, nextClosed = closed, keepEdge = false) => {
    const normalized = normalizeLayout(next);
    setHistory((old) => [...old.slice(-49), { layout, closed }]);
    setLayout(normalized);
    setClosed(nextClosed);
    if (!nextClosed) {
      if (!keepEdge) setEdge(-1);
      setPlacingDoor(false);
      setDrawingZone(false);
      setDrawingSlot('');
      setDrawnSlot(null);
      setDrawn(null);
    }
    const targetEdge = !nextClosed && !keepEdge ? -1 : edge;
    const syncedLength = edgeLength(normalized.points, targetEdge, nextClosed);
    if (syncedLength !== null) {
      setLength(syncedLength);
    } else if (targetEdge < 0) {
      // Keep user's draw length when no edge is selected.
    } else {
      setEdge(-1);
    }
    setDirty(true);
    setMessage('');
    setError('');
  };

  const selectEdge = (nextEdge: number) => {
    setEdge(nextEdge);
    const currentLen = edgeLength(layout.points, nextEdge, closed);
    if (currentLen !== null) {
      setLength(currentLen);
    }
  };

  const updateEdgeLength = (targetEdge: number, nextLength: number) => {
    if (!editable || isLoading) return;
    const resized = resizeEdge(layout.points, targetEdge, nextLength, closed);
    if (!resized) {
      setError('Cạnh phải có độ dài từ 0,01 đến 1000 m và nằm trong vùng 0–1000 m.');
      return;
    }
    const nextZones =
      resized.shift.x !== 0 || resized.shift.y !== 0
        ? layout.zones?.map((z) => ({
            ...z,
            x: Math.round((z.x + resized.shift.x) * 1000) / 1000,
            y: Math.round((z.y + resized.shift.y) * 1000) / 1000,
          }))
        : layout.zones;
    const nextDoors = layout.doors.map((door) =>
      door.edge === targetEdge && door.width <= nextLength
        ? { ...door, offset: Math.round(Math.min(door.offset, nextLength - door.width) * 1000) / 1000 }
        : door,
    );
    commit({ ...layout, points: resized.points, zones: nextZones, doors: nextDoors }, closed, true);
    setLength(Math.round(nextLength * 1000) / 1000);
  };

  const problem = closed ? layoutProblem(layout) : 'Khép kín mặt bằng để tiếp tục.';
  const spatialIssues = closed ? applicationIssues(layout) : [];
  const warnings = heightWarnings(layout);
  const canApply = editable && closed && !problem && !spatialIssues.length && !isLoading && applied !== JSON.stringify(layout);
  const editZones = (next: Layout) => {
    const issue = layoutProblem(next);
    if (issue) {
      setError(issue);
      return false;
    }
    const outside = containmentIssues(next);
    if (outside.length) {
      setError(outside.join(' '));
      return false;
    }
    commit(next);
    return true;
  };
  const selectPallet = (selection: PalletSelection) => {
    setSelectedPallet(selection);
    setSelectedZone(selection.zoneId);
    setSelectedSlot(selection.slotId);
  };
  const movePallet = (selection: PalletSelection, point: Point) => {
    if (!editable || isLoading) return false;
    const current = findPallet(layout, selection);
    if (!current) return false;
    if (current.pallet.x === point.x && current.pallet.y === point.y) return true;
    return editZones(placePallet(layout, selection, point));
  };
  const undo = () => {
    const previous = history.at(-1);
    if (!previous || !editable || isLoading) return;
    setLayout(previous.layout);
    setClosed(previous.closed);
    setHistory(history.slice(0, -1));
    const prevLen = edgeLength(previous.layout.points, edge, previous.closed);
    if (prevLen !== null) setLength(prevLen);
    else setEdge(-1);
    setDirty(true);
    setMessage('');
    setError('');
  };
  const canSave = editable && closed && dirty && !problem && !isLoading;
  const step = !closed ? 0 : problem ? 1 : mode === '3d' ? 3 : panel === 'zones' ? 2 : 1;
  const startZone = () => {
    setPanel('zones');
    if (mode === '3d') setMode('2d');
    setPlacingDoor(false);
    setSelectedZone('');
    setDrawingZone(true);
    setDrawingSlot('');
    setDrawn(null);
    setDrawnSlot(null);
  };
  const startSlot = (zoneId: string) => {
    setPanel('zones');
    if (mode === '3d') setMode('2d');
    setPlacingDoor(false);
    setDrawingZone(false);
    setDrawingSlot(zoneId);
    setSelectedZone(zoneId);
    setDrawn(null);
    setDrawnSlot(null);
  };
  const append = () => {
    const previous = layout.points.at(-1) ?? { x: 0, y: 0 };
    const next = {
      x: round3(previous.x + length * Math.cos((angle * Math.PI) / 180)),
      y: round3(previous.y + length * Math.sin((angle * Math.PI) / 180)),
    };
    if (!Number.isFinite(length) || length <= 0) {
      setError('Cạnh phải có chiều dài dương, tọa độ từ 0 đến 1000 m.');
      return;
    }
    const candidate = normalizeLayout({
      ...layout,
      points: layout.points.length ? [...layout.points, next] : [previous, next],
    });
    if (candidate.points.some((p) => p.x < 0 || p.y < 0 || p.x > 1000 || p.y > 1000)) {
      setError('Cạnh phải có chiều dài dương, tọa độ từ 0 đến 1000 m.');
      return;
    }
    commit(candidate, false);
  };
  const submit = async (apply = false) => {
    if (apply ? !canApply : !canSave) return;
    try {
      const result = await save({ id: warehouse.id, layout, expectedUpdatedAt: stamp, ...(apply && { apply: true }) }).unwrap();
      setStamp(result.data.updatedAt);
      setDirty(false);
      if (apply) setApplied(JSON.stringify(layout));
      setMessage(apply ? 'Đã áp dụng thiết kế kho.' : 'Đã lưu bản nháp thiết kế kho.');
      setError('');
    } catch (cause) {
      setError((cause as { data?: { message?: string } })?.data?.message ?? 'Không lưu được thiết kế. Dữ liệu đang vẽ vẫn được giữ lại.');
    }
  };

  const renderPlanCanvas = () => (
    <PlanCanvas
      selectedPallet={selectedPallet}
      onPalletSelect={selectPallet}
      onPalletMove={movePallet}
      onCancelRectangle={() => {
        setDrawn(null);
        setDrawnSlot(null);
        setDrawingZone(false);
        setDrawingSlot('');
      }}
      onStartZone={startZone}
      onStartSlot={() => startSlot(selectedZone)}
      drawingSlot={drawingSlot}
      pendingZone={drawn}
      pendingSlot={drawnSlot}
      onSlotRectangle={(zoneId, rect) => {
        setDrawnSlot({ zoneId, rect });
        setDrawingSlot('');
      }}
      onSlotMove={(zoneId, slotId, x, y) =>
        editZones({
          ...layout,
          zones: layout.zones?.map((zone) =>
            zone.id === zoneId
              ? { ...zone, slots: zone.slots.map((slot) => (slot.id === slotId ? { ...slot, x, y } : slot)) }
              : zone,
          ),
        })
      }
      drawingZone={drawingZone}
      selectedZone={selectedZone}
      onRectangle={(rect) => {
        setDrawn(rect);
        setDrawingZone(false);
      }}
      selectedSlot={selectedSlot}
      onZoneSelect={(id,slotId) => {
        setPanel('zones');
        setSelectedSlot(slotId??'new');
        setSelectedZone(id);
        setDrawn(null);
      }}
      onZoneMove={(id, x, y) =>
        editZones({
          ...layout,
          zones: layout.zones?.map((zone) => (zone.id === id ? { ...zone, x, y } : zone)),
        })
      }
      layout={layout}
      closed={closed}
      placingDoor={placingDoor}
      selectedEdge={edge}
      doorOffset={Number.isFinite(offset) ? offset : 0}
      doorWidth={width}
      onDoorPosition={(wall, position) => {
        selectEdge(wall);
        setOffsetInput(String(round3(position)));
        setPlacingDoor(false);
      }}
      onEdgeSelect={(wall) => {
        selectEdge(wall);
        setPlacingDoor(false);
      }}
      onWallMove={(nextPoints) => commit({ ...layout, points: nextPoints }, closed, true)}
      editable={editable && !isLoading}
      onPoint={(point) => commit({ ...layout, points: [...layout.points, point] }, false)}
      onSegment={(start, end) => commit({ ...layout, points: [start, end] }, false)}
      onMove={(index, point) =>
        commit({ ...layout, points: layout.points.map((p, i) => (i === index ? point : p)) }, closed, true)
      }
      onClose={() => commit(layout, true)}
    />
  );

  return (
    <main className="warehouse3d-page">
      <header className="warehouse3d-header">
        <div>
          <span>THIẾT KẾ KHO</span>
          <h1>{warehouse.name}</h1>
          <p>Vẽ mặt bằng 2D và xem mô hình 3D. Kích thước tính bằng mét.</p>
        </div>
        <div className="warehouse3d-actions">
          <Button
            variant="outline"
            onClick={() => {
              if (!dirty || window.confirm('Thiết kế có thay đổi chưa lưu. Bạn muốn rời trang?'))
                navigate('/warehouses/' + warehouse.id);
            }}
          >
            Về chi tiết kho
          </Button>
          {editable && (
            <Button className="warehouse3d-save" loading={isLoading} disabled={!canSave} onClick={() => void submit()}>
              Lưu bản nháp
            </Button>
          )}
          {editable && (
            <Button variant="outline" disabled={!canApply} onClick={() => void submit(true)}>
              Áp dụng thiết kế
            </Button>
          )}
        </div>
      </header>

      <ol className="warehouse3d-steps" aria-label="Các bước thiết kế">
        {['Vẽ đường bao', 'Cửa và kích thước', 'Khu vực và ô pallet', 'Kiểm tra và áp dụng'].map((label, index) => (
          <li key={label} aria-current={index === step ? 'step' : undefined} className={index < step ? 'complete' : ''}>
            <strong>{index + 1}</strong>
            <span>{label}</span>
          </li>
        ))}
      </ol>

      <div className="warehouse3d-guide" role="status">
        {!closed
          ? 'Bước 1: Bấm lần lượt quanh mép kho để vẽ, hoặc bấm chọn một cạnh (T1, T2…) để tăng/giảm độ dài. Đặt ít nhất 3 đỉnh rồi bấm điểm đầu để khép kín.'
          : problem
            ? problem
            : mode === '3d'
              ? 'Bước 4: Xoay kiểm tra mô hình, rồi bấm Lưu thiết kế.'
              : panel === 'zones'
                ? 'Bước 3: Chọn chức năng, vẽ khu vực và tạo các ô pallet. Các vùng không được chồng lấn.'
                : 'Bước 2: Bấm cạnh bất kỳ để chỉnh độ dài, kéo thẳng tường như SketchUp, hoặc bật Song song 2D & 3D để xem trực tiếp.'}
      </div>

      {error && <Alert type="error" message={error} />}
      {message && <Alert type="success" message={message} />}
      {!!spatialIssues.length && (
        <Alert type="warning" message={'Lưu bản nháp được, chưa thể áp dụng: ' + spatialIssues.join(' ')} />
      )}
      {!!warnings.length && (
        <Alert
          type="warning"
          message="Cảnh báo chiều cao — vẫn có thể lưu và áp dụng"
          description={
            <ul>
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          }
        />
      )}
      {!editable && <Alert type="info" message="Bạn đang xem thiết kế. Cần quyền cập nhật kho để chỉnh sửa." />}

      <div className="warehouse3d-layout">
        <aside className="warehouse3d-tools">
          <div className="warehouse3d-actions">
            <Button variant={panel === 'floor' ? 'primary' : 'outline'} onClick={() => setPanel('floor')}>
              Mặt bằng & cửa
            </Button>
            <Button
              disabled={!closed}
              variant={panel === 'zones' ? 'primary' : 'outline'}
              onClick={() => {
                setPanel('zones');
                setPlacingDoor(false);
              }}
            >
              Khu vực & ô
            </Button>
          </div>

          <h2>{panel === 'floor' ? '1. Vẽ mặt bằng' : 'Khu vực và ô đặt pallet'}</h2>
          <p>
            {panel === 'floor'
              ? 'Bấm trên lưới để đặt các đỉnh, hoặc chọn cạnh (T1, T2…) để kéo/nhập độ dài. Góc 0° hướng phải, 90° hướng lên.'
              : 'Chọn vùng trên bản vẽ để sửa hoặc tạo khu vực mới bên dưới.'}
          </p>

          <fieldset disabled={!editable || isLoading}>
            <div className="zone-tools-grid" hidden={panel !== 'floor'}>
              <div className="warehouse3d-actions">
                <Button
                  variant="outline"
                  onClick={() =>
                    commit(
                      {
                        ...layout,
                        points: [
                          { x: 0, y: 0 },
                          { x: Number(warehouse.lengthMm) / 1000 || 10, y: 0 },
                          { x: Number(warehouse.lengthMm) / 1000 || 10, y: Number(warehouse.widthMm) / 1000 || 8 },
                          { x: 0, y: Number(warehouse.widthMm) / 1000 || 8 },
                        ],
                        doors: [],
                      },
                      true,
                    )
                  }
                >
                  Tạo hình chữ nhật theo kho
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    if (window.confirm('Xóa bản vẽ hiện tại để vẽ lại?'))
                      commit({ ...layout, points: [], doors: [] }, false);
                  }}
                >
                  Vẽ lại từ đầu
                </Button>
              </div>

              <label>
                Chọn cạnh để sửa độ dài
                <select
                  aria-label="Chọn cạnh để sửa độ dài"
                  value={hasSelectedEdge ? edge : -1}
                  onChange={(e) => selectEdge(Number(e.target.value))}
                >
                  <option value={-1}>Chưa chọn cạnh</option>
                  {Array.from({ length: edgeCount }, (_, i) => {
                    const len = edgeLength(layout.points, i, closed) ?? 0;
                    return (
                      <option key={i} value={i}>
                        Cạnh {i + 1} (T{i + 1}) · {len.toFixed(2)} m
                      </option>
                    );
                  })}
                </select>
              </label>

              <label>
                Chiều dài cạnh (m)
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  value={Number.isNaN(length) ? '' : length}
                  onChange={(e) => setLength(e.target.value === '' ? Number.NaN : Number(e.target.value))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && hasSelectedEdge) {
                      e.preventDefault();
                      updateEdgeLength(edge, length);
                    }
                  }}
                />
              </label>

              <div className="warehouse3d-actions">
                <Button
                  variant="outline"
                  disabled={!hasSelectedEdge}
                  onClick={() => updateEdgeLength(edge, length)}
                >
                  Cập nhật độ dài cạnh
                </Button>
                {QUICK_STEPS.map((delta) => (
                  <Button
                    key={delta}
                    size="sm"
                    variant="outline"
                    aria-label={`Nhanh ${delta > 0 ? '+' : ''}${delta} m`}
                    disabled={!hasSelectedEdge || currentEdgeLength === null || currentEdgeLength + delta < 0.01}
                    onClick={() =>
                      currentEdgeLength !== null &&
                      updateEdgeLength(edge, Math.round((currentEdgeLength + delta) * 1000) / 1000)
                    }
                  >
                    {delta > 0 ? `+${delta}` : delta} m
                  </Button>
                ))}
              </div>

              <label>
                Góc cạnh (độ)
                <input type="number" step="1" value={angle} onChange={(e) => setAngle(Number(e.target.value))} />
              </label>
              <Button disabled={closed || layout.points.length >= 100} variant="outline" onClick={append}>
                Thêm cạnh theo kích thước
              </Button>
              <div className="warehouse3d-actions">
                <Button variant="outline" disabled={layout.points.length < 3 || closed} onClick={() => commit(layout, true)}>
                  Khép kín mặt bằng
                </Button>
              </div>
              <label>
                Chiều cao tường (m)
                <input
                  type="number"
                  min="0.1"
                  max="100"
                  step="any"
                  value={layout.height}
                  onChange={(e) => {
                    const height = Number(e.target.value);
                    if (height > 0) commit({ ...layout, height });
                  }}
                />
              </label>

              <h2>2. Cửa nhập / xuất hàng</h2>
              <Button
                variant="outline"
                disabled={!closed || !!problem}
                onClick={() => {
                  if (mode === '3d') setMode('2d');
                  setPlacingDoor(true);
                  setDrawingZone(false);
                  setEdge(-1);
                }}
              >
                Chọn vị trí cửa trên bản vẽ
              </Button>
              <p>
                {edge < 0
                  ? 'Chưa chọn tường. Bấm nút trên, sau đó bấm vị trí trên một tường.'
                  : `Đang đặt cửa trên tường ${edge + 1}. Nét đứt xanh là vị trí cửa dự kiến.`}
              </p>
              <label>
                Chọn cạnh tường
                <select
                  value={edge}
                  onChange={(e) => {
                    selectEdge(Number(e.target.value));
                    setOffsetInput('0');
                    setPlacingDoor(false);
                  }}
                >
                  <option value={-1}>Chưa chọn tường</option>
                  {layout.points.map((p, i) => {
                    const next = layout.points[(i + 1) % layout.points.length];
                    return (
                      <option key={i} value={i}>
                        Tường {i + 1} · {Math.hypot(p.x - next.x, p.y - next.y).toFixed(2)} m
                      </option>
                    );
                  })}
                </select>
              </label>
              <label>
                Cách đầu cạnh (m)
                <Input inputMode="decimal" value={offsetInput} onChange={(e) => setOffsetInput(e.target.value)} placeholder="Ví dụ: 1,25" />
              </label>
              <div className="warehouse3d-input-pair">
                <label>
                  Rộng cửa (m)
                  <input type="number" min="0.1" step="any" value={width} onChange={(e) => setWidth(Number(e.target.value))} />
                </label>
                <label>
                  Cao cửa (m)
                  <input
                    type="number"
                    min="0.1"
                    step="any"
                    value={doorHeight}
                    onChange={(e) => setDoorHeight(Number(e.target.value))}
                  />
                </label>
              </div>
              <Button
                variant="outline"
                disabled={!closed || edge < 0}
                onClick={() => {
                  if (!Number.isFinite(offset)) {
                    setError('Khoảng cách từ đầu cạnh phải là số mét không âm, ví dụ 1,25.');
                    return;
                  }
                  const a = layout.points[edge];
                  const b = layout.points[(edge + 1) % layout.points.length];
                  if (
                    !a ||
                    !b ||
                    width <= 0 ||
                    doorHeight <= 0 ||
                    doorHeight > layout.height ||
                    offset + width > Math.hypot(b.x - a.x, b.y - a.y) + 1e-8 ||
                    layout.doors.some((d) => d.edge === edge && offset < d.offset + d.width && d.offset < offset + width)
                  ) {
                    setError('Cửa phải nằm trong tường và không đè lên cửa đã có.');
                    return;
                  }
                  commit({ ...layout, doors: [...layout.doors, { edge, offset, width, height: doorHeight }] });
                  setEdge(-1);
                  setPlacingDoor(false);
                }}
              >
                Thêm cửa
              </Button>
              {layout.doors.map((door, i) => (
                <div className="warehouse3d-door" key={i}>
                  <span>
                    Cửa {i + 1} · Tường {door.edge + 1} · {door.width} × {door.height} m
                  </span>
                  <Button
                    size="sm"
                    variant="danger-outline"
                    onClick={() => commit({ ...layout, doors: layout.doors.filter((_, index) => index !== i) })}
                  >
                    Xóa
                  </Button>
                </div>
              ))}
            </div>
            <div hidden={panel !== 'zones'}>
              {closed && (
                <ZonesPanel
                  layout={layout}
                  locations={warehouse.locations}
                  editable={editable && !isLoading}
                  selected={selectedZone}
                  selectedSlot={selectedSlot}
                  onSelectSlot={setSelectedSlot}
                  onSelect={(id) => {
                    setSelectedSlot('new');
                    setSelectedZone(id);
                    setDrawn(null);
                    setDrawingZone(false);
                  }}
                  onChange={editZones}
                  drawn={drawn}
                  onConsumeDrawing={() => {
                    setDrawn(null);
                    setDrawingZone(false);
                  }}
                  onDraw={startZone}
                  onDrawSlot={startSlot}
                  drawnSlot={drawnSlot}
                  onConsumeSlot={() => {
                    setDrawnSlot(null);
                    setDrawingSlot('');
                  }}
                />
              )}
            </div>
          </fieldset>
        </aside>

        <section className="warehouse3d-workspace">
          <div className="warehouse3d-toolbar">
            <div className="warehouse3d-actions">
              <Button variant={mode === '2d' ? 'primary' : 'outline'} onClick={() => setMode('2d')}>
                Mặt bằng 2D
              </Button>
              <Button
                disabled={!closed || !!problem}
                variant={mode === 'split' ? 'primary' : 'outline'}
                onClick={() => setMode('split')}
              >
                Song song 2D & 3D
              </Button>
              <Button
                disabled={!closed || !!problem}
                variant={mode === '3d' ? 'primary' : 'outline'}
                onClick={() => setMode('3d')}
              >
                Mô hình 3D
              </Button>
            </div>
            {(mode === '3d' || mode === 'split') && (
              <Button variant="outline" aria-pressed={!showWalls} onClick={() => setShowWalls(!showWalls)}>
                {showWalls ? 'Ẩn tường' : 'Hiện tường'}
              </Button>
            )}
            {editable && (
              <Button variant="outline" disabled={!history.length || isLoading} onClick={undo}>
                Hoàn tác
              </Button>
            )}
            <span>
              {closed ? `${area(layout.points).toFixed(2)} m²` : `${layout.points.length} đỉnh · Chưa khép kín`} ·{' '}
              {dirty ? 'Chưa lưu' : warehouse.layout3d || message ? 'Đã lưu' : 'Chưa có thiết kế'}
            </span>
          </div>

          {hasSelectedEdge && layout.points[edge] && (
            <div className="warehouse3d-edge-bar" role="region" aria-label="Chỉnh độ dài cạnh đang chọn">
              <strong>
                Đang chọn Cạnh {edge + 1} (T{edge + 1})
              </strong>
              <div className="warehouse3d-actions">
                <input
                  type="number"
                  min="0.01"
                  max="1000"
                  step="any"
                  aria-label="Độ dài cạnh đang chọn (m)"
                  disabled={!editable || isLoading}
                  value={Number.isNaN(length) ? '' : length}
                  onChange={(e) => setLength(e.target.value === '' ? Number.NaN : Number(e.target.value))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      updateEdgeLength(edge, length);
                    }
                  }}
                />
                {QUICK_STEPS.map((delta) => (
                  <Button
                    key={delta}
                    size="sm"
                    variant="outline"
                    disabled={
                      !editable || isLoading || currentEdgeLength === null || currentEdgeLength + delta < 0.01
                    }
                    onClick={() =>
                      currentEdgeLength !== null &&
                      updateEdgeLength(edge, Math.round((currentEdgeLength + delta) * 1000) / 1000)
                    }
                  >
                    {delta > 0 ? `+${delta}` : delta} m
                  </Button>
                ))}
                <Button
                  size="sm"
                  variant="primary"
                  disabled={!editable || isLoading}
                  onClick={() => updateEdgeLength(edge, length)}
                >
                  Áp dụng độ dài
                </Button>
                <Button size="sm" variant="outline" onClick={() => setEdge(-1)}>
                  Bỏ chọn cạnh
                </Button>
              </div>
            </div>
          )}

          {closed && (
            <PalletPlacement
              layout={layout}
              selected={selectedPallet}
              onSelect={selectPallet}
              onMove={movePallet}
              editable={editable && !isLoading}
            />
          )}

          {mode === '3d' ? (
            <>
              <Scene
                layout={layout}
                showWalls={showWalls}
                selectedEdge={edge}
                editable={editable && !isLoading}
                selected={selectedPallet}
                onSelect={selectPallet}
                onMove={movePallet}
              />
              <p className="warehouse3d-hint">
                Kéo pallet để bố trí · Kéo nền để xoay góc nhìn · Cuộn để zoom · Chuột phải hoặc Ctrl + kéo để di chuyển góc nhìn.
              </p>
            </>
          ) : mode === 'split' ? (
            <div className="warehouse3d-split">
              <div className="warehouse3d-split-pane">{renderPlanCanvas()}</div>
              <div className="warehouse3d-split-pane">
                <Scene
                  layout={layout}
                  showWalls={showWalls}
                  selectedEdge={edge}
                  editable={editable && !isLoading}
                  selected={selectedPallet}
                  onSelect={selectPallet}
                  onMove={movePallet}
                />
                <p className="warehouse3d-hint">
                  Mô hình 3D cập nhật trực tiếp theo bản vẽ 2D · Kéo nền để xoay · Cuộn để zoom.
                </p>
              </div>
            </div>
          ) : (
            renderPlanCanvas()
          )}

          {editable && (
            <p className="warehouse3d-save-status">
              {!dirty
                ? warehouse.layout3d || message
                  ? 'Thiết kế đã được lưu.'
                  : 'Chưa có thiết kế để lưu.'
                : problem || 'Thiết kế hợp lệ. Bạn có thể lưu.'}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}

export default function Warehouse3DPage() {
  const { id = '' } = useParams();
  const query = useWarehouseDetailQuery(id);
  if (query.error) return <Alert type="error" message="Không tải được kho hoặc bạn không có quyền xem kho này." />;
  if (!query.currentData) return <p role="status">Đang tải thiết kế kho…</p>;
  return <Editor key={id} warehouse={query.currentData} />;
}
