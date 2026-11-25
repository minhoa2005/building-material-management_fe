import { ExcelDocumentExportButton, ExcelExportButton } from '@shared/components/ExcelExportButton';
import { useId, useState, type ReactNode } from 'react';
import { BankOutlined, EnvironmentOutlined, AppstoreOutlined, RightOutlined, SearchOutlined } from '@ant-design/icons';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Alert, Button, Checkbox, Input, Select, Table, Tooltip } from '@shared/ui';
import type { ColumnsType } from '@shared/ui';
import { useHasPermission, useCurrentRole } from '@shared/hooks';
import { useDebounce } from '@shared/hooks/useDebounce';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { createSlotLocationPath, drawingSlots, locationDesignPath, slotDesignPath } from '../warehouse-3d/drawing-slots';
import { useWarehouseOptionsQuery,useWarehouseOverviewQuery,useWarehouseCatalogueQuery,useWarehouseDetailQuery,useSaveWarehouseMutation,useNativeLocationsQuery,useNativeLocationQuery,useSaveNativeLocationMutation,useNativeInventoryQuery,useNativeBalanceQuery,useNativeMovementsQuery,useNativeMovementQuery,type ListQuery,type Location,type LocationDetail,type LocationInput,type BalanceSummary,type Movement,type Warehouse,type WarehouseInput } from './api';
const kinds:Record<string,string>={RECEIVING:'Khu tiếp nhận',STORAGE:'Vị trí lưu trữ',STAGING:'Khu tập kết',QUARANTINE:'Khu cách ly',CUSTODY:'Khu giữ hộ'};
const qualities:Record<string,string>={GOOD:'Hàng tốt',DAMAGED:'Hàng hỏng',PENDING:'Chờ kiểm tra',BLOCKED:'Đang chặn'};
const owners:Record<string,string>={STORE:'Cửa hàng',CUSTOMER:'Khách hàng',SUPPLIER:'Nhà cung cấp'};
const date=(value?:string)=>value?new Date(value).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'—';
const errorText=(error:unknown)=>(error as {data?:{message?:string}})?.data?.message||'Không tải hoặc lưu được dữ liệu. Vui lòng thử lại.';
function shiftDecimal(whole:string,fraction:string,places:number) {
  const digits=whole+fraction, point=whole.length+places;
  const integer=(point<=0?'0':digits.slice(0,point).padEnd(point,'0')).replace(/^0+(?=\d)/,'');
  const tail=(point<0?'0'.repeat(-point)+digits:digits.slice(point)).replace(/0+$/,'');
  return tail?`${integer}.${tail}`:integer;
}
function dimensionInMetres(value?:string) {
  const parts=/^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(value??'');
  return parts?shiftDecimal(parts[1],parts[2]??'',Number(parts[3]??0)-3):'';
}
function dimensionInMillimetres(value:string,label:string) {
  const match=/^(\d*)(?:[.,](\d+))?$/.exec(value.trim());
  if(!match||(!match[1]&&!match[2])) throw new Error(`${label} phải là số mét lớn hơn 0.`);
  const mm=shiftDecimal(match[1]||'0',match[2]||'',3);
  if(mm==='0'||!/^\d{1,14}(?:\.\d{1,6})?$/.test(mm)) throw new Error(`${label} phải lớn hơn 0, nhỏ hơn 100 tỷ mét và có tối đa 9 chữ số thập phân.`);
  return mm;
}
const dimensionsInMetres=(...values:(string|undefined)[])=>values.map(value=>dimensionInMetres(value)||'—').join(' × ');
function DimensionField({label,value,onChange}:{label:string;value:string;onChange:(value:string)=>void}) {
  return <label>{label} (m)<Input required inputMode="decimal" value={value} onChange={e=>onChange(e.target.value)} /></label>;
}
function Header({title,subtitle,back,actions}:{title:string;subtitle?:string;back?:string;actions?:ReactNode}){return <header className="movement-document-header"><nav className="movement-breadcrumb" aria-label="Đường dẫn trang">{back&&<Link to={back}>← Quay lại danh sách</Link>}<span>Tân Thương / Điều hành kho</span></nav><div className="movement-document-title"><div><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div><div className="movement-document-actions">{actions}</div></div></header>;}
function Facts({items}:{items:[string,ReactNode][]}){return <section className="movement-facts"><h2>Thông tin chi tiết</h2><dl>{items.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value??'—'}</dd></div>)}</dl></section>;}
function useFilters(){const [filters,set]=useState({q:'',warehouseId:'',quality:'',ownerType:'',active:'',type:'',productId:'',batchId:'',locationId:'',operation:'',from:'',to:'',page:1});const debouncedQ=useDebounce(filters.q.trim(),300);const effectiveQ=filters.q.trim()?debouncedQ:'';const update=(v:Partial<typeof filters>)=>set(old=>({...old,...v,page:v.page??1}));const query:ListQuery={page:filters.page,limit:20};if(effectiveQ)query.q=effectiveQ;for(const key of ['warehouseId','quality','ownerType','active','type','productId','batchId','locationId','operation'] as const)if(filters[key])query[key]=filters[key];if(filters.from)query.from=new Date(filters.from+'T00:00:00+07:00').toISOString();if(filters.to)query.to=new Date(filters.to+'T23:59:59.999+07:00').toISOString();return {filters,update,query,invalid:!!filters.from&&!!filters.to&&filters.from>filters.to};}
// Shared Select instead of the browser's native <select>, like every other list page (25/11/2026).
const OPERATION_LABELS:Record<string,string>={POST:'Ghi sổ',REVERSE:'Bỏ ghi',CONFIRM:'Xác nhận',OPENING:'Tồn đầu kỳ',RELOCATE:'Chuyển vị trí',SALES_PICK:'Soạn hàng bán',TRANSFER_RECEIPT:'Nhận hàng chuyển kho',TRANSFER_ISSUE:'Xuất chuyển kho'};
function FilterSelect({label,placeholder,value,options,onChange}:{label:string;placeholder:string;value:string;options?:{value:string;label:string}[];onChange:(value:string)=>void}){return <label className="flex min-w-0 flex-col gap-1"><span>{label}</span><Select<string> aria-label={label} className="w-full" allowClear showSearch optionFilterProp="label" placeholder={placeholder} value={value||undefined} options={options??[]} onChange={v=>onChange(v??'')}/></label>;}
function Filters({kind,controls}:{kind:'locations'|'inventory'|'movements';controls:ReturnType<typeof useFilters>}){const options=useWarehouseOptionsQuery(kind),{filters,update}=controls;return <section className="stock-filter-panel space-y-4"><div className="stock-section-heading"><SearchOutlined aria-hidden="true"/><div><h2>Tra cứu dữ liệu</h2><p>Tìm kiếm và kết hợp bộ lọc để thu hẹp kết quả.</p></div></div><div className="movement-search"><input aria-label="Tìm kiếm" value={filters.q} onChange={e=>update({q:e.target.value})} placeholder={kind==='locations'?'Tìm mã, tên, khu vực vị trí…':'Tìm sản phẩm, SKU, lô hoặc vị trí…'}/></div><div className="movement-filters"><FilterSelect label="Kho" placeholder="Tất cả kho được phép" value={filters.warehouseId} options={options.data?.warehouses.map(w=>({value:w.id,label:`${w.code}, ${w.name}`}))} onChange={v=>update({warehouseId:v,locationId:''})}/>{kind!=='locations'&&<><FilterSelect label="Sản phẩm" placeholder="Tất cả sản phẩm" value={filters.productId} options={options.data?.products?.map(p=>({value:p.id,label:`${p.sku}, ${p.name}`}))} onChange={v=>update({productId:v,batchId:''})}/><FilterSelect label="Lô hàng" placeholder="Tất cả lô" value={filters.batchId} options={options.data?.batches?.filter(b=>!filters.productId||b.productId===filters.productId).map(b=>({value:b.id,label:b.manufacturerLot}))} onChange={v=>update({batchId:v})}/><FilterSelect label="Vị trí" placeholder="Tất cả vị trí" value={filters.locationId} options={options.data?.locations?.filter(l=>!filters.warehouseId||l.warehouseId===filters.warehouseId).map(l=>({value:l.id,label:`${l.code}, ${l.name}`}))} onChange={v=>update({locationId:v})}/></>}{kind==='locations'?<><FilterSelect label="Loại vị trí" placeholder="Tất cả loại" value={filters.type} options={Object.entries(kinds).map(([value,label])=>({value,label}))} onChange={v=>update({type:v})}/><FilterSelect label="Trạng thái" placeholder="Tất cả trạng thái" value={filters.active} options={[{value:'true',label:'Đang hoạt động'},{value:'false',label:'Ngừng hoạt động'}]} onChange={v=>update({active:v})}/></>:kind==='inventory'?<><FilterSelect label="Chất lượng" placeholder="Tất cả" value={filters.quality} options={Object.entries(qualities).map(([value,label])=>({value,label}))} onChange={v=>update({quality:v})}/><FilterSelect label="Chủ hàng" placeholder="Tất cả" value={filters.ownerType} options={Object.entries(owners).map(([value,label])=>({value,label}))} onChange={v=>update({ownerType:v})}/></>:<><FilterSelect label="Loại giao dịch" placeholder="Tất cả loại" value={filters.operation} options={options.data?.operations?.map(op=>({value:op,label:OPERATION_LABELS[op]??op}))} onChange={v=>update({operation:v})}/><label>Từ ngày<input aria-label="Từ ngày" type="date" max={filters.to||undefined} value={filters.from} onChange={e=>update({from:e.target.value})}/></label><label>Đến ngày<input aria-label="Đến ngày" type="date" min={filters.from||undefined} value={filters.to} onChange={e=>update({to:e.target.value})}/></label></>}</div>{options.error&&<Alert type="error" message={errorText(options.error)}/>}</section>;}
function pager(controls:ReturnType<typeof useFilters>,total=0){return {current:controls.filters.page,pageSize:20,total,showSizeChanger:false,onChange:(page:number)=>controls.update({page}),showTotal:(n:number)=>`${n} bản ghi`};}
export function NativeWarehousesPage() {
  const warehouses = useWarehouseCatalogueQuery();
  const navigate = useNavigate();
  const canCreate = useHasPermission('warehouse_location:create');
  return <main className="operations-page native-stock space-y-5">
    <Header title="Kho & vị trí lưu trữ" subtitle="Chọn một kho để xem thông tin và các vị trí lưu trữ trong kho đó." actions={<>
      {canCreate && <Button onClick={() => navigate('/warehouses/create')}>+ Thêm kho</Button>}
      <Button onClick={() => void warehouses.refetch()}>Làm mới</Button>
    </>} />
      <ExcelExportButton url="/warehouse-catalogue" title="Danh muc kho" />
    <section className="warehouse-catalogue-section space-y-4">
      <div className="stock-section-heading"><BankOutlined aria-hidden="true" /><h2>Danh sách kho cửa hàng</h2><span>{warehouses.data?.total ?? '—'} kho được phép xem</span></div>
      {warehouses.isFetching && <p role="status">Đang tải danh sách kho…</p>}
      {warehouses.error ? <Alert type="error" message={errorText(warehouses.error)} /> : <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {warehouses.data?.items.map(w => <article className="warehouse-catalogue-card" key={w.id}>
          <div className="warehouse-card-identity"><span className="warehouse-card-icon"><BankOutlined aria-hidden="true" /></span><div><span className="warehouse-code">{w.code}</span><h3>{w.name}</h3></div></div>
          <span className={'movement-status ' + (w.isActive ? 'status-confirmed' : 'status-cancelled')}>{w.isActive ? 'Đang hoạt động' : 'Ngừng hoạt động'}</span>
          <div className="warehouse-location-metric"><AppstoreOutlined aria-hidden="true" /><strong>{w.activeLocationCount}<small> / {w.locationCount}</small></strong><span>vị trí hoạt động</span></div>
          <div className="warehouse-card-meta"><p><EnvironmentOutlined aria-hidden="true" /> {w.address || 'Chưa có địa chỉ'}</p></div>
          <Button onClick={() => navigate('/warehouses/' + w.id)}>Xem chi tiết {w.name}</Button>
        </article>)}
      </div>}
      {!warehouses.error && warehouses.data?.items.length === 0 && <p>Chưa có kho nào trong phạm vi được phép xem.</p>}
    </section>
  </main>;
}

