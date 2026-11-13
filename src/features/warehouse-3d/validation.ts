import type { Layout, Point } from './types';
import { area } from './types';
import { rectanglesOverlap } from './layout-geometry';
export function layoutProblem(layout:Layout):string {
  const {points,height,doors}=layout;
  if(points.length<3)return 'Cần ít nhất 3 đỉnh để khép kín mặt bằng.';
  if(!Number.isFinite(height)||height<=0||height>100)return 'Chiều cao tường phải lớn hơn 0 và không quá 100 m.';
  const maxHeight=layout.maxStackHeight??height;
  if(!Number.isFinite(maxHeight)||maxHeight<=0||maxHeight>height)return 'Giới hạn xếp hàng phải lớn hơn 0 và không cao hơn tường.';
  for(const [i,zone] of (layout.zones??[]).entries()){
    if(!zone.name.trim()||!Number.isFinite(zone.width)||!Number.isFinite(zone.length)||zone.width<0.01||zone.length<0.01||!Number.isFinite(zone.x)||!Number.isFinite(zone.y)||!Number.isFinite(zone.rotation))return 'Kích thước và tên khu vực chưa hợp lệ.';
    if(zone.functionId&&!(layout.functions??[]).some(f=>f.id===zone.functionId))return `Chọn chức năng cho khu vực ${zone.name}.`;
    if(zone.maxHeight!==undefined&&(!Number.isFinite(zone.maxHeight)||zone.maxHeight<=0||zone.maxHeight>maxHeight))return `Giới hạn chiều cao ${zone.name} vượt giới hạn kho hoặc chưa hợp lệ.`;
    if((layout.zones??[]).some((other,j)=>j<i&&rectanglesOverlap(zone,other)))return 'Các khu vực không được chồng lấn.';
    for(const [j,slot] of zone.slots.entries()){
      if(!slot.name.trim()||![slot.x,slot.y,slot.width,slot.length].every(Number.isFinite)||slot.width<0.01||slot.length<0.01||slot.x<0||slot.y<0)return 'Tên, tọa độ hoặc kích thước ô chưa hợp lệ.';
      if(zone.slots.some((other,k)=>k<j&&(other.name.toLocaleLowerCase('vi')===slot.name.toLocaleLowerCase('vi')||rectanglesOverlap(slot,other))))return `Các ô trong ${zone.name} bị trùng tên hoặc chồng lấn.`;
    }
  }
  const cross=(a:Point,b:Point,c:Point)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  const between=(a:Point,b:Point,c:Point)=>c.x>=Math.min(a.x,b.x)-1e-8&&c.x<=Math.max(a.x,b.x)+1e-8&&c.y>=Math.min(a.y,b.y)-1e-8&&c.y<=Math.max(a.y,b.y)+1e-8;
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length];
    if(!Number.isFinite(a.x)||!Number.isFinite(a.y)||a.x<0||a.y<0||a.x>1000||a.y>1000)return 'Các điểm phải nằm trong phạm vi 0–1000 m.';
    if(Math.hypot(a.x-b.x,a.y-b.y)<0.01)return 'Hai đỉnh liền nhau đang trùng hoặc quá gần nhau.';
    for(let j=i+1;j<points.length;j++){
      if(j===i+1||i===0&&j===points.length-1)continue;
      const c=points[j],d=points[(j+1)%points.length],x=cross(a,b,c),y=cross(a,b,d),z=cross(c,d,a),w=cross(c,d,b);
      if(x*y<0&&z*w<0||Math.abs(x)<1e-8&&between(a,b,c)||Math.abs(y)<1e-8&&between(a,b,d)||Math.abs(z)<1e-8&&between(c,d,a)||Math.abs(w)<1e-8&&between(c,d,b))return `Cạnh ${i+1} và ${j+1} đang cắt nhau. Kéo lại đỉnh để sửa.`;
    }
  }
  if(area(points)<0.01)return 'Mặt bằng chưa có diện tích hợp lệ.';
  for(let i=0;i<doors.length;i++){
    const door=doors[i],a=points[door.edge],b=points[(door.edge+1)%points.length];
    if(!a||!b||door.offset<0||door.width<=0||door.height<=0||door.height>height||door.offset+door.width>Math.hypot(a.x-b.x,a.y-b.y)+1e-8)return `Cửa ${i+1} không còn vừa tường. Sửa hoặc xóa cửa này.`;
    if(doors.some((other,j)=>j<i&&other.edge===door.edge&&door.offset<other.offset+other.width&&other.offset<door.offset+door.width))return 'Các cửa đang chồng lên nhau.';
  }
  for(const zone of layout.zones??[])for(const slot of zone.slots??[])for(const pallet of slot.pallets??[]){const height=pallet.actualHeight??pallet.baseHeight+pallet.stackHeight,limit=zone.maxHeight??layout.maxStackHeight??height;if(height>limit)return `Pallet ${pallet.code} vượt giới hạn chiều cao ${limit} m.`;}
  return '';
}
