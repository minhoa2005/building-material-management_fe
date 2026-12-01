vi.mock('@shared/components/ExcelExportButton', () => ({ ExcelDocumentExportButton: () => null, ExcelExportButton: () => null }));
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SalesOrderPage } from '@features/sales-execution/pages';
const mocks = vi.hoisted(() => ({ send: vi.fn(), list: vi.fn(), document: vi.fn(), options: vi.fn() }));
vi.mock('@shared/api/documentCommandApi', () => ({ useDocumentCommandMutation: () => [mocks.send, { isLoading: false }] }));
vi.mock('@features/sales-execution/api', () => ({ useExecutionListQuery: mocks.list, useExecutionDocumentQuery: mocks.document, useSalesExecutionOptionsQuery: mocks.options, useLazySalesEvidenceQuery: () => [vi.fn(), {}], useSalesSourceUploadMutation: vi.fn() }));
vi.mock('@shared/hooks/useCurrentRole', () => ({ useHasPermission: () => true }));
beforeEach(() => { vi.clearAllMocks(); mocks.options.mockReturnValue({}); mocks.list.mockReturnValue({ data: { items: [], total: 0 }, isLoading: false, refetch: vi.fn() }); });
afterEach(cleanup);

describe('connected sales workspace', () => {

    it('offers one return entry for a purchase request with multiple posted shipments', () => {
        mocks.document.mockReturnValue({ data: { id: 'order', documentNo: 'SO-1', version: 1, workflowStatus: 'OPEN', header: {}, items: [],
            lineProgress: [{ lineId: 'line', lineNo: 1, productName: 'Gạch', orderedQtyBase: '12', deliveredQtyBase: '8', remainingQtyBase: '4',
                reservedQtyBase: '0', availableQtyBase: '4', shortageQtyBase: '0', baseUnit: 'Viên', enteredUnit: 'Viên', baseUnitsPerUnit: '1',
                issues: ['PX-1', 'PX-2'].map(id => ({ id, documentNo: id, workflowStatus: 'POSTED', qtyBase: '4' })) }] } });
        render(<MemoryRouter initialEntries={['/orders/order']}><Routes><Route path="/orders/:id" element={<SalesOrderPage />} /></Routes></MemoryRouter>);
        expect(screen.getByRole('link', { name: 'Tạo đề nghị khách trả hàng' })).toHaveAttribute('href', '/returns/create?salesOrderId=order');
    });

    it('shows real downstream document history on the sales order', () => {
        mocks.document.mockReturnValue({data:{id:'so',documentNo:'SO-SERVER',version:1,workflowStatus:'OPEN',header:{},items:[],goodsIssues:[{id:'gi',documentNo:'GI-FROM-API',workflowStatus:'PICKED',items:[]}],failedDeliveryReceipts:[{id:'return',documentNo:'FD-FROM-API',workflowStatus:'POSTED',items:[]}],deliveryConfirmations:[]}});
        render(<MemoryRouter><SalesOrderPage /></MemoryRouter>);
        expect(screen.getByText(/GI-FROM-API/)).toBeInTheDocument();
        expect(screen.getByText(/FD-FROM-API/)).toHaveTextContent('nhập lại hàng chưa giao');
        expect(screen.getByRole('link', { name: 'Xem phiếu nhập' })).toHaveAttribute('href', '/receipts/return');
        expect(screen.queryByText(/giao thất bại/i)).not.toBeInTheDocument();
    });
    it('keeps retired delivery controls out of the sales order, including cancellation', () => {
        mocks.document.mockReturnValue({ data: { id: 'so', documentNo: 'SO-1', version: 1, workflowStatus: 'OPEN', header: {}, items: [],
            issueRequests: [{ id: 'wir', documentNo: 'WIR-OLD', items: [] }],
            outboundDeliveries: [{ id: 'od', documentNo: 'OD-OLD' }],
            reopenedSources: [{ receiptLineId: 'returned-line', receiptDocumentNo: 'RETURN-1', availableQtyBase: '4' }] } });
        render(<MemoryRouter><SalesOrderPage /></MemoryRouter>);
        expect(screen.getByRole('link', { name: 'Lập phiếu xuất kho' })).toBeInTheDocument();
        expect(screen.queryByText('WIR-OLD')).not.toBeInTheDocument();
        expect(screen.queryByText('OD-OLD')).not.toBeInTheDocument();
        expect(screen.queryByText(/Tạo lệnh giao|Tạo yêu cầu xuất/)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Hủy phần còn lại' }));
        expect(screen.getByLabelText('Nguồn hàng chưa giao đã nhập lại (nếu hủy phần này)')).toBeInTheDocument();
        expect(screen.queryByText(/giao thất bại/i)).not.toBeInTheDocument();
    });

});
