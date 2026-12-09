import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeftOutlined, CheckCircleOutlined, CloseOutlined, RotateLeftOutlined, SaveOutlined, UndoOutlined } from '@ant-design/icons';
import { Alert, Button, message as toast } from '@shared/ui';
import { moveSlotGroup, rotateSlotGroup } from './slot-resize';
import { useHasPermission } from '@shared/hooks';
import { useDeleteRackCellsMutation, useWarehouseDetailQuery, type Location, type Warehouse } from '../warehouse-stock/api';
import { cellsToDelete, wholeRacks } from './rack-cells';
import { useSaveWarehouseLayoutMutation } from './api';
import { BinInventory } from './BinInventory';
import { RackViewer } from './RackViewer';
import { RackPanel } from './RackPanel';
import { RackCellsDelete, SlotsDelete } from './RackCellsDelete';
import { CellsMaxLoad } from './CellsMaxLoad';
import { CreateRack } from './CreateRack';
import { Scene } from './Scene';
import { PlanCanvas } from './PlanCanvas';
import { PalletPlacement } from './PalletPlacement';
import { findPallet, placePallet, type PalletSelection } from './pallet-placement';
import { layoutProblem } from './validation';
import { NewZoneForm, ZoneDetails, type DrawnRect, type DrawnSlot } from './ZonesPanel';
import { applicationIssues, containmentIssues, heightWarnings, offsetWall, resizeEdge } from './layout-geometry';
import { area, type Layout, type Point, type Slot } from './types';
import { fitReceivingSlots, isReceivingZone, drawingSlots, nextSlotName, nextZoneName, takenSlotNames, duplicateSlots } from './drawing-slots';
import { DesignTools, PlanLegend, type ActiveTool, type DesignMode } from './DesignTools';
import { DoorForm, EdgeDetails, OutlineDraft, WarehouseOverview } from './FloorInspector';
import { LocationLinks } from './LocationLinks';
import './warehouse3d.css';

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
    points: next.points.map((p) => ({ x: round3(p.x + shiftX) || 0, y: round3(p.y + shiftY) || 0 })),
    zones: next.zones?.map((z) => ({ ...z, x: round3(z.x + shiftX) || 0, y: round3(z.y + shiftY) || 0 })),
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
  refreshWarehouse,
}: {
  warehouse: Warehouse & { locations: Location[]; layout3d?: Layout; layout3dApplied?: Layout; layout3dAppliedAt?: string };
  refreshWarehouse: () => Promise<unknown>;
}) {

  const navigate = useNavigate();
  const editable = useHasPermission('warehouse_location:update');
  const canCreateLocation = useHasPermission('warehouse_location:create');
  const [layout, setLayout] = useState<Layout>(
    () => warehouse.layout3d ? fitReceivingSlots({ ...warehouse.layout3d, zones:warehouse.layout3d.zones?.map(zone=>({
      ...zone,slots:zone.slots.map(slot=>{const copy={...slot};delete copy.pallets;delete copy.palletPlan;return copy;})
    })) }, warehouse.locations.map(row => row.code)) : { points: [], height: Number(warehouse.clearHeightMm) / 1000 || 4, doors: [] },
  );
  const [closed, setClosed] = useState(!!warehouse.layout3d);
  const [history, setHistory] = useState<{ layout: Layout; closed: boolean }[]>([]);
  const [stamp, setStamp] = useState(warehouse.updatedAt);
  const [params, setParams] = useSearchParams();
  const requestedView = params.get('view');
  const [rackLocationId,setRackLocationId] = useState<string>();
  const rackLocation=warehouse.locations.find(row=>row.id===rackLocationId);
  /** True once a single cell (tier × bay) is chosen in 3D or from the tier list; a 2D column only selects the rack. */
  const [rackCell,setRackCell] = useState(false);
  /** Every rack cell picked in 3D; Ctrl/Shift + click adds or removes one. The Delete key removes them with the cells above. */
  const [rackCellIds,setRackCellIds] = useState<string[]>([]);
  const canDeleteCells = useHasPermission('warehouse_location:update');
  const [deleteCells, deleting] = useDeleteRackCellsMutation();
  const hasRacks = warehouse.locations.some(location=>location.rack);
  // Racks are picked by tier in 3D, so a warehouse with racks opens there unless a view was asked for.
  const [mode, setMode] = useState<DesignMode>(requestedView === '3d' || requestedView === 'split' || requestedView === '2d' ? requestedView
    : hasRacks && warehouse.layout3d ? '3d' : '2d');
  const [showWalls, setShowWalls] = useState(!warehouse.locations.some(location=>location.rack));
  const [canvasTool, setCanvasTool] = useState<'select' | 'edit' | 'pan'>('select');
  /** Every selected slot; one entry for a normal selection, several after Shift/Ctrl + click or a selection box. */
  const [selectedSlots, setSelectedSlots] = useState<string[]>([]);
  const [focus, setFocus] = useState<{ slotIds: string[]; key: number }>();
  const [length, setLength] = useState(5);
  const [angle, setAngle] = useState(0);
  const [edge, setEdge] = useState(-1);
  const requestedLocation = params.get('locationId');
  const requestedSlot = params.get('slotId') ?? (requestedLocation ? drawingSlots(warehouse.layout3d).find(slot => slot.locationId === requestedLocation)?.id : null) ?? null;
  const initialZone = warehouse.layout3d?.zones?.find(zone => zone.slots.some(slot => slot.id === requestedSlot));
  // Location the user came here to place on the drawing; new slots are pre-linked to it until one is.
  const [targetLocation, setTargetLocation] = useState(requestedLocation && warehouse.locations.some(location => location.id === requestedLocation) ? requestedLocation : '');
  const [floorSelected, setFloorSelected] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(initialZone && requestedSlot ? requestedSlot : 'new');
  const [selectedZone, setSelectedZone] = useState(initialZone?.id ?? '');
  const [selectedPallet, setSelectedPallet] = useState<PalletSelection>();
  const [drawingSlot, setDrawingSlot] = useState('');
  const [drawnSlot, setDrawnSlot] = useState<DrawnSlot | null>(null);
  const [drawingZone, setDrawingZone] = useState(false);
  const [creatingZone, setCreatingZone] = useState(false);
  const [drawn, setDrawn] = useState<DrawnRect | null>(null);
  const [applied, setApplied] = useState(warehouse.layout3dApplied ? JSON.stringify(warehouse.layout3dApplied) : '');
  const [placingDoor, setPlacingDoor] = useState(false);
  const [offsetInput, setOffsetInput] = useState('0');
  const offset = /^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(offsetInput.trim()) ? Number(offsetInput.trim().replace(',', '.')) : NaN;
  const [width, setWidth] = useState(2);
  const [doorHeight, setDoorHeight] = useState(3);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [dirty, setDirty] = useState(() => layout.zones?.some((zone, index) => isReceivingZone(layout, zone) &&
    JSON.stringify(zone.slots.map(({id,x,y,width,length}) => [id,x,y,width,length])) !== JSON.stringify(warehouse.layout3d?.zones?.[index]?.slots.map(({id,x,y,width,length}) => [id,x,y,width,length]))) ?? false);
  const [save, { isLoading }] = useSaveWarehouseLayoutMutation();

  const edgeCount = closed ? layout.points.length : Math.max(0, layout.points.length - 1);
  const hasSelectedEdge = edge >= 0 && edge < edgeCount;
  const currentEdgeLength = hasSelectedEdge ? edgeLength(layout.points, edge, closed) : null;

  const stopDrawing = () => {
    setPlacingDoor(false);
    setDrawingZone(false);
    setDrawingSlot('');
    setDrawnSlot(null);
    setDrawn(null);
    setCreatingZone(false);
  };
  const commit = (next: Layout, nextClosed = closed, keepEdge = false) => {
    const normalized = normalizeLayout(next);
    setHistory((old) => [...old.slice(-49), { layout, closed }]);
    setLayout(normalized);
    setClosed(nextClosed);
    if (!nextClosed) {
      if (!keepEdge) setEdge(-1);
      stopDrawing();
    }
    const targetEdge = !nextClosed && !keepEdge ? -1 : edge;
    const syncedLength = edgeLength(normalized.points, targetEdge, nextClosed);
    if (syncedLength !== null) setLength(syncedLength);
    else if (targetEdge >= 0) setEdge(-1);
    setDirty(true);
    setMessage('');
    setError('');
  };

  const clearSelection = () => {
    setRackLocationId(undefined);
    setRackCellIds([]);
    setFloorSelected(false);
    setSelectedZone('');
    setSelectedSlot('new');
    setSelectedSlots([]);
    setSelectedPallet(undefined);
  };
  const selectEdge = (nextEdge: number) => {
    clearSelection();
    setEdge(nextEdge);
    const currentLen = edgeLength(layout.points, nextEdge, closed);
    if (currentLen !== null) setLength(currentLen);
  };

  const updateEdgeLength = (targetEdge: number, nextLength: number) => {
    if (!editable || isLoading) return;
    const resized = resizeEdge(layout.points, targetEdge, nextLength, closed);
    if (!resized) {
      setError('Cạnh phải có độ dài từ 0,01 đến 1000 m và nằm trong vùng 0–1000 m.');
      return;
    }
    const nextZones = resized.shift.x !== 0 || resized.shift.y !== 0
      ? layout.zones?.map((z) => ({ ...z, x: round3(z.x + resized.shift.x), y: round3(z.y + resized.shift.y) }))
      : layout.zones;
    const nextDoors = layout.doors.map((door) =>
      door.edge === targetEdge && door.width <= nextLength ? { ...door, offset: round3(Math.min(door.offset, nextLength - door.width)) } : door,
    );
    commit({ ...layout, points: resized.points, zones: nextZones, doors: nextDoors }, closed, true);
    setLength(round3(nextLength));
  };

  const unresolvedReceiving = layout.zones?.find(zone => isReceivingZone(layout, zone) && zone.slots.length > 1);
  const problem = closed ? (unresolvedReceiving ? `Chọn vị trí cần giữ trên sơ đồ cho khu ${unresolvedReceiving.name}.` : layoutProblem(layout)) : 'Khép kín mặt bằng để tiếp tục.';
  const spatialIssues = closed ? applicationIssues(layout) : [];
  const warnings = heightWarnings(layout);
  const unchangedSinceApply = applied === JSON.stringify(layout);
  const canApply = editable && closed && !problem && !spatialIssues.length && !isLoading && !unchangedSinceApply;
  const canSave = editable && closed && dirty && !problem && !isLoading;
  const validateZones = (next: Layout) => {
    const issue = layoutProblem(next) || containmentIssues(next).join(' ');
    if (issue) {
      setError(issue);
      return false;
    }
    return true;
  };
  // Placing a location ends as soon as one of its slots exists: a toast confirms it and the banner goes away.
  const endPlacement = () => {
    setTargetLocation('');
    if (params.has('locationId')) setParams(current => { const next = new URLSearchParams(current); next.delete('locationId'); return next; }, { replace: true });
  };
  const editZones = (next: Layout) => {
    next = fitReceivingSlots(next, warehouse.locations.map(row => row.code));
    if (!validateZones(next)) return false;
    commit(next);
    const placing = targetLocation && warehouse.locations.find(location => location.id === targetLocation);
    const slot = placing ? (next.zones ?? []).flatMap(zone => zone.slots.map(item => ({ zone, item }))).find(({ item }) => item.locationId === placing.id) : undefined;
    if (placing && slot) {
      toast.success(`Đã gắn vị trí ${placing.code} với ${slot.zone.name} / ${slot.item.name}. Bấm Lưu bản nháp để lưu liên kết.`);
      endPlacement();
    }
    return true;
  };
  const selectSlot = (zoneId: string, slotId = 'new', locationId?:string, additive = false) => {
    const linkedId=layout.zones?.find(zone=>zone.id===zoneId)?.slots.find(slot=>slot.id===slotId)?.locationId;
    if (locationId && additive && rackCell) {
      // Ctrl/Shift + click toggles one cell in the selection; the last one added is the cell shown in the panel.
      const next = rackCellIds.includes(locationId) ? rackCellIds.filter(id => id !== locationId) : [...rackCellIds, locationId];
      if (next.length) { setRackCellIds(next); setRackLocationId(next.at(-1)); setSelectedSlots(baysOf(next)); return; }
    }
    if (!locationId && additive && !rackCell && slotId !== 'new') {
      // Ctrl/Shift + click on a floor cell in 3D toggles it, as in the 2D plan.
      const base = selectedSlots.length ? selectedSlots : selectedSlot !== 'new' ? [selectedSlot] : [];
      const next = base.includes(slotId) ? base.filter(id => id !== slotId) : [...base, slotId];
      if (next.length) { selectSlots(next); return; }
    }
    setRackCellIds(locationId ? [locationId] : []);
    setRackLocationId(locationId??linkedId);
    setRackCell(!!locationId);
    setFloorSelected(false);
    setSelectedZone(zoneId);
    setSelectedSlot(slotId);
    setSelectedSlots(slotId && slotId !== 'new' ? [slotId] : []);
    setSelectedPallet(undefined);
    setEdge(-1);
    stopDrawing();
  };
  /** The drawing cells (bays) that carry the given rack cells: what moves when the selection is dragged. */
  const baysOf = (cellIds: string[]) => {
    const cells = warehouse.locations.filter(row => row.rack && cellIds.includes(row.id));
    return (layout.zones ?? []).flatMap(zone => zone.slots).filter(slot => {
      const anchor = warehouse.locations.find(row => row.id === slot.locationId)?.rack;
      return anchor && cells.some(cell => cell.rack!.code === anchor.code && cell.rack!.bay === anchor.bay);
    }).map(slot => slot.id);
  };
  /** Several slots at once; the last one is the slot shown in the details. */
  const selectSlots = (ids: string[], from: Layout = layout) => {
    const last = ids.at(-1);
    const zone = last ? from.zones?.find(item => item.slots.some(slot => slot.id === last)) : undefined;
    if (!last || !zone) { clearSelection(); return; }
    selectSlot(zone.id, last);
    setSelectedSlots(ids);
  };
  const moveSlots = (positions: Map<string, Point>) => editZones({
    ...layout,
    zones: layout.zones?.map(zone => ({ ...zone, slots: zone.slots.map(slot => (positions.has(slot.id) ? { ...slot, ...positions.get(slot.id) } : slot)) })),
  });
  /** Selected drawing cells, widened to every bay of each rack one of them belongs to. */
  const wholeRackSlots = () => {
    // The cell open in the panel wins over an older group selection that no longer contains it.
    const ids = selectedSlot !== 'new' && !selectedSlots.includes(selectedSlot) ? [selectedSlot] : selectedSlots.length ? selectedSlots : selectedSlot !== 'new' ? [selectedSlot] : [];
    const rackOf = (locationId?: string) => warehouse.locations.find(row => row.id === locationId)?.rack?.code;
    const all = (layout.zones ?? []).flatMap(zone => zone.slots);
    const codes = new Set(all.filter(slot => ids.includes(slot.id)).map(slot => rackOf(slot.locationId)).filter(Boolean));
    return all.filter(slot => ids.includes(slot.id) || codes.has(rackOf(slot.locationId))).map(slot => slot.id);
  };
  // 08/12/2026: R or "Xoay 90°" turns the selected racks (all their bays) or cells a quarter turn in the plan.
  const rotateSelected = () => {
    if (!editable || isLoading || !closed) return false;
    const ids = wholeRackSlots();
    if (!ids.length) return false;
    const result = rotateSlotGroup(layout.zones ?? [], new Set(ids));
    if (result.tooLarge.length) toast.error(`Khu ${result.tooLarge.join(', ')} không đủ chỗ để xoay các ô đã chọn.`);
    if (result.changed && editZones({ ...layout, zones: result.zones })) selectSlots(ids, { ...layout, zones: result.zones });
    return true;
  };
  // Ctrl+Shift+D: copy the selected slots (one or many) beside themselves and select the copies.
  const duplicateSelected = () => {
    if (!editable || isLoading || !closed) return false;
    const ids = selectedSlots.length ? selectedSlots : selectedSlot !== 'new' ? [selectedSlot] : [];
    if (!ids.length) return false;
    const result = duplicateSlots(layout, new Set(ids), warehouse.locations.map(location => location.code));
    if (!result.created.length) {
      toast.error('Không còn chỗ trống trong khu vực để nhân bản ô đã chọn.');
      return true;
    }
    if (!editZones(result.layout)) return true;
    selectSlots(result.created, result.layout);
    toast.success(`Đã nhân bản ${result.created.length} ô${result.skipped.length ? `; không đủ chỗ cho ${result.skipped.join(', ')}` : ''}.`);
    return true;
  };
  const selectPallet = (selection: PalletSelection) => {
    selectSlot(selection.zoneId, selection.slotId);
    setSelectedPallet(selection);
  };
  const movePallet = (selection: PalletSelection, point: Point) => {
    if (!editable || isLoading) return false;
    const current = findPallet(layout, selection);
    if (!current) return false;
    if (current.pallet.x === point.x && current.pallet.y === point.y) return true;
    return editZones(placePallet(layout, selection, point));
  };
  // Arrow keys nudge the selected pallet, slot, zone or wall: 10 cm, Shift = 1 m, Alt = 1 cm. Ignored while typing in a field.
  const nudge = (dx: number, dy: number) => {
    if (!editable || isLoading || !closed) return false;
    const zone = layout.zones?.find(item => item.id === selectedZone);
    if (!zone) {
      // A wall only moves across itself; the arrow along the wall does nothing.
      const moved = edge >= 0 ? offsetWall(layout.points, edge, { x: dx, y: dy }) : null;
      if (!moved || moved.every((p, i) => p.x === layout.points[i].x && p.y === layout.points[i].y)) return false;
      commit({ ...layout, points: moved }, closed, true);
      return true;
    }
    const fix = (value: number) => Math.round(value * 1000) / 1000;
    if (selectedSlots.length > 1 && !selectedPallet) {
      const positions = moveSlotGroup(layout.zones ?? [], new Set(selectedSlots), { x: dx, y: dy }, true);
      const changed = (layout.zones ?? []).some(item => item.slots.some(slot => { const next = positions.get(slot.id); return next && (next.x !== slot.x || next.y !== slot.y); }));
      return changed && moveSlots(positions);
    }
    if (selectedPallet) {
      const item = findPallet(layout, selectedPallet);
      if (!item) return false;
      const x = fix(Math.min(Math.max(0, item.pallet.x + dx), item.slot.width - item.pallet.width));
      const y = fix(Math.min(Math.max(0, item.pallet.y + dy), item.slot.length - item.pallet.length));
      return (x !== item.pallet.x || y !== item.pallet.y) && movePallet(selectedPallet, { x, y });
    }
    const slot = zone.slots.find(item => item.id === selectedSlot);
    if (slot) {
      const x = fix(Math.min(Math.max(0, slot.x + dx), zone.width - slot.width));
      const y = fix(Math.min(Math.max(0, slot.y + dy), zone.length - slot.length));
      if (x === slot.x && y === slot.y) return false;
      return editZones({ ...layout, zones: layout.zones?.map(item => (item.id === zone.id ? { ...item, slots: item.slots.map(other => (other.id === slot.id ? { ...other, x, y } : other)) } : item)) });
    }
    return editZones({ ...layout, zones: layout.zones?.map(item => (item.id === zone.id ? { ...item, x: fix(item.x + dx), y: fix(item.y + dy) } : item)) });
  };
  // Delete key: remove the selected rack cells and every cell above them in the same bay. A cell with stock keeps them all.
  const removeCells = async () => {
    if (!canDeleteCells || deleting.isLoading || !rackCell || !rackCellIds.length) return false;
    const { cells, full } = cellsToDelete(warehouse.locations, rackCellIds);
    if (full.length) {
      toast.error(`Không xóa được: ô ${full.map(cell => cell.code).join(', ')} đang có hàng. Xóa một ô sẽ xóa cả các ô phía trên cùng khoang.`);
      return true;
    }
    try {
      await deleteCells({ warehouseId: warehouse.id, locationIds: rackCellIds, idempotencyKey: crypto.randomUUID() }).unwrap();
    } catch {
      // The shared error handler already shows the server's reason.
      return true;
    }
    const gone = new Set(cells.map(cell => cell.id));
    const unlink = (from: Layout): Layout => ({ ...from, zones: from.zones?.map(zone => ({ ...zone, slots: zone.slots.map(slot => {
      if (!slot.locationId || !gone.has(slot.locationId)) return slot;
      const copy = { ...slot }; delete copy.locationId; return copy;
    }) })) });
    // The server unlinked the same slots in the draft and the applied design; keep local edits and the save stamp in step.
    setLayout(current => unlink(current));
    setApplied(current => current ? JSON.stringify(unlink(JSON.parse(current) as Layout)) : current);
    const fresh = await refreshWarehouse() as { data?: { updatedAt?: string } };
    if (fresh.data?.updatedAt) setStamp(fresh.data.updatedAt);
    clearSelection();
    toast.success(`Đã xóa ${cells.length} ô: ${cells.map(cell => cell.code).join(', ')}.`);
    return true;
  };
  // Delete key on cells of the drawing (2D or 3D): they leave the draft. A cell linked to a rack deletes the whole rack
  // (every bay and tier of that rack code, on the server) and all its drawing cells; one cell with stock keeps the whole selection.
  const removeSlots = async (chosen?: string[], zoneId?: string) => {
    if (!editable || isLoading || deleting.isLoading || !closed) return false;
    const ids = new Set(chosen ?? (selectedSlots.length ? selectedSlots : selectedSlot !== 'new' ? [selectedSlot] : []));
    if (layout.zones?.some(zone => zone.id !== zoneId && isReceivingZone(layout, zone) && zone.slots.some(slot => ids.has(slot.id)))) {
      toast.info('Ô nhận hàng phủ toàn khu. Hãy chỉnh khu vực để thay đổi ô.');
      return true;
    }
    const picked = (layout.zones ?? []).flatMap(zone => zone.slots.filter(slot => ids.has(slot.id)));
    if (!picked.length && !zoneId) return false;
    const anchors = picked.map(slot => warehouse.locations.find(row => row.id === slot.locationId)).filter((row): row is Location => !!row?.rack);
    const { codes, cells, full, starts } = wholeRacks(warehouse.locations, anchors.map(row => row.id));
    const rackIds = new Set(cells.map(cell => cell.id));
    for (const zone of layout.zones ?? []) for (const slot of zone.slots) if (slot.locationId && rackIds.has(slot.locationId)) ids.add(slot.id);
    if (full.length) {
      toast.error(`Không xóa được kệ ${codes.join(', ')}: ô ${full.map(cell => cell.code).join(', ')} đang có hàng.`);
      return true;
    }
    if (anchors.length) {
      if (!canDeleteCells) { toast.error('Bạn không có quyền xóa ô kệ.'); return true; }
      try {
        await deleteCells({ warehouseId: warehouse.id, locationIds: starts.map(row => row.id), idempotencyKey: crypto.randomUUID() }).unwrap();
      } catch {
        return true;
      }
      const fresh = await refreshWarehouse() as { data?: { updatedAt?: string } };
      if (fresh.data?.updatedAt) setStamp(fresh.data.updatedAt);
      const gone = new Set(cells.map(cell => cell.id));
      setApplied(current => current ? JSON.stringify({ ...JSON.parse(current) as Layout, zones: (JSON.parse(current) as Layout).zones?.map(zone => ({ ...zone,
        slots: zone.slots.map(slot => { if (!slot.locationId || !gone.has(slot.locationId)) return slot; const copy = { ...slot }; delete copy.locationId; return copy; }) })) }) : current);
    }
    editZones({ ...layout, zones: layout.zones?.filter(zone => zone.id !== zoneId).map(zone => ({ ...zone, slots: zone.slots.filter(slot => !ids.has(slot.id)) })) });
    clearSelection();
    toast.success(`Đã xóa ${ids.size} ô khỏi bản vẽ${codes.length ? ` và kệ ${codes.join(', ')} (${cells.length} ô kệ)` : ''}. Bấm Lưu bản nháp để lưu bản vẽ.`);
    return true;
  };
  // After "Tạo kệ" the server renamed the locations and their slots (draft and applied); mirror it and take the new save stamp.
  const afterRackCreated = async (codes: Map<string, string>, slotIds: string[]) => {
    // 08/12/2026: bring the new rack into view in 2D and 3D.
    setFocus({ slotIds, key: Date.now() });
    const rename = (from: Layout): Layout => ({ ...from, zones: from.zones?.map(zone => ({ ...zone, slots: zone.slots.map(slot =>
      slot.locationId && codes.has(slot.locationId) ? { ...slot, name: codes.get(slot.locationId)! } : slot) })) });
    setLayout(current => rename(current));
    setApplied(current => current ? JSON.stringify(rename(JSON.parse(current) as Layout)) : current);
    const fresh = await refreshWarehouse() as { data?: { updatedAt?: string } };
    if (fresh.data?.updatedAt) setStamp(fresh.data.updatedAt);
  };
  const removeSlotsRef = useRef(removeSlots);
  const removeCellsRef = useRef(removeCells);
  const nudgeRef = useRef(nudge);
  const duplicateRef = useRef(duplicateSelected);
  const rotateRef = useRef(rotateSelected);
  useEffect(() => { nudgeRef.current = nudge; duplicateRef.current = duplicateSelected; rotateRef.current = rotateSelected; removeCellsRef.current = removeCells; removeSlotsRef.current = removeSlots; });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
      const target = event.target as HTMLElement | null;
      const typing = !!target?.closest('input, select, textarea, [contenteditable="true"], [role="combobox"], [role="listbox"]');
      if (event.key === 'Delete' && !typing && !event.repeat) {
        event.preventDefault();
        void removeCellsRef.current().then(done => { if (!done) void removeSlotsRef.current(); });
        return;
      }
      if (event.code === 'KeyR' && !event.ctrlKey && !event.metaKey && !event.altKey && !typing && !event.repeat) {
        if (rotateRef.current()) event.preventDefault();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.code === 'KeyD' && !typing) {
        event.preventDefault();
        duplicateRef.current();
        return;
      }
      if (!direction || event.ctrlKey || event.metaKey || target?.closest('input, select, textarea, [contenteditable="true"], [role="combobox"], [role="listbox"]')) return;
      const step = event.shiftKey ? 1 : event.altKey ? 0.01 : 0.1;
      if (nudgeRef.current(direction[0] * step, direction[1] * step)) event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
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

  // Tools. Each one ends any other drawing mode first so only one thing follows the pointer.
  // Chọn only picks things (dragging moves the view); Chỉnh sửa also drags, moves and resizes them.
  const chooseSelectTool = () => { stopDrawing(); setCanvasTool('select'); };
  const chooseEditTool = () => { stopDrawing(); setCanvasTool('edit'); };
  const choosePanTool = () => { stopDrawing(); setCanvasTool('pan'); };
  const startZone = () => {
    stopDrawing();
    clearSelection();
    setEdge(-1);
    setCanvasTool(current => (current === 'pan' ? 'select' : current));
    if (mode === '3d') setMode('2d');
    setDrawingZone(true);
  };
  const typeZone = () => {
    stopDrawing();
    clearSelection();
    setEdge(-1);
    setCreatingZone(true);
  };
  const startSlot = (zoneId: string) => {
    stopDrawing();
    setEdge(-1);
    setSelectedPallet(undefined);
    setCanvasTool(current => (current === 'pan' ? 'select' : current));
    if (mode === '3d') setMode('split');
    setDrawingSlot(zoneId);
    setSelectedZone(zoneId);
    setSelectedSlot('new');
  };
  const startDoor = () => {
    stopDrawing();
    clearSelection();
    setCanvasTool(current => (current === 'pan' ? 'select' : current));
    if (mode === '3d') setMode('2d');
    setEdge(-1);
    setPlacingDoor(true);
  };
  // A finished outline is selected in Chỉnh sửa so its corners and walls can be adjusted straight away.
  const finishOutline = (next: Layout) => {
    commit(next, true);
    clearSelection();
    setEdge(-1);
    setFloorSelected(true);
    setCanvasTool(current => (current === 'pan' ? current : 'edit'));
  };
  const selectFloor = () => { clearSelection(); setEdge(-1); setPlacingDoor(false); setFloorSelected(true); };
  /** A rectangle drawn on the canvas becomes a zone at once, selected with its handles (rename it in the details). */
  const addDrawnZone = (rect: DrawnRect) => {
    const zone = { id: crypto.randomUUID(), name: nextZoneName(layout), ...rect, rotation: 0, color: '#60a5fa', functionId: layout.functions?.[0]?.id ?? '', slots: [] };
    setDrawingZone(false);
    if (!editZones({ ...layout, zones: [...(layout.zones ?? []), zone] })) return;
    selectSlot(zone.id);
    setCanvasTool('edit');
  };
  /** Same for a slot: added to the zone layer it was drawn in, named `<zone>-NN`, linked to the location being placed. */
  const addDrawnSlot = (zoneId: string, rect: DrawnRect) => {
    setDrawingSlot('');
    const zone = layout.zones?.find(item => item.id === zoneId);
    if (!zone) return;
    const placing = warehouse.locations.find(location => location.id === targetLocation);
    const linked = !!placing && (layout.zones ?? []).some(item => item.slots.some(slot => slot.locationId === placing.id));
    const preset = placing && !linked && placing.isActive ? placing.id : undefined;
    const slot: Slot = { id: crypto.randomUUID(), name: nextSlotName(zone, takenSlotNames(layout, warehouse.locations.map(location => location.code))), ...rect, ...(preset && { locationId: preset }) };
    if (!editZones({ ...layout, zones: layout.zones?.map(item => (item.id === zoneId ? { ...item, slots: [...item.slots, slot] } : item)) })) return;
    selectSlot(zoneId, slot.id);
    setCanvasTool('edit');
  };
  const rectangle = () => finishOutline({
    ...layout,
    points: [
      { x: 0, y: 0 },
      { x: Number(warehouse.lengthMm) / 1000 || 10, y: 0 },
      { x: Number(warehouse.lengthMm) / 1000 || 10, y: Number(warehouse.widthMm) / 1000 || 8 },
      { x: 0, y: Number(warehouse.widthMm) / 1000 || 8 },
    ],
    doors: [],
  });
  const redraw = () => {
    if (window.confirm('Xóa bản vẽ hiện tại để vẽ lại?')) commit({ ...layout, points: [], doors: [] }, false);
  };
  const append = () => {
    const previous = layout.points.at(-1) ?? { x: 0, y: 0 };
    const next = { x: round3(previous.x + length * Math.cos((angle * Math.PI) / 180)), y: round3(previous.y + length * Math.sin((angle * Math.PI) / 180)) };
    if (!Number.isFinite(length) || length <= 0) {
      setError('Cạnh phải có chiều dài dương, tọa độ từ 0 đến 1000 m.');
      return;
    }
    const candidate = normalizeLayout({ ...layout, points: layout.points.length ? [...layout.points, next] : [previous, next] });
    if (candidate.points.some((p) => p.x < 0 || p.y < 0 || p.x > 1000 || p.y > 1000)) {
      setError('Cạnh phải có chiều dài dương, tọa độ từ 0 đến 1000 m.');
      return;
    }
    commit(candidate, false);
  };
  const addDoor = () => {
    if (!Number.isFinite(offset)) {
      setError('Khoảng cách từ đầu cạnh phải là số mét không âm, ví dụ 1,25.');
      return;
    }
    const a = layout.points[edge];
    const b = layout.points[(edge + 1) % layout.points.length];
    if (!a || !b || width <= 0 || doorHeight <= 0 || doorHeight > layout.height || offset + width > Math.hypot(b.x - a.x, b.y - a.y) + 1e-8
      || layout.doors.some((d) => d.edge === edge && offset < d.offset + d.width && d.offset < offset + width)) {
      setError('Cửa phải nằm trong tường và không đè lên cửa đã có.');
      return;
    }
    commit({ ...layout, doors: [...layout.doors, { edge, offset, width, height: doorHeight }] });
    setEdge(-1);
    setPlacingDoor(false);
  };

  const saveError = useRef('');
  const persist = async (next: Layout, apply = false, createLocationForSlots?: string[]) => {
    saveError.current = '';
    try {
      const result = await save({ id: warehouse.id, layout: next, expectedUpdatedAt: stamp, ...(apply && { apply: true }), ...(createLocationForSlots && { createLocationForSlots }) }).unwrap();
      setStamp(result.data.updatedAt);
      setDirty(false);
      // New slots come back linked to the locations the server created for them.
      const created = result.data.createdLocations ?? [];
      const stored = created.length && result.data.layout ? result.data.layout : next;
      if (created.length) setLayout(stored);
      if (apply) setApplied(JSON.stringify(stored));
      const synced = result.data.syncedLocations ?? [];
      const unsynced = (result.data.warnings ?? []).filter(warning => warning.includes('không tự đồng bộ kích thước'));
      setMessage([
        apply ? 'Đã áp dụng thiết kế kho.' : 'Đã lưu bản nháp thiết kế kho.',
        created.length && `Đã tạo ${created.length} vị trí mới từ ô: ${created.join(', ')}.`,
        synced.length && `Đã cập nhật kích thước sử dụng của vị trí ${synced.join(', ')} theo ô trên bản vẽ.`,
        ...unsynced,
        ...(result.data.warnings ?? []).filter(warning => warning.includes('quyền tạo vị trí')),
      ].filter(Boolean).join(' '));
      setError('');
      if (synced.length || created.length) void refreshWarehouse();
      return { layout: stored, created };
    } catch (cause) {
      saveError.current = (cause as { data?: { message?: string } })?.data?.message ?? 'Không lưu được thiết kế. Dữ liệu đang vẽ vẫn được giữ lại.';
      setError(saveError.current);
      return null;
    }
  };
  const submit = (apply = false) => {
    if (apply ? canApply : canSave) void persist(layout, apply);
  };
  // "Tạo kệ" on cells with no location yet: save the draft and create their locations first (same as "Tạo vị trí mới và gán").
  const prepareRack = async (slotIds: string[]): Promise<Layout | string> => {
    if (!validateZones(layout)) return 'Bản vẽ đang có lỗi nên chưa lưu được. Sửa lỗi khu vực hoặc ô rồi thử lại.';
    const saved = await persist(normalizeLayout(layout), false, slotIds);
    if (!saved) return saveError.current || 'Không lưu được bản nháp.';
    setLayout(saved.layout);
    return saved.layout;
  };
  const createLocation = async (next: Layout, slotId: string) => {
    if (!canCreateLocation || !editable || isLoading || !validateZones(next)) return;
    const normalized = normalizeLayout(next);
    // The server creates the location (code = slot name) and links it in the same save; the user stays on the drawing.
    const saved = await persist(normalized, false, [slotId]);
    if (!saved) return;
    const zone = saved.layout.zones?.find(item => item.slots.some(slot => slot.id === slotId));
    const slot = zone?.slots.find(item => item.id === slotId);
    setLayout(saved.layout);
    if (zone) selectSlot(zone.id, slotId);
    if (slot?.locationId) toast.success(`Đã tạo vị trí ${saved.created.join(', ') || slot.name} và gán cho ô ${slot.name}.`);
    else toast.warning(`Đã lưu bản nháp nhưng ô ${slot?.name ?? ''} chưa được gán vị trí.`);
  };

  const slots = drawingSlots(layout);
  const byLocation = new Map<string, typeof slots>();
  for (const slot of slots) {
    if (slot.locationId) byLocation.set(slot.locationId, [...(byLocation.get(slot.locationId) ?? []), slot]);
  }
  const occupiedBays = new Set(warehouse.locations.filter(row=>row.rack && row.contents).map(row=>JSON.stringify([row.rack!.code,row.rack!.bay])));
  const occupiedColumns = new Set(warehouse.locations.filter(row=>row.rack && occupiedBays.has(JSON.stringify([row.rack.code,row.rack.bay]))).map(row=>row.id));
  const locationCodes = new Map(warehouse.locations.map(location => [location.id, location.code]));
  const target = warehouse.locations.find(location => location.id === targetLocation);
  const targetLinked = !!target && byLocation.has(target.id);
  const currentSlot = slots.find(slot => slot.zoneId === selectedZone && slot.id === selectedSlot);
  const updateSlot = (slotId: string, change: (slot: Slot) => Slot) => editZones({
    ...layout,
    zones: layout.zones?.map(zone => ({ ...zone, slots: zone.slots.map(slot => slot.id === slotId ? change(slot) : slot) })),
  });
  const activeZone = layout.zones?.find(zone => zone.id === selectedZone);
  const palletInFocus = selectedPallet && findPallet(layout, selectedPallet);
  const placeLocation = (locationId: string) => {
    setTargetLocation(locationId);
    if (mode === '3d') setMode('split');
  };

  const activeTool: ActiveTool = placingDoor ? 'door' : drawingZone ? 'zone' : drawingSlot ? 'slot'
    : canvasTool === 'pan' ? 'pan' : !closed ? 'outline' : canvasTool === 'edit' ? 'edit' : 'select';
  const hint = !closed
    ? 'Bấm lên lưới để đặt từng đỉnh, bấm đỉnh đầu tiên để khép kín. Hoặc dùng Tạo hình chữ nhật theo kho.'
    : problem ? problem
      : placingDoor ? 'Bấm vào một bức tường để đặt cửa, rồi kiểm tra kích thước cửa ở cột Chi tiết.'
        : drawingZone ? 'Kéo từ một góc tới góc đối diện để vẽ khu vực.'
          : drawingSlot ? `Kéo bên trong ${activeZone?.name ?? 'khu vực'} để vẽ ô thuộc khu vực này.`
            : drawn || drawnSlot ? 'Kiểm tra thông tin ở cột Chi tiết rồi bấm Thêm để xác nhận.'
              : canvasTool === 'pan' ? 'Kéo để di chuyển khung nhìn. Dùng Chọn hoặc Chỉnh sửa để quay lại bản vẽ.'
                : canvasTool === 'edit' ? 'Kéo để di chuyển. Kéo mép ô để đổi kích thước.'
                  : rackLocation?.rack ? 'Bấm ô khác trên sơ đồ để đổi lựa chọn.'
                  : mode === '3d' ? 'Bấm vào một ô kệ để chọn kệ, tầng và ô.'
                    : 'Chọn kệ, khu vực hoặc tường trên sơ đồ.';
  const saveState = !editable ? 'Chỉ xem' : isLoading ? 'Đang lưu…' : dirty ? (problem ? 'Chưa lưu được' : 'Có thay đổi chưa lưu')
    : warehouse.layout3d || message ? 'Đã lưu' : 'Chưa có thiết kế';
  const applyHint = !closed || problem ? problem ?? undefined
    : spatialIssues.length ? `${spatialIssues.length} vấn đề cần sửa trước khi áp dụng`
      : unchangedSinceApply ? 'Bản vẽ này đã được áp dụng' : undefined;

  const inspectorTitle = !closed ? 'Đường bao'
    : drawn || creatingZone ? 'Khu vực mới'
      : palletInFocus ? `Pallet ${palletInFocus.pallet.code}`
        : activeZone ? `Khu vực ${activeZone.name}`
          : placingDoor ? 'Đặt cửa'
            : hasSelectedEdge ? `Tường T${edge + 1}`
              : floorSelected ? 'Mặt bằng'
                : 'Tổng quan kho';
  const backToOverview = (activeZone || hasSelectedEdge || placingDoor || creatingZone || drawn || floorSelected) && closed;

  const renderPlanCanvas = () => (
    <PlanCanvas
      controls="zoom"
      focus={focus}
      tool={canvasTool === 'pan' ? 'pan' : 'draw'}
      onToolChange={next => setCanvasTool(next === 'pan' ? 'pan' : 'select')}
      onDeselect={() => { clearSelection(); setEdge(-1); }}
      selectedPallet={selectedPallet}
      onPalletSelect={selectPallet}
      onPalletMove={movePallet}
      onCancelRectangle={stopDrawing}
      drawingSlot={drawingSlot}
      pendingZone={drawn}
      pendingSlot={drawnSlot}
      onSlotRectangle={addDrawnSlot}
      onSlotMove={(_zoneId, slotId, x, y) => updateSlot(slotId, slot => ({ ...slot, x, y }))}
      drawingZone={drawingZone}
      selectedZone={selectedZone}
      onRectangle={addDrawnZone}
      selectedSlot={selectedSlot}
      selectedSlots={selectedSlots}
      onSlotsSelect={ids => selectSlots(ids)}
      onSlotsMove={moveSlots}
      groupMovable={editable && !isLoading && closed}
      onZoneSelect={selectSlot}
      onZoneMove={(id, x, y) => editZones({ ...layout, zones: layout.zones?.map((zone) => (zone.id === id ? { ...zone, x, y } : zone)) })}
      layout={layout}
      occupiedColumns={occupiedColumns}
      locationCodes={locationCodes}
      onSlotResize={(_zoneId, slotId, rect) => updateSlot(slotId, slot => ({ ...slot, ...rect }))}
      closed={closed}
      placingDoor={placingDoor}
      selectedEdge={edge}
      doorOffset={Number.isFinite(offset) ? offset : 0}
      doorWidth={width}
      onDoorPosition={(wall, position) => {
        setEdge(wall);
        setOffsetInput(String(round3(position)));
      }}
      onEdgeSelect={(wall) => {
        selectEdge(wall);
        setPlacingDoor(false);
      }}
      onWallMove={(nextPoints) => commit({ ...layout, points: nextPoints }, closed, true)}
      editable={editable && !isLoading && (canvasTool !== 'select' || !closed || drawingZone || !!drawingSlot || placingDoor)}
      onPoint={(point) => commit({ ...layout, points: [...layout.points, point] }, false)}
      onSegment={(start, end) => commit({ ...layout, points: [start, end] }, false)}
      onMove={(index, point) => commit({ ...layout, points: layout.points.map((p, i) => (i === index ? point : p)) }, closed, true)}
      onClose={() => finishOutline(layout)}
      floorSelected={floorSelected}
      onFloorSelect={selectFloor}
      onZoneResize={zone => editZones({ ...layout, zones: layout.zones?.map(item => (item.id === zone.id ? zone : item)) })}
    />
  );
  const renderScene = () => (
    <Scene locations={warehouse.locations} layout={layout} showWalls={showWalls} selectedEdge={edge} editable={editable && !isLoading} selectedLocationId={rackLocationId} selectedLocationIds={rackCell ? rackCellIds : undefined}
      selectedSlotIds={closed ? selectedSlots : undefined} focusSlots={focus}
      onSlotsDrag={delta => { if (editable && !isLoading && closed) moveSlots(moveSlotGroup(layout.zones ?? [], new Set(selectedSlots), delta)); }}
      selected={selectedPallet} onSelect={selectPallet} onSelectSlot={selectSlot} onMove={movePallet} />
  );
  // 09/12/2026: cells whose maximum load the panel edits — the picked rack cells, or the locations of the selected
  // drawing cells (a rack bay on the plan stands for every tier of that bay).
  const loadCellIds = rackCell && rackCellIds.length ? rackCellIds
    : [...new Set((selectedSlots.length ? selectedSlots : selectedSlot !== 'new' ? [selectedSlot] : [])
      .map(id => warehouse.locations.find(row => row.id === slots.find(slot => slot.id === id)?.locationId))
      .flatMap(row => !row ? [] : row.rack ? warehouse.locations.filter(cell => cell.rack?.code === row.rack!.code && cell.rack.bay === row.rack!.bay) : [row])
      .map(row => row.id))];

  return (
    <main className="warehouse3d-page design-page">
      <header className="design-topbar">
        <div className="design-title">
          <Button variant="ghost" leftIcon={<ArrowLeftOutlined aria-hidden />} onClick={() => {
            if (!dirty || window.confirm('Thiết kế có thay đổi chưa lưu. Bạn muốn rời trang?')) navigate('/warehouses/' + warehouse.id);
          }}>Về chi tiết kho</Button>
          <div>
            <span className="design-eyebrow">Thiết kế kho</span>
            <h1>{warehouse.name}</h1>
          </div>
        </div>
        <div className="design-topbar-actions">
          {warehouse.locations.some(row=>row.rack) && <Button onClick={()=>navigate('/warehouses/'+warehouse.id+'/design?view=rack')}>Xem kệ và hàng</Button>}
          <span className="design-save-state" role="status">{saveState}</span>
          {editable && <Button variant="outline" leftIcon={<UndoOutlined aria-hidden />} disabled={!history.length || isLoading} onClick={undo}>Hoàn tác</Button>}
          {editable && <Button className="warehouse3d-save" leftIcon={<SaveOutlined aria-hidden />} loading={isLoading} disabled={!canSave} onClick={() => void submit()}>Lưu bản nháp</Button>}
          {editable && <Button variant="outline" leftIcon={<CheckCircleOutlined aria-hidden />} disabled={!canApply} title={applyHint} onClick={() => void submit(true)}>Áp dụng thiết kế</Button>}
        </div>
      </header>

      <div className={editable ? 'design-body' : 'design-body design-body-view'}>
        {editable && <DesignTools mode={mode} onMode={setMode} can3d={closed && !problem} showWalls={showWalls} onToggleWalls={() => setShowWalls(!showWalls)}
          active={activeTool} closed={closed} editable={editable && !isLoading} hasZone={!!activeZone && !isReceivingZone(layout, activeZone)}
          onSelect={chooseSelectTool} onEdit={chooseEditTool} onPan={choosePanTool} onRectangle={rectangle} onRedraw={redraw} onDoor={startDoor}
          onDrawZone={startZone} onTypeZone={typeZone} onDrawSlot={() => activeZone && startSlot(activeZone.id)}
          zones={layout.zones ?? []} layer={activeZone?.id ?? ''} onLayer={zoneId => (zoneId ? selectSlot(zoneId) : clearSelection())} />}

        <section className="design-canvas" aria-label="Sơ đồ kho">
          <div className="design-hint" role="status">
            <span>{hint}</span>
            {!editable && closed && !problem && <div className="design-view-switch" role="group" aria-label="Chế độ xem">
              {([['2d', 'Mặt bằng 2D'], ['3d', 'Mô hình 3D']] as const).map(([value, label]) =>
                <Button key={value} size="sm" variant={mode === value ? 'primary' : 'outline'} aria-pressed={mode === value} onClick={() => setMode(value)}>{label}</Button>)}
            </div>}
            {(drawingZone || drawingSlot || placingDoor || drawn || drawnSlot) && <Button size="sm" variant="ghost" leftIcon={<CloseOutlined aria-hidden />} onClick={stopDrawing}>Hủy thao tác</Button>}
          </div>
          {target && (
            <Alert type={targetLinked ? 'success' : 'info'} className="design-banner"
              message={targetLinked
                ? `Vị trí ${target.code} đã gắn với ${byLocation.get(target.id)?.map(slot => slot.label).join(', ')}.`
                : `Đang gán vị trí ${target.code} · ${target.name} lên bản vẽ.`}
              description={targetLinked ? undefined : !closed
                ? 'Vẽ và khép kín mặt bằng trước, sau đó tạo khu vực và ô.'
                : 'Chọn hoặc vẽ một khu vực, rồi vẽ ô hoặc tạo một ô phủ cả khu vực: ô mới tự chọn vị trí này. Ô đã có: chọn ô rồi bấm Gán vào ô đang chọn trong Danh sách vị trí.'}
              closable={targetLinked} onClose={endPlacement}
              action={targetLinked ? undefined : <Button size="sm" variant="outline" onClick={endPlacement}>Bỏ chế độ gán</Button>} />
          )}
          {error && <Alert type="error" className="design-banner" message={error} closable onClose={() => setError('')} />}
          {message && <Alert type="success" className="design-banner" message={message} closable onClose={() => setMessage('')} />}
          {closed && mode !== '3d' && !!layout.zones?.length && <PlanLegend />}
          <div className={`design-stage design-stage-${mode === '3d' && !closed ? '2d' : mode}`}>
            {mode === '3d' && closed ? renderScene()
              : mode === 'split' && closed ? <><div className="design-pane">{renderPlanCanvas()}</div><div className="design-pane">{renderScene()}</div></>
                : <div className="design-pane">{renderPlanCanvas()}</div>}
          </div>
        </section>

        <aside className="design-inspector" aria-label="Chi tiết thiết kế">
          <div className="design-inspector-head">
            {!rackLocation?.rack && <h2>{inspectorTitle}</h2>}
            {backToOverview && <Button size="sm" variant="ghost" onClick={() => { clearSelection(); setEdge(-1); stopDrawing(); }}>Tổng quan</Button>}
          </div>
          {!backToOverview && !rackLocation?.rack && <dl className="design-stats">
            <div><dt>Diện tích</dt><dd>{closed ? `${area(layout.points).toFixed(2)} m²` : '—'}</dd></div>
            <div><dt>Tường cao</dt><dd>{layout.height} m</dd></div>
            <div><dt>Khu / ô</dt><dd>{layout.zones?.length ?? 0} / {slots.length}</dd></div>
            <div><dt>Vị trí gán ô</dt><dd>{byLocation.size} / {warehouse.locations.length}</dd></div>
          </dl>}

          <div className="design-inspector-body">
            {mode !== '2d' && currentSlot?.locationId && !rackLocation?.rack && rackLocation?.id === currentSlot.locationId &&
              <BinInventory key={rackLocation.id} warehouseId={warehouse.id} location={rackLocation} />}
            {mode !== '2d' && currentSlot && !currentSlot.locationId && <p>Ô này chưa gắn vị trí kho.</p>}
            {rackLocation?.rack && <RackPanel warehouse={warehouse} location={rackLocation} cellSelected={rackCell}
              onSelect={id => { setRackLocationId(id); setRackCell(true); setRackCellIds([id]); }} />}
            {!rackCell && canDeleteCells && editable && closed && <div className="rack-create">
              <CreateRack warehouse={warehouse} layout={layout} disabled={isLoading} onCreated={(codes, slotIds) => void afterRackCreated(codes, slotIds)}
                prepare={canCreateLocation ? prepareRack : undefined}
                slotIds={selectedSlots.length ? selectedSlots : selectedSlot !== 'new' ? [selectedSlot] : []} />
            </div>}
            {rackCell && canDeleteCells && rackCellIds.length > 0 && <RackCellsDelete warehouse={warehouse} ids={rackCellIds} busy={deleting.isLoading} onDelete={() => void removeCells()} />}
            {canDeleteCells && loadCellIds.length > 0 && <CellsMaxLoad warehouseId={warehouse.id} locations={warehouse.locations} ids={loadCellIds} disabled={isLoading || deleting.isLoading} />}
            {editable && closed && (selectedSlots.length > 0 || selectedSlot !== 'new') && <div className="warehouse3d-actions">
              <Button size="sm" variant="outline" leftIcon={<RotateLeftOutlined aria-hidden />} onClick={rotateSelected} disabled={isLoading}
                title="Xoay cả kệ của ô đã chọn 90° trên mặt bằng (phím R)">Xoay 90° (R)</Button>
            </div>}
            {selectedSlots.length > 1 && (
              <section className="design-multi" aria-label="Các ô đang chọn">
                <p><strong>Đã chọn {selectedSlots.length} ô:</strong> {slots.filter(slot => selectedSlots.includes(slot.id)).map(slot => slot.name).join(', ')}</p>
                {editable && !rackCell && <SlotsDelete layout={layout} locations={warehouse.locations} ids={selectedSlots} busy={deleting.isLoading || isLoading} onDelete={() => void removeSlots()} />}
                <div className="warehouse3d-actions">
                  {editable && <Button size="sm" onClick={duplicateSelected} disabled={isLoading}>Nhân bản {selectedSlots.length} ô</Button>}
                  <Button size="sm" variant="outline" onClick={() => selectSlot(selectedZone, selectedSlot)}>Chỉ giữ {currentSlot?.name ?? 'ô cuối'}</Button>
                </div>
                <p className="design-note">Kéo một ô đã chọn hoặc dùng phím mũi tên (Shift: 1 m, Alt: 1 cm) để dịch cả nhóm. Ctrl+Shift+D nhân bản các ô đang chọn.</p>
              </section>
            )}
            {!closed ? (
              <>
                <OutlineDraft layout={layout} length={length} angle={angle} onLength={setLength} onAngle={setAngle} onAppend={append} onClose={() => finishOutline(layout)} editable={editable && !isLoading} />
                <WarehouseHeight layout={layout} editable={editable && !isLoading} onHeight={height => commit({ ...layout, height })} />
              </>
            ) : drawn || creatingZone ? (
              <NewZoneForm layout={layout} drawn={drawn} onCancel={stopDrawing} onChange={editZones}
                onSave={value => { if (editZones({ ...layout, zones: [...(layout.zones ?? []), value] })) { stopDrawing(); selectSlot(value.id); } }} />
            ) : palletInFocus && selectedPallet ? (
              <>
                <PalletPlacement layout={layout} selected={selectedPallet} onSelect={selectPallet} onMove={movePallet} editable={editable && !isLoading} />
                <Button variant="outline" onClick={() => setSelectedPallet(undefined)}>Về ô {palletInFocus.slot.name}</Button>
              </>
            ) : activeZone ? (
              <details className="design-disclosure" key={rackLocation?.rack?.code ?? activeZone.id} open={!rackLocation?.rack}>
                <summary>Chỉnh khu vực và ô</summary>
              <ZoneDetails layout={layout} zone={activeZone} locations={warehouse.locations} editable={editable && !isLoading}
                selectedSlot={selectedSlot} onSelectSlot={setSelectedSlot} onChange={editZones}
                onDeleteSlots={(ids, zoneId) => void removeSlots(ids, zoneId)}
                onClose={clearSelection} onDeleted={clearSelection}
                onCreateLocation={canCreateLocation && editable ? (next, slotId) => void createLocation(next, slotId) : undefined}
                drawnSlot={drawnSlot} onConsumeSlot={() => { setDrawnSlot(null); setDrawingSlot(''); }}
                presetLocationId={target && !targetLinked && target.isActive ? target.id : undefined} />
              </details>
            ) : placingDoor || hasSelectedEdge ? (
              <>
                {hasSelectedEdge && currentEdgeLength !== null && (
                  <EdgeDetails edge={edge} length={length} current={currentEdgeLength} onLength={setLength}
                    onApply={value => updateEdgeLength(edge, value)} onClear={() => { setEdge(-1); setPlacingDoor(false); }} editable={editable && !isLoading} />
                )}
                <DoorForm layout={layout} edge={edge} onEdge={value => { setEdge(value); setOffsetInput('0'); }} offset={offsetInput} onOffset={setOffsetInput}
                  width={width} onWidth={setWidth} height={doorHeight} onHeight={setDoorHeight} onAdd={addDoor} editable={editable && !isLoading} />
              </>
            ) : (
              <WarehouseOverview floorOnly={floorSelected} layout={layout} editable={editable && !isLoading} onHeight={height => commit({ ...layout, height })} onChange={editZones}
                onEdge={selectEdge} onZone={zoneId => selectSlot(zoneId)} onDeleteDoor={index => commit({ ...layout, doors: layout.doors.filter((_, i) => i !== index) })} />
            )}

            {closed && !rackLocation?.rack && (
              <LocationLinks locations={warehouse.locations} zones={layout.zones ?? []} byLocation={byLocation} unlinked={slots.filter(slot => !slot.locationId)}
                current={currentSlot} target={targetLocation} canAssign={editable && !isLoading} busy={isLoading} open={!!targetLocation}
                onSlot={slot => selectSlot(slot.zoneId, slot.id)}
                onLink={(slotId, locationId) => { if (updateSlot(slotId, slot => ({ ...slot, locationId }))) toast.success(`Đã gán vị trí ${warehouse.locations.find(location => location.id === locationId)?.code ?? ''} vào ô. Bấm Lưu bản nháp để lưu liên kết.`); }}
                onPlace={placeLocation} />
            )}

            {(!!spatialIssues.length || !!warnings.length) && (
              <details className="design-disclosure" open={!rackLocation?.rack}>
                <summary>Kiểm tra thiết kế ({spatialIssues.length + warnings.length})</summary>
                {!!spatialIssues.length && <Alert type="warning" message={'Lưu bản nháp được, chưa thể áp dụng: ' + spatialIssues.join(' ')} />}
                {!!warnings.length && <Alert type="warning" message="Cảnh báo chiều cao, vẫn có thể lưu và áp dụng"
                  description={<ul>{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>} />}
              </details>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}

function WarehouseHeight({ layout, editable, onHeight }: { layout: Layout; editable: boolean; onHeight: (height: number) => void }) {
  return (
    <fieldset disabled={!editable} className="design-form design-section">
      <label>Chiều cao tường (m)<input type="number" min="0.1" max="100" step="any" value={layout.height}
        onChange={e => { const height = Number(e.target.value); if (height > 0) onHeight(height); }} /></label>
    </fieldset>
  );
}

export default function Warehouse3DPage() {
  const { id = '' } = useParams();
  const [search]=useSearchParams();
  const query = useWarehouseDetailQuery(id,{refetchOnMountOrArgChange:true});
  if (query.error) return <Alert type="error" message="Không tải được kho hoặc bạn không có quyền xem kho này." />;
  if (!query.currentData) return <p role="status">Đang tải thiết kế kho…</p>;
  const applied=query.currentData.layout3dApplied??query.currentData.layout3d;
  if(search.get('view')==='rack' && applied)return <RackViewer key={id} refresh={query.refetch} warehouse={query.currentData} layout={applied}/>;
  return <Editor key={id} warehouse={query.currentData} refreshWarehouse={query.refetch} />;
}
