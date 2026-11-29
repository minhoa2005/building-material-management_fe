import { COLORS } from '../../config/colors';
import { SLOT_COLORS } from './plan-colors';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Layout } from './types';
import { corners, slotCorners, palletCorners, palletHeight } from './layout-geometry';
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

type SceneProps = { layout: Layout; selected?: PalletSelection; showWalls?: boolean; selectedEdge?: number } & PalletInteraction;

function SceneCanvas({
  layout,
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
  const walls = useRef<THREE.Group | null>(null);
  const wallsVisible = useRef(showWalls);
  useEffect(() => {
    wallsVisible.current = showWalls;
    if (walls.current) walls.current.visible = showWalls;
  }, [showWalls]);
  const viewpoint = useRef<{ hadFloor: boolean; position: THREE.Vector3; target: THREE.Vector3 } | undefined>(undefined);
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
    camera.position.set(centerX + size, centerY + size, size);
    camera.up.set(0, 0, 1);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(centerX, centerY, 0);
    controls.enableDamping = true;
    if (viewpoint.current?.hadFloor && points.length >= 3) {
      camera.position.copy(viewpoint.current.position);
      controls.target.copy(viewpoint.current.target);
    }
    targets.current = [];
    const slots: SceneSlot[] = [];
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
      for (const zone of layout.zones ?? []) {
        drawRegion(corners(zone), zone.color, 0.025, 0.65);
        for (const slot of zone.slots) {
          const mesh = drawRegion(slotCorners(zone, slot), slot.locationId ? SLOT_COLORS.linked : SLOT_COLORS.unlinked, 0.04, 0.8);
          slots.push({ mesh, zoneId: zone.id, slotId: slot.id });
          for (const pallet of slot.pallets ?? []) {
            const pHeight = palletHeight(pallet);
            const over = pHeight > (zone.maxHeight ?? layout.maxStackHeight ?? layout.height) + 1e-7;
            const mesh = new THREE.Mesh(
              new THREE.BoxGeometry(pallet.width, pallet.length, pHeight),
              new THREE.MeshStandardMaterial({
                color: over ? COLORS.status.danger.text : COLORS.brand.primary,
                transparent: true,
                opacity: 0.85,
              }),
            );
            const polygon = palletCorners(zone, slot, pallet);
            mesh.position.set((polygon[0].x + polygon[2].x) / 2, (polygon[0].y + polygon[2].y) / 2, pHeight / 2);
            mesh.rotation.z = (zone.rotation * Math.PI) / 180;
            const outline = new THREE.LineSegments(
              new THREE.EdgesGeometry(mesh.geometry),
              new THREE.LineBasicMaterial({ color: COLORS.text.main }),
            );
            outline.visible = selection.current?.palletId === pallet.id;
            mesh.add(outline);
            targets.current.push({
              mesh,
              outline,
              selection: { zoneId: zone.id, slotId: slot.id, palletId: pallet.id },
              origin: { x: pallet.x, y: pallet.y },
              rotation: zone.rotation,
            });
            scene.add(mesh);
          }
        }
      }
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

    const grid = new THREE.GridHelper(Math.ceil(size * 2), Math.min(200, Math.ceil(size * 2)), 0xaab7c4, 0xd2dbe5);
    grid.rotation.x = Math.PI / 2;
    grid.position.set(centerX, centerY, -0.02);
    scene.add(grid);
    renderer.domElement.tabIndex = 0;
    renderer.domElement.setAttribute('aria-label', 'Mô hình kho 3D; chọn và kéo pallet để bố trí');
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    host.appendChild(renderer.domElement);
    const unbind = bindPalletInteraction(renderer.domElement, camera, controls, targets.current, () => options.current, slots);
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
  }, [layout, selectedEdge, reportFailure]);

  return (
    <div className="warehouse-scene" ref={container}>
      {failed && <p role="alert">{WEBGL_FAILURE}</p>}
    </div>
  );
}
