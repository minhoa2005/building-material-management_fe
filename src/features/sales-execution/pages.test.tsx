vi.mock('@shared/components/ExcelExportButton', () => ({ ExcelExportButton: () => null }));
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Form, Input } from '@shared/ui';
import { ActionForm, SalesOrdersPage, SalesOrderPage } from './pages';
const mocks = vi.hoisted(() => ({ send: vi.fn(), list: vi.fn(), document: vi.fn() }));
vi.mock('./api', () => ({ useExecutionCommandMutation: () => [mocks.send, { isLoading: false }], useExecutionListQuery: mocks.list, useExecutionDocumentQuery: mocks.document, useSalesExecutionOptionsQuery: () => ({}), useLazySalesEvidenceQuery: () => [vi.fn(), {}], useSalesSourceUploadMutation: vi.fn() }));
vi.mock('@shared/hooks/useCurrentRole', () => ({ useHasPermission: () => true }));
beforeEach(() => { vi.clearAllMocks(); mocks.list.mockReturnValue({ data: { items: [], total: 0 }, isLoading: false, refetch: vi.fn() }); });
describe('connected sales workspace', () => {
    it('shows real downstream document history on the sales order', () => {
        mocks.document.mockReturnValue({data:{id:'so',documentNo:'SO-SERVER',version:1,workflowStatus:'OPEN',header:{},items:[],goodsIssues:[{id:'gi',documentNo:'GI-FROM-API',workflowStatus:'PICKED',items:[]}],failedDeliveryReceipts:[{id:'return',documentNo:'FD-FROM-API',workflowStatus:'POSTED',items:[]}],deliveryConfirmations:[]}});
        render(<MemoryRouter><SalesOrderPage /></MemoryRouter>);
        expect(screen.getByText(/GI-FROM-API/)).toBeInTheDocument();
        expect(screen.getByText(/FD-FROM-API/)).toBeInTheDocument();
    });
    it('renders only API documents and an empty list has no demo orders', () => {
        const { rerender } = render(<MemoryRouter><SalesOrdersPage /></MemoryRouter>);
        expect(screen.queryByText('DH-2026-001')).not.toBeInTheDocument();
        mocks.list.mockReturnValue({ data: { items: [{ id: 'server-id', documentNo: 'SO-FROM-SERVER', workflowStatus: 'OPEN', createdAt: '2026-11-09T00:00:00Z' }], total: 1 }, isLoading: false, refetch: vi.fn() });
        rerender(<MemoryRouter><SalesOrdersPage /></MemoryRouter>);
        expect(screen.getByRole('link', { name: 'SO-FROM-SERVER' })).toHaveAttribute('href', '/orders/server-id');
    });
    it('retries an uncertain write with the original key, version and payload', async () => {
        mocks.send.mockReturnValueOnce({ unwrap: () => Promise.reject({ status: 'FETCH_ERROR' }) }).mockReturnValue({ unwrap: () => Promise.resolve({ id: 'done' }) });
        const done = vi.fn();
        render(<ActionForm title="Xác nhận" url="/picking-tasks/task/confirm" version={3} initial={{ qtyBase: '4' }} onDone={done}><Form.Item name="qtyBase" label="Lượng"><Input /></Form.Item></ActionForm>);
        fireEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
        await screen.findByText('Chưa xác định kết quả. Bấm lại để kiểm tra đúng thao tác vừa gửi.');
        fireEvent.change(screen.getByLabelText('Lượng'), { target: { value: '8' } });
        fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra / thử lại' }));
        await waitFor(() => expect(done).toHaveBeenCalledWith('done'));
        expect(mocks.send.mock.calls[1][0]).toEqual(mocks.send.mock.calls[0][0]);
        expect(mocks.send.mock.calls[1][0].body).toMatchObject({ expectedVersion: 3, qtyBase: '4' });
    });
    it('shows server rejection and permits a corrected command after definitive failure', async () => {
        mocks.send.mockReturnValueOnce({ unwrap: () => Promise.reject({ status: 409, data: { message: 'Phiên bản đã thay đổi' } }) }).mockReturnValue({ unwrap: () => Promise.resolve({ id: 'done' }) });
        render(<ActionForm title="Lưu" url="/sales-orders/so/update-remainder" version={2} initial={{ qtyBase: '1' }}><Form.Item name="qtyBase" label="Lượng"><Input /></Form.Item></ActionForm>);
        fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
        await screen.findByText('Phiên bản đã thay đổi');
        fireEvent.change(screen.getByLabelText('Lượng'), { target: { value: '2' } });
        fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
        await waitFor(() => expect(mocks.send).toHaveBeenCalledTimes(2));
        expect(mocks.send.mock.calls[1][0].body.idempotencyKey).not.toBe(mocks.send.mock.calls[0][0].body.idempotencyKey);
    });
});
