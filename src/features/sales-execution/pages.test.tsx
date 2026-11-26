vi.mock('@shared/components/ExcelExportButton', () => ({ ExcelDocumentExportButton: () => null, ExcelExportButton: () => null }));
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Form, Input } from '@shared/ui';
import { ActionForm, CreateSalesOrderPage, SalesOrdersPage, SalesOrderPage } from './pages';
import { DeliveryPlanFields } from './DeliveryPlanFields';
const mocks = vi.hoisted(() => ({ send: vi.fn(), list: vi.fn(), document: vi.fn(), options: vi.fn() }));
vi.mock('@shared/api/documentCommandApi', () => ({ useDocumentCommandMutation: () => [mocks.send, { isLoading: false }] }));
vi.mock('./api', () => ({ useExecutionListQuery: mocks.list, useExecutionDocumentQuery: mocks.document, useSalesExecutionOptionsQuery: mocks.options, useLazySalesEvidenceQuery: () => [vi.fn(), {}], useSalesSourceUploadMutation: vi.fn() }));
vi.mock('@shared/hooks/useCurrentRole', () => ({ useHasPermission: () => true }));
beforeEach(() => { vi.clearAllMocks(); mocks.options.mockReturnValue({}); mocks.list.mockReturnValue({ data: { items: [], total: 0 }, isLoading: false, refetch: vi.fn() }); });
afterEach(cleanup);

