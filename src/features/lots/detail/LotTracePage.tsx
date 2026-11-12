import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Alert,Button,Table } from '@shared/ui';
import { useGetLotMovementsQuery } from '../api/lotsApi';
export function LotTracePage(){const {id=''}=useParams(),[page,setPage]=useState(1);const {data,error,isLoading}=useGetLotMovementsQuery({lotId:id,page,limit:20});return <div className="p-6 space-y-4"><Button to={'/lots/'+id}>Về lô hàng</Button><h1>Lịch sử biến động của lô</h1>{error&&<Alert type="error" message="Không tải được lịch sử hoặc bạn chưa có quyền xem"/>}<Table rowKey="id" loading={isLoading} dataSource={data?.data.items||[]} columns={[{title:'Thời điểm',dataIndex:'occurredAt'},{title:'Nguồn',dataIndex:'sourceType'},{title:'Mã nguồn',dataIndex:'sourceId'},{title:'Số lượng',dataIndex:'quantityBase'},{title:'Tồn nguồn sau',dataIndex:'fromAfter'},{title:'Tồn đích sau',dataIndex:'toAfter'}]} pagination={{current:page,pageSize:20,total:data?.data.total||0,onChange:setPage}}/></div>;}
export default LotTracePage;
