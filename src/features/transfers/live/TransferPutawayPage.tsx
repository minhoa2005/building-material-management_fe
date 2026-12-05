import { fitsSlot } from '@shared/lib/rackFit';
import { MeasuredLoadFields, type MeasuredLoad } from '@shared/components/MeasuredLoadFields';
import { useCallback,useEffect,useRef,useState } from 'react';
import { useNavigate,useParams,useSearchParams } from 'react-router-dom';
import { CheckCircleOutlined,ReloadOutlined } from '@ant-design/icons';
import { Alert,Button,Dialog,Select,Table,Tag, DetailPageSkeleton } from '@shared/ui';
import { Loader,PageContainer,PageHeader,SectionCard } from '@shared/components';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { useConfirmTransferTaskMutation,useCreateRequirementMutation,useTransferOptionsQuery,useTransferPutawayTaskQuery } from './api';

const errorText=(cause:unknown)=>(cause as {data?:{message?:string}})?.data?.message||'Không thực hiện được thao tác. Kiểm tra và thử lại.';
export function TransferPutawayPage() {
  const {id=''}=useParams(),navigate=useNavigate();
  const query=useTransferPutawayTaskQuery(id),task=query.currentData;
  const options=useTransferOptionsQuery({warehouseId:task?.warehouseId||'',mode:'locations'},{skip:!task||task.status!=='OPEN'});
  const [confirm,state]=useConfirmTransferTaskMutation(),retry=useRetryableCommand();
  const [loads,setLoads]=useState<Record<string,MeasuredLoad|undefined>>({});
  const [destinations,setDestinations]=useState<Record<string,string>>({}),[review,setReview]=useState(false),[error,setError]=useState('');
  const locked=state.isLoading||retry.uncertain;
  if(query.error)return <PageContainer><Alert type="error" title="Không có quyền hoặc không tải được TO cất hàng." /></PageContainer>;
  if(!task)return <DetailPageSkeleton ariaLabel="Đang tải TO cất hàng…" />;
  const locations=(options.currentData?.locations||[]).filter(row=>row.locationType==='STORAGE'&&row.isActive);
  const selected=task.lines.map(row=>({receiptLineId:row.receiptLineId,measuredLoad:loads[row.receiptLineId],locationId:destinations[row.receiptLineId]??row.toLocationId??''}));
  const ready=selected.length>0&&selected.every((row,index)=>locations.some(location=>location.id===row.locationId &&
    !location.lockedByStocktake && fitsSlot(location,Number(task.lines[index].qtyBase),Number(task.lines[index].piecesPerCarton),task.lines[index].stacking,row.measuredLoad,true)));
  const submit=async()=>{
    setError('');
    try {
      await retry.runWithRackFit('putaway',{id:task.id,body:{idempotencyKey:crypto.randomUUID(),expectedVersion:task.version,destinations:selected}},payload=>confirm(payload).unwrap());
      setReview(false);await query.refetch();
    } catch(cause){setError(errorText(cause));}
  };
  return <PageContainer>
    <PageHeader title={`Cất hàng, ${task.documentNo}`} subtitle={`Kho đích: ${task.warehouseLabel||'Không còn trong danh mục'}, Phiếu nhận ${task.receiptNo}`} extra={<Button htmlType="button" variant="outline" disabled={locked} onClick={()=>navigate('/transfers/'+encodeURIComponent(task.requestId))}>Về đơn chuyển kho</Button>} />
    <div className="flex flex-wrap items-center gap-2"><Tag>{task.status==='CONFIRMED'?'Đã cất hàng':'Chờ chọn vị trí đích'}</Tag>
      <Button htmlType="button" variant="outline" leftIcon={<ReloadOutlined aria-hidden="true" />} disabled={locked} onClick={()=>void query.refetch()}>Tải lại</Button></div>
    {task.status==='CONFIRMED'&&<Alert type="success" showIcon title={task.requestStatus==='COMPLETED'?'Đã cất hàng. Đơn chuyển kho tự động hoàn thành.':'Đã cất hàng. Đơn chuyển vẫn mở để xử lý lượng còn thiếu hoặc các nhiệm vụ khác.'} />}
    <SectionCard title="Vị trí cất hàng">
      <p className="mt-0 text-sm text-text-main">Chọn ô lưu trữ tại kho đích cho từng dòng hàng tốt. Xác nhận sau khi đã đưa hàng vào đúng vị trí.</p>
      {options.error&&<Alert type="error" title="Không tải được vị trí đích." />}
      <Table rowKey="receiptLineId" dataSource={task.lines} pagination={false} scroll={{x:'max-content'}} columns={[
        {title:'Sản phẩm / lô',render:(_,row)=><div><span>{row.productName}</span><div className="mt-1 text-sm text-text-secondary">Lô: {row.lotLabel||'Chưa có nhãn lô'}</div></div>},
        {title:'Vị trí nhận',render:(_,row)=>row.fromLocationLabel||'Không còn trong danh mục'},
        {title:'Số lượng',align:'right',render:(_,row)=><span className="tabular-nums">{row.qtyBase} {row.baseUnit}</span>},
        {title:'Kích thước',render:(_,row)=>task.status==='OPEN'&&<MeasuredLoadFields value={loads[row.receiptLineId]} onChange={v=>setLoads({...loads,[row.receiptLineId]:v})} disabled={locked}/>},
        {title:'Vị trí đích',render:(_,row,index)=>task.status==='CONFIRMED'?row.toLocationLabel||'Không còn trong danh mục':<Select aria-label={`Vị trí đích dòng ${index+1} ${row.productName}`} className="w-full min-w-48" showSearch optionFilterProp="label" placeholder="Chọn ô lưu trữ" loading={options.isFetching} disabled={locked||options.isFetching} value={destinations[row.receiptLineId]??row.toLocationId??undefined} onChange={value=>setDestinations(current=>({...current,[row.receiptLineId]:value as string}))} options={locations.filter(slot=>fitsSlot(slot,Number(row.qtyBase),Number(row.piecesPerCarton),row.stacking,loads[row.receiptLineId],true)).map(location=>({value:location.id,label:location.lockedByStocktake?`${location.code}, Đang khóa kiểm kê`:fitsSlot(location,Number(row.qtyBase),Number(row.piecesPerCarton),row.stacking,loads[row.receiptLineId])?location.code:location.code+" · Có thể không vừa pallet",disabled:!!location.lockedByStocktake}))} />},
      ]} />
      {task.status==='OPEN'&&task.requestStatus==='APPROVED'&&<Button className="mt-4 w-full sm:w-auto" htmlType="button" variant="primary" leftIcon={<CheckCircleOutlined aria-hidden="true" />} disabled={!ready||locked||!!options.error} onClick={()=>setReview(true)}>Cất hàng</Button>}
    </SectionCard>
    {error&&!review&&<Alert type="error" title={error} />}
    <Dialog open={review} onClose={()=>{if(!locked)setReview(false);}} title={`Xác nhận cất hàng, ${task.documentNo}`}>
      <p>Hàng sẽ được chuyển từ ô kiểm nhận vào các vị trí sau và ghi nhận vào tồn kho.</p>
      <ul>{task.lines.map((line,index)=><li key={line.receiptLineId}>{line.productName}, Lô {line.lotLabel||'chưa có nhãn'}: {line.qtyBase} {line.baseUnit} → {locations.find(location=>location.id===selected[index].locationId)?.code||line.toLocationLabel}</li>)}</ul>
      {error&&<Alert type="error" title={error} />}
      {retry.uncertain&&<Alert type="warning" title="Chưa rõ kết quả. Thử lại giữ nguyên vị trí, số lượng và mã thao tác đã gửi." />}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end"><Button htmlType="button" variant="outline" disabled={locked} onClick={()=>setReview(false)}>Quay lại</Button><Button htmlType="button" variant="primary" loading={state.isLoading} disabled={state.isLoading} onClick={()=>void submit()}>{retry.uncertain?'Kiểm tra / thử lại':'Xác nhận cất hàng'}</Button></div>
    </Dialog>
  </PageContainer>;
}

