import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { useSaveNativeLocationMutation } from './api';

export const kinds:Record<string,string>={RECEIVING:'Khu tiếp nhận',STORAGE:'Vị trí lưu trữ',STAGING:'Khu tập kết',QUARANTINE:'Khu cách ly',CUSTODY:'Khu giữ hộ'};
export const qualities:Record<string,string>={GOOD:'Hàng tốt',DAMAGED:'Hàng hỏng',PENDING:'Chờ kiểm tra',BLOCKED:'Đang chặn'};
export const owners:Record<string,string>={STORE:'Cửa hàng',CUSTOMER:'Khách hàng',SUPPLIER:'Nhà cung cấp'};
export const errorText=(error:unknown)=>(error as {data?:{message?:string}})?.data?.message||'Không tải hoặc lưu được dữ liệu. Vui lòng thử lại.';
function shiftDecimal(whole:string,fraction:string,places:number) {
  const digits=whole+fraction, point=whole.length+places;
  const integer=(point<=0?'0':digits.slice(0,point).padEnd(point,'0')).replace(/^0+(?=\d)/,'');
  const tail=(point<0?'0'.repeat(-point)+digits:digits.slice(point)).replace(/0+$/,'');
  return tail?`${integer}.${tail}`:integer;
}
export function dimensionInMetres(value?:string) {
  const parts=/^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(value??'');
  return parts?shiftDecimal(parts[1],parts[2]??'',Number(parts[3]??0)-3):'';
}
export function dimensionInMillimetres(value:string,label:string) {
  const match=/^(\d*)(?:[.,](\d+))?$/.exec(value.trim());
  if(!match||(!match[1]&&!match[2])) throw new Error(`${label} phải là số mét lớn hơn 0.`);
  const mm=shiftDecimal(match[1]||'0',match[2]||'',3);
  if(mm==='0'||!/^\d{1,14}(?:\.\d{1,6})?$/.test(mm)) throw new Error(`${label} phải lớn hơn 0, nhỏ hơn 100 tỷ mét và có tối đa 9 chữ số thập phân.`);
  return mm;
}
export const dimensionsInMetres=(...values:(string|undefined)[])=>values.map(value=>dimensionInMetres(value)||'—').join(' × ');
export function Header({title,subtitle,back,actions}:{title:string;subtitle?:ReactNode;back?:string;actions?:ReactNode}){return <header className="movement-document-header"><nav className="movement-breadcrumb" aria-label="Đường dẫn trang">{back&&<Link to={back}>← Quay lại danh sách</Link>}<span>Tân Thương / Điều hành kho</span></nav><div className="movement-document-title"><div><h1>{title}</h1>{subtitle&&<div className="movement-document-subtitle">{subtitle}</div>}</div><div className="movement-document-actions">{actions}</div></div></header>;}

export async function toggleLocationStatus(
  location: { id: string; isActive: boolean; version: number },
  saveLocation: ReturnType<typeof useSaveNativeLocationMutation>[0],
  setStatusError: (message: string) => void,
  onSuccess: () => void,
) {
  setStatusError('');
  try {
    await saveLocation({
      id: location.id,
      body: {
        isActive: !location.isActive,
        expectedVersion: location.version,
        idempotencyKey: crypto.randomUUID(),
      },
    }).unwrap();
    onSuccess();
  } catch (cause) {
    setStatusError(errorText(cause));
  }
}

