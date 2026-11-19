import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Alert,Button,Table } from '@shared/ui';
import { useGetLotMovementsQuery } from '../api/lotsApi';
// The server returns null quantities with blindCount while a location of the lot is being blind counted.
const HIDDEN_QTY='Ẩn khi đang kiểm kê';
type Hidden={blindCount?:boolean;fromBalanceId?:string|null;toBalanceId?:string|null};
// An endpoint outside the user's warehouses also has null quantities, but then its balance id is null too.
const hiddenQty=(value:unknown,row:Hidden,side?:'from'|'to')=>row.blindCount&&value===null&&(!side||row[`${side}BalanceId`]!=null)?HIDDEN_QTY:value as string|null;
export function LotTracePage(){const {id=''}=useParams(),[page,setPage]=useState(1);const {data,error,isLoading}=useGetLotMovementsQuery({lotId:id,page,limit:20});return <div className="p-6 space-y-4"><Button to={'/lots/'+id}>Về lô hàng</Button><h1>Lịch sử biến động của lô</h1>{error&&<Alert type="error" message="Không tải được lịch sử hoặc bạn chưa có quyền xem"/>}<Table rowKey="id" loading={isLoading} dataSource={data?.data.items||[]} columns={[{title:'Thời điểm',dataIndex:'occurredAt'},{title:'Nguồn',dataIndex:'sourceType'},{title:'Mã nguồn',dataIndex:'sourceId'},{title:'Số lượng',dataIndex:'quantityBase',render:(v:unknown,r:Hidden)=>hiddenQty(v,r)},{title:'Tồn nguồn sau',dataIndex:'fromAfter',render:(v:unknown,r:Hidden)=>hiddenQty(v,r,'from')},{title:'Tồn đích sau',dataIndex:'toAfter',render:(v:unknown,r:Hidden)=>hiddenQty(v,r,'to')}]} pagination={{current:page,pageSize:20,total:data?.data.total||0,onChange:setPage}}/></div>;}
export default LotTracePage;
