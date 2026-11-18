import { fireEvent,render,screen,waitFor } from '@testing-library/react';
import { MemoryRouter,Routes,Route } from 'react-router-dom';
import { afterEach,beforeEach,it,expect,vi } from 'vitest';
import Warehouse3DPage from './Warehouse3DPage';
import type {Layout} from './types';
const mocks=vi.hoisted(()=>({save:vi.fn(),allowed:true,manage:true,role:'warehouse',stored:undefined as Layout|undefined}));
vi.mock('@shared/hooks',()=>({useCurrentRole:()=>mocks.role,useHasPermission:(code:string)=>code==='warehouse_layout_function:update'?mocks.manage:mocks.allowed}));
vi.mock('./Scene',()=>({Scene:()=> <div>Mô hình thử</div>}));
vi.mock('../warehouse-stock/api',()=>({useWarehouseDetailQuery:()=>({currentData:{id:'wh',name:'Kho A',lengthMm:'10000',widthMm:'8000',clearHeightMm:'4000',updatedAt:'2026-11-12T00:00:00.000Z',layout3d:mocks.stored,locations:[{id:'1'.repeat(24),code:'A-01',name:'Kệ gạch',isActive:true},{id:'2'.repeat(24),code:'NGUNG',name:'Kệ đã ngừng',isActive:false}]}})}));
vi.mock('./api',()=>({useSaveWarehouseLayoutMutation:()=>[mocks.save,{isLoading:false}]}));
beforeEach(()=>{mocks.allowed=true;mocks.manage=true;mocks.role='warehouse';mocks.stored=undefined;mocks.save.mockReset().mockReturnValue({unwrap:()=>Promise.resolve({data:{updatedAt:'2026-11-12T01:00:00.000Z'}})});});
afterEach(()=>vi.unstubAllGlobals());
const open=()=>render(<MemoryRouter initialEntries={['/warehouses/wh/design']}><Routes><Route path="/warehouses/:id/design" element={<Warehouse3DPage/>}/></Routes></MemoryRouter>);
const positionedLayout:Layout={points:[{x:0,y:0},{x:10,y:0},{x:10,y:8},{x:0,y:8}],height:4,doors:[],functions:[{id:'f',name:'Storage'}],zones:[{
  id:'z',name:'Zone',x:1,y:1,width:4,length:4,rotation:0,color:'#ffffff',functionId:'f',slots:[{
    id:'s',name:'Slot',x:1,y:1,width:3,length:3,pallets:[{id:'p',code:'P1',x:0,y:0,width:1,length:1.2,baseHeight:0.15,stackHeight:1}],
  }],
}]};
it('keeps selected pallet coordinates read-only without warehouse update permission',()=>{
  mocks.stored=positionedLayout;mocks.allowed=false;open();
  fireEvent.keyDown(screen.getByRole('button',{name:'Pallet P1'}),{key:'Enter'});
  expect(screen.getByLabelText('X pallet trong ô (m)')).toBeDisabled();
  expect(screen.queryByRole('button',{name:'Đặt vị trí pallet'})).not.toBeInTheDocument();
  expect(screen.queryByRole('button',{name:'Lưu bản nháp'})).not.toBeInTheDocument();
});
it('selects without dirtying, rejects overflow, synchronizes position between views and undoes it',()=>{
  mocks.stored=positionedLayout;open();
  fireEvent.keyDown(screen.getByRole('button',{name:'Pallet P1'}),{key:'Enter'});
  expect(screen.getByRole('button',{name:'Lưu bản nháp'})).toBeDisabled();
  fireEvent.change(screen.getByLabelText('X pallet trong ô (m)'),{target:{value:'4'}});
  fireEvent.click(screen.getByRole('button',{name:'Đặt vị trí pallet'}));
  expect(screen.getByRole('alert')).toHaveTextContent('nằm ngoài ô');
  expect(screen.getByRole('button',{name:'Lưu bản nháp'})).toBeDisabled();
  fireEvent.change(screen.getByLabelText('X pallet trong ô (m)'),{target:{value:'1'}});
  fireEvent.click(screen.getByRole('button',{name:'Đặt vị trí pallet'}));
  fireEvent.click(screen.getByRole('button',{name:'Mô hình 3D'}));
  expect(screen.getByLabelText('X pallet trong ô (m)')).toHaveValue(1);
  fireEvent.click(screen.getByRole('button',{name:'Hoàn tác'}));
  expect(screen.getByLabelText('X pallet trong ô (m)')).toHaveValue(0);
});
it('warns for excess pallet height but permits saving and applying',()=>{
  mocks.stored={points:[{x:0,y:0},{x:10,y:0},{x:10,y:8},{x:0,y:8}],height:4,doors:[],functions:[{id:'f',name:'Storage'}],zones:[{
    id:'z',name:'Zone',x:1,y:1,width:4,length:4,rotation:0,color:'#ffffff',functionId:'f',maxHeight:1,slots:[{
      id:'s',name:'Slot',x:1,y:1,width:2,length:2,pallets:[{id:'p',code:'P1',x:0,y:0,width:1,length:1.2,baseHeight:0.15,stackHeight:2}],
    }],
  }]};
  open();fireEvent.change(screen.getByLabelText('Chiều cao tường (m)'),{target:{value:'4.1'}});
  expect(screen.getByText('Cảnh báo chiều cao — vẫn có thể lưu và áp dụng')).toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Lưu bản nháp'})).toBeEnabled();
  expect(screen.getByRole('button',{name:'Áp dụng thiết kế'})).toBeEnabled();
});
it('creates a dimensioned floor, adds a door and saves against the warehouse revision',async()=>{
  open();fireEvent.click(screen.getByRole('button',{name:'Tạo hình chữ nhật theo kho'}));
  expect(screen.getByRole('button',{name:'Thêm cửa'})).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Chọn cạnh tường'),{target:{value:'0'}});
  const offset=screen.getByLabelText('Cách đầu cạnh (m)');
  fireEvent.change(offset,{target:{value:'1,'}});
  expect(offset).toHaveValue('1,');
  fireEvent.change(offset,{target:{value:'1,25'}});
  fireEvent.click(screen.getByRole('button',{name:'Thêm cửa'}));
  fireEvent.click(screen.getByRole('button',{name:'Lưu bản nháp'}));
  await waitFor(()=>expect(mocks.save).toHaveBeenCalledWith({id:'wh',expectedUpdatedAt:'2026-11-12T00:00:00.000Z',layout:{points:[{x:0,y:0},{x:10,y:0},{x:10,y:8},{x:0,y:8}],height:4,doors:[{edge:0,offset:1.25,width:2,height:3}]}}));
  expect(await screen.findByText('Đã lưu bản nháp thiết kế kho.')).toBeInTheDocument();
});
it('retains drawing after server rejects a stale save',async()=>{
  mocks.save.mockReturnValue({unwrap:()=>Promise.reject({data:{message:'Kho đã thay đổi'}})});
  open();fireEvent.click(screen.getByRole('button',{name:'Tạo hình chữ nhật theo kho'}));fireEvent.click(screen.getByRole('button',{name:'Lưu bản nháp'}));
  expect(await screen.findByText('Kho đã thay đổi')).toBeInTheDocument();expect(screen.getByRole('button',{name:'Mô hình 3D'})).toBeEnabled();
});
it('does not allow saving without update permission',()=>{
  mocks.allowed=false;open();expect(screen.queryByRole('button',{name:'Lưu bản nháp'})).not.toBeInTheDocument();expect(screen.getByRole('button',{name:'Tạo hình chữ nhật theo kho'})).toBeDisabled();
});
it('guides drawing and enables save only after a valid changed outline exists',async()=>{
  open();expect(screen.getByRole('list',{name:'Các bước thiết kế'})).toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Lưu bản nháp'})).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'Tạo hình chữ nhật theo kho'}));expect(screen.getByRole('button',{name:'Lưu bản nháp'})).toBeEnabled();
  fireEvent.click(screen.getByRole('button',{name:'Lưu bản nháp'}));await screen.findByText('Đã lưu bản nháp thiết kế kho.');
  expect(screen.getByRole('button',{name:'Lưu bản nháp'})).toBeDisabled();
});
it('creates a function, region and slot and applies the complete layout',async()=>{
  mocks.role='owner';
  mocks.manage=false;
  open();fireEvent.click(screen.getByRole('button',{name:'Tạo hình chữ nhật theo kho'}));
  fireEvent.click(screen.getByRole('button',{name:'Khu vực & ô'}));
  fireEvent.click(screen.getByText('Chức năng khu vực (0)'));
  fireEvent.change(screen.getByLabelText('Tên chức năng mới'),{target:{value:'Lưu trữ'}});
  fireEvent.click(screen.getByRole('button',{name:'Thêm chức năng'}));
  fireEvent.click(screen.getByRole('button',{name:'Nhập khu vực'}));
  fireEvent.change(screen.getByLabelText('Tên khu vực'),{target:{value:'Khu A'}});
  fireEvent.click(screen.getByRole('button',{name:'Thêm khu vực'}));
  fireEvent.change(screen.getByLabelText('Tên ô'),{target:{value:'A-01'}});
  fireEvent.click(screen.getByRole('button',{name:'Thêm ô'}));
  fireEvent.click(screen.getByRole('button',{name:'Áp dụng thiết kế'}));
  await waitFor(()=>expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({apply:true,layout:expect.objectContaining({functions:[expect.objectContaining({name:'Lưu trữ'})],zones:[expect.objectContaining({name:'Khu A',slots:[expect.objectContaining({name:'A-01'})]})]})})));
});
it('hides function management for an editor who is not the owner and lacks the function permission',()=>{
  mocks.manage=false;
  mocks.stored=positionedLayout;
  open();
  fireEvent.click(screen.getByRole('button',{name:'Khu vực & ô'}));
  fireEvent.click(screen.getByText('Chức năng khu vực (1)'));
  expect(screen.queryByRole('button',{name:'Thêm chức năng'})).not.toBeInTheDocument();
  expect(screen.queryByRole('button',{name:'Xóa'})).not.toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Nhập khu vực'})).toBeEnabled();
});
it('links a drawn slot to an existing active warehouse location before saving the design',async()=>{
  mocks.stored=positionedLayout;
  open();
  fireEvent.click(screen.getByRole('button',{name:'Khu vực & ô'}));
  fireEvent.change(screen.getByRole('combobox',{name:'Khu vực đang chọn'}),{target:{value:'z'}});
  fireEvent.change(screen.getByRole('combobox',{name:'Chọn ô'}),{target:{value:'s'}});
  fireEvent.mouseDown(screen.getByRole('combobox',{name:'Vị trí trong kho'}));
  expect(screen.queryByText(/Kệ đã ngừng/)).not.toBeInTheDocument();
  fireEvent.click(await screen.findByText('A-01 · Kệ gạch'));
  fireEvent.click(screen.getByRole('button',{name:'Cập nhật ô'}));
  expect(screen.getByText('A-01 · Kệ gạch')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Lưu bản nháp'}));
  await waitFor(()=>expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({layout:expect.objectContaining({
    zones:[expect.objectContaining({slots:[expect.objectContaining({id:'s',locationId:'1'.repeat(24)})]})],
  })})));
});
it('allows saving an out-of-bounds region as draft but blocks applying it',async()=>{
  mocks.stored={points:[{x:0,y:0},{x:10,y:0},{x:10,y:8},{x:0,y:8}],height:4,doors:[],functions:[{id:'storage',name:'Lưu trữ'}],zones:[{id:'z',name:'Khu A',x:9,y:1,width:3,length:3,rotation:0,color:'#60a5fa',functionId:'storage',slots:[]}]};
  open();fireEvent.change(screen.getByLabelText('Chiều cao tường (m)'),{target:{value:'4.1'}});
  expect(screen.getByRole('button',{name:'Áp dụng thiết kế'})).toBeDisabled();expect(screen.getByRole('button',{name:'Lưu bản nháp'})).toBeEnabled();
  fireEvent.click(screen.getByRole('button',{name:'Lưu bản nháp'}));await waitFor(()=>expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({layout:expect.objectContaining({height:4.1})})));
  expect(mocks.save.mock.calls[0][0].apply).toBeUndefined();
});
it('creates and applies a staging zone entirely outside the walls',async()=>{
  mocks.stored={...positionedLayout,zones:[],functions:[{id:'staging',name:'Khu tập kết'}]};
  open();
  fireEvent.click(screen.getByRole('button',{name:'Khu vực & ô'}));
  fireEvent.click(screen.getByRole('button',{name:'Nhập khu vực'}));
  fireEvent.change(screen.getByLabelText('X (m)'),{target:{value:'-5'}});
  fireEvent.click(screen.getByRole('button',{name:'Thêm khu vực'}));
  fireEvent.click(screen.getByRole('button',{name:'Áp dụng thiết kế'}));
  await waitFor(()=>expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({apply:true,layout:expect.objectContaining({zones:[expect.objectContaining({functionId:'staging',x:-5})]})})));
});
it('draws a zone and pallet slot by mouse even with an empty function catalogue',async()=>{
  mocks.manage=false;
  vi.stubGlobal('PointerEvent',MouseEvent);
  vi.stubGlobal('DOMPoint',class {constructor(public x:number,public y:number){} matrixTransform(){return {x:this.x/10,y:this.y/10};}});
  open();fireEvent.click(screen.getByRole('button',{name:'Tạo hình chữ nhật theo kho'}));
  fireEvent.click(screen.getByRole('button',{name:/^Vẽ khu vực$/}));
  const canvas=screen.getByRole('img',{name:'Bản vẽ mặt bằng kho'});
  Object.assign(canvas,{getScreenCTM:()=>({inverse:()=>({})}),setPointerCapture:vi.fn(),releasePointerCapture:vi.fn()});
  fireEvent.pointerDown(canvas,{clientX:10,clientY:140,button:0});fireEvent.pointerUp(canvas,{clientX:50,clientY:110,button:0});
  expect(screen.getByLabelText('Rộng khu (m)')).toHaveValue(4);
  expect(screen.getByLabelText('Dài khu (m)')).toHaveValue(3);
  fireEvent.click(screen.getByRole('button',{name:'Xác nhận khu vực'}));
  fireEvent.click(screen.getByRole('button',{name:/^Vẽ ô pallet$/}));
  fireEvent.pointerDown(canvas,{clientX:20,clientY:130,button:0});fireEvent.pointerUp(canvas,{clientX:30,clientY:120,button:0});
  expect(screen.getByLabelText('Rộng ô (m)')).toHaveValue(1);
  expect(screen.getByLabelText('X trong khu (m)')).toHaveValue(1);
  fireEvent.click(screen.getByRole('button',{name:'Xác nhận ô pallet'}));
  expect(screen.getByRole('button',{name:'Áp dụng thiết kế'})).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'Lưu bản nháp'}));
  await waitFor(()=>expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({layout:expect.objectContaining({zones:[expect.objectContaining({functionId:'',width:4,length:3,slots:[expect.objectContaining({x:1,y:1,width:1,length:1})]})]})})));
});
it('selects an edge on canvas, increases its length while keeping rectangle orthogonal, and previews split 2D/3D',async()=>{
  vi.stubGlobal('PointerEvent',MouseEvent);
  vi.stubGlobal('DOMPoint',class {constructor(public x:number,public y:number){} matrixTransform(){return this;}});
  open();
  fireEvent.click(screen.getByRole('button',{name:'Tạo hình chữ nhật theo kho'}));
  const canvas=screen.getByRole('img',{name:'Bản vẽ mặt bằng kho'});
  Object.assign(canvas,{getScreenCTM:()=>({inverse:()=>({})}),setPointerCapture:vi.fn(),releasePointerCapture:vi.fn()});
  fireEvent.pointerDown(screen.getByRole('button',{name:'Chọn cạnh 1'}),{clientX:5,clientY:15,button:0});
  fireEvent.pointerUp(canvas,{clientX:5,clientY:15,button:0});
  expect(screen.getByText('Đang chọn Cạnh 1 (T1)')).toBeInTheDocument();
  expect(screen.getByLabelText('Độ dài cạnh đang chọn (m)')).toHaveValue(10);
  fireEvent.click(screen.getByRole('button',{name:'+1 m'}));
  expect(screen.getByLabelText('Độ dài cạnh đang chọn (m)')).toHaveValue(11);
  expect(screen.getByText('T1 · 11.00 m')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Chiều dài cạnh (m)'),{target:{value:'14'}});
  fireEvent.click(screen.getByRole('button',{name:'Cập nhật độ dài cạnh'}));
  expect(screen.getByText('T1 · 14.00 m')).toBeInTheDocument();
  expect(screen.getByText('T3 · 14.00 m')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Song song 2D & 3D'}));
  expect(screen.getByText('Mô hình thử')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Lưu bản nháp'}));
  await waitFor(()=>expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({layout:expect.objectContaining({points:[{x:0,y:0},{x:14,y:0},{x:14,y:8},{x:0,y:8}]})})));
});
it('appends a downward segment using negative angle without failing coordinate bounds',()=>{
  open();
  fireEvent.change(screen.getByLabelText('Chiều dài cạnh (m)'),{target:{value:'5'}});
  fireEvent.change(screen.getByLabelText('Góc cạnh (độ)'),{target:{value:'-90'}});
  fireEvent.click(screen.getByRole('button',{name:'Thêm cạnh theo kích thước'}));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('T1 · 5.00 m')).toBeInTheDocument();
});
it('opens the draft slot linked from its storage location',()=>{
  mocks.stored=structuredClone(positionedLayout);
  mocks.stored.zones![0].slots[0].locationId='1'.repeat(24);
  render(<MemoryRouter initialEntries={['/warehouses/wh/design?slotId=s']}><Routes><Route path="/warehouses/:id/design" element={<Warehouse3DPage/>}/></Routes></MemoryRouter>);
  expect(screen.getByLabelText('Chọn ô')).toHaveValue('s');
  expect(screen.getByRole('link',{name:'Xem vị trí lưu trữ'})).toHaveAttribute('href','/warehouses/locations/'+'1'.repeat(24));
});
