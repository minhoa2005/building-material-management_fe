import { findPallet, palletDragPosition, type PalletSelection } from './pallet-placement';
import { COLORS } from '../../config/colors';
import { SLOT_COLORS } from './plan-colors';
import { corners, offsetWall, palletCorners, palletHeight, slotCorners } from './layout-geometry';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@shared/ui';
import { isReceivingZone } from './drawing-slots';
import { handlePoint, moveSlotGroup, resizeSlot, resizeZone, SLOT_HANDLES, type SlotHandle, type SlotRect } from './slot-resize';
import type { Layout, Point, Slot, Zone } from './types';

type View = { x: number; y: number; width: number; height: number };
type Rect = { x: number; y: number; width: number; length: number };

const round2 = (value: number) => Math.round(value * 100) / 100;
/** Slot position after dragging by a world-space delta: rotated into the zone's axes, 1 cm grid, kept inside the zone. */
function slotDragPosition(zone: Zone, slot: Slot, delta: Point) {
  const r = (zone.rotation * Math.PI) / 180;
  const x = slot.x + delta.x * Math.cos(r) + delta.y * Math.sin(r);
  const y = slot.y - delta.x * Math.sin(r) + delta.y * Math.cos(r);
  return {
    x: round2(Math.min(Math.max(0, x), Math.max(0, zone.width - slot.width))),
    y: round2(Math.min(Math.max(0, y), Math.max(0, zone.length - slot.length))),
  };
}
const roundCoord = (value: number) => Math.min(1000, Math.max(-1000, round2(value)));

function snapVertex(raw: Point, points: Point[], index: number, closed: boolean): Point {
  const n = points.length;
  let { x, y } = raw;
  const neighbors: Point[] = [];
  if (closed || index > 0) neighbors.push(points[(index - 1 + n) % n]);
  if (closed || index < n - 1) neighbors.push(points[(index + 1) % n]);
  for (const neighbor of neighbors) {
    if (!neighbor) continue;
    if (Math.abs(x - neighbor.x) <= 0.15) x = neighbor.x;
    if (Math.abs(y - neighbor.y) <= 0.15) y = neighbor.y;
  }
  return { x, y };
}

function snapDrawPoint(raw: Point, points: Point[]): { point: Point; snapClose: boolean } {
  if (points.length >= 3 && Math.hypot(raw.x - points[0].x, raw.y - points[0].y) <= 0.4) {
    return { point: points[0], snapClose: true };
  }
  if (points.length >= 1) {
    const last = points[points.length - 1];
    let { x, y } = raw;
    if (Math.abs(x - last.x) <= 0.25) x = last.x;
    if (Math.abs(y - last.y) <= 0.25) y = last.y;
    return { point: { x, y }, snapClose: false };
  }
  return { point: raw, snapClose: false };
}

type ResizeCursor = 'nwse-resize' | 'nesw-resize' | 'ew-resize' | 'ns-resize';
/** Arrow matching the handle on screen (y points up in the plan, so top-right and bottom-left share nesw). */
const handleCursor = (handle: SlotHandle): ResizeCursor =>
  handle.sx && handle.sy ? (handle.sx === handle.sy ? 'nesw-resize' : 'nwse-resize') : handle.sx ? 'ew-resize' : 'ns-resize';

