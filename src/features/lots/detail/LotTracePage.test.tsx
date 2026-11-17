import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LotTracePage } from './LotTracePage';
const query=vi.hoisted(()=>vi.fn());vi.mock('../api/lotsApi',()=>({useGetLotMovementsQuery:query}));
const mount=()=>render(<MemoryRouter initialEntries={['/lots/b1/trace']}><Routes><Route path="/lots/:id/trace" element={<LotTracePage/>}/></Routes></MemoryRouter>);
beforeEach(()=>query.mockReturnValue({data:{data:{items:[{id:'m1',sourceType:'purchase_receipts',sourceId:'gr1',occurredAt:'2026-11-06',quantityBase:'9007199254740993',fromAfter:null,toAfter:'9007199254740993'}],total:1}}}));
it('reads native embedded movements without rounding quantities',()=>{mount();expect(screen.getByText('purchase_receipts')).toBeInTheDocument();expect(screen.getAllByText('9007199254740993')).toHaveLength(2);expect(query).toHaveBeenCalledWith({lotId:'b1',page:1,limit:20});});
it('shows authorization or network failure without fabricated history',()=>{query.mockReturnValue({error:{status:403}});mount();expect(screen.getByText(/Không tải được lịch sử/)).toBeInTheDocument();expect(screen.queryByText('purchase_receipts')).not.toBeInTheDocument();});
