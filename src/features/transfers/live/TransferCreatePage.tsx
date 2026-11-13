import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AppstoreOutlined, CheckOutlined, DeleteOutlined, EnvironmentOutlined, SearchOutlined } from '@ant-design/icons';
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
  const [lines,setLines]=useState<{productId:string;lotId?:string;name:string;enteredUnit:string;enteredUnitLabel?:string;enteredQty:string;locationLabel?:string}[]>(initial?.lines.map(l=>({productId:l.productId,lotId:l.lotId??undefined,name:l.productName,enteredUnit:l.enteredUnit,enteredUnitLabel:l.enteredUnit==='BOX'?'Thùng':l.enteredUnit,enteredQty:l.enteredQty}))??[]);
  const [locationId,setLocationId]=useState('');
  const [locationSearch,setLocationSearch]=useState('');
  const [productSearch,setProductSearch]=useState('');
  const [draftQty,setDraftQty]=useState('');
  const retry = useRetryableCommand();
  const [error, setError] = useState('');
  const products = options.currentData?.products ?? [];
  const product = products.find(item => item.id === form.productId);
  const stockRows = useMemo(() => (options.currentData?.balances ?? []).flatMap(balance => {
    const point = options.currentData?.holdingPoints.find(item => item.id === balance.holdingPointId);
    const location = options.currentData?.locations.find(item => item.id === point?.locationId);
    const batch = options.currentData?.batches.find(item => item.id === balance.batchId);
    const item = options.currentData?.products.find(value => value.id === batch?.productId);
    if (!location || location.locationType !== 'STORAGE' || !batch || !item || balance.qualityStatus !== 'GOOD' || balance.ownerType !== 'STORE') return [];
    const availableBase = Number(balance.availableQtyBase ?? balance.quantityBase);
    const sealedOnly = Boolean(balance.packagingPortions?.length) && balance.packagingPortions?.every(portion => portion.packagingState === 'SEALED');
    const cartonUnit = options.currentData?.units?.find(unit => unit.isCarton);
    const enteredUnit = sealedOnly ? (cartonUnit?.code ?? item.baseUnit) : item.baseUnit;
    const enteredUnitLabel = sealedOnly ? (cartonUnit?.name ?? 'Thùng') : item.baseUnit;
    const available = sealedOnly ? Math.floor(availableBase / batch.piecesPerCarton) : availableBase;
    return [{ balance, location, batch, product: item, availableBase, available, sealedOnly, enteredUnit, enteredUnitLabel }];
  }), [options.currentData]);
  const locations = useMemo(() => Array.from(new Map(stockRows.map(row => [row.location.id, row.location])).values()), [stockRows]);
  const visibleLocations = locations.filter(location => `${location.code} ${location.id}`.toLocaleLowerCase('vi').includes(locationSearch.trim().toLocaleLowerCase('vi')));
  const selectedRows = stockRows.filter(row => row.location.id === locationId);
  const visibleProducts = selectedRows.filter(row => `${row.product.sku} ${row.product.name} ${row.batch.manufacturerLot}`.toLocaleLowerCase('vi').includes(productSearch.trim().toLocaleLowerCase('vi')));
  const selectedLocation = locations.find(location => location.id === locationId);
  const addLine = (row: typeof stockRows[number], quantity: string) => {
    if (!quantity.trim() || Number(quantity) <= 0) return;
    setLines(current => {
      const existing = current.find(line => line.productId === row.product.id && line.lotId === row.batch.id);
      if (existing) return current.map(line => line.productId === row.product.id && line.lotId === row.batch.id ? { ...line, enteredQty: String(Number(line.enteredQty) + Number(quantity)), locationLabel: `${line.locationLabel ?? ''}${line.locationLabel ? ', ' : ''}${row.location.code}` } : line);
      return [...current, { productId: row.product.id, lotId: row.batch.id, name: row.product.name, enteredUnit: row.enteredUnit, enteredUnitLabel: row.enteredUnitLabel, enteredQty: quantity.trim(), locationLabel: row.location.code }];
    });
    setForm(current => ({ ...current, productId: '', enteredQty: '' }));
    setDraftQty('');
  };
  const addWholeLocation = () => {
    if (!selectedRows.length) return;
    selectedRows.reduce((_, row) => { addLine(row, String(row.available)); return _; }, undefined);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError('');
    if (!retry.uncertain && ((!product && !lines.length) || !form.sourceWarehouseId || !form.destinationWarehouseId || form.sourceWarehouseId === form.destinationWarehouseId)) { setError('Chọn hai kho khác nhau và sản phẩm hợp lệ tại kho nguồn.'); return; }
    const requested=[...lines,...(product&&form.enteredQty.trim()?[{productId:form.productId,name:product.name,enteredUnit:product.baseUnit,enteredQty:form.enteredQty.trim()}]:[])];
    if(!retry.uncertain&&(new Set(requested.map(l=>`${l.productId}:${l.lotId??''}`)).size!==requested.length||!requested.length)){setError('Chọn ít nhất một sản phẩm/lô, không thêm trùng dòng.');return;}
    const body = { idempotencyKey: crypto.randomUUID(), sourceWarehouseId: form.sourceWarehouseId, destinationWarehouseId: form.destinationWarehouseId, reason: form.reason.trim(), ...(initial&&{expectedVersion:initial.version}), lines: requested.map(({productId,lotId,enteredUnit,enteredQty})=>({productId, ...(lotId&&{lotId}), enteredUnit,enteredQty})) };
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
        <section className="movement-form-section transfer-source-picker"><h2><span>02</span> Chọn ô và hàng hóa cần chuyển</h2><p>Chọn một ô đặt hàng để xem tồn trong ô. Bạn có thể chuyển toàn bộ ô hoặc chọn từng sản phẩm.</p>
          <div className="transfer-picker-grid">
            <div className="transfer-picker-card"><div className="transfer-picker-heading"><div><strong><EnvironmentOutlined aria-hidden="true" /> Ô đặt hàng</strong><span>{locations.length} ô có tồn khả dụng</span></div></div><label className="sr-only" htmlFor="transfer-location-search">Tìm ô đặt hàng</label><div className="transfer-search"><SearchOutlined aria-hidden="true" /><input id="transfer-location-search" placeholder="Tìm theo mã ô…" value={locationSearch} onChange={event=>setLocationSearch(event.target.value)} /></div><div className="transfer-location-list" role="listbox" aria-label="Danh sách ô đặt hàng">{visibleLocations.map(location=><button type="button" className={location.id===locationId?'is-selected':''} key={location.id} onClick={()=>{setLocationId(location.id);setProductSearch('');setDraftQty('');}}><span><AppstoreOutlined aria-hidden="true" /><b>{location.code}</b></span><small>{stockRows.filter(row=>row.location.id===location.id).length} sản phẩm</small></button>)}{!visibleLocations.length&&<p className="transfer-picker-empty">Chưa có ô phù hợp.</p>}</div></div>
            <div className="transfer-picker-card transfer-products-card"><div className="transfer-picker-heading"><div><strong><CheckOutlined aria-hidden="true" /> Sản phẩm trong ô</strong><span>{selectedLocation ? `${selectedLocation.code} · ${selectedRows.length} dòng tồn` : 'Chưa chọn ô'}</span></div><label className="transfer-whole-location"><input type="checkbox" disabled={!selectedRows.length} onChange={event=>{if(event.target.checked)addWholeLocation();}} /> <span>Chuyển toàn bộ ô</span></label></div>{selectedLocation&&<><div className="transfer-search"><SearchOutlined aria-hidden="true" /><input aria-label="Tìm sản phẩm trong ô" placeholder="Tìm SKU, tên sản phẩm hoặc lô…" value={productSearch} onChange={event=>setProductSearch(event.target.value)} /></div><div className="transfer-product-dropdown" role="listbox" aria-label="Sản phẩm trong ô">{visibleProducts.map(row=><button type="button" key={row.balance.id} onClick={()=>{setForm(current=>({...current,productId:row.product.id,enteredQty:''}));setDraftQty(String(row.available));}}><span><b>{row.product.sku} · {row.product.name}</b><small>Lô {row.batch.manufacturerLot} · Có thể chuyển {row.available} {row.enteredUnitLabel}{row.sealedOnly?' · Nguyên thùng':' · Đã bóc thùng'}</small></span><span className="transfer-product-add">Chọn</span></button>)}{!visibleProducts.length&&<p className="transfer-picker-empty">Không tìm thấy sản phẩm trong ô này.</p>}</div>{product&&selectedRows.some(row=>row.product.id===product.id)&&<div className="transfer-quantity-row"><label>Số lượng {selectedRows.find(row=>row.product.id===product.id)?.enteredUnitLabel}<input inputMode="numeric" pattern="[0-9]*" value={draftQty} onChange={event=>setDraftQty(event.target.value)} /></label><button type="button" className="movement-primary" onClick={()=>{const row=selectedRows.find(item=>item.product.id===product.id);if(row)addLine(row,draftQty);}}>Thêm vào đơn</button></div>}</>}</div>
          </div>
          {!locations.length&&<div className="transfer-manual-fallback"><label>Sản phẩm<select required={!lines.length} disabled={!form.sourceWarehouseId || options.isFetching} value={form.productId} onChange={event => setForm({ ...form, productId: event.target.value, enteredQty: '' })}><option value="">{options.isFetching ? 'Đang tải sản phẩm…' : 'Chọn sản phẩm'}</option>{products.map(p => <option key={p.id} value={p.id}>{p.sku} · {p.name}</option>)}</select></label><label>Số lượng ({product?.baseUnit ?? 'đơn vị gốc'})<input required={!lines.length} disabled={!product} inputMode="decimal" placeholder="Nhập số lượng cần chuyển" value={form.enteredQty} onChange={event => setForm({ ...form, enteredQty: event.target.value })} /></label><button type="button" disabled={!product||!form.enteredQty.trim()} onClick={()=>{if(product)setLines([...lines,{productId:product.id,name:product.name,enteredUnit:product.baseUnit,enteredQty:form.enteredQty.trim()}]);setForm({...form,productId:'',enteredQty:''});}}>Thêm dòng hàng</button></div>}
          <div className="overflow-x-auto"><table className="w-full"><thead><tr><th>STT</th><th>Sản phẩm</th><th>Ô nguồn</th><th>Lượng yêu cầu</th><th>Đơn vị</th><th>Thao tác</th></tr></thead><tbody>{lines.map((line,i)=><tr key={`${line.productId}-${line.lotId??''}`}><td>{i+1}</td><td>{line.name}</td><td>{line.locationLabel||'—'}</td><td>{line.enteredQty}</td><td>{line.enteredUnitLabel||line.enteredUnit}</td><td><button type="button" className="movement-icon-button danger" aria-label={`Bỏ dòng ${line.name}`} title="Bỏ dòng" onClick={()=>setLines(lines.filter((_,index)=>index!==i))}><DeleteOutlined aria-hidden="true" /></button></td></tr>)}{!lines.length&&<tr><td colSpan={6}><div className="transfer-picker-empty">Chưa có sản phẩm trong đơn. Chọn ô để bắt đầu.</div></td></tr>}</tbody></table></div></section>
        <section className="movement-form-section"><h2><span>03</span> Lý do điều chuyển</h2><label>Lý do<textarea required rows={3} maxLength={2000} placeholder="Mô tả nhu cầu và mục đích chuyển hàng…" value={form.reason} onChange={event => setForm({ ...form, reason: event.target.value })} /></label></section>
      </fieldset>
      {(catalogue.error || options.error) && <p role="alert">Không tải được lựa chọn kho hoặc sản phẩm. Vui lòng tải lại trang.</p>}
      {error && <p role="alert">{error}</p>}{retry.uncertain && <p role="alert">Chưa xác định kết quả. Dữ liệu đã gửi được giữ nguyên khi kiểm tra / thử lại.</p>}
      <footer className="movement-form-footer"><p>Tạo đơn chưa làm thay đổi tồn kho.</p><div><button type="button" disabled={state.isLoading || retry.uncertain} onClick={() => navigate('/transfers')}>Quay lại danh sách</button><button type="submit" className="movement-primary" disabled={state.isLoading || !!catalogue.error || !!options.error}>{state.isLoading ? 'Đang lưu…' : retry.uncertain ? 'Kiểm tra / thử lại' : initial?'Lưu và gửi duyệt lại':'Tạo đơn chuyển kho'}</button></div></footer>
    </form>}
  </main>;
}