export function PlanCanvas({
  layout,
  closed,
  editable,
  onPoint,
  onSegment,
  onMove,
  onClose,
  placingDoor = false,
  selectedEdge = -1,
  doorOffset = 0,
  doorWidth = 2,
  onDoorPosition,
  onEdgeSelect,
  onWallMove,
  drawingZone = false,
  onRectangle,
  onZoneSelect,
  onZoneMove,
  onSlotMove,
  selectedZone = '',
  selectedSlot = '',
  selectedSlots = [],
  onSlotsSelect,
  onSlotsMove,
  groupMovable = false,
  drawingSlot = '',
  onSlotRectangle,
  pendingZone,
  pendingSlot,
  onStartZone,
  onStartSlot,
  onCancelRectangle,
  selectedPallet,
  onPalletSelect,
  onPalletMove,
  locationCodes, occupiedColumns,
  onSlotResize,
  onZoneResize,
  floorSelected = false,
  onFloorSelect,
  controls = 'full',
  tool: controlledTool,
  onToolChange,
  onDeselect,
  focus,
}: {
  layout: Layout;
  closed: boolean;
  editable: boolean;
  onPoint: (point: Point) => void;
  onSegment?: (start: Point, end: Point) => void;
  onMove: (index: number, point: Point) => void;
  onClose: () => void;
  placingDoor?: boolean;
  selectedEdge?: number;
  doorOffset?: number;
  doorWidth?: number;
  onDoorPosition?: (edge: number, offset: number) => void;
  onEdgeSelect?: (edge: number) => void;
  onWallMove?: (points: Point[]) => void;
  drawingZone?: boolean;
  onRectangle?: (rect: Rect) => void;
  onZoneSelect?: (id: string, slotId?: string) => void;
  selectedSlot?: string;
  /** Every selected slot when several are picked (Shift/Ctrl + click, Shift + drag a box). */
  selectedSlots?: string[];
  onSlotsSelect?: (ids: string[]) => void;
  /** New local positions of a group of slots dragged together. */
  onSlotsMove?: (positions: Map<string, Point>) => void;
  /** 07/12/2026: with the select tool too, dragging a cell of a multiple selection moves every selected cell. */
  groupMovable?: boolean;
  onZoneMove?: (id: string, x: number, y: number) => void;
  selectedZone?: string;
  drawingSlot?: string;
  onSlotRectangle?: (zoneId: string, rect: Rect) => void;
  pendingZone?: Rect | null;
  pendingSlot?: { zoneId: string; rect: Rect } | null;
  onStartZone?: () => void;
  onStartSlot?: () => void;
  onCancelRectangle?: () => void;
  onSlotMove?: (zoneId: string, slotId: string, x: number, y: number) => void;
  selectedPallet?: PalletSelection;
  onPalletSelect?: (selection: PalletSelection) => void;
  onPalletMove?: (selection: PalletSelection, position: Point) => boolean;
  /** Storage location code by id, used to label slots linked to the location catalogue. */
  locationCodes?: ReadonlyMap<string, string>;
  occupiedColumns?:ReadonlySet<string>;
  onSlotResize?: (zoneId: string, slotId: string, rect: SlotRect) => void;
  /** Zone dragged by one of its handles; slots are already shifted so they stay in place. */
  onZoneResize?: (zone: Zone) => void;
  floorSelected?: boolean;
  /** Click on the floor area (inside the walls, not on a zone). */
  onFloorSelect?: () => void;
  /** 'zoom' leaves tool selection and guidance to the page and keeps only floating zoom buttons. */
  controls?: 'full' | 'zoom';
  tool?: 'draw' | 'pan';
  onToolChange?: (tool: 'draw' | 'pan') => void;
  /** Click on empty drawing area or Esc: drop the current selection. */
  onDeselect?: () => void;
  /** 08/12/2026: zoom to these cells once per new key (after "Tạo kệ"). */
  focus?: { slotIds: string[]; key: number };
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [ownTool, setOwnTool] = useState<'draw' | 'pan'>('draw');
  const tool = controlledTool ?? ownTool;
  const setTool = onToolChange ?? setOwnTool;
  // One cursor rule set per mode (warehouse3d.css): select = pointer on things, edit = move/resize, pan = hand, draw/outline/door = crosshair.
  const cursorMode = placingDoor ? 'door' : drawingZone || drawingSlot ? 'draw' : tool === 'pan' ? 'pan' : !editable ? 'select' : closed ? 'edit' : 'outline';
  const [view, setView] = useState<View | null>(null);
  const [palletPreview, setPalletPreview] = useState<{ id: string; x: number; y: number } | null>(null);
  const [zonePreview, setZonePreview] = useState<{ id: string; x: number; y: number } | null>(null);
  const [slotResize, setSlotResize] = useState<{ id: string; rect: SlotRect } | null>(null);
  const [slotMove, setSlotMove] = useState<{ id: string; x: number; y: number } | null>(null);
  const [zoneResize, setZoneResize] = useState<Zone | null>(null);
  const [groupMove, setGroupMove] = useState<Map<string, Point> | null>(null);
  const [marquee, setMarquee] = useState<{ a: Point; b: Point } | null>(null);
  const multi = selectedSlots.length > 1;
  const toggleSlot = (id: string) => {
    const base = selectedSlots.length ? selectedSlots : selectedSlot && selectedSlot !== 'new' ? [selectedSlot] : [];
    onSlotsSelect?.(base.includes(id) ? base.filter(item => item !== id) : [...base, id]);
  };
  /** Slots lying wholly inside a box drawn in SVG coordinates. */
  const slotsInBox = (a: Point, b: Point) => {
    const [x0, x1, y0, y1] = [Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.y, b.y), Math.max(a.y, b.y)];
    return (layout.zones ?? []).flatMap(zone => zone.slots.filter(slot => slotCorners(zone, slot).every(p => p.x >= x0 && p.x <= x1 && extentY - p.y >= y0 && extentY - p.y <= y1)).map(slot => slot.id));
  };
  const [rectangle, setRectangle] = useState<Rect | null>(null);
  const [preview, setPreview] = useState<{ index: number; point: Point } | null>(null);
  const [wallPreview, setWallPreview] = useState<Point[] | null>(null);
  const [hoveredEdge, setHoveredEdge] = useState(-1);
  const [hoverDraw, setHoverDraw] = useState<{ point: Point; snapClose: boolean } | null>(null);
  const [dragDrawStart, setDragDrawStart] = useState<Point | null>(null);
  /** What the pointer is dragging right now, so the cursor shows grabbing/moving for the whole drag. */
  const [dragging, setDragging] = useState<'' | 'pan' | 'move' | ResizeCursor>('');
  const drag = useRef<{
    id: number;
    start: DOMPoint;
    screenX: number;
    screenY: number;
    inverse: DOMMatrix;
    view: View;
    index: number;
    zone: string;
    slot: string;
    pallet: string;
    wall: number;
    handle: SlotHandle | null;
    zoneHandle: SlotHandle | null;
    floor: boolean;
    moved: boolean;
    canSelect: boolean;
    pan: boolean;
    box: boolean;
    toggle: boolean;
    group: boolean;
  } | null>(null);

  const bounds = [...layout.points, ...(layout.zones ?? []).flatMap(corners)];
  const minX = Math.min(0, ...bounds.map((p) => p.x));
  const minY = Math.min(0, ...bounds.map((p) => p.y));
  const extentX = Math.max(20, ...bounds.map((p) => p.x + 3));
  const extentY = Math.max(15, ...bounds.map((p) => p.y + 3));
  const prevExtentY = useRef(extentY);
  useEffect(() => {
    const delta = extentY - prevExtentY.current;
    prevExtentY.current = extentY;
    if (delta !== 0) {
      setView((old) => (old ? { ...old, y: old.y + delta } : null));
    }
  }, [extentY]);

  const focusDone = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!focus || focus.key === focusDone.current) return;
    const points = (layout.zones ?? []).flatMap(zone => zone.slots.filter(slot => focus.slotIds.includes(slot.id)).flatMap(slot => slotCorners(zone, slot)));
    if (!points.length) return;
    focusDone.current = focus.key;
    // SVG y grows downward: plan y is drawn at extentY - y. Pad 2 m and keep the canvas aspect ratio.
    const xs = points.map(p => p.x), ys = points.map(p => extentY - p.y), pad = 2;
    let width = Math.max(6, Math.max(...xs) - Math.min(...xs) + pad * 2), height = Math.max(6, Math.max(...ys) - Math.min(...ys) + pad * 2);
    const box = svg.current?.getBoundingClientRect();
    const aspect = box && box.height > 0 ? box.width / box.height : 4 / 3;
    if (width / height < aspect) width = height * aspect; else height = width / aspect;
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    setView({ x: cx - width / 2, y: cy - height / 2, width, height });
  }, [focus, layout.zones, extentY]);

  const current = view ?? { x: minX - 1, y: -1, width: extentX - minX + 2, height: extentY - minY + 2 };
  const zoom = (factor: number, anchor?: { x: number; y: number }) =>
    setView((old) => {
      const v = old ?? current;
      const width = Math.min(2000, Math.max(1, v.width * factor));
      const ratio = width / v.width;
      const p = anchor ?? { x: v.x + v.width / 2, y: v.y + v.height / 2 };
      return { x: p.x - (p.x - v.x) * ratio, y: p.y - (p.y - v.y) * ratio, width, height: v.height * ratio };
    });

  const wheel = useRef<(event: WheelEvent) => void>(() => {});
  useEffect(() => {
    wheel.current = (event) => {
      event.preventDefault();
      const matrix = svg.current?.getScreenCTM();
      if (!matrix) return;
      const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
      zoom(Math.exp(Math.max(-100, Math.min(100, event.deltaY)) * 0.003), p);
    };
  });
  useEffect(() => {
    const node = svg.current;
    if (!node) return;
    const handler = (event: WheelEvent) => wheel.current(event);
    node.addEventListener('wheel', handler, { passive: false });
    return () => node.removeEventListener('wheel', handler);
  }, []);

  const makeRectangle = (a: Point, b: Point, zoneId = '') => {
    const zone = layout.zones?.find((z) => z.id === zoneId);
    const local = (p: Point) => {
      const x = p.x - (zone?.x ?? 0);
      const y = extentY - p.y - (zone?.y ?? 0);
      const r = ((zone?.rotation ?? 0) * Math.PI) / 180;
      return { x: x * Math.cos(r) + y * Math.sin(r), y: -x * Math.sin(r) + y * Math.cos(r) };
    };
    const first = local(a);
    const last = local(b);
    const round = (v: number) => Math.round(v * 1000) / 1000;
    return {
      x: round(Math.min(first.x, last.x)),
      y: round(Math.min(first.y, last.y)),
      width: round(Math.abs(first.x - last.x)),
      length: round(Math.abs(first.y - last.y)),
    };
  };

  const rectangleView = rectangle ?? (drawingSlot ? null : pendingZone);
  const slotPreview = rectangle && drawingSlot ? { zoneId: drawingSlot, rect: rectangle } : pendingSlot;
  const points = wallPreview ?? layout.points.map((p, index) => (preview?.index === index ? preview.point : p));
  const edgeCount = closed ? points.length : Math.max(0, points.length - 1);
  const activeHoverDraw =
    !closed &&
    editable &&
    tool === 'draw' &&
    !drawingZone &&
    !drawingSlot &&
    !placingDoor &&
    (layout.points.length > 0 || dragDrawStart !== null)
      ? hoverDraw
      : null;

  const zoomControls = (
    <div className="warehouse3d-actions">
      <Button variant="outline" aria-label="Phóng to" onClick={() => zoom(0.8)}>
        ＋
      </Button>
      <Button variant="outline" aria-label="Thu nhỏ" onClick={() => zoom(1.25)}>
        −
      </Button>
      <Button variant="outline" onClick={() => setView(null)}>
        Vừa bản vẽ
      </Button>
    </div>
  );
  const full = controls === 'full';

  return (
    <>
      {!full && <div className="plan-zoom" aria-label="Thu phóng bản vẽ">{zoomControls}</div>}
      {full && editable && pendingZone && !drawingZone && (
        <div className="warehouse3d-guide" role="status">
          <p>
            Đã vẽ khu vực {pendingZone.width.toFixed(2)} × {pendingZone.length.toFixed(2)} m. Có thể sửa thông tin bên
            trái trước khi xác nhận.
          </p>
          <div className="warehouse3d-actions">
            <Button htmlType="submit" form="new-zone-form">
              Xác nhận khu vực
            </Button>
            <Button variant="outline" onClick={onCancelRectangle}>
              Hủy khung mới
            </Button>
          </div>
        </div>
      )}
      {full && editable && pendingSlot && !drawingSlot && (
        <div className="warehouse3d-guide" role="status">
          <p>
            Đã vẽ ô {pendingSlot.rect.width.toFixed(2)} × {pendingSlot.rect.length.toFixed(2)} m trong khu vực đã chọn.
          </p>
          <div className="warehouse3d-actions">
            <Button htmlType="submit" form="new-slot-form">
              Xác nhận ô
            </Button>
            <Button variant="outline" onClick={onCancelRectangle}>
              Hủy khung mới
            </Button>
          </div>
        </div>
      )}
      {full && drawingSlot && (
        <p className="warehouse3d-guide">
          Kéo chuột trái để vẽ ô trong khu vực đã chọn. Thả chuột, kiểm tra thông tin bên trái rồi bấm Thêm ô.
        </p>
      )}
      {full && drawingZone && (
        <p className="warehouse3d-guide">
          Kéo chuột trái từ một góc tới góc đối diện để vẽ khu vực, sau đó nhập tên/chức năng bên trái. Chuột phải hoặc
          Ctrl để di chuyển khung nhìn.
        </p>
      )}
      {full && placingDoor && (
        <p className="warehouse3d-guide">
          Bấm vị trí trên tường muốn đặt cửa. Vị trí xem trước hiện nét đứt xanh; bấm Thêm cửa để xác nhận.
        </p>
      )}
      {full && <div className="plan-controls" aria-label="Công cụ mặt bằng">
        <div className="warehouse3d-actions">
          {editable && closed && onStartZone && (
            <Button variant={drawingZone ? 'primary' : 'outline'} onClick={onStartZone}>
              Vẽ khu vực
            </Button>
          )}
          {editable && closed && onStartSlot && (
            <Button variant={drawingSlot ? 'primary' : 'outline'} disabled={!selectedZone} onClick={onStartSlot}>
              Vẽ ô
            </Button>
          )}
          <Button
            variant={tool === 'draw' && !drawingZone && !drawingSlot && !placingDoor ? 'primary' : 'outline'}
            aria-pressed={tool === 'draw' && !drawingZone && !drawingSlot && !placingDoor}
            onClick={() => {
              onCancelRectangle?.();
              setTool('draw');
            }}
          >
            {closed ? 'Chọn / kéo cạnh & đỉnh' : 'Vẽ đường bao'}
          </Button>
          <Button
            variant={tool === 'pan' ? 'primary' : 'outline'}
            aria-pressed={tool === 'pan'}
            onClick={() => {
              onCancelRectangle?.();
              setTool('pan');
            }}
          >
            Kéo khung nhìn
          </Button>
        </div>
        {zoomControls}
      </div>}

      <svg
        ref={svg}
        className={`warehouse3d-plan mode-${cursorMode}${dragging ? ` dragging-${dragging}` : ''}`}
        data-mode={cursorMode}
        viewBox={`${current.x} ${current.y} ${current.width} ${current.height}`}
        role="img"
        aria-label="Bản vẽ mặt bằng kho"
        tabIndex={0}
        onContextMenu={(event) => event.preventDefault()}
        onPointerLeave={() => {
          setHoverDraw(null);
          setHoveredEdge(-1);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            drag.current = null;
            setDragDrawStart(null);
            setHoverDraw(null);
            setPalletPreview(null);
            setZonePreview(null);
            setSlotResize(null);
            setSlotMove(null);
            setZoneResize(null);
            setGroupMove(null);
            setMarquee(null);
            setRectangle(null);
            setPreview(null);
            setWallPreview(null);
            onDeselect?.();
          }
          if (event.key === '+' || event.key === '=') {
            event.preventDefault();
            zoom(0.8);
          }
          if (event.key === '-') {
            event.preventDefault();
            zoom(1.25);
          }
          if (event.key === '0') setView(null);
        }}
        onPointerDown={(event) => {
          if (drag.current || (event.button !== 0 && event.button !== 1 && event.button !== 2)) return;
          const matrix = event.currentTarget.getScreenCTM();
          if (!matrix) return;
          const inverse = matrix.inverse();
          const start = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
          const targetEl = event.target as Element;
          const indexAttr = targetEl.closest('[data-vertex]')?.getAttribute('data-vertex');
          const wallAttr = targetEl.closest('[data-wall]')?.getAttribute('data-wall');
          const rawIndex = indexAttr != null ? Number(indexAttr) : -1;
          const drawOutline = !closed && tool === 'draw' && !placingDoor && !drawingZone && !drawingSlot;
          const index = drawOutline ? (rawIndex === 0 && layout.points.length >= 3 ? 0 : -1) : rawIndex;
          const wall = drawOutline ? -1 : wallAttr != null ? Number(wallAttr) : -1;
          const zone = targetEl.closest('[data-zone]')?.getAttribute('data-zone') ?? '';
          const slot = targetEl.closest('[data-slot]')?.getAttribute('data-slot') ?? '';
          const pallet = targetEl.closest('[data-pallet]')?.getAttribute('data-pallet') ?? '';
          const handleAttr = targetEl.closest('[data-slot-handle]')?.getAttribute('data-slot-handle');
          const handle = handleAttr ? (SLOT_HANDLES.find((h) => `${h.sx},${h.sy}` === handleAttr) ?? null) : null;
          const zoneHandleAttr = targetEl.closest('[data-zone-handle]')?.getAttribute('data-zone-handle');
          const zoneHandle = zoneHandleAttr ? (SLOT_HANDLES.find((h) => `${h.sx},${h.sy}` === zoneHandleAttr) ?? null) : null;
          const floor = !!targetEl.closest('[data-floor]');
          // Shift + press starts a selection box (a click without moving toggles the slot under the pointer).
          const box = event.button === 0 && event.shiftKey && closed && tool !== 'pan' && !drawingZone && !drawingSlot && !placingDoor && !handle && !zoneHandle;
          // A drag that starts on a cell of a multiple selection moves the whole group, in the select tool as well.
          const group = !box && event.button === 0 && !event.ctrlKey && !event.metaKey && tool !== 'pan' && (editable || groupMovable) && closed &&
            !!slot && !handle && !pallet && multi && selectedSlots.includes(slot) && !placingDoor && !drawingZone && !drawingSlot;
          const pan = !box && !group && (
            (tool === 'pan' && !placingDoor && !drawingZone && !drawingSlot) ||
            (closed && index < 0 && wall < 0 && !zone && !slot && !pallet && !drawingZone && !drawingSlot && !placingDoor) ||
            event.button === 1 ||
            event.button === 2 ||
            event.ctrlKey ||
            !editable);
          drag.current = {
            id: event.pointerId,
            start,
            screenX: event.clientX,
            screenY: event.clientY,
            inverse,
            view: current,
            index,
            zone,
            slot,
            pallet,
            wall,
            handle,
            zoneHandle,
            floor,
            moved: false,
            canSelect: event.button === 0 && !event.ctrlKey && tool !== 'pan',
            pan,
            box,
            toggle: event.button === 0 && (event.ctrlKey || event.metaKey) && tool !== 'pan',
            group,
          };
          if (!pan && drawOutline && layout.points.length === 0) {
            setDragDrawStart({ x: roundCoord(start.x), y: roundCoord(extentY - start.y) });
          }
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const d = drag.current;
          if (!d) {
            if (
              !closed &&
              editable &&
              layout.points.length > 0 &&
              tool === 'draw' &&
              !drawingZone &&
              !drawingSlot &&
              !placingDoor &&
              typeof DOMPoint !== 'undefined'
            ) {
              const matrix = svg.current?.getScreenCTM();
              if (!matrix) return;
              const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
              setHoverDraw(snapDrawPoint({ x: roundCoord(p.x), y: roundCoord(extentY - p.y) }, layout.points));
            } else if (hoverDraw) {
              setHoverDraw(null);
            }
            return;
          }
          if (d.id !== event.pointerId) return;
          const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(d.inverse);
          if (Math.hypot(event.clientX - d.screenX, event.clientY - d.screenY) > 4) d.moved = true;
          if (!d.pan && !closed && editable && tool === 'draw' && !drawingZone && !drawingSlot && !placingDoor && d.index < 0 && d.wall < 0) {
            const raw = { x: roundCoord(p.x), y: roundCoord(extentY - p.y) };
            setHoverDraw(snapDrawPoint(raw, layout.points));
          }
          if (!d.moved) return;
          const kind = d.pan ? 'pan' : d.box || drawingZone || drawingSlot ? '' : d.handle ? handleCursor(d.handle) : d.zoneHandle ? handleCursor(d.zoneHandle) : 'move';
          if (dragging !== kind) setDragging(kind);

          if (d.box) {
            setMarquee({ a: { x: d.start.x, y: d.start.y }, b: { x: p.x, y: p.y } });
          } else if (d.pan) {
            setView({ ...d.view, x: d.view.x - (p.x - d.start.x), y: d.view.y - (p.y - d.start.y) });
          } else if (drawingZone || drawingSlot) {
            setRectangle(makeRectangle(d.start, p, drawingSlot));
          } else if (d.zoneHandle && d.zone && !placingDoor) {
            const zone = layout.zones?.find((z) => z.id === d.zone);
            if (zone) setZoneResize(resizeZone(zone, d.zoneHandle, { x: p.x - d.start.x, y: d.start.y - p.y }, isReceivingZone(layout, zone) && zone.slots.length === 1));
          } else if (d.handle && d.slot && !placingDoor) {
            const zone = layout.zones?.find((z) => z.id === d.zone);
            const slot = zone?.slots.find((s) => s.id === d.slot);
            if (zone && slot) setSlotResize({ id: slot.id, rect: resizeSlot(zone, slot, d.handle, { x: p.x - d.start.x, y: d.start.y - p.y }) });
          } else if (d.pallet && !placingDoor) {
            const item = findPallet(layout, { zoneId: d.zone, slotId: d.slot, palletId: d.pallet });
            if (item) {
              setPalletPreview({
                id: d.pallet,
                ...palletDragPosition(item.pallet, item.zone.rotation, { x: p.x - d.start.x, y: d.start.y - p.y }),
              });
            }
          } else if (d.group && !placingDoor) {
            setGroupMove(moveSlotGroup(layout.zones ?? [], new Set(selectedSlots), { x: p.x - d.start.x, y: d.start.y - p.y }));
          } else if (d.slot && d.zone && !placingDoor) {
            // Slot follows the pointer every move; the layout only changes once on release.
            const zone = layout.zones?.find((z) => z.id === d.zone);
            const slot = zone?.slots.find((s) => s.id === d.slot);
            if (zone && slot) setSlotMove({ id: slot.id, ...slotDragPosition(zone, slot, { x: p.x - d.start.x, y: d.start.y - p.y }) });
          } else if (d.zone && !placingDoor && !d.slot) {
            const z = layout.zones?.find((zone) => zone.id === d.zone);
            if (z) setZonePreview({ id: z.id, x: round2(z.x + p.x - d.start.x), y: round2(z.y - (p.y - d.start.y)) });
          } else if (d.index >= 0 && !placingDoor) {
            const raw = { x: roundCoord(p.x), y: roundCoord(extentY - p.y) };
            setPreview({ index: d.index, point: snapVertex(raw, layout.points, d.index, closed) });
          } else if (d.wall >= 0 && !placingDoor && editable && closed) {
            const nextPoints = offsetWall(layout.points, d.wall, { x: p.x - d.start.x, y: d.start.y - p.y });
            if (nextPoints) setWallPreview(nextPoints);
          }
        }}
        onPointerUp={(event) => {
          const d = drag.current;
          if (!d || d.id !== event.pointerId) return;
          drag.current = null;
          setDragDrawStart(null);
          setDragging('');
          event.currentTarget.releasePointerCapture(event.pointerId);

          if (d.box) {
            setMarquee(null);
            if (!d.moved) {
              if (d.slot) toggleSlot(d.slot);
              return;
            }
            const end = new DOMPoint(event.clientX, event.clientY).matrixTransform(d.inverse);
            const found = slotsInBox(d.start, end);
            const base = selectedSlots.length ? selectedSlots : selectedSlot && selectedSlot !== 'new' ? [selectedSlot] : [];
            if (found.length) onSlotsSelect?.([...base, ...found.filter(id => !base.includes(id))]);
            return;
          }
          if (d.group) {
            const end = new DOMPoint(event.clientX, event.clientY).matrixTransform(d.inverse);
            setGroupMove(null);
            if (!d.moved) { onZoneSelect?.(d.zone, d.slot); return; }
            const positions = moveSlotGroup(layout.zones ?? [], new Set(selectedSlots), { x: end.x - d.start.x, y: d.start.y - end.y });
            const changed = (layout.zones ?? []).some(zone => zone.slots.some(slot => { const next = positions.get(slot.id); return next && (next.x !== slot.x || next.y !== slot.y); }));
            if (changed) onSlotsMove?.(positions);
            return;
          }
          if (d.pan) {
            if (!d.moved && d.toggle && d.slot) { toggleSlot(d.slot); return; }
            if (!d.moved && d.pallet && d.canSelect) onPalletSelect?.({ zoneId: d.zone, slotId: d.slot, palletId: d.pallet });
            else if (!d.moved && d.zone && d.canSelect && !placingDoor) onZoneSelect?.(d.zone, d.slot || undefined);
            else if (!d.moved && d.wall >= 0 && d.canSelect && !placingDoor) onEdgeSelect?.(d.wall);
            else if (!d.moved && d.canSelect && closed && d.floor && !d.zone && !d.pallet && d.index < 0) onFloorSelect?.();
            else if (!d.moved && d.canSelect && closed && d.index < 0 && d.wall < 0 && !d.zone && !d.pallet) onDeselect?.();
            return;
          }
          if (drawingZone || drawingSlot) {
            const end = new DOMPoint(event.clientX, event.clientY).matrixTransform(d.inverse);
            const rect = makeRectangle(d.start, end, drawingSlot);
            if (Math.hypot(event.clientX - d.screenX, event.clientY - d.screenY) > 4 && rect.width >= 0.01 && rect.length >= 0.01) {
              if (drawingSlot) onSlotRectangle?.(drawingSlot, rect);
              else onRectangle?.(rect);
            }
            setRectangle(null);
            return;
          }
          if (d.zoneHandle && d.zone && !placingDoor) {
            const zone = layout.zones?.find((z) => z.id === d.zone);
            const end = new DOMPoint(event.clientX, event.clientY).matrixTransform(d.inverse);
            if (d.moved && zone) {
              const next = resizeZone(zone, d.zoneHandle, { x: end.x - d.start.x, y: d.start.y - end.y }, isReceivingZone(layout, zone) && zone.slots.length === 1);
              if (next.x !== zone.x || next.y !== zone.y || next.width !== zone.width || next.length !== zone.length) onZoneResize?.(next);
            }
            setZoneResize(null);
            return;
          }
          if (d.handle && d.slot && !placingDoor) {
            const zone = layout.zones?.find((z) => z.id === d.zone);
            const slot = zone?.slots.find((s) => s.id === d.slot);
            const end = new DOMPoint(event.clientX, event.clientY).matrixTransform(d.inverse);
            if (d.moved && zone && slot) {
              const rect = resizeSlot(zone, slot, d.handle, { x: end.x - d.start.x, y: d.start.y - end.y });
              if (rect.x !== slot.x || rect.y !== slot.y || rect.width !== slot.width || rect.length !== slot.length) onSlotResize?.(zone.id, slot.id, rect);
            }
            setSlotResize(null);
            return;
          }
          if (d.pallet && !placingDoor) {
            const selection = { zoneId: d.zone, slotId: d.slot, palletId: d.pallet };
            onPalletSelect?.(selection);
            const item = findPallet(layout, selection);
            if (d.moved && item) {
              const end = new DOMPoint(event.clientX, event.clientY).matrixTransform(d.inverse);
              onPalletMove?.(selection, palletDragPosition(item.pallet, item.zone.rotation, { x: end.x - d.start.x, y: d.start.y - end.y }));
            }
            setPalletPreview(null);
            return;
          }
          if (d.zone && !placingDoor) {
            if (d.slot) onZoneSelect?.(d.zone, d.slot);
            else onZoneSelect?.(d.zone);
            if (d.moved && d.slot) {
              const zone = layout.zones?.find((z) => z.id === d.zone);
              const slot = zone?.slots.find((s) => s.id === d.slot);
              const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(d.inverse);
              if (zone && slot) {
                const next = slotDragPosition(zone, slot, { x: p.x - d.start.x, y: d.start.y - p.y });
                if (next.x !== slot.x || next.y !== slot.y) onSlotMove?.(zone.id, slot.id, next.x, next.y);
              }
            } else if (d.moved && zonePreview) {
              onZoneMove?.(d.zone, round2(zonePreview.x), round2(zonePreview.y));
            }
            setZonePreview(null);
            setSlotMove(null);
            return;
          }
          if (placingDoor) {
            if (!d.moved && d.wall >= 0) {
              const a = layout.points[d.wall];
              const b = layout.points[(d.wall + 1) % layout.points.length];
              const length = Math.hypot(b.x - a.x, b.y - a.y);
              if (length) {
                onDoorPosition?.(
                  d.wall,
                  Math.max(
                    0,
                    Math.min(
                      Math.max(0, length - doorWidth),
                      ((d.start.x - a.x) * (b.x - a.x) + (extentY - d.start.y - a.y) * (b.y - a.y)) / length,
                    ),
                  ),
                );
              }
            }
            return;
          }
          if (d.wall >= 0) {
            if (d.moved && closed && editable) {
              const end = new DOMPoint(event.clientX, event.clientY).matrixTransform(d.inverse);
              const nextPoints = offsetWall(layout.points, d.wall, { x: end.x - d.start.x, y: d.start.y - end.y }) ?? wallPreview;
              if (nextPoints) {
                onEdgeSelect?.(d.wall);
                onWallMove?.(nextPoints);
              }
            } else {
              onEdgeSelect?.(d.wall);
            }
            setWallPreview(null);
            return;
          }
          if (d.moved && (d.index >= 0 || closed)) {
            if (preview) onMove(preview.index, preview.point);
            setPreview(null);
            return;
          }
          if (d.index === 0 && !closed && layout.points.length >= 3) {
            onClose();
            return;
          }
          if (!closed && editable && layout.points.length < 100) {
            const endPt = new DOMPoint(event.clientX, event.clientY).matrixTransform(d.inverse);
            if (layout.points.length === 0 && d.moved) {
              const startRaw = { x: roundCoord(d.start.x), y: roundCoord(extentY - d.start.y) };
              const endRaw = { x: roundCoord(endPt.x), y: roundCoord(extentY - endPt.y) };
              if (Math.hypot(endRaw.x - startRaw.x, endRaw.y - startRaw.y) >= 0.1) {
                if (onSegment) onSegment(startRaw, endRaw);
                else onPoint(startRaw);
                return;
              }
            }
            const targetPt = d.moved ? endPt : d.start;
            const raw = { x: roundCoord(targetPt.x), y: roundCoord(extentY - targetPt.y) };
            const snapped = snapDrawPoint(raw, layout.points);
            if (snapped.snapClose) {
              onClose();
              return;
            }
            if (snapped.point.x >= -1000 && snapped.point.y >= -1000 && snapped.point.x <= 1000 && snapped.point.y <= 1000) {
              onPoint(snapped.point);
            }
          }
        }}
        onPointerCancel={() => {
          drag.current = null;
          setDragDrawStart(null);
          setHoverDraw(null);
          setPalletPreview(null);
          setPreview(null);
          setRectangle(null);
          setZonePreview(null);
          setSlotResize(null);
          setWallPreview(null);
          setGroupMove(null);
          setMarquee(null);
        }}
      >
        <defs>
          <pattern id="warehouse-plan-grid" width="1" height="1" patternUnits="userSpaceOnUse">
            <path d="M 1 0 L 0 0 0 1" fill="none" stroke="#b9c7d9" strokeWidth="0.02" />
          </pattern>
        </defs>
        <rect x={-5000} y={-5000} width={10000} height={10000} fill="url(#warehouse-plan-grid)" />

        {closed ? (
          <polygon
            data-floor
            points={points.map((p) => `${p.x},${extentY - p.y}`).join(' ')}
            fill={COLORS.brand.primaryLight}
            fillOpacity={floorSelected ? 1 : 0.7}
            stroke={COLORS.brand.primary}
            strokeWidth={floorSelected ? 3 : 2}
            strokeDasharray={floorSelected ? '8 4' : undefined}
            vectorEffect="non-scaling-stroke"
          />
        ) : (
          <polyline
            points={points.map((p) => `${p.x},${extentY - p.y}`).join(' ')}
            fill="none"
            stroke={COLORS.brand.primary}
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
          />
        )}

        {activeHoverDraw && (() => {
          const last = points.length > 0 ? points[points.length - 1] : dragDrawStart;
          if (!last) return null;
          const target = activeHoverDraw.point;
          const len = Math.hypot(target.x - last.x, target.y - last.y);
          const deg = Math.round((Math.atan2(target.y - last.y, target.x - last.x) * 180) / Math.PI);
          const color = activeHoverDraw.snapClose ? '#059669' : '#4f46e5';
          return (
            <g pointerEvents="none">
              <line
                x1={last.x}
                y1={extentY - last.y}
                x2={target.x}
                y2={extentY - target.y}
                stroke={color}
                strokeWidth={1.5}
                strokeDasharray="6 4"
                vectorEffect="non-scaling-stroke"
              />
              <circle
                cx={target.x}
                cy={extentY - target.y}
                r={Math.max(0.08, current.width * 0.006)}
                fill={color}
                fillOpacity={0.35}
                stroke={color}
                strokeWidth="0.04"
              />
              {len >= 0.05 && (
                <text
                  x={(last.x + target.x) / 2}
                  y={extentY - (last.y + target.y) / 2 - 0.22}
                  textAnchor="middle"
                  fontSize={Math.max(0.24, current.width * 0.011)}
                  fill={color}
                  stroke="#f8fafc"
                  strokeWidth="0.06"
                  paintOrder="stroke"
                >
                  {len.toFixed(2)} m, {deg}°
                </text>
              )}
            </g>
          );
        })()}

        {closed &&
          (layout.zones ?? []).map((original) => {
            const zone = zoneResize?.id === original.id ? zoneResize : zonePreview?.id === original.id ? { ...original, ...zonePreview } : original;
            const polygon = corners(zone);
            const origin = polygon[0];
            return (
              <g key={zone.id} data-zone={zone.id}>
                <polygon
                  points={polygon.map((p) => `${p.x},${extentY - p.y}`).join(' ')}
                  fill={zone.color}
                  fillOpacity={0.3}
                  stroke={selectedZone === zone.id ? COLORS.text.main : zone.color}
                  strokeWidth={selectedZone === zone.id ? 2 : 1}
                  vectorEffect="non-scaling-stroke"
                />
                <text x={origin.x + 0.15} y={extentY - origin.y - 0.25} fontSize={Math.max(0.25, current.width * 0.012)} fill="#111827" pointerEvents="none">
                  {zone.name}, {layout.functions?.find((f) => f.id === zone.functionId)?.name ?? ''}
                </text>
                {zonePreview?.id === zone.id && (() => {
                  const middle = polygon.reduce((sum, p) => ({ x: sum.x + p.x / polygon.length, y: sum.y + p.y / polygon.length }), { x: 0, y: 0 });
                  return (
                    <text x={middle.x} y={extentY - middle.y} textAnchor="middle" dominantBaseline="middle" fontSize={Math.max(0.24, current.width * 0.011)}
                      fill={COLORS.text.main} stroke={COLORS.bg.card} strokeWidth="0.06" paintOrder="stroke" pointerEvents="none">
                      X {zone.x.toFixed(2)} · Y {zone.y.toFixed(2)} m
                    </text>
                  );
                })()}
                {zone.slots.map((original) => {
                  const slot = slotResize?.id === original.id ? { ...original, ...slotResize.rect }
                    : slotMove?.id === original.id ? { ...original, x: slotMove.x, y: slotMove.y }
                    : groupMove?.has(original.id) ? { ...original, ...groupMove.get(original.id) } : original;
                  const active = (selectedZone === zone.id && selectedSlot === slot.id) || selectedSlots.includes(slot.id);
                  const center = slotCorners(zone, { ...slot, x: slot.x + slot.width / 2, y: slot.y + slot.length / 2, width: 0.01, length: 0.01 })[0];
                  const handleSize = Math.max(0.12, current.width * 0.007);
                  return (
                  <g key={slot.id} data-slot={slot.id}>
                    <polygon
                      points={slotCorners(zone, slot).map((p) => `${p.x},${extentY - p.y}`).join(' ')}
                      fill={slot.locationId && occupiedColumns?.has(slot.locationId) ? COLORS.status.warning.text : slot.locationId ? SLOT_COLORS.linked : SLOT_COLORS.unlinked}
                      fillOpacity={0.75}
                      stroke={active ? COLORS.brand.primary : COLORS.text.secondary}
                      strokeWidth={active ? 2 : 1}
                      strokeDasharray={active ? undefined : '4 3'}
                      vectorEffect="non-scaling-stroke"
                    />
                    {(active || slotResize?.id === slot.id || slotMove?.id === slot.id || !!groupMove?.has(slot.id)) && (
                      <text
                        x={center.x}
                        y={extentY - center.y}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize={Math.max(0.24, current.width * 0.011)}
                        fill={COLORS.text.main}
                        stroke={COLORS.bg.card}
                        strokeWidth="0.06"
                        paintOrder="stroke"
                        pointerEvents="none"
                      >
                        {slotMove?.id === slot.id || groupMove?.has(slot.id) ? `X ${slot.x.toFixed(2)} · Y ${slot.y.toFixed(2)} m` : `${slot.width.toFixed(2)} × ${slot.length.toFixed(2)} m`}
                      </text>
                    )}
                    <text
                      x={slotCorners(zone, slot)[0].x + 0.05}
                      y={extentY - slotCorners(zone, slot)[0].y - 0.1}
                      fill="#111827"
                      fontSize={Math.max(0.2, current.width * 0.009)}
                      pointerEvents="none"
                    >
                      {slot.name} · {slot.locationId ? locationCodes?.get(slot.locationId) ?? 'Vị trí không còn' : 'Chưa gán vị trí'}
                    </text>
                    {(slot.pallets ?? []).map((pallet) => {
                      const displayed = palletPreview?.id === pallet.id ? { ...pallet, ...palletPreview } : pallet;
                      const palletShape = palletCorners(zone, slot, displayed);
                      const over = palletHeight(pallet) > (zone.maxHeight ?? layout.maxStackHeight ?? layout.height) + 1e-7;
                      return (
                        <polygon
                          data-pallet={pallet.id}
                          role="button"
                          aria-label={'Pallet ' + pallet.code}
                          tabIndex={0}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              event.stopPropagation();
                              onPalletSelect?.({ zoneId: zone.id, slotId: slot.id, palletId: pallet.id });
                            }
                          }}
                          key={pallet.id}
                          points={palletShape.map((p) => `${p.x},${extentY - p.y}`).join(' ')}
                          fill={over ? COLORS.status.danger.text : COLORS.brand.primary}
                          fillOpacity={0.8}
                          stroke={selectedPallet?.palletId === pallet.id ? COLORS.text.main : COLORS.bg.card}
                          strokeWidth={selectedPallet?.palletId === pallet.id ? 2 : 1}
                          vectorEffect="non-scaling-stroke"
                        >
                          <title>
                            {pallet.code}, {palletHeight(pallet).toFixed(3)} m{over ? ', Vượt giới hạn' : ''}
                          </title>
                        </polygon>
                      );
                    })}
                    {active && !isReceivingZone(layout, zone) && !multi && editable && !drawingZone && !drawingSlot && !placingDoor && SLOT_HANDLES.map((handle) => {
                      const local = handlePoint(slot, handle);
                      const world = slotCorners(zone, { ...slot, x: local.x, y: local.y, width: 0.01, length: 0.01 })[0];
                      const corner = handle.sx !== 0 && handle.sy !== 0;
                      return (
                        <rect
                          key={`${handle.sx},${handle.sy}`}
                          data-slot-handle={`${handle.sx},${handle.sy}`}
                          aria-label={'Kéo để đổi kích thước ô ' + slot.name}
                          x={world.x - handleSize / 2}
                          y={extentY - world.y - handleSize / 2}
                          width={handleSize}
                          height={handleSize}
                          fill={corner ? COLORS.brand.primary : COLORS.bg.card}
                          stroke={COLORS.brand.primary}
                          strokeWidth={handleSize * 0.25}
                          style={{ cursor: handleCursor(handle) }}
                        />
                      );
                    })}
                  </g>
                  );
                })}
                {selectedZone === zone.id && editable && (isReceivingZone(layout, zone) || !zone.slots.some((slot) => slot.id === selectedSlot)) && !drawingZone && !drawingSlot && !placingDoor &&
                  SLOT_HANDLES.map((handle) => {
                    const r = (zone.rotation * Math.PI) / 180;
                    const local = handlePoint({ x: 0, y: 0, width: zone.width, length: zone.length }, handle);
                    const world = { x: zone.x + local.x * Math.cos(r) - local.y * Math.sin(r), y: zone.y + local.x * Math.sin(r) + local.y * Math.cos(r) };
                    const size = Math.max(0.14, current.width * 0.008);
                    return (
                      <rect key={`${handle.sx},${handle.sy}`} data-zone-handle={`${handle.sx},${handle.sy}`} aria-label={'Kéo để đổi kích thước khu vực ' + zone.name}
                        x={world.x - size / 2} y={extentY - world.y - size / 2} width={size} height={size}
                        fill={handle.sx && handle.sy ? COLORS.text.main : COLORS.bg.card} stroke={COLORS.text.main} strokeWidth={1.5} vectorEffect="non-scaling-stroke"
                        style={{ cursor: handleCursor(handle) }} />
                    );
                  })}
                {(zoneResize?.id === zone.id) && (() => {
                  const middle = polygon.reduce((sum, p) => ({ x: sum.x + p.x / polygon.length, y: sum.y + p.y / polygon.length }), { x: 0, y: 0 });
                  return (
                    <text x={middle.x} y={extentY - middle.y} textAnchor="middle" dominantBaseline="middle" fontSize={Math.max(0.24, current.width * 0.011)}
                      fill={COLORS.text.main} stroke={COLORS.bg.card} strokeWidth="0.06" paintOrder="stroke" pointerEvents="none">
                      {zone.width.toFixed(2)} × {zone.length.toFixed(2)} m
                    </text>
                  );
                })()}
              </g>
            );
          })}

        {marquee && (
          <rect data-marquee x={Math.min(marquee.a.x, marquee.b.x)} y={Math.min(marquee.a.y, marquee.b.y)}
            width={Math.abs(marquee.a.x - marquee.b.x)} height={Math.abs(marquee.a.y - marquee.b.y)}
            fill={COLORS.brand.primary} fillOpacity={0.08} stroke={COLORS.brand.primary} strokeWidth={1} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" pointerEvents="none" />
        )}
        {rectangleView && !drawingSlot && (
          <rect
            x={rectangleView.x}
            y={extentY - rectangleView.y - rectangleView.length}
            width={rectangleView.width}
            height={rectangleView.length}
            fill="#60a5fa"
            fillOpacity={0.3}
            stroke={COLORS.brand.primary}
            strokeWidth={1.5}
            strokeDasharray="6 4"
            vectorEffect="non-scaling-stroke"
            pointerEvents="none"
          />
        )}
        {slotPreview &&
          (() => {
            const zone = layout.zones?.find((z) => z.id === slotPreview.zoneId);
            if (!zone) return null;
            return (
              <polygon
                points={slotCorners(zone, { ...slotPreview.rect, id: 'preview', name: '' })
                  .map((p) => `${p.x},${extentY - p.y}`)
                  .join(' ')}
                fill="#fef08a"
                fillOpacity={0.65}
                stroke={COLORS.status.warning.text}
                strokeWidth={1.5}
                strokeDasharray="6 4"
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />
            );
          })()}

        {Array.from({ length: edgeCount }, (_, i) => {
          const a = points[i];
          const b = points[(i + 1) % points.length];
          const isSelected = selectedEdge === i;
          const isHovered = hoveredEdge === i && !placingDoor && !drawingZone && !drawingSlot;
          return (
            <g key={'wall' + i}>
            {(isSelected || isHovered) && (
              <line x1={a.x} y1={extentY - a.y} x2={b.x} y2={extentY - b.y} pointerEvents="none" strokeLinecap="round"
                stroke={isSelected ? COLORS.status.warning.text : COLORS.status.warning.border} strokeWidth={3} vectorEffect="non-scaling-stroke" />
            )}
            <line
              data-wall={i}
              x1={a.x}
              y1={extentY - a.y}
              x2={b.x}
              y2={extentY - b.y}
              stroke="transparent"
              strokeWidth={12}
              vectorEffect="non-scaling-stroke"
              strokeLinecap="round"
              pointerEvents={!closed || drawingZone || drawingSlot ? 'none' : 'stroke'}
              role={placingDoor ? 'button' : undefined}
              tabIndex={placingDoor ? 0 : undefined}
              aria-label={placingDoor ? 'Đặt cửa trên tường ' + (i + 1) : undefined}
              onPointerEnter={() => setHoveredEdge(i)}
              onPointerLeave={() => setHoveredEdge((cur) => (cur === i ? -1 : cur))}
              onKeyDown={(event) => {
                if (placingDoor && (event.key === 'Enter' || event.key === ' ')) {
                  event.preventDefault();
                  event.stopPropagation();
                  onDoorPosition?.(i, Math.max(0, (Math.hypot(b.x - a.x, b.y - a.y) - doorWidth) / 2));
                }
              }}
            />
            </g>
          );
        })}

        {closed &&
          placingDoor &&
          selectedEdge >= 0 &&
          points[selectedEdge] &&
          (() => {
            const a = points[selectedEdge];
            const b = points[(selectedEdge + 1) % points.length];
            const len = Math.hypot(b.x - a.x, b.y - a.y);
            if (!len) return null;
            return (
              <line
                x1={a.x + ((b.x - a.x) * doorOffset) / len}
                y1={extentY - a.y - ((b.y - a.y) * doorOffset) / len}
                x2={a.x + ((b.x - a.x) * (doorOffset + doorWidth)) / len}
                y2={extentY - a.y - ((b.y - a.y) * (doorOffset + doorWidth)) / len}
                data-door-preview
                stroke={COLORS.status.success.text}
                strokeWidth={4}
                strokeDasharray="6 4"
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />
            );
          })()}

        {points.map((p, i) => {
          const b = points[(i + 1) % points.length];
          const hasEdge = closed || i < points.length - 1;
          const len = hasEdge ? Math.hypot(p.x - b.x, p.y - b.y) : 0;
          const mx = hasEdge ? (p.x + b.x) / 2 : 0;
          const my = hasEdge ? extentY - (p.y + b.y) / 2 - 0.25 : 0;
          const fontSize = Math.max(0.25, current.width * 0.012);
          const isSelected = selectedEdge === i;
          const isHovered = hoveredEdge === i;
          return (
            <g key={i}>
              <circle
                data-vertex={i}
                cx={p.x}
                cy={extentY - p.y}
                r={Math.max(0.1, current.width * 0.008)}
                fill={i === 0 && activeHoverDraw?.snapClose ? '#059669' : '#3730a3'}
                stroke="white"
                strokeWidth="0.04"
                pointerEvents={drawingZone || drawingSlot ? 'none' : 'auto'}
              />
              <text x={p.x + 0.2} y={extentY - p.y - 0.25} fontSize={Math.max(0.25, current.width * 0.013)} fill="#172554" pointerEvents="none">
                {i + 1}
              </text>
              {hasEdge && (
                <g
                  data-wall={i}
                  role={placingDoor ? undefined : 'button'}
                  tabIndex={placingDoor || drawingZone || drawingSlot ? undefined : 0}
                  aria-label={placingDoor ? undefined : `Chọn cạnh ${i + 1}`}
                  pointerEvents={placingDoor || drawingZone || drawingSlot ? 'none' : 'auto'}
                  onPointerEnter={() => setHoveredEdge(i)}
                  onPointerLeave={() => setHoveredEdge((cur) => (cur === i ? -1 : cur))}
                  onKeyDown={(event) => {
                    if (!placingDoor && (event.key === 'Enter' || event.key === ' ')) {
                      event.preventDefault();
                      event.stopPropagation();
                      onEdgeSelect?.(i);
                    }
                  }}
                >
                  <rect
                    x={mx - fontSize * 3.4}
                    y={my - fontSize * 0.95}
                    width={fontSize * 6.8}
                    height={fontSize * 1.35}
                    rx={fontSize * 0.35}
                    fill={isSelected ? '#fef3c7' : isHovered ? '#fffbeb' : '#f8fafc'}
                    fillOpacity={0.94}
                    stroke={isSelected ? '#d97706' : isHovered ? '#f59e0b' : '#cbd5e1'}
                    strokeWidth={Math.max(0.025, current.width * 0.0015)}
                  />
                  <text
                    x={mx}
                    y={my}
                    textAnchor="middle"
                    fontSize={fontSize}
                    fontWeight={isSelected ? 700 : 600}
                    fill={isSelected ? '#92400e' : '#1e293b'}
                  >
                    T{i + 1}, {len.toFixed(2)} m
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {layout.doors.map((door, i) => {
          const a = points[door.edge];
          const b = points[(door.edge + 1) % points.length];
          if (!a || !b) return null;
          const len = Math.hypot(b.x - a.x, b.y - a.y);
          if (!len) return null;
          const ends = {
            x1: a.x + ((b.x - a.x) * door.offset) / len,
            y1: extentY - a.y - ((b.y - a.y) * door.offset) / len,
            x2: a.x + ((b.x - a.x) * (door.offset + door.width)) / len,
            y2: extentY - a.y - ((b.y - a.y) * (door.offset + door.width)) / len,
          };
          return (
            <g key={i} data-door={i} pointerEvents="none">
              <line {...ends} stroke={COLORS.bg.card} strokeWidth={5} vectorEffect="non-scaling-stroke" />
              <line {...ends} stroke={COLORS.status.success.text} strokeWidth={3} vectorEffect="non-scaling-stroke" />
              <title>Cửa {i + 1}, rộng {door.width} m</title>
            </g>
          );
        })}
      </svg>
      <p className="warehouse3d-hint">
        Bấm cạnh hoặc nhãn kích thước (T1, T2…) để chọn và tăng/giảm độ dài, Kéo thẳng cạnh tường để đẩy/kéo như SketchUp, Kéo đỉnh để chỉnh góc, Cuộn chuột để zoom, Chuột phải hoặc Ctrl + kéo để di chuyển, Nhấn 0 để vừa bản vẽ.
      </p>
    </>
  );
}
