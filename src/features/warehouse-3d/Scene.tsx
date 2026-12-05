import { SLOT_COLORS } from './plan-colors';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Layout } from './types';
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

type SceneProps = { rackViewer?:boolean; selectedLocationId?:string; locations?:Location[]; layout: Layout; selected?: PalletSelection; showWalls?: boolean; selectedEdge?: number } & PalletInteraction;

function SceneCanvas({
  layout, locations, rackViewer, selectedLocationId,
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
  const [hoveredId, setHoveredId] = useState<string>();
  useEffect(() => {
    activeLocation.current = selectedLocationId;
    showSelected.current?.(selectedLocationId);
  }, [selectedLocationId]);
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
    camera.position.set(centerX + size*0.78, centerY - size*1.02, size*0.75);
    camera.up.set(0, 0, 1);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(centerX, centerY, height*0.25);
    controls.maxPolarAngle=Math.PI*0.485;
    controls.minDistance=1;
    controls.maxDistance=size*4;
    controls.enableDamping = true;
    if (viewpoint.current?.hadFloor && points.length >= 3) {
      camera.position.copy(viewpoint.current.position);
      controls.target.copy(viewpoint.current.target);
    }
    targets.current = [];
    const slots: SceneSlot[] = [];
    const rackHits = new Map<string, THREE.Mesh>();
    const hitMaterial = new THREE.MeshBasicMaterial();
    const rackParts:{transform:THREE.Object3D;color:string;bin:SceneSlot}[]=[];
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
      for (const zone of layout.zones ?? []) {
        drawRegion(corners(zone), zone.color, 0.025, 0.65);
        for (const slot of zone.slots) {
          const mesh = drawRegion(slotCorners(zone, slot), slot.locationId ? SLOT_COLORS.linked : SLOT_COLORS.unlinked, 0.04, 0.8);
          slots.push({ mesh, zoneId: zone.id, slotId: slot.id });
          const anchor = locations?.find(row => row.id === slot.locationId);
          if (!anchor?.rack) continue;
          const rack = locations!.filter(row => row.rack?.code === anchor.rack!.code);
          const heights = new Map(rack.map(row => [row.rack!.level, Number(row.rack!.heightMm) / 1000]));
          const polygon = slotCorners(zone, slot);
          const cx = (polygon[0].x + polygon[2].x) / 2, cy = (polygon[0].y + polygon[2].y) / 2;
          let bottom = 0.05;
          for (const [level, height] of [...heights].sort(([a],[b]) => a-b)) {
            const bin = rack.find(row => row.rack!.level === level && row.rack!.bay === anchor.rack!.bay);
            if (bin) {
              const part = (width:number, length:number, h:number, z:number, color:string) => {
                const box = new THREE.Object3D();
                box.position.set(cx,cy,z);
                box.scale.set(width,length,h);
                box.rotation.z=zone.rotation*Math.PI/180;
                rackParts.push({transform:box,color,bin:{mesh,zoneId:zone.id,slotId:slot.id,locationId:bin.id}});
                return box;
              };
              const width = Number(bin.usableWidthMm)/1000, length = Number(bin.usableLengthMm)/1000;
              if (rackViewer) {
                const hit = new THREE.Mesh(rackGeometry, hitMaterial);
                hit.position.set(cx, cy, bottom + height / 2);
                hit.scale.set(slot.width, slot.length, height);
                hit.rotation.z = zone.rotation * Math.PI / 180;
                hit.updateMatrixWorld();
                hit.visible = false;
                rackHits.set(bin.id, hit);
                slots.push({mesh:hit, zoneId:zone.id, slotId:slot.id, locationId:bin.id});
              }
              part(width,length,0.035,bottom,'#657785');
              for (const [a,b] of [[0,1],[2,3]]) {
                const beam=part(slot.width,0.05,0.055,bottom+height,'#dd752e');
                beam.position.x=(polygon[a].x+polygon[b].x)/2;
                beam.position.y=(polygon[a].y+polygon[b].y)/2;
              }
              for (const corner of polygon) {
                const post = part(0.035,0.035,height,bottom+height/2,'#285877');
                post.position.x=corner.x; post.position.y=corner.y;
              }
              if (bin.contents) {
                const load = bin.contents, h=Number(load.heightMm)/1000;
                const w=Number(load.widthMm)/1000, l=Number(load.lengthMm)/1000;
                const rotated=w>width || l>length;
                const loadWidth=rotated?l:w, loadLength=rotated?w:l;
                const base=Math.min(h,Number(load.baseHeightMm??0)/1000);
                const offset=(x:number,y:number,z:number,dx:number,dy:number,dz:number,color:string)=>{
                  const item=part(dx,dy,dz,z,color);
                  const angle=item.rotation.z;
                  item.position.x+=x*Math.cos(angle)-y*Math.sin(angle);
                  item.position.y+=x*Math.sin(angle)+y*Math.cos(angle);
                };
                if(base>0){
                  for(const x of [-0.4,0,0.4]) offset(x*loadWidth,0,bottom+base*0.42,loadWidth*0.12,loadLength,base*0.75,'#976639');
                  for(let k=0;k<6;k++) offset(0,(k-2.5)*loadLength/6,bottom+base*0.86,loadWidth,loadLength*0.14,base*0.28,'#ce9c64');
                }
                if(h>base){
                  const per=load.cartonsPerLayer??0;
                  if(per>0 && load.cartons>0 && load.cartons<=120 && per<=120){
                    const cols=Math.ceil(Math.sqrt(per)),rows=Math.ceil(per/cols);
                    const layers=Math.ceil(load.cartons/per), ch=(h-base)/layers;
                    const cw=loadWidth/cols,cl=loadLength/rows;
                    for(let k=0;k<load.cartons;k++){
                      const n=k%per,x=(n%cols+0.5-cols/2)*cw,y=(Math.floor(n/cols)+0.5-rows/2)*cl;
                      const z=bottom+base+(Math.floor(k/per)+0.5)*ch;
                      offset(x,y,z,cw*0.976,cl*0.976,ch*0.92,k%2?'#b98652':'#c99b67');
                      offset(x,y,z+ch*0.465,cw*0.065,cl*0.97,ch*0.025,'#ead1a5');
                    }
                  } else part(loadWidth,loadLength,h-base,bottom+(h+base)/2,'#bc905e');
                }
              }
            }
            bottom += height;
          }
        }
      }
      if(rackParts.length){
        const batch=new THREE.InstancedMesh(rackGeometry,new THREE.MeshStandardMaterial({roughness:0.84}),rackParts.length);
        rackParts.forEach((item,i)=>{
          item.transform.updateMatrix();
          batch.setMatrixAt(i,item.transform.matrix);
          batch.setColorAt(i,new THREE.Color(item.color));
        });
        scene.add(batch);
        if (!rackViewer) slots.push({mesh:batch,zoneId:'',slotId:'',instances:rackParts.map(item=>item.bin)});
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

    const grid = new THREE.GridHelper(Math.ceil(size * 2), Math.min(200, Math.ceil(size * 2)), 0xaab7c4, 0xd2dbe5);
    grid.rotation.x = Math.PI / 2;
    grid.position.set(centerX, centerY, -0.02);
    scene.add(grid);
    renderer.domElement.tabIndex = 0;
    renderer.domElement.setAttribute('aria-label', 'Mô hình kệ kho 3D, chọn ô để xem tồn');
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    host.appendChild(renderer.domElement);
    function makeHighlight(color: string, opacity: number) {
      const box = new THREE.Mesh(rackGeometry, new THREE.MeshBasicMaterial({
        color, transparent:true, opacity, depthWrite:false,
      }));
      const border = new THREE.LineSegments(new THREE.EdgesGeometry(rackGeometry), new THREE.LineBasicMaterial({color}));
      box.add(border);
      scene.add(box);
      box.visible = false;
      return (id?:string) => {
        const hit = id && rackHits.get(id);
        box.visible = Boolean(hit);
        if (hit) {
          box.position.copy(hit.position);
          box.rotation.copy(hit.rotation);
          box.scale.copy(hit.scale).multiplyScalar(0.99);
        }
      };
    }
    let hover: ((slot?:SceneSlot) => void) | undefined;
    if (rackViewer) {
      const selectedBox = makeHighlight('#1455bc', 0.21);
      const hoverBox = makeHighlight('#008381', 0.15);
      let hovered: string | undefined;
      showSelected.current = id => {
        selectedBox(id);
        hoverBox(hovered === id ? undefined : hovered);
      };
      showSelected.current(activeLocation.current);
      hover = slot => {
        if (hovered === slot?.locationId) return;
        hovered = slot?.locationId;
        setHoveredId(hovered);
        hoverBox(hovered === activeLocation.current ? undefined : hovered);
        renderer.domElement.style.cursor = hovered ? 'pointer' : '';
      };
    }
    const unbind = bindPalletInteraction(renderer.domElement, camera, controls, targets.current, () => options.current, slots, hover);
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
      hitMaterial.dispose();
      showSelected.current = undefined;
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

  const focus = rackViewer && locations?.find(bin => bin.id === (hoveredId ?? selectedLocationId));
  return (
    <div className="warehouse-scene" ref={container}>
      {focus && <div className="rack-slot-feedback">
        {focus.id === selectedLocationId ? 'Đã chọn' : 'Đang trỏ'} · <strong>{focus.code}</strong> · {focus.contents ? 'Có hàng' : 'Ô trống'}
      </div>}
      {failed && <p role="alert">{WEBGL_FAILURE}</p>}
    </div>
  );
}