async function toggleLocationStatus(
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

export function NativeWarehouseDetailPage() {
  const { id = '' } = useParams();
  const warehouse = useWarehouseDetailQuery(id);
  const controls = useFilters();
  const query = useNativeLocationsQuery({ ...controls.query, warehouseId: id }, { skip: !warehouse.data || !!warehouse.error });
  const [saveLocation, saveState] = useSaveNativeLocationMutation();
  const [statusError, setStatusError] = useState('');
  const navigate = useNavigate();
  const canCreate = useHasPermission('warehouse_location:create');
  const canEdit = useHasPermission('warehouse_location:update');
  const row = warehouse.currentData??warehouse.data;
  const draftSlots=drawingSlots(row?.layout3d);
  const unlinkedSlots=draftSlots.filter(slot=>!slot.locationId);
  const draftByLocation=new Map<string,typeof draftSlots>();
  for(const slot of draftSlots){
    if(slot.locationId)draftByLocation.set(slot.locationId,[...(draftByLocation.get(slot.locationId)??[]),slot]);
  }
  const columns: ColumnsType<Location> = [
    { title: 'STT', render: (_, _row, index) => (controls.filters.page - 1) * 20 + index + 1 },
    { title: 'Tên vị trí', dataIndex: 'name' },
    { title: 'Khu vực', dataIndex: 'areaCode' },
    { title: 'Loại', render: (_, location) => kinds[location.locationType] ?? location.locationType },
    { title: 'Trạng thái', render: (_, location) => location.isActive ? 'Đang hoạt động' : 'Ngừng hoạt động' },
    { title: 'Kích thước sử dụng (m)', render: (_, location) => {
      const size = location.usableLengthMm && location.usableWidthMm ? dimensionsInMetres(location.usableLengthMm,location.usableWidthMm) : 'Chưa cấu hình';
      const linked = draftByLocation.get(location.id);
      const slot = linked?.length === 1 ? linked[0] : undefined;
      const differs = slot && (Math.round(slot.length * 1000) !== Number(location.usableLengthMm) || Math.round(slot.width * 1000) !== Number(location.usableWidthMm));
      return <>{size}{differs && <div className="text-sm text-text-secondary">Ô trên bản vẽ: {dimensionsInMetres(String(Math.round(slot.length * 1000)), String(Math.round(slot.width * 1000)))}</div>}</>;
    } },
    { title: 'Thao tác', render: (_, location) => (
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => navigate('/warehouses/locations/' + location.id)}>Xem</Button>
        {canEdit && (
          <Button
            disabled={saveState.isLoading}
            onClick={() => void toggleLocationStatus(location, saveLocation, setStatusError, () => {
              void warehouse.refetch?.();
              void query.refetch?.();
            })}
          >
            {location.isActive ? 'Ngừng hoạt động' : 'Kích hoạt'}
          </Button>
        )}
      </div>
    ) },
  ];
  return <main className="operations-page native-stock space-y-5">
    <Header title={row ? row.name : 'Chi tiết kho'} back="/warehouses" subtitle="Thông tin kho và các vị trí lưu trữ thuộc kho này."
      actions={row && <><Button onClick={() => navigate('/warehouses/' + id + '/design')}>Thiết kế Kho 3D</Button>{canEdit && <Button onClick={() => navigate('/warehouses/' + id + '/edit')}>Cập nhật kho</Button>}{canCreate && <Button onClick={() => navigate('/warehouses/locations/create?warehouseId=' + encodeURIComponent(id))}>+ Thêm vị trí</Button>}</>} />
      <ExcelExportButton url="/warehouse-locations" title="Vi tri kho" params={{ ...controls.query, warehouseId: id }} disabled={controls.invalid || query.isFetching || !!query.error} />
    {warehouse.error ? <Alert type="error" message={errorText(warehouse.error)} /> : !row ? <p role="status">Đang tải thông tin kho…</p> : <>
      <Facts items={[[ 'Mã kho', row.code ], ['Tên kho', row.name], ['Địa chỉ', row.address || 'Chưa có địa chỉ'], ['Trạng thái', row.isActive ? 'Đang hoạt động' : 'Ngừng hoạt động'], ['Kích thước (m)', dimensionsInMetres(row.lengthMm,row.widthMm,row.clearHeightMm)], ['Mô tả', row.description || '—']]} />
      <section className="space-y-4"><h2>Vị trí lưu trữ trong {row.name}</h2>
        <form className="movement-search" onSubmit={event => event.preventDefault()}><input aria-label="Tìm vị trí trong kho" value={controls.filters.q} onChange={event => controls.update({ q: event.target.value })} placeholder="Tìm mã, tên hoặc khu vực vị trí…" />
          <label>Loại vị trí<select value={controls.filters.type} onChange={event => controls.update({ type: event.target.value })}><option value="">Tất cả loại</option>{Object.entries(kinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Trạng thái<select value={controls.filters.active} onChange={event => controls.update({ active: event.target.value })}><option value="">Tất cả trạng thái</option><option value="true">Đang hoạt động</option><option value="false">Ngừng hoạt động</option></select></label>
        </form>
        {statusError && <Alert type="error" message={statusError} />}
        {query.error ? <Alert type="error" message={errorText(query.error)} /> : <Table rowKey="id" loading={query.isFetching} dataSource={query.currentData?.items ?? []} columns={columns} pagination={pager(controls, query.currentData?.total)} locale={{ emptyText: 'Kho này chưa có vị trí phù hợp với bộ lọc.' }} />}
      </section>
      {!!unlinkedSlots.length && <section className="space-y-4">
        <h2>Ô bản nháp chưa gán vị trí</h2>
        <Table rowKey="id" dataSource={unlinkedSlots} pagination={{pageSize:10,hideOnSinglePage:true}} columns={[
          {title:'Ô trên bản vẽ',render:(_,slot)=><Link className="underline" to={slotDesignPath(id,slot.id)}>{slot.label}</Link>},
          {title:'Kích thước (m)',render:(_,slot)=>`${slot.width} × ${slot.length}`},
          {title:'Thao tác',render:(_,slot)=><div className="flex flex-wrap gap-2">
            <Button variant="outline" to={slotDesignPath(id,slot.id)}>{canEdit?'Gán vị trí đã có':'Xem trên bản vẽ'}</Button>
            {canCreate&&canEdit&&<Button to={createSlotLocationPath(id,slot.id)}>Tạo vị trí mới và gán</Button>}
          </div>},
        ]}/>
      </section>}
    </>}
  </main>;
}
function WarehouseForm({initial}:{initial?:Warehouse}) {
  const navigate=useNavigate(), [save,state]=useSaveWarehouseMutation(), retry=useRetryableCommand(), [error,setError]=useState('');
  const [form,setForm]=useState({code:initial?.code??'',name:initial?.name??'',address:initial?.address??'',description:initial?.description??'',isActive:initial?.isActive??true});
  const [length,setLength]=useState(dimensionInMetres(initial?.lengthMm)), [width,setWidth]=useState(dimensionInMetres(initial?.widthMm)), [height,setHeight]=useState(dimensionInMetres(initial?.clearHeightMm));
  const set=<K extends keyof typeof form>(key:K,value:(typeof form)[K])=>setForm(old=>({...old,[key]:value}));
  return <form className="movement-editor-form space-y-5" onSubmit={async e=>{
    e.preventDefault();setError('');
    try {
      const body:WarehouseInput={...form,lengthMm:dimensionInMillimetres(length,'Chiều dài'),widthMm:dimensionInMillimetres(width,'Chiều rộng'),clearHeightMm:dimensionInMillimetres(height,'Chiều cao thông thủy'),idempotencyKey:crypto.randomUUID(),...(initial&&{expectedUpdatedAt:initial.updatedAt})};
      await retry.run('warehouse',body,payload=>save({id:initial?.id,body:payload}).unwrap());
      navigate('/warehouses',{replace:true});
    } catch(cause) {setError(cause instanceof Error?cause.message:errorText(cause));}
  }}>
    <fieldset disabled={state.isLoading||retry.uncertain} className="grid gap-5 md:grid-cols-2">
      <label>Mã kho<input required maxLength={60} disabled={!!initial} value={form.code} onChange={e=>set('code',e.target.value)}/></label>
      <label>Tên kho<input required maxLength={160} value={form.name} onChange={e=>set('name',e.target.value)}/></label>
      <label>Địa chỉ<input maxLength={500} value={form.address} onChange={e=>set('address',e.target.value)}/></label>
      <DimensionField label="Chiều dài" value={length} onChange={setLength}/>
      <DimensionField label="Chiều rộng" value={width} onChange={setWidth}/>
      <DimensionField label="Chiều cao thông thủy" value={height} onChange={setHeight}/>
      <label className="md:col-span-2">Mô tả<textarea maxLength={500} value={form.description} onChange={e=>set('description',e.target.value)}/></label>
      <label>Trạng thái<select value={String(form.isActive)} onChange={e=>set('isActive',e.target.value==='true')}><option value="true">Đang hoạt động</option><option value="false">Ngừng hoạt động</option></select></label>
    </fieldset>
    <p className="text-sm text-text-secondary">Mã kho không đổi sau khi tạo. Không thể ngừng kho còn tồn, giữ hàng hoặc nhiệm vụ mở.</p>
    {error&&<Alert type="error" message={error}/>}
    <footer className="movement-form-footer"><Button onClick={()=>navigate('/warehouses')}>Quay lại</Button><Button htmlType="submit" type="primary" loading={state.isLoading}>{retry.uncertain?'Kiểm tra / thử lại':'Lưu kho'}</Button></footer>
  </form>;
}
export function NativeWarehouseEditor(){const {id}=useParams(),query=useWarehouseDetailQuery(id??'',{skip:!id}),allowed=useHasPermission(id?'warehouse_location:update':'warehouse_location:create');return <main className="operations-page movement-editor space-y-5"><Header title={id?'Cập nhật kho cửa hàng':'Thêm kho cửa hàng'} back="/warehouses" subtitle="Quản lý danh mục kho; thay đổi kích thước sẽ được kiểm tra theo tồn thực tế."/>{!allowed?<Alert type="error" message="Bạn không có quyền thực hiện."/>:query.error?<Alert type="error" message={errorText(query.error)}/>:id&&!query.data?<p>Đang tải…</p>:<WarehouseForm initial={id?query.data:undefined}/>}</main>}
function LocationDrawing({location}:{location:LocationDetail}) {
  const canEdit = useHasPermission('warehouse_location:update');
  const draft = drawingSlots(location.warehouse?.layout3d).filter(slot => slot.locationId === location.id);
  const applied = drawingSlots(location.warehouse?.layout3dApplied).filter(slot => slot.locationId === location.id);
  return <section className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2>Ô trên bản vẽ kho</h2>
      <Button to={locationDesignPath(location.warehouseId,location.id)}>{draft.length ? 'Xem trên bản vẽ' : canEdit && location.isActive ? 'Gán ô trên bản vẽ' : 'Mở bản vẽ kho'}</Button>
    </div>
    <p>Đã áp dụng, {applied.map(slot => slot.label).join(', ') || 'Chưa gán ô'}</p>
    <div>Bản nháp, {draft.length ? draft.map((slot, index) => <span key={slot.value}>
      {index > 0 && ', '}<Link to={slotDesignPath(location.warehouseId,slot.id)}>{slot.label}</Link>
    </span>) : 'Chưa gán ô'}</div>
  </section>;
}

export function NativeLocationPage(){const {id=''}=useParams(),query=useNativeLocationQuery(id),canEdit=useHasPermission('warehouse_location:update'),row=query.data;const [saveLocation, saveState] = useSaveNativeLocationMutation();const [statusError, setStatusError] = useState('');return <main className="operations-page native-stock space-y-5"><Header title={row?`Vị trí ${row.code}`:'Chi tiết vị trí'} back={row ? "/warehouses/"+row.warehouseId : "/warehouses"} actions={row&&canEdit&&<><Button disabled={saveState.isLoading || row.locked} onClick={() => void toggleLocationStatus(row, saveLocation, setStatusError, () => { void query.refetch?.(); })}>{row.isActive ? 'Ngừng hoạt động' : 'Kích hoạt'}</Button><Link className="movement-create-link" to={'/warehouses/locations/'+id+'/edit'}>Cập nhật vị trí</Link></>}/>{statusError&&<Alert type="error" message={statusError}/>}{query.error?<Alert type="error" message={errorText(query.error)}/>:!row?<p>Đang tải vị trí…</p>:<><Facts items={[[ 'Kho',row.warehouse?.name],['Tên vị trí',row.name],['Khu vực',row.areaCode],['Loại',kinds[row.locationType]],['Trạng thái',row.isActive?'Đang hoạt động':'Ngừng hoạt động'],['Khóa kiểm kê',row.locked?'Đang khóa':'Không khóa'],['Nhiệm vụ mở',row.openTaskCount],['Cho phép lấy hàng',row.isPickable?'Có':'Không'],['Kích thước (m)',dimensionsInMetres(row.usableLengthMm,row.usableWidthMm,row.warehouse?.clearHeightMm)],['Thể tích sử dụng (mm³)',row.capacity?.capacityMm3],['Thể tích đã chiếm (mm³)',row.capacity?.occupiedMm3],['Mô tả',row.description]]}/><LocationDrawing location={row}/><section className="space-y-3"><h2>Hàng hóa tại vị trí</h2><Table rowKey="id" dataSource={row.stock} columns={[{title:'SKU',dataIndex:'sku'},{title:'Sản phẩm',dataIndex:'product'},{title:'Lô',dataIndex:'batch'},{title:'Chất lượng',render:(_,r)=>qualities[r.quality]??r.quality},{title:'Chủ hàng',render:(_,r)=>owners[r.ownerType]??r.ownerType},{title:'Số lượng',render:(_,r)=>r.quantityBase??'—'},{title:'Đơn vị',dataIndex:'unit'}]}/></section></>}</main>;}
type SlotTarget = { slot:ReturnType<typeof drawingSlots>[number]; stamp:string; returnTo:string };

export function NativeLocationEditor(){
  const {id}=useParams();
  const [params]=useSearchParams();
  const warehouseId=params.get('warehouseId')??'';
  const slotId=!id&&warehouseId ? params.get('slotId') : null;
  const returnTo=slotId ? slotDesignPath(warehouseId,slotId,params.get('view')) : undefined;
  const allowed=useHasPermission(id?'warehouse_location:update':'warehouse_location:create');
  const canLink=useHasPermission('warehouse_location:update');
  const query=useNativeLocationQuery(id??'',{skip:!id});
  const drawing=useWarehouseDetailQuery(warehouseId,{skip:!slotId||!allowed||!canLink,refetchOnMountOrArgChange:true});
  const warehouse=drawing.currentData;
  const slot=drawingSlots(warehouse?.layout3d).find(item=>item.id===slotId);

  return <main className="operations-page movement-editor space-y-5">
    <Header title={id?'Cập nhật vị trí lưu trữ':'Thêm vị trí lưu trữ'} back={returnTo??'/warehouses'} subtitle="Cập nhật danh mục vị trí không làm thay đổi tồn kho."/>
    {!allowed||(slotId&&!canLink)?<Alert type="error" message="Bạn không có quyền thực hiện."/>
      :query.error||drawing.error?<Alert type="error" message={errorText(query.error??drawing.error)}/>
      :id&&!query.currentData||slotId&&!warehouse?<p role="status">Đang tải…</p>
      :slotId&&(!slot||slot.locationId)?<Alert type="warning" message={slot?'Ô đã được gán vị trí. Mở lại bản vẽ để xem liên kết.':'Không tìm thấy ô trong bản nháp đã lưu.'}/>
      :<LocationForm key={id??slotId??'create'} initial={id?query.currentData:undefined}
        target={slot&&warehouse&&returnTo?{slot,stamp:warehouse.updatedAt,returnTo}:undefined}/>}
  </main>;
}
function LocationForm({initial,target}:{initial?:LocationDetail;target?:SlotTarget}) {
  const [searchParams]=useSearchParams(), navigate=useNavigate(), options=useWarehouseOptionsQuery('locations'), [save,state]=useSaveNativeLocationMutation(), retry=useRetryableCommand(), [error,setError]=useState('');
  const [form,setForm]=useState({warehouseId:initial?.warehouseId??searchParams.get('warehouseId')??'',code:initial?.code??'',name:initial?.name??target?.slot.name??'',areaCode:initial?.areaCode??'',locationType:initial?.locationType??'STORAGE',description:initial?.description??'',isPickable:initial?.isPickable??false,isActive:initial?.isActive??true});
  const [length,setLength]=useState(target?String(target.slot.length):dimensionInMetres(initial?.usableLengthMm)), [width,setWidth]=useState(target?String(target.slot.width):dimensionInMetres(initial?.usableWidthMm));
  const set=<K extends keyof typeof form>(key:K,value:(typeof form)[K])=>setForm(old=>({...old,[key]:value}));
  const canLink=useHasPermission('warehouse_location:update');
  const drawing=useWarehouseDetailQuery(form.warehouseId,{skip:!form.warehouseId||!canLink});
  const slotFieldId=useId();
  const [binding,setBinding]=useState<LocationInput['layoutBinding']>();
  const layoutBinding=target?{slotIds:[target.slot.id],expectedUpdatedAt:target.stamp}:binding;
  const slots=drawingSlots(drawing.currentData?.layout3d);
  const selectedSlots=binding?.slotIds??slots.filter(slot=>initial&&slot.locationId===initial.id).map(slot=>slot.value);
  const isStorage=form.locationType==='STORAGE', disabled=state.isLoading||retry.uncertain||initial?.locked;
  const warehouse=initial?.warehouse??options.data?.warehouses.find(w=>w.id===form.warehouseId);
  return <form className="movement-editor-form space-y-5" onSubmit={async e=>{
    e.preventDefault();setError('');
    try {
      const body:LocationInput={...form,...(layoutBinding&&{layoutBinding}),usableLengthMm:dimensionInMillimetres(length,'Chiều dài sử dụng'),usableWidthMm:dimensionInMillimetres(width,'Chiều rộng sử dụng'),idempotencyKey:crypto.randomUUID(),...(initial&&{expectedVersion:initial.version})};
      const result=await retry.run('location',body,payload=>save({id:initial?.id,body:payload}).unwrap()) as {id:string};
      if(target)await drawing.refetch?.();
      navigate(target?.returnTo??'/warehouses/locations/'+result.id,{replace:true});
    } catch(cause) {setError(cause instanceof Error?cause.message:errorText(cause));}
  }}>
    <fieldset disabled={disabled} className="grid gap-5 md:grid-cols-2">
      <label>Kho<select required disabled={!!initial||!!target} value={form.warehouseId} onChange={e=>{setBinding(undefined);set('warehouseId',e.target.value);}}><option value="">Chọn kho</option>{options.data?.warehouses.map(w=><option key={w.id} value={w.id}>{w.code}, {w.name}</option>)}</select></label>
      {target?<label>Ô sẽ được gán<Input readOnly value={target.slot.label}/></label>:canLink&&form.warehouseId&&<div className="min-w-0 space-y-1">
        <label htmlFor={slotFieldId}>Ô trên bản vẽ kho (bản nháp)</label>
        <Select<string[]> id={slotFieldId} className="w-full" mode="multiple" allowClear
          showSearch={{optionFilterProp:'label'}} value={selectedSlots} loading={drawing.isFetching}
          disabled={!!disabled||!drawing.currentData||!slots.length}
          placeholder={drawing.isFetching?'Đang tải ô…':slots.length?'Chọn khu vực / ô':'Kho chưa có ô đã lưu'}
          options={slots.map(slot=>({...slot,disabled:!!slot.locationId&&slot.locationId!==initial?.id,
            label:slot.locationId&&slot.locationId!==initial?.id?`${slot.label}, Đã gán`:slot.label}))}
          onChange={slotIds=>{if(drawing.currentData)setBinding({slotIds,expectedUpdatedAt:binding?.expectedUpdatedAt??drawing.currentData.updatedAt});}}/>
        {drawing.currentData&&!slots.length&&<p>Lưu ô trong bản nháp thiết kế kho để có thể chọn ở đây.</p>}
        {drawing.error&&<Alert type="error" message={errorText(drawing.error)}/>}
      </div>}
      <label>Mã vị trí<input required maxLength={50} value={form.code} onChange={e=>set('code',e.target.value)}/></label>
      <label>Tên vị trí<input required maxLength={160} value={form.name} onChange={e=>set('name',e.target.value)}/></label>
      <label>Khu vực<input maxLength={50} value={form.areaCode} onChange={e=>set('areaCode',e.target.value)}/></label>
      <label>Loại vị trí<select value={form.locationType} onChange={e=>{const locationType=e.target.value;setForm(old=>({...old,locationType,isPickable:locationType==='STORAGE'&&old.isPickable}));}}>{Object.entries(kinds).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
      <div className="space-y-1">
        <Checkbox className="w-fit flex-row! gap-2!" checked={form.isPickable} disabled={disabled||!isStorage} onChange={e=>set('isPickable',e.target.checked)}>Cho phép lấy hàng</Checkbox>
        <p className="text-sm text-text-secondary" aria-live="polite">{isStorage?'Bật nếu nhân viên được lấy hàng từ vị trí này.':'Chỉ bật được khi loại vị trí là Vị trí lưu trữ.'}</p>
      </div>
      <DimensionField label="Chiều dài sử dụng" value={length} onChange={setLength}/>
      <DimensionField label="Chiều rộng sử dụng" value={width} onChange={setWidth}/>
      <label>Chiều cao thông thủy (m)<Input readOnly value={dimensionInMetres(warehouse?.clearHeightMm)} placeholder={warehouse?'Chưa cấu hình':'Chọn kho để xem chiều cao'}/><span className="font-normal">Lấy theo chiều cao thông thủy của kho.</span></label>
      <label>Trạng thái<select disabled={!!target} value={String(form.isActive)} onChange={e=>set('isActive',e.target.value==='true')}><option value="true">Đang hoạt động</option><option value="false">Ngừng hoạt động</option></select></label>
      <label className="md:col-span-2">Mô tả<textarea maxLength={500} value={form.description} onChange={e=>set('description',e.target.value)}/></label>
    </fieldset>
    {initial?.locked&&<Alert type="warning" message="Vị trí đang khóa kiểm kê; không thể cập nhật."/>}
    {options.error&&<Alert type="error" message={errorText(options.error)}/>}
    <p className="text-sm text-text-secondary">Không thể ngừng vị trí còn hàng, giữ hàng hoặc nhiệm vụ mở. Sức chứa được kiểm tra lại khi lưu.</p>
    {error&&<Alert type="error" message={error}/>}
    <footer className="movement-form-footer"><Button disabled={state.isLoading||retry.uncertain} onClick={()=>navigate(target?.returnTo??(initial?'/warehouses/locations/'+initial.id:'/warehouses'))}>Quay lại</Button><Button htmlType="submit" type="primary" disabled={initial?.locked||!!options.error} loading={state.isLoading}>{retry.uncertain?'Kiểm tra / thử lại':'Lưu vị trí'}</Button></footer>
  </form>;
}
const qty=(value?:string|null,unit?:string)=>value==null?'—':`${value} ${unit??''}`;
export function NativeInventoryPage() {
  const controls=useFilters(),query=useNativeInventoryQuery(controls.query);
  const sales=useCurrentRole()==='sales';
  const columns:ColumnsType<BalanceSummary>=[
    {title:'SKU / Sản phẩm',width:240,render:(_,row)=><div className="space-y-1"><strong>{row.sku}</strong><div>{row.product}</div></div>},
    {title:'Lô',dataIndex:'batch',width:120},
    {title:'Kho / vị trí',width:180,render:(_,row)=><div>{row.warehouse??'—'}<div className="text-text-secondary">{row.location??'—'}</div></div>},
    {title:'Chất lượng / Chủ hàng',hidden:sales,width:150,render:(_,row)=><div>{row.quality?qualities[row.quality]??row.quality:'—'}<div className="text-text-secondary">{row.ownerType?owners[row.ownerType]??row.ownerType:'—'}</div></div>},
    {title:'Tồn vật lý',hidden:sales,align:'right',width:110,render:(_,row)=><span className="tabular-nums">{qty(row.physicalQtyBase,row.unit)}</span>},
    {title:<Tooltip title="Lượng còn bán/xuất được = tồn thực tế trừ hàng đã giữ cho đơn, đang chờ xuất, chờ kiểm, hư hỏng hoặc bị khóa. Mở dòng để xem chi tiết từng phần."><span className="cursor-help underline decoration-dotted">Khả dụng</span></Tooltip>,align:'right',width:110,className:'stock-available-column',render:(_,row)=><strong className="tabular-nums">{qty(row.availableQtyBase,row.unit)}</strong>},
    {title:'Thao tác',width:80,render:(_,row)=><Link to={'/inventory/'+row.id} aria-label={'Xem chi tiết '+row.sku+', '+row.batch}>Xem</Link>},
  ];
  const filtered=Object.keys(controls.query).some(key=>key!=='page'&&key!=='limit');
  return <main className="operations-page native-stock space-y-6">
    <Header title="Tồn kho theo lô & vị trí" subtitle="Xem tồn vật lý và lượng có thể cấp theo đơn vị gốc. Mở chi tiết để xem giữ hàng, hàng bị chặn và lịch sử." actions={<Button onClick={()=>void query.refetch()}>Làm mới</Button>}/>
    <ExcelExportButton url="/inventory" title="Ton kho" params={controls.query} disabled={query.isFetching||!!query.error}/>
    <Filters kind="inventory" controls={controls}/>
    {query.error?<Alert type="error" message={errorText(query.error)}/>:<Table rowKey="id" loading={query.isFetching} dataSource={query.currentData?.items??[]} columns={columns} scroll={{x:'max-content'}} pagination={pager(controls,query.currentData?.total)} locale={{emptyText:filtered?'Không có tồn kho khớp bộ lọc. Hãy thay đổi điều kiện tìm kiếm.':'Chưa có tồn kho trong phạm vi được phép xem.'}}/>}
  </main>;
}

function BalanceHistory({id}:{id:string}) {
  const [open,setOpen]=useState(false),[page,setPage]=useState(1);
  const history=useNativeMovementsQuery({page,limit:20,balanceId:id},{skip:!open});
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2>Biến động của số dư</h2><Button onClick={()=>setOpen(!open)} aria-expanded={open}>{open?'Ẩn lịch sử biến động':'Xem lịch sử biến động'}</Button></div>
    {open&&(history.error?<Alert type="error" message={errorText(history.error)}/>:<Table rowKey="id" loading={history.isFetching} dataSource={history.currentData?.items??[]} scroll={{x:'max-content'}} pagination={{current:page,pageSize:20,total:history.currentData?.total??0,onChange:setPage,showSizeChanger:false}} columns={[
      {title:'Thời gian',render:(_,row)=><Link to={'/inventory/movements/'+row.id}>{date(row.occurredAt)}</Link>},
      {title:'Loại giao dịch',dataIndex:'operation'},
      {title:'Số lượng',align:'right',render:(_,row)=><span className="tabular-nums">{qty(row.quantityBase,(row.from??row.to)?.unit)}</span>},
      {title:'Chứng từ nguồn',render:(_,row)=>row.source?.documentNo??'Không khả dụng'},
    ]}/>)}
  </section>;
}

export function NativeBalancePage() {
  const {id=''}=useParams(),query=useNativeBalanceQuery(id),row=query.currentData;
  const canViewHistory=useHasPermission('stock_movement:read'),canViewLocation=useHasPermission('warehouse_location:read');
  return <main className="operations-page native-stock space-y-6">
    <Header title="Chi tiết số dư tồn kho" back="/inventory" actions={<Button onClick={()=>void query.refetch()}>Làm mới</Button>}/>
    {query.error?<Alert type="error" message={errorText(query.error)}/>:!row?<p role="status">Đang tải chi tiết tồn kho…</p>:<>
      <Facts items={[
        ['Sản phẩm',row.product],['SKU',row.sku],['Lô',row.batch],['Kho',row.warehouse],['Vị trí',row.location],
        ['Khả dụng',qty(row.availableQtyBase,row.unit)],
        ...(row.physicalQtyBase===undefined?[]:[
          ['Chất lượng',row.quality&&qualities[row.quality]],['Chủ hàng',row.ownerType&&owners[row.ownerType]],
          ['Tồn vật lý',qty(row.physicalQtyBase,row.unit)],['Đủ điều kiện sử dụng',qty(row.usableQtyBase,row.unit)],
          ['Đã giữ',qty(row.reservedQtyBase,row.unit)],['Bị chặn',qty(row.heldQtyBase,row.unit)],
          ['Nhiệm vụ chưa xong',qty(row.pendingQtyBase,row.unit)],['Giữ hộ',qty(row.custodyQtyBase,row.unit)],
          ['Đang chuyển',qty(row.transitQtyBase,row.unit)],['Kiểm kê',row.frozen?'Đang khóa':'Không khóa'],
        ] as [string,ReactNode][]),
      ]}/>
      {row.locationId&&canViewLocation&&<Link to={'/warehouses/locations/'+row.locationId}>Xem vị trí lưu trữ</Link>}
      {canViewHistory&&<BalanceHistory key={id} id={id}/>}
    </>}
  </main>;
}
export function NativeMovementsPage(){const controls=useFilters(),query=useNativeMovementsQuery(controls.query,{skip:controls.invalid});const columns:ColumnsType<Movement>=[{title:'Thời gian',render:(_,r)=><Link to={'/inventory/movements/'+r.id}>{date(r.occurredAt)}</Link>},{title:'Loại giao dịch',dataIndex:'operation'},{title:'Sản phẩm / lô',render:(_,r)=>`${(r.from??r.to)?.product??'—'} / ${(r.from??r.to)?.batch??'—'}`},{title:'Nguồn và đích',render:(_,r)=>`${r.from?.location??'Ngoài phạm vi'} → ${r.to?.location??'Ngoài phạm vi'}`},{title:'Lượng',render:(_,r)=>qty(r.quantityBase,(r.from??r.to)?.unit)},{title:'Chứng từ nguồn',render:(_,r)=>r.source?.documentNo??'Không khả dụng'},{title:'Người thực hiện',dataIndex:'performedBy'}];return <main className="operations-page native-stock space-y-5"><Header title="Nhật ký biến động tồn" subtitle="Dữ liệu giao dịch đã ghi; chỉ đọc và truy vết chứng từ nguồn."/>
      <ExcelExportButton url="/stock-movements" title="Bien dong ton" params={controls.query} disabled={controls.invalid || query.isFetching || !!query.error} /><Filters kind="movements" controls={controls}/>{controls.invalid?<Alert type="warning" message="Khoảng ngày không hợp lệ."/>:query.error?<Alert type="error" message={errorText(query.error)}/>:<Table rowKey="id" loading={query.isFetching} columns={columns} dataSource={query.currentData?.items??[]} pagination={pager(controls,query.currentData?.total)}/>}</main>;}
export function NativeMovementPage(){const {id=''}=useParams(),query=useNativeMovementQuery(id),r=query.data;return <main className="operations-page native-stock space-y-5"><Header title="Chi tiết biến động tồn" back="/inventory/movements" actions={r ? <ExcelDocumentExportButton document={r} title={r.source?.documentNo || String(r.id)}/> : undefined}/>{query.error?<Alert type="error" message={errorText(query.error)}/>:!r?<p>Đang tải…</p>:<><Facts items={[[ 'Loại giao dịch',r.operation],['Thời điểm',date(r.occurredAt)],['Người thực hiện',r.performedBy],['Chứng từ nguồn',r.source?.documentNo],['Lý do',r.source?.reason],['Số lượng',qty(r.quantityBase,(r.from??r.to)?.unit)]]}/>{(['from','to'] as const).map(side=><section key={side} className="space-y-3"><h2>{side==='from'?'Tồn nguồn':'Tồn đích'}</h2>{r[side]?<Facts items={[[ 'Kho',r[side].warehouse],['Vị trí',r[side].location],['Sản phẩm',r[side].product],['Lô',r[side].batch],['Trước giao dịch',qty(r[side].before,r[side].unit)],['Sau giao dịch',qty(r[side].after,r[side].unit)]]}/>:<p>Không có đầu tồn hoặc ngoài phạm vi được phép xem.</p>}</section>)}</>}</main>;}
/** Warehouse overview (25/11/2026): a to-do list first, then scope figures; every card shows that it opens a page. */
export function NativeWarehouseOverview(){
  const query=useWarehouseOverviewQuery(),r=query.data;
  const todo:[string,number|undefined,string,string][]=[
    ['Nhiệm vụ cất hàng chưa xong',r?.openPutaways,'/receipts','Hàng đã nhận, cần cất lên vị trí'],
    ['Đơn chuyển vị trí đang mở',r?.openRelocations,'/location-moves','Chuyển hàng giữa các vị trí trong kho'],
    ['Đơn chuyển kho chưa xong',r?.pendingTransfers,'/transfers','Chờ duyệt, xuất hoặc nhận hàng'],
  ];
  const pending=todo.filter(([,v])=>(v??0)>0);
  const scope:[string,number|undefined,string][]=[['Kho được giao',r?.warehouseCount,'/warehouses'],['Vị trí lưu trữ',r?.locationCount,'/warehouses'],['Số dư có hàng',r?.balanceCount,'/inventory']];
  return <main className="operations-page native-stock space-y-5"><Header title="Tổng quan kho" subtitle="Việc cần làm và số liệu thực tế theo phạm vi kho được giao." actions={<Button variant="outline" loading={query.isFetching} onClick={()=>void query.refetch()}>Làm mới</Button>}/>
    {query.error?<Alert type="error" message={errorText(query.error)} action={<Button variant="outline" size="sm" onClick={()=>void query.refetch()}>Thử lại</Button>}/>:<>
      <section aria-labelledby="wh-todo" className="space-y-3">
        <h2 id="wh-todo" className="m-0 text-(length:--font-size-lg) font-semibold text-text-main">Việc cần làm{r && <span className="ml-2 text-(length:--font-size-sm) font-normal text-text-secondary">{pending.length?`${pending.length} nhóm việc đang chờ`:'Không có việc nào đang chờ'}</span>}</h2>
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{todo.map(([label,value,path,hint])=><li key={label}><Link to={path} className="group flex items-center justify-between gap-3 rounded-md border border-border-divider bg-bg-card p-4 transition-shadow hover:border-border-brand hover:shadow-md focus-visible:outline-2 focus-visible:outline-border-brand" aria-label={`${label}: ${value??'đang tải'}`}>
          <span className="min-w-0"><span className="block font-medium text-text-main">{label}</span><span className="block text-(length:--font-size-sm) text-text-secondary">{hint}</span></span>
          <span className="flex shrink-0 items-center gap-2"><strong className={`text-(length:--font-size-2xl) tabular-nums ${(value??0)>0?'text-text-brand':'text-text-secondary'}`}>{value??'—'}</strong><RightOutlined aria-hidden="true" className="text-text-secondary group-hover:text-text-brand"/></span>
        </Link></li>)}</ul>
      </section>
      <section aria-label="Phạm vi kho" className="grid gap-3 sm:grid-cols-3">{scope.map(([label,value,path])=><Link key={label} to={path} className="group flex items-center justify-between gap-3 rounded-md border border-border-divider bg-bg-card p-4 hover:border-border-brand"><span><span className="block text-(length:--font-size-sm) text-text-secondary">{label}</span><strong className="text-(length:--font-size-xl) tabular-nums text-text-main">{value??'—'}</strong></span><RightOutlined aria-hidden="true" className="text-text-secondary group-hover:text-text-brand"/></Link>)}</section>
    </>}
  </main>;
}
