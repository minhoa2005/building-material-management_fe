import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Input, Select, Table } from '@shared/ui';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { useGetUsersQuery, useUserOptionsQuery } from '../api/accountsApi';
export function AccountListPage() {
  const navigate=useNavigate(), canCreate=useHasPermission('user:create');
  const [search,setSearch]=useState(''),[role,setRole]=useState<string>(),[status,setStatus]=useState<string>(),[page,setPage]=useState(1);
  const {data,error,isFetching,refetch}=useGetUsersQuery({search,role,status,page,limit:10});
  const {data:options}=useUserOptionsQuery();
  return <div className="p-6 space-y-4"><h1>Tài khoản nhân viên</h1>
    <div className="flex gap-3"><Input aria-label="Tìm tài khoản" value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}} placeholder="Tên đăng nhập, họ tên, điện thoại"/>
    <Select allowClear placeholder="Vai trò" value={role} options={options?.data.roles.map(r=>({value:r.code,label:r.name}))} onChange={v=>{setRole(v);setPage(1)}}/>
    <Select allowClear placeholder="Trạng thái" value={status} options={[{value:'active',label:'Hoạt động'},{value:'inactive',label:'Đã khóa'}]} onChange={v=>{setStatus(v);setPage(1)}}/>
    <Button onClick={()=>void refetch()}>Tải lại</Button>{canCreate&&<Button type="primary" onClick={()=>navigate('/accounts/create')}>Tạo tài khoản</Button>}</div>
    {error&&<Alert type="error" message="Không tải được danh sách tài khoản"/>}
    <Table rowKey="id" loading={isFetching} dataSource={data?.data.items||[]} pagination={{current:page,pageSize:10,total:data?.data.total||0,onChange:setPage}} columns={[
      {title:'Tên đăng nhập',dataIndex:'username',render:(v:string,r)=><Button onClick={()=>navigate('/accounts/'+r.id)}>{v}</Button>},
      {title:'Họ tên',dataIndex:'fullName'},{title:'Email',dataIndex:'email'},{title:'Điện thoại',dataIndex:'phone'},
      {title:'Vai trò',render:(_,r)=>options?.data.roles.find(x=>x.code.toLowerCase()===r.role.toLowerCase())?.name||r.role},
      {title:'Kho phân công',render:(_,r)=>r.warehouseIds?.map(id=>options?.data.warehouses.find(w=>w.id===id)?.name||id).join(', ')||'—'},
      {title:'Trạng thái',render:(_,r)=>r.status==='active'?'Hoạt động':'Đã khóa'}
    ]}/>
  </div>;
}
export default AccountListPage;