export function TransferPutawayStartPage() {
  const {id=''}=useParams(),[params]=useSearchParams(),version=Number(params.get('version'));
  if(!Number.isInteger(version)||version<1)return <PageContainer><Alert type="error" title="Thiếu phiên bản phiếu nhận. Hãy mở lại từ đơn chuyển kho." /></PageContainer>;
  return <Start key={id+':'+version} id={id} version={version} requestId={params.get('requestId')||''} />;
}
function Start({id,version,requestId}:{id:string;version:number;requestId:string}) {
  const navigate=useNavigate(),[create,state]=useCreateRequirementMutation(),{run,uncertain}=useRetryableCommand();
  const [error,setError]=useState(''),launched=useRef(false),mounted=useRef(false);
  const start=useCallback(async()=>{
    try {
      const task=await run('prepare-putaway',{id,body:{idempotencyKey:crypto.randomUUID(),expectedVersion:version}},payload=>create(payload).unwrap()) as {id:string};
      if(mounted.current)navigate('/transfer-tasks/'+encodeURIComponent(task.id),{replace:true});
    } catch(cause){if(mounted.current)setError(errorText(cause));}
  },[create,id,navigate,run,version]);
  useEffect(()=>{mounted.current=true;if(!launched.current){launched.current=true;void start();}return()=>{mounted.current=false;};},[start]);
  return <PageContainer>{!error?<Loader text="Đang mở TO cất hàng…" />:<Alert type="error" title={error} />}
    {error&&<Button htmlType="button" disabled={state.isLoading} onClick={()=>void start()}>{uncertain?'Kiểm tra / thử lại':'Thử lại'}</Button>}
    <Button htmlType="button" variant="outline" onClick={()=>navigate(requestId?'/transfers/'+encodeURIComponent(requestId):'/transfers')}>Về đơn chuyển kho</Button>
  </PageContainer>;
}
