import { findPallet, palletDragPosition, type PalletSelection } from './pallet-placement';
import { COLORS } from '../../config/colors';
import { corners, offsetWall, palletCorners, palletHeight, slotCorners } from './layout-geometry';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@shared/ui';
import type { Layout, Point } from './types';

type View = { x: number; y: number; width: number; height: number };
type Rect = { x: number; y: number; width: number; length: number };

const round1 = (value: number) => Math.round(value * 10) / 10;
const roundCoord = (value: number) => Math.min(1000, Math.max(-1000, round1(value)));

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
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [tool, setTool] = useState<'draw' | 'pan'>('draw');
  const [view, setView] = useState<View | null>(null);
  const [palletPreview, setPalletPreview] = useState<{ id: string; x: number; y: number } | null>(null);
  const [zonePreview, setZonePreview] = useState<{ id: string; x: number; y: number } | null>(null);
  const [rectangle, setRectangle] = useState<Rect | null>(null);
  const [preview, setPreview] = useState<{ index: number; point: Point } | null>(null);
  const [wallPreview, setWallPreview] = useState<Point[] | null>(null);
  const [hoveredEdge, setHoveredEdge] = useState(-1);
  const [hoverDraw, setHoverDraw] = useState<{ point: Point; snapClose: boolean } | null>(null);
  const [dragDrawStart, setDragDrawStart] = useState<Point | null>(null);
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
    moved: boolean;
    canSelect: boolean;
    pan: boolean;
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

  return (
    <>
      {editable && pendingZone && !drawingZone && (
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
      {editable && pendingSlot && !drawingSlot && (
        <div className="warehouse3d-guide" role="status">
          <p>
            Đã vẽ ô {pendingSlot.rect.width.toFixed(2)} × {pendingSlot.rect.length.toFixed(2)} m trong khu vực đã chọn.
          </p>
          <div className="warehouse3d-actions">
            <Button htmlType="submit" form="new-slot-form">
              Xác nhận ô pallet
            </Button>
            <Button variant="outline" onClick={onCancelRectangle}>
              Hủy khung mới
            </Button>
          </div>
        </div>
      )}
      {drawingSlot && (
        <p className="warehouse3d-guide">
          Kéo chuột trái để vẽ ô trong khu vực đã chọn. Thả chuột, kiểm tra thông tin bên trái rồi bấm Thêm ô.
        </p>
      )}
      {drawingZone && (
        <p className="warehouse3d-guide">
          Kéo chuột trái từ một góc tới góc đối diện để vẽ khu vực, sau đó nhập tên/chức năng bên trái. Chuột phải hoặc
          Ctrl để di chuyển khung nhìn.
        </p>
      )}
      {placingDoor && (
        <p className="warehouse3d-guide">
          Bấm vị trí trên tường muốn đặt cửa. Vị trí xem trước hiện nét đứt xanh; bấm Thêm cửa để xác nhận.
        </p>
      )}
      <div className="plan-controls" aria-label="Công cụ mặt bằng">
        <div className="warehouse3d-actions">
          {editable && closed && onStartZone && (
            <Button variant={drawingZone ? 'primary' : 'outline'} onClick={onStartZone}>
              Vẽ khu vực
            </Button>
          )}
          {editable && closed && onStartSlot && (
            <Button variant={drawingSlot ? 'primary' : 'outline'} disabled={!selectedZone} onClick={onStartSlot}>
              Vẽ ô pallet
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
            ✋ Kéo khung nhìn
          </Button>
        </div>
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
      </div>

      <svg
        ref={svg}
        className={`warehouse3d-plan tool-${drawingZone || drawingSlot || placingDoor ? 'draw' : tool}`}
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
            setRectangle(null);
            setPreview(null);
            setWallPreview(null);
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
          const pan =
            (tool === 'pan' && !placingDoor && !drawingZone && !drawingSlot) ||
            (closed && index < 0 && wall < 0 && !zone && !slot && !pallet && !drawingZone && !drawingSlot && !placingDoor) ||
            event.button === 1 ||
            event.button === 2 ||
            event.ctrlKey ||
            !editable;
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
            moved: false,
            canSelect: event.button === 0 && !event.ctrlKey && tool !== 'pan',
            pan,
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

          if (d.pan) {
            setView({ ...d.view, x: d.view.x - (p.x - d.start.x), y: d.view.y - (p.y - d.start.y) });
          } else if (drawingZone || drawingSlot) {
            setRectangle(makeRectangle(d.start, p, drawingSlot));
          } else if (d.pallet && !placingDoor) {
            const item = findPallet(layout, { zoneId: d.zone, slotId: d.slot, palletId: d.pallet });
            if (item) {
              setPalletPreview({
                id: d.pallet,
                ...palletDragPosition(item.pallet, item.zone.rotation, { x: p.x - d.start.x, y: d.start.y - p.y }),
              });
            }
          } else if (d.zone && !placingDoor && !d.slot) {
            const z = layout.zones?.find((zone) => zone.id === d.zone);
            if (z) setZonePreview({ id: z.id, x: z.x + p.x - d.start.x, y: z.y - (p.y - d.start.y) });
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
          event.currentTarget.releasePointerCapture(event.pointerId);

          if (d.pan) {
            if (!d.moved && d.pallet && d.canSelect) onPalletSelect?.({ zoneId: d.zone, slotId: d.slot, palletId: d.pallet });
            else if (!d.moved && d.zone && d.canSelect && !placingDoor) onZoneSelect?.(d.zone, d.slot || undefined);
            else if (!d.moved && d.wall >= 0 && d.canSelect && !placingDoor) onEdgeSelect?.(d.wall);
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
                const dx = p.x - d.start.x;
                const dy = -(p.y - d.start.y);
                const r = (zone.rotation * Math.PI) / 180;
                onSlotMove?.(
                  zone.id,
                  slot.id,
                  Math.round((slot.x + dx * Math.cos(r) + dy * Math.sin(r)) * 20) / 20,
                  Math.round((slot.y - dx * Math.sin(r) + dy * Math.cos(r)) * 20) / 20,
                );
              }
            } else if (d.moved && zonePreview) {
              onZoneMove?.(d.zone, round1(zonePreview.x), round1(zonePreview.y));
            }
            setZonePreview(null);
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
          setWallPreview(null);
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
            points={points.map((p) => `${p.x},${extentY - p.y}`).join(' ')}
            fill="#dce7ff"
            stroke="#3730a3"
            strokeWidth="0.07"
          />
        ) : (
          <polyline
            points={points.map((p) => `${p.x},${extentY - p.y}`).join(' ')}
            fill="none"
            stroke="#3730a3"
            strokeWidth="0.07"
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
                strokeWidth="0.06"
                strokeDasharray="0.16 0.1"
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
                  {len.toFixed(2)} m · {deg}°
                </text>
              )}
            </g>
          );
        })()}

        {closed &&
          (layout.zones ?? []).map((original) => {
            const zone = zonePreview?.id === original.id ? { ...original, ...zonePreview } : original;
            const polygon = corners(zone);
            const origin = polygon[0];
            return (
              <g key={zone.id} data-zone={zone.id}>
                <polygon
                  points={polygon.map((p) => `${p.x},${extentY - p.y}`).join(' ')}
                  fill={zone.color}
                  fillOpacity={0.3}
                  stroke={selectedZone === zone.id ? '#111827' : zone.color}
                  strokeWidth={selectedZone === zone.id ? 0.12 : 0.06}
                  style={{ cursor: editable ? 'move' : 'pointer' }}
                />
                <text x={origin.x + 0.15} y={extentY - origin.y - 0.25} fontSize={Math.max(0.25, current.width * 0.012)} fill="#111827" pointerEvents="none">
                  {zone.name} · {layout.functions?.find((f) => f.id === zone.functionId)?.name ?? ''}
                </text>
                {zone.slots.map((slot) => (
                  <g key={slot.id} data-slot={slot.id}>
                    <polygon
                      points={slotCorners(zone, slot).map((p) => `${p.x},${extentY - p.y}`).join(' ')}
                      fill="#fff"
                      fillOpacity={0.45}
                      stroke="#334155"
                      strokeWidth={selectedZone === zone.id && selectedSlot === slot.id ? 0.12 : 0.04}
                      strokeDasharray="0.12 0.08"
                    />
                    <text
                      x={slotCorners(zone, slot)[0].x + 0.05}
                      y={extentY - slotCorners(zone, slot)[0].y - 0.1}
                      fill="#111827"
                      fontSize={Math.max(0.2, current.width * 0.009)}
                      pointerEvents="none"
                    >
                      {slot.name}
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
                          strokeWidth={selectedPallet?.palletId === pallet.id ? 0.12 : 0.04}
                          style={{ cursor: editable ? 'grab' : 'pointer' }}
                        >
                          <title>
                            {pallet.code} · {palletHeight(pallet).toFixed(3)} m{over ? ' · Vượt giới hạn' : ''}
                          </title>
                        </polygon>
                      );
                    })}
                  </g>
                ))}
              </g>
            );
          })}

        {rectangleView && !drawingSlot && (
          <rect
            x={rectangleView.x}
            y={extentY - rectangleView.y - rectangleView.length}
            width={rectangleView.width}
            height={rectangleView.length}
            fill="#60a5fa"
            fillOpacity={0.3}
            stroke="#1d4ed8"
            strokeWidth="0.08"
            strokeDasharray="0.15 0.1"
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
                stroke="#92400e"
                strokeWidth="0.08"
                strokeDasharray="0.15 0.1"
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
            <line
              key={'wall' + i}
              data-wall={i}
              x1={a.x}
              y1={extentY - a.y}
              x2={b.x}
              y2={extentY - b.y}
              stroke={isSelected ? '#d97706' : isHovered ? '#f59e0b' : 'transparent'}
              strokeWidth={isSelected ? Math.max(0.2, current.width * 0.013) : Math.max(0.22, current.width * 0.015)}
              strokeLinecap="round"
              pointerEvents={!closed || drawingZone || drawingSlot ? 'none' : 'stroke'}
              style={{
                cursor: placingDoor
                  ? 'crosshair'
                  : editable && closed && tool === 'draw' && !drawingZone && !drawingSlot
                    ? 'grab'
                    : !drawingZone && !drawingSlot
                      ? 'pointer'
                      : 'inherit',
              }}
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
          );
        })}

        {closed &&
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
                stroke="#059669"
                strokeWidth="0.25"
                strokeDasharray="0.15 0.1"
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
                style={{ cursor: editable && tool === 'draw' && !drawingZone && !drawingSlot ? 'move' : 'inherit' }}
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
                  style={{ cursor: placingDoor || drawingZone || drawingSlot ? 'inherit' : 'pointer' }}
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
                    T{i + 1} · {len.toFixed(2)} m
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
          return (
            <line
              key={i}
              x1={a.x + ((b.x - a.x) * door.offset) / len}
              y1={extentY - a.y - ((b.y - a.y) * door.offset) / len}
              x2={a.x + ((b.x - a.x) * (door.offset + door.width)) / len}
              y2={extentY - a.y - ((b.y - a.y) * (door.offset + door.width)) / len}
              stroke="#047857"
              strokeWidth="0.2"
              pointerEvents="none"
            />
          );
        })}
      </svg>
      <p className="warehouse3d-hint">
        Bấm cạnh hoặc nhãn kích thước (T1, T2…) để chọn và tăng/giảm độ dài · Kéo thẳng cạnh tường để đẩy/kéo như SketchUp · Kéo đỉnh để chỉnh góc · Cuộn chuột để zoom · Chuột phải hoặc Ctrl + kéo để di chuyển · Nhấn 0 để vừa bản vẽ.
      </p>
    </>
  );
}
