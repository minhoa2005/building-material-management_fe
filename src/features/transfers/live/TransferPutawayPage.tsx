import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Alert, Button } from '@shared/ui';
import { Loader, PageContainer } from '@shared/components';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { useCreateRequirementMutation } from './api';
import { PutawayTaskForm } from './PutawayDialog';

const errorText=(cause:unknown)=>(cause as {data?:{message?:string}})?.data?.message||'Không thực hiện được thao tác. Kiểm tra và thử lại.';

export function TransferPutawayPage() {
  const { id = '' } = useParams();
  return <PutawayTaskForm key={id} id={id} />;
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
