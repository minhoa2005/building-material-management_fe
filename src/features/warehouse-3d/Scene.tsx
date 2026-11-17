import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Layout } from './types';
import { corners,slotCorners } from './layout-geometry';

export function Scene({ layout }: { layout: Layout }) {
  const container=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const host=container.current; if(!host)return;
    let renderer: THREE.WebGLRenderer;
    try { renderer=new THREE.WebGLRenderer({antialias:true}); }
    catch {
      const warning = document.createElement('p');
      warning.setAttribute('role', 'alert');
      warning.textContent = 'Không mở được 3D. Hãy bật tăng tốc đồ họa trong trình duyệt.';
      host.appendChild(warning);
      return () => warning.remove();
    }
    const scene=new THREE.Scene(); scene.background=new THREE.Color('#edf2f8');
    const camera=new THREE.PerspectiveCamera(45,1,0.01,10000);
    const {points,height,doors}=layout;
    const maxX=Math.max(5,...points.map(p=>p.x)),maxY=Math.max(5,...points.map(p=>p.y));
    const size=Math.max(maxX,maxY,height);
    camera.position.set(maxX/2+size,maxY/2+size,size);
    camera.up.set(0,0,1);
    const controls=new OrbitControls(camera,renderer.domElement); controls.target.set(maxX/2,maxY/2,0); controls.enableDamping=true;
    scene.add(new THREE.HemisphereLight(0xffffff,0x657590,2.5));
    const light=new THREE.DirectionalLight(0xffffff,2); light.position.set(10,-10,30);scene.add(light);
    const floorMaterial=new THREE.MeshStandardMaterial({color:0xc4d0db,side:THREE.DoubleSide,roughness:0.95});
    const wallMaterial=new THREE.MeshStandardMaterial({color:0xf8fafc,roughness:0.7,transparent:true,opacity:0.8});
    if(points.length>=3) {
      const shape=new THREE.Shape(points.map(p=>new THREE.Vector2(p.x,p.y)));
      scene.add(new THREE.Mesh(new THREE.ShapeGeometry(shape),floorMaterial));
      const drawRegion=(polygon:{x:number;y:number}[],color:string,z:number,opacity:number)=>{
        const mesh=new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(polygon.map(p=>new THREE.Vector2(p.x,p.y)))),new THREE.MeshStandardMaterial({color,side:THREE.DoubleSide,transparent:true,opacity,depthWrite:false}));mesh.position.z=z;scene.add(mesh);
        const border=new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry),new THREE.LineBasicMaterial({color}));border.position.z=z+0.005;scene.add(border);
      };
      for(const zone of layout.zones??[]){drawRegion(corners(zone),zone.color,0.025,0.65);for(const slot of zone.slots){drawRegion(slotCorners(zone,slot),'#ffffff',0.04,0.8);for(const pallet of slot.pallets??[]){const height=pallet.actualHeight??pallet.baseHeight+pallet.stackHeight;const over=height>(zone.maxHeight??layout.maxStackHeight??layout.height);const mesh=new THREE.Mesh(new THREE.BoxGeometry(pallet.width,pallet.length,height),new THREE.MeshStandardMaterial({color:over?0xef4444:0xb45309,transparent:true,opacity:0.85}));const p=slotCorners(zone,{...pallet,id:pallet.id,name:pallet.code})[0];mesh.position.set(p.x+pallet.width/2,p.y+pallet.length/2,height/2);scene.add(mesh);}}}
      points.forEach((a,index)=>{
        const b=points[(index+1)%points.length],length=Math.hypot(b.x-a.x,b.y-a.y),angle=Math.atan2(b.y-a.y,b.x-a.x);
        const add=(start:number,end:number,bottom:number,top:number)=>{
          if(end-start<0.001||top-bottom<0.001)return;
          const mesh=new THREE.Mesh(new THREE.BoxGeometry(end-start,0.15,top-bottom),wallMaterial);
          const middle=(start+end)/2;mesh.position.set(a.x+Math.cos(angle)*middle,a.y+Math.sin(angle)*middle,(bottom+top)/2);mesh.rotation.z=angle;scene.add(mesh);
          const edges=new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry),new THREE.LineBasicMaterial({color:0x8494a7}));edges.position.copy(mesh.position);edges.rotation.copy(mesh.rotation);scene.add(edges);
        };
        let offset=0;
        doors.filter(d=>d.edge===index).sort((l,r)=>l.offset-r.offset).forEach(door=>{
          add(offset,door.offset,0,height); add(door.offset,door.offset+door.width,door.height,height);offset=door.offset+door.width;
        });add(offset,length,0,height);
      });
    }
    const grid=new THREE.GridHelper(Math.ceil(size*2),Math.min(200,Math.ceil(size*2)),0xaab7c4,0xd2dbe5);grid.rotation.x=Math.PI/2;grid.position.set(maxX/2,maxY/2,-0.02);scene.add(grid);
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));host.appendChild(renderer.domElement);
    const resize=new ResizeObserver(()=>{const w=host.clientWidth,h=host.clientHeight;renderer.setSize(w,h);camera.aspect=w/Math.max(h,1);camera.updateProjectionMatrix();});resize.observe(host);
    let frame=0;const animate=()=>{controls.update();renderer.render(scene,camera);frame=requestAnimationFrame(animate);};animate();
    return ()=>{cancelAnimationFrame(frame);resize.disconnect();controls.dispose();scene.traverse(obj=>{if(obj instanceof THREE.Mesh||obj instanceof THREE.LineSegments){obj.geometry.dispose();const materials=Array.isArray(obj.material)?obj.material:[obj.material];materials.forEach(m=>m.dispose());}});renderer.dispose();renderer.domElement.remove();};
  },[layout]);
  return <div className="warehouse-scene" ref={container} />;
}