describe('connected sales workspace', () => {
    it('allows multiple planned delivery dates and keeps at least one delivery', () => {
        render(<Form initialValues={{ deliveries: [{ lines: [{}] }] }}><DeliveryPlanFields warehouses={[]} /></Form>);
        expect(screen.getByLabelText('Ngày giao dự kiến')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Bỏ lần giao' })).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: 'Thêm lần giao' }));
        expect(screen.getAllByLabelText('Ngày giao dự kiến')).toHaveLength(2);
        fireEvent.click(screen.getAllByRole('button', { name: 'Bỏ lần giao' })[1]);
        expect(screen.getAllByLabelText('Ngày giao dự kiến')).toHaveLength(1);
    });
    it('shows the schedule on a new order and uses its cancellation flow', () => {
        mocks.document.mockReturnValue({ data: { id: 'so', documentNo: 'SO-1', version: 1, workflowStatus: 'OPEN', header: {}, items: [],
            deliverySchedule: { documentNo: 'LG-1', deliveries: [{ id: 'd', seq: 1, plannedOn: '2026-12-01T00:00:00Z', warehouseName: 'Kho A', status: 'PLANNED' }] } } });
        render(<MemoryRouter><SalesOrderPage /></MemoryRouter>);
        expect(screen.getByText(/Lịch giao dự kiến, LG-1/)).toBeInTheDocument();
        expect(screen.getByText(/Kho A, Dự kiến/)).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'Lập phiếu xuất kho' })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Hủy đơn và lịch giao' }));
        expect(screen.getByLabelText('Lý do hủy')).toBeInTheDocument();
    });
    it('shows the shortage note recorded when stock was short at creation', () => {
        mocks.document.mockReturnValue({ data: { id: 'so', documentNo: 'SO-1', version: 1, workflowStatus: 'OPEN', header: {}, items: [], note: 'Chưa đủ hàng khả dụng khi tạo, cần bổ sung hàng: lần giao 1 thiếu 135' } });
        render(<MemoryRouter><SalesOrderPage /></MemoryRouter>);
        expect(screen.getByText(/cần bổ sung hàng: lần giao 1 thiếu 135/)).toBeInTheDocument();
    });
    const progressDoc = (over: Record<string, unknown> = {}) => ({ id: 'so', documentNo: 'SO-1', version: 3, workflowStatus: 'OPEN', header: { customerName: 'Anh Bình', customerPhone: '0901' },
        items: [{ _id: 'line1', productId: 'p1', lotId: 'lot1', productNameSnapshot: 'Gạch 60x60', enteredUnit: 'CARTON', enteredQty: '10', baseUnitsPerUnit: '4', qtyBase: '40', unitSellingPrice: '500000', details: {} }],
        deliverySchedule: { documentNo: 'LG-1', deliveries: [{ id: 'd1', seq: 1, plannedOn: '2026-12-01T00:00:00+07:00', warehouseId: 'w1', warehouseName: 'Kho 1', status: 'PLANNED', lines: [{ soLineId: 'line1', qtyBase: '40' }] }] },
        lineProgress: [{ lineId: 'line1', lineNo: 1, productId: 'p1', lotId: 'lot1', lotCode: 'LOT-A', productName: 'Gạch 60x60', baseUnit: 'viên', enteredUnit: 'Thùng', baseUnitsPerUnit: '4',
            orderedQtyBase: '40', issuedQtyBase: '8', returnedUndeliveredQtyBase: '0', deliveredQtyBase: '8', cancelledQtyBase: '0', remainingQtyBase: '32', reservedQtyBase: '12', availableQtyBase: '0', shortageQtyBase: '20',
            issues: [{ id: 'gi1', documentNo: 'PX-1', workflowStatus: 'POSTED', qtyBase: '8' }] }],
        references: [], canEdit: true, ...over });
    it('shows delivered quantity from referencing goods issues and the lot shortage', () => {
        mocks.document.mockReturnValue({ data: progressDoc({ references: [{ type: 'sales_goods_issues', label: 'Phiếu xuất kho', id: 'gi1', documentNo: 'PX-1', workflowStatus: 'POSTED', path: '/goods-issues/gi1' }], canEdit: false }) });
        render(<MemoryRouter><SalesOrderPage /></MemoryRouter>);
        const table = screen.getByRole('region', { name: 'Tiến độ giao và tồn kho' });
        expect(table).toHaveTextContent('2 Thùng');
        expect(table).toHaveTextContent('8 viên');
        expect(screen.getAllByRole('link', { name: 'PX-1' })[0]).toHaveAttribute('href', '/goods-issues/gi1');
        expect(screen.getByText(/Gạch 60x60, lô LOT-A: thiếu 5 Thùng \(20 viên\)/)).toBeInTheDocument();
        expect(screen.getByText('Đã có chứng từ tham chiếu nên yêu cầu bị khóa sửa.')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Sửa yêu cầu' })).not.toBeInTheDocument();
    });
    it('edits an unreferenced request and resends lines and the delivery plan', async () => {
        mocks.options.mockReturnValue({ data: { units: [{ code: 'CARTON', name: 'Thùng', isCarton: true }], products: [{ id: 'p1', sku: 'G60', name: 'Gạch 60x60' }], batches: [{ id: 'lot1', productId: 'p1', manufacturerLot: 'LOT-A' }], warehouses: [{ id: 'w1', code: 'K1', name: 'Kho 1' }] } });
        mocks.document.mockReturnValue({ data: progressDoc() });
        mocks.send.mockReturnValue({ unwrap: () => Promise.resolve({ data: { id: 'so' } }) });
        render(<MemoryRouter><SalesOrderPage /></MemoryRouter>);
        fireEvent.click(screen.getByRole('button', { name: 'Sửa yêu cầu' }));
        fireEvent.change(screen.getByLabelText('Số lượng 1'), { target: { value: '12' } });
        fireEvent.change(screen.getByLabelText('Lý do sửa'), { target: { value: 'Khách đổi số lượng' } });
        fireEvent.click(screen.getByRole('button', { name: 'Sửa yêu cầu mua hàng của khách' }));
        await waitFor(() => expect(mocks.send).toHaveBeenCalled());
        const body = mocks.send.mock.calls[0][0].body;
        expect(mocks.send.mock.calls[0][0].url).toBe('/sales-orders/so/update');
        expect(body).toMatchObject({ expectedVersion: 3, reason: 'Khách đổi số lượng', header: { customerName: 'Anh Bình', customerPhone: '0901' },
            lines: [{ lineId: 'line1', quantity: '12', unitSellingPrice: '500000' }],
            deliveries: [{ id: 'd1', warehouseId: 'w1', plannedOn: '2026-11-30T17:00:00.000Z', lines: [{ lineKey: 'line1', quantity: '12' }] }] });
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
    it('creates a request from slip-style input: customer, lines with lot and price, and a delivery date', async () => {
        mocks.options.mockReturnValue({ data: { products: [{ id: 'p1', sku: 'G1', name: 'Gạch lát Granite', baseUnit: 'Viên' }], units: [{ id: 'u1', code: 'PIECE', name: 'Viên', isCarton: false }, { id: 'u2', code: 'CARTON', name: 'Thùng', isCarton: true }], batches: [{ id: 'b1', productId: 'p1', manufacturerLot: 'LOT-A', piecesPerCarton: 6 }], warehouses: [{ id: 'w1', code: 'K1', name: 'Kho 1' }] } });
        mocks.send.mockReturnValue({ unwrap: () => Promise.resolve({ id: 'so1' }) });
        render(<MemoryRouter><CreateSalesOrderPage /></MemoryRouter>);
        expect(screen.queryByText(/Chứng từ gốc|Ngày cần hàng/)).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Tên khách hàng'), { target: { value: 'Khách lẻ' } });
        fireEvent.change(screen.getByLabelText('Số điện thoại'), { target: { value: '0912384299' } });
        fireEvent.change(screen.getByLabelText('Địa chỉ (không bắt buộc)'), { target: { value: 'Hà Nội' } });
        fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Hàng hóa 1' }).parentElement!);
        fireEvent.click(await screen.findByText('G1 - Gạch lát Granite'));
        await waitFor(() => expect(screen.getByRole('combobox', { name: 'Lô 1' })).toBeEnabled());
        fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Lô 1' }).parentElement!);
        fireEvent.click(await screen.findByText('LOT-A'));
        fireEvent.change(screen.getByLabelText('Số lượng 1'), { target: { value: '80' } });
        fireEvent.change(screen.getByLabelText('Đơn giá 1'), { target: { value: '155000' } });
        fireEvent.change(screen.getByLabelText('Ngày giao dự kiến'), { target: { value: '2026-12-01' } });
        fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho giao' }).parentElement!);
        fireEvent.click(await screen.findByText('K1, Kho 1'));
        expect(await screen.findAllByText(/12\.400\.000/)).not.toHaveLength(0);
        fireEvent.click(screen.getAllByRole('button', { name: 'Tạo yêu cầu mua hàng của khách' }).pop()!);
        await waitFor(() => expect(mocks.send).toHaveBeenCalledTimes(1));
        expect(mocks.send.mock.calls[0][0].body).toMatchObject({ customerName: 'Khách lẻ', customerPhone: '0912384299', deliveryAddress: 'Hà Nội', currencyCode: 'VND', lines: [{ enteredUnit: 'CARTON', sourceLineKey: '1', productId: 'p1', lotId: 'b1', quantity: '80', unitSellingPrice: '155000' }],
            deliveries: [{ warehouseId: 'w1', lines: [{ lineKey: '1', quantity: '80' }] }] });
        expect(mocks.send.mock.calls[0][0].body).not.toHaveProperty('evidenceReceipt');
    });
});
