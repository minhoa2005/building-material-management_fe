import { cleanup, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { baseApi } from '@shared/lib';
import { server } from '../../../test/msw/server';
const fixture={_id:'receipt1',documentNo:'GR-NEW-1',workflowStatus:'POSTED',version:2,header:{purchaseOrderId:'po1'},lines:[{_id:'line1',productNameSnapshot:'Gạch đã nhận',enteredQty:'5',qtyBase:'20',details:{qualityCode:'GOOD'}}]};
afterEach(()=>{cleanup();localStorage.clear();});
function renderWithStore(element:React.ReactNode){const store=configureStore({reducer:{[baseApi.reducerPath]:baseApi.reducer},middleware:g=>g().concat(baseApi.middleware)});return render(<Provider store={store}><MemoryRouter initialEntries={['/receipts/receipt1']}><Routes><Route path='/receipts/:id' element={element}/></Routes></MemoryRouter></Provider>);}
import { ReceiptsListPage } from './ReceiptsListPage';
it('reads real purchase GR list and ignores old local receipt data',async()=>{
 localStorage.setItem('tile_erp_goods_receipts',JSON.stringify([{code:'OLD-DEMO-RECEIPT'}]));
 server.use(http.get('*/goods-receipts/purchase',()=>HttpResponse.json({success:true,data:{items:[fixture],total:1}})));
 server.use(http.get('*/goods-receipts/transfer',()=>HttpResponse.json({success:true,data:{items:[],total:0}})));
 renderWithStore(<ReceiptsListPage/>);expect(await screen.findByText('GR-NEW-1')).toBeInTheDocument();
 expect(screen.queryByText('OLD-DEMO-RECEIPT')).not.toBeInTheDocument();expect(screen.getByRole('link',{name:'Xem phiếu nhập'})).toHaveAttribute('href','/receipts/receipt1');
});
it('reports API failure instead of falling back to local receipts',async()=>{
 server.use(http.get('*/goods-receipts/purchase',()=>HttpResponse.json({message:'Unavailable'},{status:500})));
 server.use(http.get('*/goods-receipts/transfer',()=>HttpResponse.json({success:true,data:{items:[],total:0}})));
 renderWithStore(<ReceiptsListPage/>);expect(await screen.findByText('Không tải được phiếu nhập mua')).toBeInTheDocument();
});
