import { RACK_COLORS, SLOT_COLORS } from './plan-colors';
import { BEAM, bayFrame, palletParts, type RackPart, type RackTier } from './rack-model';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Layout, Point } from './types';
import type { Location } from '../warehouse-stock/api';
import { corners, slotCorners } from './layout-geometry';
import { bindPalletInteraction, type PalletInteraction, type ScenePallet, type SceneSlot } from './scene-pallet-interaction';
import type { PalletSelection } from './pallet-placement';

let webglSupport: boolean | undefined;
/** three.js r163+ renders through WebGL2 only. The probe runs once; creating a context per mount would leak contexts. */
function hasWebGL() {
  if (webglSupport === undefined) {
    try {
      const probe = document.createElement('canvas');
      const context = probe.getContext('webgl2');
      webglSupport = !!context;
      // Release the probe context right away so it does not count against the browser's WebGL context limit.
      context?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      webglSupport = false;
    }
  }
  return webglSupport;
}

type ShellSides = { left:boolean; right:boolean; floor:boolean };
/**
 * Pick surface of one cell, as the outside of a unit box seen from outside only: the front and back openings, the end
 * wall where the bay ends the rack row, and for the ground tier the floor. Tops and walls shared with the next bay are
 * left open, so a ray that enters an empty open tier passes on to the pallet, floor or rack you see through it. Clicking
 * the opening, shelf or pallet you see then selects that tier even when several tiers overlap in the view.
 */
function cellShell({ left, right, floor }:ShellSides) {
  const faces = [
    new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2).translate(0, -0.5, 0),
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0.5, 0),
    ...(left ? [new THREE.PlaneGeometry(1, 1).rotateY(-Math.PI / 2).translate(-0.5, 0, 0)] : []),
    ...(right ? [new THREE.PlaneGeometry(1, 1).rotateY(Math.PI / 2).translate(0.5, 0, 0)] : []),
    ...(floor ? [new THREE.PlaneGeometry(1, 1).translate(0, 0, -0.5)] : []),
  ];
  const shell = mergeGeometries(faces);
  faces.forEach(face => face.dispose());
  return shell;
}

const WEBGL_FAILURE = 'Không mở được 3D. Hãy bật tăng tốc đồ họa trong trình duyệt.';

export function Scene(props: SceneProps) {
  if (!hasWebGL()) return <div className="warehouse-scene"><p role="alert">{WEBGL_FAILURE}</p></div>;
  return <SceneCanvas {...props} />;
}

/** Per-mount failure flag kept outside React state so an effect can report a renderer failure without `setState`. */
function useRendererFailure() {
  const [store] = useState(() => {
    let failed = false;
    const listeners = new Set<() => void>();
    return {
      get: () => failed,
      fail: () => { failed = true; listeners.forEach(listener => listener()); },
      subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    };
  });
  return [useSyncExternalStore(store.subscribe, store.get), store.fail] as const;
}

type SceneProps = { rackViewer?:boolean; selectedLocationId?:string; locations?:Location[];
  /** Every selected rack cell when several are picked (Ctrl/Shift + click); each gets the selection outline. */
  selectedLocationIds?:string[];
  /** Slots (bays or floor cells) in the selection; dragging one of them moves them all through onSlotsDrag (plan metres). */
  selectedSlotIds?:string[]; onSlotsDrag?:(delta:Point)=>void;
  /** 08/12/2026: frame these drawing cells once per new key (after "Tạo kệ"). */
  focusSlots?:{ slotIds:string[]; key:number };
  /** Map pickers: a bin this returns false for is hovered in the danger color and labelled as not selectable. */
  isAvailable?:(locationId:string)=>boolean; layout: Layout; selected?: PalletSelection; showWalls?: boolean; selectedEdge?: number } & PalletInteraction;

