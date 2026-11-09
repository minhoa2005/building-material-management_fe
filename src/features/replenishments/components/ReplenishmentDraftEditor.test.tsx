import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReplenishmentDraftEditor } from './ReplenishmentDraftEditor';
const mocks = vi.hoisted(() => ({ update: vi.fn(), evaluate: vi.fn(), create: vi.fn(), sources: [] as Array<{id:string;documentNo:string;documentType:string;version:number;items:Array<{id:string;productId:string;label:string}>}>, lots: [] as Array<{id:string;productId:string;manufacturerLot:string}> }));
vi.mock('@shared/hooks', () => ({ useHasPermission: () => true }));
const lotQuery = vi.hoisted(() => vi.fn());
vi.mock('../api/replenishmentsApi', () => ({
  useGetReplenishmentOptionsQuery: () => ({ data:{data:{warehouses:[{id:'w',code:'W',name:'Kho A'}],products:[{id:'p',sku:'P',name:'Gạch A',baseUnit:'PIECE'}],sources:mocks.sources}} }),
  useGetReplenishmentLotOptionsInfiniteQuery: lotQuery,
  useCreateReplenishmentMutation: () => [mocks.create, {isLoading:false}],
  useUpdateReplenishmentMutation: () => [mocks.update, {isLoading:false}],
  useEvaluateReplenishmentMutation: () => [mocks.evaluate, {isLoading:false}],
}));
const evaluation = {lineNo:1,canonicalKey:'MANUAL:w:p',source:{triggerType:'MANUAL_OTHER'},evaluationKey:'v1',evaluatedAt:'2026-11-07',availableQtyBase:'0',incomingCoverageQtyBase:'0',pendingRequestCoverageQtyBase:'0',suggestedQtyBase:'0',warningRequired:false,relatedRequests:[]};
const initialData = {id:'rr',version:1,warehouseId:'w',neededOn:'2026-12-01',triggerReason:'Bổ sung hàng',lines:[{id:'line',productId:'p',enteredUnit:'PIECE',enteredQty:'20',reasonNote:'Dự trữ mới',source:{triggerType:'MANUAL_OTHER' as const}}]};
async function prepare() {
  const user=userEvent.setup();
  await user.click(screen.getByRole('button',{name:'Kiểm tra nguồn và yêu cầu đang mở'}));
  await user.click(await screen.findByRole('button',{name:'Xác nhận đã xem'}));
  return user;
}
beforeEach(()=>{vi.clearAllMocks();mocks.sources.length=0;mocks.lots.length=0;
  lotQuery.mockImplementation(() => ({ currentData: { pages: [{data: {items: mocks.lots}}] } }));
  mocks.evaluate.mockReturnValue({unwrap:()=>Promise.resolve({data:[evaluation]})});});
describe('ReplenishmentDraftEditor native coverage',()=>{
  it('preserves the Saigon need date when editing a native UTC timestamp', async()=>{
    render(<ReplenishmentDraftEditor initialData={{...initialData,neededOn:'2026-11-30T17:00:00.000Z'}} onSaved={vi.fn()} onCancel={vi.fn()}/>);
    await prepare();
    expect(screen.getByLabelText('Ngày cần hàng')).toHaveValue('2026-12-01');
    expect(mocks.evaluate.mock.calls[0][0].neededOn).toBe('2026-12-01');
  });
  it('keeps decimal input and requires explicit acknowledgment after a coverage conflict',async()=>{
    const onSaved=vi.fn();mocks.update.mockReturnValueOnce({unwrap:()=>Promise.reject({status:409,data:{code:'ERR-RR-409-004',message:'Coverage changed',details:{latestEvaluations:[{...evaluation,evaluationKey:'v2'}]}}})})
      .mockReturnValue({unwrap:()=>Promise.resolve({data:{id:'rr',workflowStatus:'DRAFT'}})});
    render(<ReplenishmentDraftEditor initialData={initialData} onSaved={onSaved} onCancel={vi.fn()}/>);
    const user=await prepare();await user.click(screen.getByRole('button',{name:'Lưu thay đổi'}));
    expect(await screen.findByText('Coverage changed')).toBeInTheDocument();
    expect(screen.getByLabelText('Số lượng yêu cầu')).toHaveValue('20');
    expect(onSaved).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button',{name:'Xác nhận đã xem'}));
    await user.click(screen.getByRole('button',{name:'Lưu thay đổi'}));
    await waitFor(()=>expect(onSaved).toHaveBeenCalled());
    expect(mocks.update.mock.calls[1][0].lines[0]).toMatchObject({enteredUnit:'PIECE',enteredQty:'20',evaluationKey:'v2'});
    expect(mocks.update.mock.calls[1][0].lines[0]).not.toHaveProperty('conversionId');
  });
  it('retries an uncertain outcome with exactly the same key and payload',async()=>{
    mocks.update.mockReturnValueOnce({unwrap:()=>Promise.reject({status:'FETCH_ERROR'})}).mockReturnValue({unwrap:()=>Promise.resolve({data:{id:'rr',workflowStatus:'DRAFT'}})});
    render(<ReplenishmentDraftEditor initialData={initialData} onSaved={vi.fn()} onCancel={vi.fn()}/>);
    const user=await prepare();await user.click(screen.getByRole('button',{name:'Lưu thay đổi'}));
    await user.click(await screen.findByRole('button',{name:'Thử lại lần lưu trước'}));
    await waitFor(()=>expect(mocks.update).toHaveBeenCalledTimes(2));
    expect(mocks.update.mock.calls[1][0]).toEqual(mocks.update.mock.calls[0][0]);
  });
});

it('evaluates a closed stocktake choice using the native stocktake source and native lot productId', async () => {
  mocks.sources.push({id:'kk',documentNo:'KK-001',documentType:'stocktakes',version:2,items:[{id:'snapshot',productId:'p',label:'Gạch A'}]});
  mocks.lots.push({id:'lot',productId:'p',manufacturerLot:'LOT-NATIVE'});
  render(<ReplenishmentDraftEditor initialData={initialData} onSaved={vi.fn()} onCancel={vi.fn()}/>);
  const user=userEvent.setup();
  await user.click(screen.getByLabelText('Nguồn nhu cầu'));
  await user.click(await screen.findByText('KK-001 · Gạch A'));
  await user.click(screen.getByLabelText('Lô và quy cách thùng'));
  await user.click(await screen.findByText('LOT-NATIVE'));
  expect(lotQuery).toHaveBeenCalledWith({productId:'p',warehouseId:'w',requestId:'rr'}, {skip:false});
  await user.click(screen.getByRole('button',{name:'Kiểm tra nguồn và yêu cầu đang mở'}));
  await waitFor(()=>expect(mocks.evaluate).toHaveBeenCalled());
  expect(mocks.evaluate.mock.calls[0][0].lines[0].source).toEqual({triggerType:'STOCKTAKE_LOW_STOCK',documentType:'stocktakes',documentId:'kk',version:2});
});

it('skips lot loading until the warehouse and product are selected', () => {
  render(<ReplenishmentDraftEditor onSaved={vi.fn()} onCancel={vi.fn()}/>);
  expect(lotQuery).toHaveBeenCalledWith({ productId: '', warehouseId: '', requestId: undefined }, {skip:true});
});
