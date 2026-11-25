import { StrictMode } from 'react';
import { cleanup,fireEvent,render,screen } from '@testing-library/react';
import { MemoryRouter,Route,Routes } from 'react-router-dom';
import { afterEach,beforeEach,expect,it,vi } from 'vitest';
import { TransferPutawayPage,TransferPutawayStartPage } from './TransferPutawayPage';
import type { TransferPutawayTask } from './api';
const mocks=vi.hoisted(()=>({task:{} as TransferPutawayTask,confirm:vi.fn(),create:vi.fn(),error:false}));
vi.mock('./api',()=>({
  useTransferPutawayTaskQuery:()=>({currentData:mocks.error?undefined:mocks.task,error:mocks.error?{status:403}:undefined,refetch:vi.fn()}),
  useTransferOptionsQuery:()=>({currentData:{locations:[{id:'target',code:'D1',locationType:'STORAGE',isActive:true},{id:'receiving',code:'RCV',locationType:'RECEIVING',isActive:true}]}}),
  useConfirmTransferTaskMutation:()=>[mocks.confirm,{isLoading:false}],
  useCreateRequirementMutation:()=>[mocks.create,{isLoading:false}],
}));
beforeEach(()=>{
  mocks.error=false;
  mocks.task={id:'task',documentNo:'TO-1',status:'OPEN',version:1,warehouseId:'dst',warehouseLabel:'Kho đích',requestId:'request',requestStatus:'APPROVED',receiptId:'receipt',receiptNo:'PN-1',lines:[{receiptLineId:'receipt-line',productName:'Gạch',lotLabel:'B1',fromLocationLabel:'RCV',qtyBase:'8',baseUnit:'Viên',toLocationId:null,toLocationLabel:null}]};
  mocks.confirm.mockReset().mockImplementation(()=>({unwrap:async()=>{mocks.task.status='CONFIRMED';mocks.task.requestStatus='COMPLETED';mocks.task.lines[0].toLocationLabel='D1';return {id:'task'};}}));
  mocks.create.mockReset().mockReturnValue({unwrap:()=>Promise.resolve({id:'task'})});
});
afterEach(cleanup);
function setup(start=false) {
  render(<StrictMode><MemoryRouter initialEntries={[start?'/receipts/receipt/putaway?version=1&requestId=request':'/transfer-tasks/task']}><Routes>
    <Route path="/transfer-tasks/:id" element={start?<p>TO đang mở</p>:<TransferPutawayPage />} />
    <Route path="/receipts/:id/putaway" element={<TransferPutawayStartPage />} />
    <Route path="/transfers/request" element={<p>Đơn chuyển</p>} />
  </Routes></MemoryRouter></StrictMode>);
}
async function review() {
  fireEvent.mouseDown(screen.getByRole('combobox',{name:'Vị trí đích dòng 1 Gạch'}));
  fireEvent.click((await screen.findAllByText('D1')).at(-1)!);
  fireEvent.click(screen.getByRole('button',{name:'Cất hàng'}));
}
it('requires a destination and confirms the TO once with its original receipt identity and version',async()=>{
  setup();expect(screen.getByRole('button',{name:'Cất hàng'})).toBeDisabled();
  expect(screen.getByText('Lô: B1')).toBeVisible();expect(screen.getByText('RCV')).toBeVisible();
  await review();fireEvent.click(screen.getByRole('button',{name:'Xác nhận cất hàng'}));
  await screen.findByText('Đã cất hàng. Đơn chuyển kho tự động hoàn thành.');
  expect(mocks.confirm).toHaveBeenCalledTimes(1);
  expect(mocks.confirm.mock.calls[0][0]).toMatchObject({id:'task',body:{expectedVersion:1,destinations:[{receiptLineId:'receipt-line',locationId:'target'}]}});
});
it('freezes the selected location and retries the exact command after an uncertain result',async()=>{
  mocks.confirm.mockReturnValueOnce({unwrap:()=>Promise.reject({status:'FETCH_ERROR'})});setup();
  await review();fireEvent.click(screen.getByRole('button',{name:'Xác nhận cất hàng'}));
  await screen.findByRole('button',{name:'Kiểm tra / thử lại'});
  expect(screen.getByLabelText('Vị trí đích dòng 1 Gạch')).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'Kiểm tra / thử lại'}));
  await screen.findByText('Đã cất hàng. Đơn chuyển kho tự động hoàn thành.');
  expect(mocks.confirm.mock.calls[1][0]).toEqual(mocks.confirm.mock.calls[0][0]);
});
it('automatically reuses or creates a legacy receipt task once under StrictMode before opening it',async()=>{
  setup(true);await screen.findByText('TO đang mở');
  expect(mocks.create).toHaveBeenCalledTimes(1);
  expect(mocks.create.mock.calls[0][0]).toMatchObject({id:'receipt',body:{expectedVersion:1}});
});
it('does not expose task controls when the destination scope is denied',()=>{
  mocks.error=true;setup();
  expect(screen.getByRole('alert')).toHaveTextContent('Không có quyền');
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(mocks.confirm).not.toHaveBeenCalled();
});