function SceneCanvas({
  layout, locations, rackViewer, selectedLocationId, selectedLocationIds, selectedSlotIds, onSlotsDrag, isAvailable, focusSlots,
  editable,
  selected,
  onSelect,
  onSelectSlot,
  onMove,
  showWalls = true,
  selectedEdge = -1,
}: SceneProps) {
  const container = useRef<HTMLDivElement>(null);
  const [failed, reportFailure] = useRendererFailure();
  const targets = useRef<ScenePallet[]>([]);
  const options = useRef<PalletInteraction>({ editable, onSelect, onMove, onSelectSlot });
  const selection = useRef(selected);
  const activeLocation = useRef(selectedLocationId);
  const showSelected = useRef<((id?:string) => void) | undefined>(undefined);
  const activeLocations = useRef(selectedLocationIds);
  const groupSlots = useRef({ ids:new Set(selectedSlotIds ?? []), drop:onSlotsDrag, editable });
  useEffect(() => { groupSlots.current = { ids:new Set(selectedSlotIds ?? []), drop:onSlotsDrag, editable }; }, [selectedSlotIds, onSlotsDrag, editable]);
  const showMany = useRef<((ids?:string[]) => void) | undefined>(undefined);
  useEffect(() => {
    activeLocations.current = selectedLocationIds;
    showMany.current?.(selectedLocationIds);
  }, [selectedLocationIds]);
  const [hoveredId, setHoveredId] = useState<string>();
  const feedback = useRef<HTMLDivElement>(null);
  const availability = useRef(isAvailable);
  useEffect(() => { availability.current = isAvailable; }, [isAvailable]);
  useEffect(() => {
    activeLocation.current = selectedLocationId;
    showSelected.current?.(selectedLocationId);
    showMany.current?.(activeLocations.current);
  }, [selectedLocationId]);
  const walls = useRef<THREE.Group | null>(null);
  const wallsVisible = useRef(showWalls);
  useEffect(() => {
    wallsVisible.current = showWalls;
    if (walls.current) walls.current.visible = showWalls;
  }, [showWalls]);
  const viewpoint = useRef<{ hadFloor: boolean; position: THREE.Vector3; target: THREE.Vector3 } | undefined>(undefined);
  // A focus request waits for the scene when it arrives during a rebuild; each key is framed once.
  const focusRequest = useRef(focusSlots);
  const focusDone = useRef<number | undefined>(undefined);
  const focusNow = useRef<((slotIds:string[]) => boolean) | undefined>(undefined);
  useEffect(() => {
    focusRequest.current = focusSlots;
    if (focusSlots && focusSlots.key !== focusDone.current && focusNow.current?.(focusSlots.slotIds)) focusDone.current = focusSlots.key;
  }, [focusSlots]);
  useEffect(() => {
    options.current = { editable, onSelect, onMove, onSelectSlot };
  }, [editable, onSelect, onMove, onSelectSlot]);
  useEffect(() => {
    selection.current = selected;
    for (const target of targets.current) target.outline.visible = target.selection.palletId === selected?.palletId;
  }, [selected, layout]);

  useEffect(() => {
    const host = container.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      // The probe passed but context creation failed (e.g. context limit): show the message for this mount only.
      reportFailure();
      return;
    }
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#edf2f8');
    const wallGroup = new THREE.Group();
    wallGroup.visible = wallsVisible.current;
    walls.current = wallGroup;
    scene.add(wallGroup);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 10000);
    const { points, height, doors } = layout;
    const bounds = [...points, ...(layout.zones ?? []).flatMap(corners)];
    const minX = Math.min(0, ...bounds.map((p) => p.x));
    const minY = Math.min(0, ...bounds.map((p) => p.y));
    const maxX = Math.max(5, ...bounds.map((p) => p.x));
    const maxY = Math.max(5, ...bounds.map((p) => p.y));
    const centerX = (minX + maxX) / 2, centerY = (minY + maxY) / 2;
    const size = Math.max(maxX - minX, maxY - minY, height);
    camera.position.set(centerX + size*0.78, centerY - size*1.02, size*0.75);
    camera.up.set(0, 0, 1);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(centerX, centerY, height*0.25);
    controls.maxPolarAngle=Math.PI*0.485;
    controls.minDistance=1;
    controls.maxDistance=size*4;
    controls.enableDamping = true;
    // Wheel and pinch zoom toward the pointer, so a rack hidden behind another can be reached by zooming at it.
    controls.zoomToCursor = true;
    if (viewpoint.current?.hadFloor && points.length >= 3) {
      camera.position.copy(viewpoint.current.position);
      controls.target.copy(viewpoint.current.target);
    }
    targets.current = [];
    const slots: SceneSlot[] = [];
    const slotPolygons = new Map<string, Point[]>();
    const rackHits = new Map<string, THREE.Mesh>();
    const hitMaterial = new THREE.MeshBasicMaterial();
    const shells = new Map<string, THREE.BufferGeometry>();
    const shellFor = (sides:ShellSides) => {
      const key = [sides.left, sides.right, sides.floor].join();
      if (!shells.has(key)) shells.set(key, cellShell(sides));
      return shells.get(key)!;
    };
    const rackParts:{transform:THREE.Object3D;color:string}[]=[];
    const rackLabels:{code:string;position:THREE.Vector3}[]=[];
    const rackGeometry=new THREE.BoxGeometry(1,1,1);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x657590, 2.5));
    const light = new THREE.DirectionalLight(0xffffff, 2);
    light.position.set(10, -10, 30);
    scene.add(light);
    const floorMaterial = new THREE.MeshStandardMaterial({ color: 0xc4d0db, side: THREE.DoubleSide, roughness: 0.95 });
    const wallMaterial = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7, transparent: true, opacity: 0.8 });
    const selectedWallMaterial = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55, transparent: true, opacity: 0.9 });

    if (points.length >= 3) {
      const shape = new THREE.Shape(points.map((p) => new THREE.Vector2(p.x, p.y)));
      scene.add(new THREE.Mesh(new THREE.ShapeGeometry(shape), floorMaterial));
      const drawRegion = (polygon: { x: number; y: number }[], color: string, z: number, opacity: number) => {
        const mesh = new THREE.Mesh(
          new THREE.ShapeGeometry(new THREE.Shape(polygon.map((p) => new THREE.Vector2(p.x, p.y)))),
          new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity, depthWrite: false }),
        );
        mesh.position.z = z;
        scene.add(mesh);
        const border = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color }));
        border.position.z = z + 0.005;
        scene.add(border);
        return mesh;
      };
      // Places a part given in bay coordinates on the floor plan.
      const addPart = (part:RackPart, cx:number, cy:number, angle:number) => {
        const box = new THREE.Object3D();
        box.position.set(cx + part.x * Math.cos(angle) - part.y * Math.sin(angle), cy + part.x * Math.sin(angle) + part.y * Math.cos(angle), part.z);
        box.scale.set(part.w, part.l, part.h);
        box.rotation.z = angle;
        rackParts.push({ transform:box, color:part.color });
      };
      const rackRows = new Map<string, { code:string; angle:number; points:{ x:number; y:number }[]; top:number }>();
      for (const zone of layout.zones ?? []) {
        drawRegion(corners(zone), zone.color, 0.025, 0.65);
        const angle = zone.rotation * Math.PI / 180;
        const rackOf = (slotId:string) => locations?.find(row => row.id === zone.slots.find(item => item.id === slotId)?.locationId)?.rack?.code;
        // Another bay of the same rack right next to this one on its left (-1) or right (+1) side, in the bay's own axes.
        const neighbour = (slot:typeof zone.slots[number], code:string, side:number) => zone.slots.some(other => {
          if (other.id === slot.id || rackOf(other.id) !== code) return false;
          const dx = other.x + other.width / 2 - slot.x - slot.width / 2, dy = other.y + other.length / 2 - slot.y - slot.length / 2;
          return Math.sign(dx) === side && Math.abs(dy) < 0.3 && Math.abs(dx) <= (slot.width + other.width) / 2 + 0.3;
        });
        for (const slot of zone.slots) {
          const anchor = locations?.find(row => row.id === slot.locationId);
          const polygon = slotCorners(zone, slot);
          slotPolygons.set(slot.id, polygon);
          if (!anchor?.rack) {
            const mesh = drawRegion(polygon, slot.locationId ? SLOT_COLORS.linked : SLOT_COLORS.unlinked, 0.04, 0.8);
            slots.push({ mesh, zoneId: zone.id, slotId: slot.id });
            continue;
          }
          const code = anchor.rack.code, bay = anchor.rack.bay;
          const rack = locations!.filter(row => row.rack?.code === code);
          // Every tier keeps its configured height; tiers stack from the floor in level order.
          const heights = new Map(rack.map(row => [row.rack!.level, Number(row.rack!.heightMm) / 1000]));
          const cx = (polygon[0].x + polygon[2].x) / 2, cy = (polygon[0].y + polygon[2].y) / 2;
          const tiers:(RackTier & { bin?:Location })[] = [];
          let bottom = 0;
          for (const [level, height] of [...heights].sort(([a], [b]) => a - b)) {
            const bin = rack.find(row => row.rack!.level === level && row.rack!.bay === bay);
            tiers.push({ bottom, height, contents:bin?.contents, bin });
            bottom += height;
          }
          for (const part of bayFrame(slot.width, slot.length, tiers)) addPart(part, cx, cy, angle);
          for (const tier of tiers) {
            if (!tier.bin) continue;
            for (const part of palletParts(tier, slot.width, slot.length)) addPart(part, cx, cy, angle);
            // One cell (tier × bay) runs from the beams that carry it up to the next tier's beams.
            const ground = tier.bottom < 0.01, low = ground ? 0 : tier.bottom - BEAM;
            const high = tier === tiers[tiers.length - 1] ? tier.bottom + tier.height : tier.bottom + tier.height - BEAM;
            const target = (geometry:THREE.BufferGeometry, bottomZ:number, topZ:number) => {
              const mesh = new THREE.Mesh(geometry, hitMaterial);
              mesh.position.set(cx, cy, (bottomZ + topZ) / 2);
              mesh.scale.set(slot.width, slot.length, topZ - bottomZ);
              mesh.rotation.z = angle;
              mesh.updateMatrixWorld();
              mesh.visible = false;
              slots.push({ mesh, zoneId:zone.id, slotId:slot.id, locationId:tier.bin!.id });
              return mesh;
            };
            rackHits.set(tier.bin.id, target(shellFor({ left:!neighbour(slot, code, -1), right:!neighbour(slot, code, 1), floor:ground }), low, high));
            // A stored pallet is a solid target, so it can be picked from above through empty tiers.
            if (tier.contents) target(rackGeometry, tier.bottom, Math.min(high, tier.bottom + Number(tier.contents.heightMm) / 1000));
          }
          const key = zone.id + '|' + code;
          const row = rackRows.get(key) ?? { code, angle, points:[], top:0 };
          row.points.push(...polygon);
          row.top = Math.max(row.top, bottom);
          rackRows.set(key, row);
        }
      }
      // Each rack row stands on a plate with a yellow floor line, so the aisles read as the open floor between rows.
      for (const row of rackRows.values()) {
        const u = { x:Math.cos(row.angle), y:Math.sin(row.angle) }, v = { x:-u.y, y:u.x }, pad = 0.08;
        const us = row.points.map(p => p.x * u.x + p.y * u.y), vs = row.points.map(p => p.x * v.x + p.y * v.y);
        const u0 = Math.min(...us) - pad, u1 = Math.max(...us) + pad, v0 = Math.min(...vs) - pad, v1 = Math.max(...vs) + pad;
        const mu = (u0 + u1) / 2, mv = (v0 + v1) / 2, W = u1 - u0, L = v1 - v0, line = 0.06;
        const cx = mu * u.x + mv * v.x, cy = mu * u.y + mv * v.y;
        addPart({ x:0, y:0, z:0.03, w:W, l:L, h:0.004, color:RACK_COLORS.rackFloor }, cx, cy, row.angle);
        for (const side of [-1, 1]) {
          addPart({ x:0, y:side * (L - line) / 2, z:0.034, w:W, l:line, h:0.004, color:RACK_COLORS.aisleLine }, cx, cy, row.angle);
          addPart({ x:side * (W - line) / 2, y:0, z:0.034, w:line, l:L, h:0.004, color:RACK_COLORS.aisleLine }, cx, cy, row.angle);
        }
        rackLabels.push({ code:row.code, position:new THREE.Vector3(cx, cy, row.top + 0.3) });
      }
      if(rackParts.length){
        const batch=new THREE.InstancedMesh(rackGeometry,new THREE.MeshStandardMaterial({roughness:0.84}),rackParts.length);
        rackParts.forEach((item,i)=>{
          item.transform.updateMatrix();
          batch.setMatrixAt(i,item.transform.matrix);
          batch.setColorAt(i,new THREE.Color(item.color));
        });
        scene.add(batch);
      }else rackGeometry.dispose();
      points.forEach((a, index) => {
        const b = points[(index + 1) % points.length];
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        const isSelectedWall = selectedEdge === index;
        const activeWallMaterial = isSelectedWall ? selectedWallMaterial : wallMaterial;
        const activeEdgeColor = isSelectedWall ? 0xd97706 : 0x8494a7;
        const add = (start: number, end: number, bottom: number, top: number) => {
          if (end - start < 0.001 || top - bottom < 0.001) return;
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(end - start, 0.15, top - bottom), activeWallMaterial);
          const middle = (start + end) / 2;
          mesh.position.set(a.x + Math.cos(angle) * middle, a.y + Math.sin(angle) * middle, (bottom + top) / 2);
          mesh.rotation.z = angle;
          wallGroup.add(mesh);
          const edges = new THREE.LineSegments(
            new THREE.EdgesGeometry(mesh.geometry),
            new THREE.LineBasicMaterial({ color: activeEdgeColor }),
          );
          edges.position.copy(mesh.position);
          edges.rotation.copy(mesh.rotation);
          wallGroup.add(edges);
        };
        let offset = 0;
        doors
          .filter((d) => d.edge === index)
          .sort((l, r) => l.offset - r.offset)
          .forEach((door) => {
            add(offset, door.offset, 0, height);
            add(door.offset, door.offset + door.width, door.height, height);
            offset = door.offset + door.width;
          });
        add(offset, length, 0, height);
      });
    }

    // With racks on the floor, open close to them so a single cell is large enough to hit with a finger.
    const frameBox = (box:THREE.Box3, minRadius = 1.5) => {
      const middle = box.getCenter(new THREE.Vector3()), extent = box.getSize(new THREE.Vector3());
      controls.target.copy(middle);
      controls.target.z = extent.z * 0.35;
      // Fit every rack row in view: a front-right view about 45° from above, far enough for the bounding sphere.
      const aspect = host.clientWidth / Math.max(host.clientHeight, 1), half = camera.fov * Math.PI / 360;
      const fit = Math.min(half, Math.atan(Math.tan(half) * aspect));
      const radius = Math.max(extent.length() / 2, minRadius), distance = radius / Math.sin(fit) * 1.02;
      camera.position.copy(controls.target).add(new THREE.Vector3(0.38, -0.62, 0.78).normalize().multiplyScalar(distance));
    };
    if (rackHits.size && !viewpoint.current?.hadFloor) {
      const box = new THREE.Box3();
      for (const hit of rackHits.values()) box.expandByObject(hit);
      frameBox(box);
    }
    focusNow.current = ids => {
      const box = new THREE.Box3();
      for (const id of ids) for (const p of slotPolygons.get(id) ?? []) box.expandByPoint(new THREE.Vector3(p.x, p.y, 0));
      if (box.isEmpty()) return false;
      // Keep the first tiers in view above the cells.
      box.max.z = Math.max(box.max.z, Math.min(height || 3, 3));
      // A little wider than the cells so the rows around the new rack stay in view.
      frameBox(box, 3);
      return true;
    };
    const request = focusRequest.current;
    if (request && request.key !== focusDone.current && focusNow.current(request.slotIds)) focusDone.current = request.key;
    const grid = new THREE.GridHelper(Math.ceil(size * 2), Math.min(200, Math.ceil(size * 2)), 0xaab7c4, 0xd2dbe5);
    grid.rotation.x = Math.PI / 2;
    grid.position.set(centerX, centerY, -0.02);
    scene.add(grid);
    renderer.domElement.tabIndex = 0;
    renderer.domElement.setAttribute('aria-label', 'Mô hình kệ kho 3D, chọn ô để xem tồn');
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    host.appendChild(renderer.domElement);
    // Highlight colors come from the theme tokens so the 3D marks match the rest of the interface.
    const token = (name: string) => getComputedStyle(host).getPropertyValue(name).trim() || undefined;
    // A translucent fill plus solid bars along the twelve edges: a clear outline at any zoom (WebGL lines are 1px).
    function makeHighlight(color: string, opacity: number, thickness: number) {
      const group = new THREE.Group();
      const fillMaterial = new THREE.MeshBasicMaterial({ color, transparent:true, opacity, depthWrite:false });
      const edgeMaterial = new THREE.MeshBasicMaterial({ color });
      const fill = new THREE.Mesh(rackGeometry, fillMaterial);
      fill.renderOrder = 2;
      group.add(fill);
      const edges = Array.from({ length:12 }, () => { const edge = new THREE.Mesh(rackGeometry, edgeMaterial); group.add(edge); return edge; });
      group.visible = false;
      scene.add(group);
      return (id?:string, override?:string) => {
        const hit = id ? rackHits.get(id) : undefined;
        group.visible = Boolean(hit);
        fillMaterial.color.set(override ?? color); edgeMaterial.color.set(override ?? color);
        if (!hit) return;
        group.position.copy(hit.position);
        group.rotation.copy(hit.rotation);
        const w = hit.scale.x + 0.02, l = hit.scale.y + 0.02, h = hit.scale.z + 0.02, t = thickness;
        fill.scale.set(w, l, h);
        let index = 0;
        const put = (x:number, y:number, z:number, sx:number, sy:number, sz:number) => { const edge = edges[index++]; edge.position.set(x, y, z); edge.scale.set(sx, sy, sz); };
        for (const a of [-1, 1]) for (const b of [-1, 1]) {
          put(a * w / 2, b * l / 2, 0, t, t, h + t);
          put(0, a * l / 2, b * h / 2, w + t, t, t);
          put(a * w / 2, 0, b * h / 2, t, l + t, t);
        }
      };
    }
    let hover: ((slot?:SceneSlot) => void) | undefined;
    let hovered: string | undefined;
    if (rackHits.size) {
      const selectedBox = makeHighlight(token('--color-brand') ?? 'navy', 0.16, 0.035);
      const hoverColor = token('--color-status-info') ?? 'steelblue';
      const blockedColor = token('--color-status-danger') ?? 'crimson';
      const hoverBox = makeHighlight(hoverColor, 0.12, 0.02);
      const paintHover = () => hoverBox(hovered === activeLocation.current ? undefined : hovered,
        hovered && availability.current && !availability.current(hovered) ? blockedColor : hoverColor);
      showSelected.current = id => { selectedBox(id); paintHover(); };
      showSelected.current(activeLocation.current);
      // The other cells of a multiple selection share the selected outline.
      const extra:((id?:string) => void)[] = [];
      showMany.current = ids => {
        const others = (ids ?? []).filter(id => id !== activeLocation.current);
        while (extra.length < others.length) extra.push(makeHighlight(token('--color-brand') ?? 'navy', 0.16, 0.035));
        extra.forEach((paint, index) => paint(others[index]));
      };
      showMany.current(activeLocations.current);
      hover = slot => {
        if (hovered === slot?.locationId) return;
        hovered = slot?.locationId;
        setHoveredId(hovered);
        paintHover();
        renderer.domElement.style.cursor = hovered ? 'pointer' : '';
      };
    }
    // Rack codes float above each row; the cell label follows the hovered or selected cell. Both are HTML for crisp text.
    const labelLayer = document.createElement('div');
    labelLayer.className = 'rack-code-layer';
    labelLayer.setAttribute('aria-hidden', 'true');
    const rackLabelElements = rackLabels.map(label => {
      const element = document.createElement('span');
      element.className = 'rack-code-label';
      element.textContent = label.code;
      labelLayer.appendChild(element);
      return element;
    });
    host.appendChild(labelLayer);
    const projected = new THREE.Vector3();
    const place = (element:HTMLElement, position:THREE.Vector3) => {
      projected.copy(position).project(camera);
      const inside = projected.z < 1 && Math.abs(projected.x) <= 1.05 && Math.abs(projected.y) <= 1.05;
      element.style.visibility = inside ? 'visible' : 'hidden';
      if (!inside) return;
      const x = (projected.x + 1) / 2 * host.clientWidth, y = (1 - projected.y) / 2 * host.clientHeight;
      element.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
    };
    const anchor = new THREE.Vector3();
    const placeLabels = () => {
      rackLabels.forEach((label, index) => place(rackLabelElements[index], label.position));
      const label = feedback.current, hit = rackHits.get(hovered ?? activeLocation.current ?? '');
      if (label && hit) place(label, anchor.set(hit.position.x, hit.position.y, hit.position.z + hit.scale.z / 2 + 0.05));
    };
    // While a selection is dragged, its footprints follow the pointer; the racks move once on release.
    const ghost = new THREE.Group();
    ghost.visible = false;
    scene.add(ghost);
    const ghostColor = token('--color-brand') ?? 'navy';
    const ghostFill = new THREE.MeshBasicMaterial({ color:ghostColor, transparent:true, opacity:0.3, depthWrite:false, side:THREE.DoubleSide });
    const ghostEdge = new THREE.LineBasicMaterial({ color:ghostColor });
    // Built per drag from the current selection, then thrown away.
    const clearGhost = () => {
      for (const child of ghost.children) (child as THREE.Mesh | THREE.LineSegments).geometry.dispose();
      ghost.clear();
      ghost.visible = false;
    };
    const unbind = bindPalletInteraction(renderer.domElement, camera, controls, targets.current, () => options.current, slots, hover, {
      ids:() => groupSlots.current.ids,
      // Only a multiple selection drags (as in the 2D select tool); one cell keeps drag-to-turn, arrows move it.
      enabled:() => !!groupSlots.current.editable && !!groupSlots.current.drop && groupSlots.current.ids.size > 1,
      preview:delta => {
        if (!delta) { clearGhost(); return; }
        if (!ghost.children.length) for (const id of groupSlots.current.ids) {
          const polygon = slotPolygons.get(id);
          if (!polygon) continue;
          const geometry = new THREE.ShapeGeometry(new THREE.Shape(polygon.map(p => new THREE.Vector2(p.x, p.y))));
          const fill = new THREE.Mesh(geometry, ghostFill);
          const edge = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), ghostEdge);
          fill.position.z = 0.06; edge.position.z = 0.065;
          ghost.add(fill, edge);
        }
        ghost.position.set(delta.x, delta.y, 0);
        ghost.visible = true;
      },
      drop:delta => { clearGhost(); groupSlots.current.drop?.(delta); },
    });
    const resize = new ResizeObserver(() => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
    });
    resize.observe(host);
    let frame = 0;
    const animate = () => {
      controls.update();
      renderer.render(scene, camera);
      placeLabels();
      frame = requestAnimationFrame(animate);
    };
    animate();
    return () => {
      viewpoint.current = {
        hadFloor: points.length >= 3,
        position: camera.position.clone(),
        target: controls.target.clone(),
      };
      unbind();
      labelLayer.remove();
      hitMaterial.dispose();
      shells.forEach(shell => shell.dispose());
      showSelected.current = undefined;
      showMany.current = undefined;
      focusNow.current = undefined;
      cancelAnimationFrame(frame);
      resize.disconnect();
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
          materials.forEach((m) => m.dispose());
        }
      });
      selectedWallMaterial.dispose();
      wallMaterial.dispose();
      floorMaterial.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [layout, locations, selectedEdge, rackViewer, reportFailure]);

  const focus = locations?.find(bin => bin.rack && bin.id === (hoveredId ?? selectedLocationId));
  const blocked = focus && focus.id === hoveredId && isAvailable && !isAvailable(focus.id);
  return (
    <div className="warehouse-scene" ref={container}>
      {focus && <div ref={feedback} className={'rack-slot-feedback' + (blocked ? ' is-blocked' : '')} role="status">
        <strong>{focus.code}</strong> · {focus.contents ? 'Có hàng' : 'Ô trống'}{blocked ? ' · Không chọn được' : ''}
      </div>}
      {failed && <p role="alert">{WEBGL_FAILURE}</p>}
    </div>
  );
}
