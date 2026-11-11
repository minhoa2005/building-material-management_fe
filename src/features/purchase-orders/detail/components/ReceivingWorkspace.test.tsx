import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { baseApi } from '@shared/lib';
import { server } from '../../../../test/msw/server';
import { ReceivingWorkspace } from './ReceivingWorkspace';

const poId='111111111111111111111111';
const inspectionId='222222222222222222222222';
const context={purchaseOrder:{_id:poId,version:3,workflowStatus:'OPEN'},lines:[],locations:[],quantities:[]};
beforeEach(()=>{
  const tripsHandler = () => HttpResponse.json({success:true,data:{items:[],total:0}});
  server.use(
    http.get('*/po-inspections', tripsHandler),
    http.get('*/goods-inspections', tripsHandler),
    http.get('*/purchase-orders/:id/receiving-trips', tripsHandler),
    http.get('*/purchase-orders/:id/inspection-context',()=>HttpResponse.json({success:true,data:context})),
    http.get('*/purchase-orders/:id/receiving-summary',()=>HttpResponse.json({success:true,data:{purchaseOrder:{id:poId,version:3,workflowStatus:'OPEN'},poVersion:3,computedAt:new Date().toISOString(),quantities:[],documents:[],tripCount:0,openWork:{draftInspections:0,draftReceipts:0,unplacedReceiptLines:0,unplacedQtyBase:'0'}}}))
  );
});
afterEach(()=>{cleanup();localStorage.clear();});
function mount(role:string){
  localStorage.setItem('tile_erp_user',JSON.stringify({id:'actor',role,permissions:['goods_receipt_inspection:read','goods_receipt_inspection:create','goods_receipt_inspection:update','goods_receipt_inspection:post']}));
  const store=configureStore({reducer:{[baseApi.reducerPath]:baseApi.reducer},middleware:g=>g().concat(baseApi.middleware)});
  return render(<Provider store={store}><ReceivingWorkspace poId={poId} status="OPEN"/></Provider>);
}
it('does not grant create to admin despite permission aliases',async()=>{
  mount('admin');await screen.findByText('Chưa có đợt nhận.');
  expect(screen.queryByRole('button',{name:'Tiếp nhận đợt mới'})).not.toBeInTheDocument();
});
it('saves a real draft only after the user chooses save',async()=>{
  let posted:Record<string,unknown>|undefined;
  const postHandler = async({request}: any)=>{
    posted=await request.json() as Record<string,unknown>;
    return HttpResponse.json({success:true,data:{id:inspectionId}});
  };
  server.use(
    http.post('*/purchase-orders/:id/inspections', postHandler),
    http.get('*/goods-inspections/:id',()=>HttpResponse.json({success:true,data:{_id:inspectionId,version:1,workflowStatus:'DRAFT',documentNo:'KIEM-1',header:{purchaseOrderId:poId,arrivedAt:'2026-11-03T01:00:00Z'},lines:[]}})),
    http.get('*/po-inspections/:id',()=>HttpResponse.json({success:true,data:{_id:inspectionId,version:1,workflowStatus:'DRAFT',documentNo:'KIEM-1',header:{purchaseOrderId:poId,arrivedAt:'2026-11-03T01:00:00Z'},lines:[]}}))
  );
  mount('warehouse');fireEvent.click(screen.getByRole('button',{name:'Tiếp nhận đợt mới'}));
  const name=await screen.findByLabelText('Người giao');fireEvent.change(name,{target:{value:'Người giao A'}});
  expect(posted).toBeUndefined();fireEvent.click(screen.getByRole('button',{name:'Lưu nháp'}));
  await waitFor(()=>expect(posted?.deliveredBy === 'Người giao A' || posted?.delivererName === 'Người giao A').toBe(true));
  expect(posted?.expectedPoVersion).toBe(3);expect(typeof posted?.creationKey).toBe('string');
  await screen.findByRole('button',{name:'Chốt kiểm'});
});
it('keeps the exact creation key and payload when retrying an unknown outcome',async()=>{
  const payloads:unknown[]=[];
  server.use(http.post('*/purchase-orders/:id/inspections',async({request})=>{payloads.push(await request.json());return HttpResponse.error();}));
  mount('warehouse');fireEvent.click(screen.getByRole('button',{name:'Tiếp nhận đợt mới'}));
  fireEvent.change(await screen.findByLabelText('Người giao'),{target:{value:'Không mất dữ liệu'}});
  fireEvent.click(screen.getByRole('button',{name:'Lưu nháp'}));
  fireEvent.click(await screen.findByRole('button',{name:'Thử lại thao tác'}));
  await waitFor(()=>expect(payloads).toHaveLength(2));expect(payloads[1]).toEqual(payloads[0]);
  expect(screen.getByLabelText('Người giao')).toHaveValue('Không mất dữ liệu');
});
