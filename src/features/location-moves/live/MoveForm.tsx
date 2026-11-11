import { useState, type FormEvent } from 'react';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { useGetLocationMoveOptionsQuery, useCreateLiveLocationMoveMutation, useEditLiveLocationMoveMutation, type LocationMoveDetail } from './api';

const field = 'rounded border border-slate-300 px-3 py-2 w-full';
const button = 'rounded border border-slate-300 px-3 py-2 disabled:opacity-50';
type Selection = { unit: string; quantity: string };
export function MoveForm({ initial, onDone, onClose }: { initial?: LocationMoveDetail; onDone: (id: string) => void; onClose: () => void }) {
  const [warehouse, setWarehouse] = useState(initial?.warehouseId ?? '');
  const [source, setSource] = useState(initial?.lines[0]?.fromLocationId ?? '');
  const [destination, setDestination] = useState(initial?.lines[0]?.toLocationId ?? '');
  const [reason, setReason] = useState(initial?.reason ?? '');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Record<string, Selection>>(Object.fromEntries((initial?.lines ?? []).map(l => [l.sourceBalanceId, { unit:l.enteredUnit, quantity:l.enteredQty }])));
  const [error, setError] = useState('');
  const catalogue = useGetLocationMoveOptionsQuery(undefined);
  const query = useGetLocationMoveOptionsQuery(warehouse || undefined, { skip: !warehouse, refetchOnMountOrArgChange: true });
  const [create, creating] = useCreateLiveLocationMoveMutation(), [edit, editing] = useEditLiveLocationMoveMutation();
  const retry = useRetryableCommand();
  const busy = creating.isLoading || editing.isLoading;
  const data = query.data;
  const rows = data?.balances.filter(b => b.locationId === source) ?? [];
  const visible = rows.filter(b => `${b.productName} ${b.productSku} ${b.manufacturerLot}`.toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi')));
  const locations = data?.locations ?? [];
  const reset = () => { setSelected({}); setError(''); setSearch(''); };
  const fullSelection = (row: typeof rows[number]): Selection => {
    const carton = row.units.find(u => u.isCarton);
    if (!/^[1-9]\d*$/.test(row.qtyBase)) throw Error('Tồn tại vị trí có số lẻ không hợp lệ; cần kiểm tra lại số dư trước khi chuyển.');
    const factor = carton ? BigInt(carton.basePerUnit) : 1n;
    const qty = BigInt(row.qtyBase);
    return carton && qty % factor === 0n ? { unit:carton.unit, quantity:String(qty / factor) } : { unit:row.baseUnit, quantity:row.qtyBase };
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError('');
    try {
      if (retry.uncertain) {
        const result = await retry.run('relocation', {}, payload => initial ? edit({id:initial.id,body:payload as Parameters<typeof edit>[0]['body']}).unwrap() : create(payload as Parameters<typeof create>[0]).unwrap()) as {id:string};
        onDone(result.id); return;
      }
      if (!warehouse || !source || !destination || source === destination || !reason.trim()) throw Error('Chọn kho, vị trí nguồn, vị trí đích khác nguồn và nhập lý do.');
      const entries = Object.entries(selected);
      if (!entries.length || entries.length > 100) throw Error('Chọn từ 1 đến 100 dòng hàng để lập một lệnh.');
      const lines = entries.map(([id, choice]) => {
        const balance = rows.find(b => b.id === id);
        const unit = balance?.units.find(u => u.unit === choice.unit);
        if (!balance || !unit || !/^[1-9]\d*$/.test(choice.quantity)) throw Error('Số thùng hoặc viên phải là số nguyên dương.');
        const base = BigInt(choice.quantity) * BigInt(unit.basePerUnit);
        if (base > BigInt(balance.qtyBase)) throw Error(`Lượng chuyển ${balance.productSku} vượt tồn tại vị trí nguồn.`);
        if (balance.sealedOnly && base % BigInt(balance.piecesPerCarton) !== 0n) throw Error(`${balance.productSku}: chỉ chuyển nguyên thùng, không tách viên khỏi thùng.`);
        return {sourceBalanceId:id,sourceBalanceVersion:balance.version,toLocationId:destination,enteredUnit:choice.unit,enteredQty:choice.quantity};
      });
      const payload = {idempotencyKey:crypto.randomUUID(), reason:reason.trim(),lines,...(initial?{expectedVersion:initial.version}:{warehouseId:warehouse})};
      const result = await retry.run('relocation', payload, value => initial ? edit({id:initial.id,body:{...value,expectedVersion:initial.version}}).unwrap() : create({...value,warehouseId:warehouse}).unwrap()) as {id:string};
      onDone(result.id);
    } catch (cause) {
      const message = (cause as {data?:{message?:string}})?.data?.message;
      setError(message || (cause instanceof Error ? cause.message : 'Không lưu được lệnh. Hãy thử lại.'));
    }
  };
  return <form onSubmit={submit} className="movement-editor-form space-y-5 rounded-xl border bg-white p-5">
    <header><h2 className="text-xl font-semibold">{initial ? 'Thông tin cập nhật' : 'Thông tin & hàng hóa chuyển'}</h2><p className="text-sm text-slate-600">Chọn hàng tại một vị trí nguồn. Chỉ chuyển nguyên thùng hoặc nguyên phần hàng lẻ đã có sẵn.</p></header>
    <fieldset disabled={busy || retry.uncertain} className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        <label>Kho<select aria-label="Kho" className={field} value={warehouse} disabled={!!initial} onChange={e => {setWarehouse(e.target.value);setSource('');setDestination('');reset();}}><option value="">Chọn kho</option>{catalogue.data?.warehouses.map(w=><option key={w.id} value={w.id}>{w.code} · {w.name}</option>)}</select></label>
        <label>Vị trí nguồn<select aria-label="Vị trí nguồn" className={field} value={source} disabled={!warehouse || query.isFetching} onChange={e=>{setSource(e.target.value);if(e.target.value===destination)setDestination('');reset();}}><option value="">Chọn vị trí nguồn</option>{locations.map(l=><option key={l.id} value={l.id}>{l.code}{l.name && l.name !== l.code ? ` · ${l.name}` : ''}</option>)}</select></label>
        <label>Vị trí đích<select aria-label="Vị trí đích" className={field} value={destination} disabled={!source} onChange={e=>setDestination(e.target.value)}><option value="">Chọn vị trí đích</option>{locations.filter(l=>l.id!==source).map(l=><option key={l.id} value={l.id}>{l.code}{l.name && l.name !== l.code ? ` · ${l.name}` : ''}</option>)}</select></label>
      </div>
      {source && <><div className="flex flex-wrap items-center gap-3"><input aria-label="Tìm hàng theo tên hoặc mã" placeholder="Tìm tên, mã hàng hoặc lô…" className={`${field} max-w-sm`} value={search} onChange={e=>setSearch(e.target.value)}/><button type="button" className={button} disabled={!rows.length} onClick={()=>{try {setSelected(Object.fromEntries(rows.map(r=>[r.id,fullSelection(r)])));setSearch('');setError('');} catch(cause){setError((cause as Error).message);}}}>Chuyển toàn bộ vị trí nguồn ({rows.length} dòng)</button><button type="button" className={button} onClick={()=>setSelected({})}>Bỏ chọn tất cả</button></div>
      <p className="text-sm text-slate-600">Đã chọn {Object.keys(selected).length}/{rows.length} dòng. Chuyển toàn bộ bao gồm cả hàng đang bị ẩn bởi bộ lọc tìm kiếm.</p>
      <div className="overflow-x-auto rounded border"><table className="w-full text-left"><thead className="bg-slate-50"><tr><th className="p-3">Chọn</th><th>Mã hàng</th><th>Tên hàng / lô</th><th>Chất lượng</th><th>Tồn tại vị trí</th><th>Đơn vị chuyển</th><th>Số lượng chuyển</th></tr></thead><tbody>{visible.map(row=>{
        const choice=selected[row.id];
        return <tr key={row.id} className="border-t"><td className="p-3"><input type="checkbox" aria-label={`Chọn ${row.productSku} ${row.manufacturerLot}`} checked={!!choice} onChange={e=>setSelected(prev=>{const next={...prev};if(e.target.checked)next[row.id]=fullSelection(row);else delete next[row.id];return next;})}/></td><td>{row.productSku}</td><td className="p-2">{row.productName}<div className="text-sm text-slate-500">Lô {row.manufacturerLot} · {row.ownerType==='STORE'?'Cửa hàng':'Giữ hộ'}</div></td><td>{row.qualityCode==='GOOD'?'Hàng tốt':row.qualityCode==='DAMAGED'?'Hàng hỏng':row.qualityCode}</td><td className="p-2">{row.qtyBase} {row.baseUnit}<div className="text-sm text-slate-500">{row.piecesPerCarton} {row.baseUnit}/thùng</div></td><td className="p-2"><select aria-label={`Đơn vị ${row.id}`} className={field} disabled={!choice} value={choice?.unit ?? row.baseUnit} onChange={e=>setSelected({...selected,[row.id]:{unit:e.target.value,quantity:''}})}>{row.units.map(u=><option key={u.unit} value={u.unit}>{u.isCarton?'Thùng':u.unit}</option>)}</select></td><td className="p-2"><input aria-label={`Số lượng ${row.id}`} className={`${field} min-w-24`} disabled={!choice} inputMode="numeric" pattern="[0-9]+" value={choice?.quantity ?? ''} onChange={e=>{if(/^\d*$/.test(e.target.value))setSelected({...selected,[row.id]:{...choice!,quantity:e.target.value}});}}/></td></tr>;
      })}</tbody></table>{!visible.length&&<p className="p-4 text-slate-500">{rows.length?'Không tìm thấy hàng phù hợp.':'Vị trí này chưa có hàng đủ điều kiện chuyển.'}</p>}</div></>}
      <label className="block">Lý do chuyển<input aria-label="Lý do chuyển" className={field} value={reason} maxLength={2000} onChange={e=>setReason(e.target.value)}/></label>
    </fieldset>
    {query.isFetching&&<p>Đang tải hàng trong kho…</p>}{(query.error||catalogue.error)&&<p role="alert">Không tải được dữ liệu kho. Hãy thử lại.</p>}
    {error&&<p role="alert" className="text-red-700">{error}</p>}{retry.uncertain&&<p role="alert">Chưa xác định kết quả. Bấm thử lại để kiểm tra đúng lệnh đã gửi.</p>}
    <div className="movement-form-footer"><p>Lưu đơn chưa làm thay đổi tồn kho.</p><div className="flex gap-3"><button className={button} disabled={busy} type="submit">{busy?'Đang lưu…':retry.uncertain?'Kiểm tra / thử lại':'Lưu lệnh chuyển'}</button><button className={button} disabled={busy||retry.uncertain} type="button" onClick={onClose}>Quay lại</button></div></div>
  </form>;
}
