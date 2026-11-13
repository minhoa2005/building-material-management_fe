export type Point = { x: number; y: number };
export type Door = { edge: number; offset: number; width: number; height: number };
export type AreaFunction={id:string;name:string};
export type PalletPlan={rows:number;columns:number;palletWidth:number;palletLength:number;gap:number;margin:number};
export type Pallet={id:string;code:string;x:number;y:number;width:number;length:number;baseHeight:number;stackHeight:number;actualHeight?:number;planned?:boolean;};
export type Slot={id:string;name:string;x:number;y:number;width:number;length:number;palletPlan?:PalletPlan;pallets?:Pallet[]};
export type Zone={id:string;name:string;x:number;y:number;width:number;length:number;rotation:number;color:string;functionId:string;maxHeight?:number;slots:Slot[]};
export type Layout = { points: Point[]; height: number; doors: Door[];maxStackHeight?:number;functions?:AreaFunction[];zones?:Zone[] };
export const area = (points: Point[]) => Math.abs(points.reduce((sum,a,i) => { const b=points[(i+1)%points.length]; return sum+a.x*b.y-b.x*a.y; },0))/2;
