import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useHasPermission, getCurrentUser } from '@shared/hooks';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { MovementDocumentHeader } from '@shared/components/MovementDocumentHeader';
import { useCreateTransferMutation, useUpdateTransferMutation, useLiveTransferQuery, useTransferOptionsQuery, type TransferDetail } from './api';

export function TransferCreatePage() {
  const {id}=useParams();const query=useLiveTransferQuery(id??'',{skip:!id,refetchOnMountOrArgChange:true});
  if(id&&!query.currentData)return <main className="operations-page"><p>{query.error?'Không tải được yêu cầu điều chuyển.':'Đang tải…'}</p></main>;
  return <TransferForm key={id??'create'} initial={id?query.currentData:undefined}/>;
}
function TransferForm({initial}:{initial?:TransferDetail}) {
  const navigate = useNavigate();
  const canCreate = useHasPermission(initial?'stock_transfer:update':'stock_transfer:create');
  const [form, setForm] = useState({ sourceWarehouseId: initial?.sourceWarehouseId??'', destinationWarehouseId: initial?.destinationWarehouseId??'', productId: '', enteredQty: '', reason: initial?.reason??'' });
  const catalogue = useTransferOptionsQuery(undefined, { skip: !canCreate });
  const options = useTransferOptionsQuery(form.sourceWarehouseId || undefined, { skip: !canCreate || !form.sourceWarehouseId });
  const [create, state] = useCreateTransferMutation();const [update,updating]=useUpdateTransferMutation();
  const [lines,setLines]=useState<{productId:string;name:string;enteredUnit:string;enteredQty:string}[]>(initial?.lines.map(l=>({productId:l.productId,name:l.productName,enteredUnit:l.enteredUnit,enteredQty:l.enteredQty}))??[]);
  const retry = useRetryableCommand();
  const [error, setError] = useState('');
  const products = options.currentData?.products ?? [];
  const product = products.find(item => item.id === form.productId);
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError('');
    if (!retry.uncertain && ((!product && !lines.length) || !form.sourceWarehouseId || !form.destinationWarehouseId || form.sourceWarehouseId === form.destinationWarehouseId)) { setError('Chọn hai kho khác nhau và sản phẩm hợp lệ tại kho nguồn.'); return; }
    const requested=[...lines,...(product&&form.enteredQty.trim()?[{productId:form.productId,name:product.name,enteredUnit:product.baseUnit,enteredQty:form.enteredQty.trim()}]:[])];
    if(!retry.uncertain&&(new Set(requested.map(l=>l.productId)).size!==requested.length||!requested.length)){setError('Chọn ít nhất một sản phẩm, không thêm trùng dòng.');return;}
    const body = { idempotencyKey: crypto.randomUUID(), sourceWarehouseId: form.sourceWarehouseId, destinationWarehouseId: form.destinationWarehouseId, reason: form.reason.trim(), ...(initial&&{expectedVersion:initial.version}), lines: requested.map(({productId,enteredUnit,enteredQty})=>({productId,enteredUnit,enteredQty})) };
    try {
      const result = await retry.run('create-transfer', body, payload => initial?update({id:initial.id,body:{...payload,expectedVersion:initial.version}}).unwrap():create(payload).unwrap()) as { id: string };
      navigate('/transfers/' + result.id, { replace: true });
    } catch (cause) { setError((cause as { data?: { message?: string } })?.data?.message || 'Không lưu được đơn. Vui lòng kiểm tra và thử lại.'); }
  };
  return <main className="operations-page movement-editor space-y-5">
    <MovementDocumentHeader kind="transfer" title={initial?'Cập nhật yêu cầu chuyển kho':'Tạo đơn chuyển kho'} subtitle="Lập yêu cầu điều chuyển hàng giữa hai kho. Đơn được gửi duyệt trước khi thực hiện xuất hàng." backTo="/transfers" backLabel="Danh sách đơn" />
    {!canCreate || initial && (initial.createdBy!==getCurrentUser()?.id || !['PENDING_APPROVAL','REVISION_REQUIRED'].includes(initial.status)) ? <p role="alert">Bạn không có quyền tạo đơn chuyển kho.</p> : <form className="movement-editor-form space-y-6" onSubmit={submit}>
      <fieldset disabled={state.isLoading || updating.isLoading || retry.uncertain} className="space-y-6">
        <section className="movement-form-section"><h2><span>01</span> Thông tin điều chuyển</h2><p>Chọn kho nguồn và kho nhận hàng.</p><div className="grid gap-5 md:grid-cols-2">
          <label>Kho nguồn <select required disabled={!!initial} value={form.sourceWarehouseId} onChange={event => {setLines([]);setForm({ ...form, sourceWarehouseId: event.target.value, productId: '', enteredQty: '', destinationWarehouseId: form.destinationWarehouseId === event.target.value ? '' : form.destinationWarehouseId });}}><option value="">Chọn kho nguồn</option>{catalogue.data?.warehouses.filter(w => catalogue.data?.sourceWarehouseIds.includes(w.id)).map(w => <option key={w.id} value={w.id}>{w.code} · {w.name}</option>)}</select></label>
          <label>Kho đích <select required disabled={!!initial} value={form.destinationWarehouseId} onChange={event => setForm({ ...form, destinationWarehouseId: event.target.value })}><option value="">Chọn kho nhận hàng</option>{catalogue.data?.warehouses.filter(w => w.id !== form.sourceWarehouseId).map(w => <option key={w.id} value={w.id}>{w.code} · {w.name}</option>)}</select></label>
        </div></section>
        <section className="movement-form-section"><h2><span>02</span> Hàng hóa cần chuyển</h2><p>Sản phẩm được tải theo kho nguồn đã chọn. Số lượng dùng đơn vị gốc của sản phẩm.</p><div className="grid gap-5 md:grid-cols-2">
          <label>Sản phẩm<select required={!lines.length} disabled={!form.sourceWarehouseId || options.isFetching} value={form.productId} onChange={event => setForm({ ...form, productId: event.target.value, enteredQty: '' })}><option value="">{options.isFetching ? 'Đang tải sản phẩm…' : 'Chọn sản phẩm'}</option>{products.map(p => <option key={p.id} value={p.id}>{p.sku} · {p.name}</option>)}</select></label>
          <label>Số lượng ({product?.baseUnit ?? 'đơn vị gốc'})<input required={!lines.length} disabled={!product} inputMode="decimal" placeholder="Nhập số lượng cần chuyển" value={form.enteredQty} onChange={event => setForm({ ...form, enteredQty: event.target.value })} /></label>
        </div><button type="button" disabled={!product||!form.enteredQty.trim()} onClick={()=>{if(!product)return;if(lines.some(l=>l.productId===product.id)){setError('Sản phẩm đã có trong đơn.');return;}setLines([...lines,{productId:product.id,name:product.name,enteredUnit:product.baseUnit,enteredQty:form.enteredQty.trim()}]);setForm({...form,productId:'',enteredQty:''});}}>Thêm dòng hàng</button><div className="overflow-x-auto"><table className="w-full"><thead><tr><th>STT</th><th>Sản phẩm</th><th>Lượng yêu cầu</th><th>Đơn vị</th><th>Thao tác</th></tr></thead><tbody>{lines.map((line,i)=><tr key={line.productId}><td>{i+1}</td><td>{line.name}</td><td>{line.enteredQty}</td><td>{line.enteredUnit}</td><td><button type="button" onClick={()=>setLines(lines.filter((_,index)=>index!==i))}>Bỏ dòng</button></td></tr>)}</tbody></table></div></section>
        <section className="movement-form-section"><h2><span>03</span> Lý do điều chuyển</h2><label>Lý do<textarea required rows={3} maxLength={2000} placeholder="Mô tả nhu cầu và mục đích chuyển hàng…" value={form.reason} onChange={event => setForm({ ...form, reason: event.target.value })} /></label></section>
      </fieldset>
      {(catalogue.error || options.error) && <p role="alert">Không tải được lựa chọn kho hoặc sản phẩm. Vui lòng tải lại trang.</p>}
      {error && <p role="alert">{error}</p>}{retry.uncertain && <p role="alert">Chưa xác định kết quả. Dữ liệu đã gửi được giữ nguyên khi kiểm tra / thử lại.</p>}
      <footer className="movement-form-footer"><p>Tạo đơn chưa làm thay đổi tồn kho.</p><div><button type="button" disabled={state.isLoading || retry.uncertain} onClick={() => navigate('/transfers')}>Quay lại danh sách</button><button type="submit" className="movement-primary" disabled={state.isLoading || !!catalogue.error || !!options.error}>{state.isLoading ? 'Đang lưu…' : retry.uncertain ? 'Kiểm tra / thử lại' : initial?'Lưu và gửi duyệt lại':'Tạo đơn chuyển kho'}</button></div></footer>
    </form>}
  </main>;
}
