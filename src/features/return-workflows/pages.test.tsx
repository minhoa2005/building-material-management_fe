vi.mock('@shared/components/ExcelExportButton', () => ({ ExcelDocumentExportButton: () => null, ExcelExportButton: () => null }));
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkflowDetailPage, WorkflowListPage } from './pages';
import { WorkflowCreatePage } from './create';
import { commandLimit } from './commandQuantities';
import type { WorkflowDocument } from './api';
const state = vi.hoisted(() => ({ calls: [] as Record<string, unknown>[], role: 'warehouse', document: {} as WorkflowDocument, error: undefined as unknown, items: [] as WorkflowDocument[] }));
vi.mock('@shared/hooks', () => ({ useCurrentRole: () => state.role }));
vi.mock('./api', () => ({
  useWorkflowListQuery: (args: Record<string, unknown>) => { state.calls.push(args); return { data: { items: state.items, total: 60 }, error: state.error, refetch: vi.fn() }; },
  useWorkflowDetailQuery: () => ({ data: state.error ? undefined : state.document, error: state.error, refetch: vi.fn() }),
  useWorkflowOptionsQuery: () => ({ data: { warehouses: [], locations: [], lots: [], parties: [], sourceDocuments: [], sourceLines: [], balances: [], accounts: [], conversions: [], permissions: state.role === 'warehouse' ? ['customer_return:inspect', 'customer_return:post', 'defect:create', 'defect:execute', 'supplier_return:create', 'supplier_return:dispatch'] : state.role === 'sales' ? ['customer_return:accept', 'customer_return:create'] : state.role === 'owner' ? ['defect:approve', 'customer_return:approve_exception'] : ['supplier_return:record_agreement', 'supplier_return:close'] } }),
  useWorkflowCommandMutation: () => [vi.fn(), { isLoading: false }],
  useLazyWorkflowEvidenceQuery: () => [vi.fn()],
  useWorkflowTraceQuery: () => ({}),
  useWorkflowLookupQuery: () => ({ currentData: { items: [], total: 0 } }),
}));
function detail(resource: 'customer-returns' | 'supplier-returns', search = '') {
  return render(<MemoryRouter initialEntries={[`/records/test${search}`]}><Routes><Route path="/records/:id" element={<WorkflowDetailPage resource={resource} />} /></Routes></MemoryRouter>);
}
describe('API return workflow screens', () => {
  beforeEach(() => { state.calls = []; state.role = 'warehouse'; state.error = undefined; state.document = { _id: 'test', documentNo: 'CR-API-01', documentKind: 'CUSTOMER_RETURN', workflowStatus: 'OPEN', version: 1, lines: [], evidence: [] }; state.items = [state.document]; });
  afterEach(cleanup);
  it('uses a goods issue directly and allows a customer name when the source has none', () => {
    state.role = 'sales';
    render(<MemoryRouter><WorkflowCreatePage resource="customer-returns" /></MemoryRouter>);
    expect(screen.getByText(/chỉ hiện phiếu xuất bán độc lập/i)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Tên khách hàng' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Khách hàng của đơn nguồn')).not.toBeInTheDocument();
    expect(screen.getByText('Kho xử lý')).toBeInTheDocument();
  });
  it('shows server records and creates links using the real document identity', () => {
    render(<MemoryRouter><WorkflowListPage resource="customer-returns" /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'CR-API-01' })).toHaveAttribute('href', '/returns/test');
    expect(screen.queryByRole('button', { name: 'Tạo hồ sơ' })).not.toBeInTheDocument();
  });
  it('keeps API errors visible instead of substituting demo records', () => {
    state.error = { status: 404, data: { message: 'Outside warehouse scope' } }; detail('customer-returns');
    expect(screen.getByText('Outside warehouse scope')).toBeInTheDocument();
    expect(screen.queryByText('CR-API-01')).not.toBeInTheDocument();
  });
  it('warehouse inspects an open CR and cannot make a commercial decision', () => {
    detail('customer-returns');
    expect(screen.getByRole('button', { name: 'Ghi nhận kiểm tra' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Chấp nhận / từ chối trả hàng' })).not.toBeInTheDocument();
  });
  it('opens customer inspection as a full-page form with the saved lot and carton conversion', () => {
    state.document.header = { intakeMode: 'DIRECT' };
    state.document.lines = [
      { _id: 'line-1', productId: 'product-1', qtyBase: '5', productNameSnapshot: 'Gạch mẫu', lotCode: 'LOT-01', baseUnitsPerPackage: '4', baseUnitSnapshot: 'Viên' },
    ];
    detail('customer-returns');
    expect(screen.getByText('Kiểm hàng trả').closest('[aria-current]')).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('Quyết định trả hàng')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Ghi nhận kiểm tra' }));
    expect(screen.getByRole('heading', { name: 'Kiểm hàng khách trả' })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Gạch mẫu.*LOT-01/ })).toBeInTheDocument();
    expect(screen.getByText('1 thùng = 4 viên')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Về đề nghị trả hàng' }));
    expect(screen.getByRole('button', { name: 'Ghi nhận kiểm tra' })).toBeInTheDocument();
  });
  it('keeps the inspection form out of a direct URL without the inspection permission', () => {
    state.role = 'sales';
    detail('customer-returns', '?inspection=inspect');
    expect(screen.getByText('Không thể kiểm tra ở trạng thái hiện tại hoặc với quyền của tài khoản này.')).toBeInTheDocument();
    expect(screen.queryByText('Hàng hóa kiểm tra')).not.toBeInTheDocument();
  });
  it.each([
    { draft: 'PXNCC-01', bin: 'TRUNG-STOCK', ownerType: 'STORE', documentKind: 'GI_SUPPLIER_RETURN' },
    { draft: 'PXGH-01', bin: 'TRUNG-CUSTODY', ownerType: 'SUPPLIER', documentKind: 'CUSTODY_RELEASE' },
  ])('places the $draft posting controls and checked lines before handover details', ({ draft, bin, ownerType, documentKind }) => {
    state.document = {
      ...state.document, documentNo: 'ĐTNCC-TEST', workflowStatus: 'READY', documentKind: 'SUPPLIER_RETURN',
      header: { inspectionRequired: 'true' },
      lines: [{ _id: 'line-1', productId: 'product-1', qtyBase: '3', lotCode: 'LOT-01', sourceBinCode: bin,
        details: { ownerType }, progress: { requested: '3', agreed: '3', remaining: '3' } }],
      preDispatchInspections: [{ _id: 'check', status: 'CONFIRMED', note: 'Đã kiểm', evidenceIds: [],
        lines: [{ itemId: 'line-1', qtyBase: '3', condition: 'Đủ hàng' }] }],
      linkedDocuments: [{ relationCode: 'SUPPLIER_RETURN_DISPATCH', document: {
        _id: draft, documentNo: draft, documentKind, workflowStatus: 'DRAFT', version: 1,
      } }],
    };
    detail('supplier-returns', '?posting=dispatch');
    const toolbar = screen.getByRole('group', { name: 'Thao tác xuất kho' });
    expect(within(toolbar).getByRole('button', { name: 'Lưu nháp phiếu xuất' })).toBeEnabled();
    expect(within(toolbar).getByRole('button', { name: 'Xuất kho' })).toBeEnabled();
    const table = screen.getByRole('table');
    expect(within(table).getByText(bin)).toBeInTheDocument();
    expect(within(table).getByText('LOT-01')).toBeInTheDocument();
    expect(toolbar.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(table.compareDocumentPosition(screen.getByRole('textbox', { name: 'Người thực nhận bàn giao' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(table.compareDocumentPosition(screen.getByRole('combobox', { name: 'Bằng chứng của chứng từ' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(within(toolbar).getByRole('button', { name: 'Xuất kho' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('shows customer return reasons to reviewers', () => {
    state.document.lines = [{ _id: 'line-1', productId: 'product-1', productNameSnapshot: 'Gạch mẫu', qtyBase: '1', baseUnitSnapshot: 'Viên', details: { reason: 'Khách trả do sai màu' } }];
    detail('customer-returns');
    expect(screen.getByRole('columnheader', { name: 'Lý do trả' })).toBeInTheDocument();
    expect(screen.getByText('Khách trả do sai màu')).toBeInTheDocument();
  });
  it('Sales decides an inspected CR; an Owner cannot override an excluded assessment', () => {
    state.role = 'sales'; state.document.workflowStatus = 'INSPECTED'; detail('customer-returns');
    expect(screen.getByRole('button', { name: 'Chấp nhận / từ chối trả hàng' })).toBeInTheDocument(); cleanup();
    state.role = 'owner'; state.document.assessments = [{ returnLineId: 'line', damageCause: 'CUSTOMER', eligibilityStatus: 'INELIGIBLE', assessmentReason: 'Customer damage' }]; detail('customer-returns');
    expect(screen.queryByRole('button', { name: 'Phê duyệt ngoại lệ' })).not.toBeInTheDocument();
  });
  it('offers an Owner decision for an eligible line alongside a refused line', () => {
    state.role = 'owner';
    state.document.workflowStatus = 'INSPECTED';
    state.document.assessments = [
      { returnLineId: 'eligible', damageCause: 'SUPPLIER', eligibilityStatus: 'CASE_REVIEW', assessmentReason: 'In scope' },
      { returnLineId: 'refused', damageCause: 'CUSTOMER', eligibilityStatus: 'INELIGIBLE', assessmentReason: 'Excluded' },
    ];
    detail('customer-returns');
    expect(screen.getByRole('button', { name: 'Phê duyệt ngoại lệ' })).toBeInTheDocument();
    const eligible = { _id: 'eligible', productId: 'product-1', qtyBase: '4' };
    const refused = { ...eligible, _id: 'refused' };
    expect(commandLimit('exception-decision', 'customer-returns', eligible, state.document)).toBe('4');
    expect(commandLimit('exception-decision', 'customer-returns', refused, state.document)).toBe('0');
    expect(commandLimit('decision', 'customer-returns', eligible, state.document)).toBe('0');
  });
  it('supplier agreement belongs to Accountant and has no Owner approval action', () => {
    state.document.workflowStatus = 'AGREEMENT_PENDING'; state.role = 'accountant'; detail('supplier-returns');
    expect(screen.getByRole('button', { name: 'Xác minh thỏa thuận NCC' })).toBeInTheDocument(); cleanup();
    state.role = 'owner'; detail('supplier-returns');
    expect(screen.queryByRole('button', { name: 'Xác minh thỏa thuận NCC' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Duyệt / từ chối xử lý' })).not.toBeInTheDocument();
  });
  it('can finish dispatch on an older acknowledged request with an agreed remainder', () => {
    state.document.workflowStatus = 'ACKNOWLEDGED';
    state.document.lines = [{ _id: 'line', productId: 'product-1', qtyBase: '10', progress: { requested: '10', agreed: '10', dispatched: '6', acknowledged: '6', remaining: '4' } }];
    detail('supplier-returns');
    expect(screen.getByRole('button', { name: 'Ghi nhận thực xuất trả NCC' })).toBeInTheDocument();
  });
  it('only offers supplier return closure after all agreed quantities are dispatched and accepted', () => {
    state.role = 'accountant'; state.document.workflowStatus = 'AGREEMENT_PENDING';
    state.document.lines = [{ _id: 'line-1', productId: 'product-1', qtyBase: '5', progress: { requested: '5', remaining: '5', agreed: '5', dispatched: '0', acknowledged: '0' } }];
    detail('supplier-returns');
    expect(screen.queryByRole('button', { name: 'Đối chiếu và đóng phiếu' })).not.toBeInTheDocument(); cleanup();

    state.document.workflowStatus = 'ACKNOWLEDGED';
    state.document.lines[0].progress = { requested: '5', remaining: '0', agreed: '5', dispatched: '5', acknowledged: '0' };
    detail('supplier-returns');
    expect(screen.queryByRole('button', { name: 'Đối chiếu và đóng phiếu' })).not.toBeInTheDocument(); cleanup();

    state.document.lines[0].progress = { requested: '5', remaining: '0', agreed: '5.0', dispatched: '5', acknowledged: '5.00' };
    detail('supplier-returns');
    expect(screen.getByRole('button', { name: 'Đối chiếu và đóng phiếu' })).toBeInTheDocument();
    cleanup();

    state.document.workflowStatus = 'DISPATCHED';
    detail('supplier-returns');
    expect(screen.getByRole('button', { name: 'Đối chiếu và đóng phiếu' })).toBeInTheDocument();
    cleanup();

    state.document.lines[0].progress = { requested: '5', remaining: '0', dispatched: '0', acknowledged: '0' };
    detail('supplier-returns');
    expect(screen.getByRole('button', { name: 'Xác minh thỏa thuận NCC' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đối chiếu và đóng phiếu' })).not.toBeInTheDocument();
  });

  it('combines status tabs with server search and resets pagination when changing status', async () => {
    render(<MemoryRouter><WorkflowListPage resource="customer-returns" /></MemoryRouter>);
    const input = screen.getByPlaceholderText('Tìm theo mã đề nghị khách trả hàng hoặc ghi chú');
    fireEvent.change(input, { target: { value: 'CR-API' } });
    fireEvent.click(screen.getByRole('listitem', { name: '2' }));
    await waitFor(() => expect(state.calls.at(-1)).toMatchObject({ page: 2, search: 'CR-API' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Đã kiểm tra' }));
    expect(state.calls.at(-1)).toMatchObject({ page: 1, search: 'CR-API', filters: { status: 'INSPECTED' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Tất cả' }));
    expect(state.calls.at(-1)).toMatchObject({ page: 1, search: 'CR-API', filters: {} });
    fireEvent.click(screen.getByRole('button', { name: /Xóa bộ lọc/ }));
    expect(input).toHaveValue('');
    expect(state.calls.at(-1)).toEqual({ resource: 'customer-returns', page: 1, filters: {} });
  });

  it('combines inline and additional filters with status tabs and clears them together', () => {
    render(<MemoryRouter><WorkflowListPage resource="defects" /></MemoryRouter>);
    fireEvent.mouseDown(screen.getByLabelText('Nguồn'));
    fireEvent.click(screen.getByText('Kiểm kê'));
    expect(state.calls.at(-1)).toMatchObject({ page: 1, filters: { sourceKind: 'STOCKTAKE' } });
    const more = screen.getByRole('button', { name: /Bộ lọc khác/ });
    fireEvent.click(more);
    expect(more).toHaveAttribute('aria-expanded', 'true');
    fireEvent.mouseDown(screen.getByLabelText('Chứng cứ'));
    fireEvent.click(screen.getByText('Có', { exact: true }));
    fireEvent.click(more);
    fireEvent.click(screen.getByRole('tab', { name: 'Đang mở' }));
    expect(state.calls.at(-1)).toMatchObject({ page: 1, filters: { sourceKind: 'STOCKTAKE', hasEvidence: 'yes', status: 'OPEN' } });
    expect(screen.queryByLabelText('Bộ lọc đang áp dụng')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Xóa bộ lọc/ }));
    expect(state.calls.at(-1)).toMatchObject({ page: 1, filters: {} });
    expect(screen.getAllByRole('tab', { selected: true })[0]).toHaveTextContent('Tất cả');
  });

  it('keeps history available in the document tabs', async () => {
    state.document.history = [{ eventAt: '2026-11-12T12:00:00Z', action: 'CREATED', details: 'Original request' }];
    detail('customer-returns');
    fireEvent.click(screen.getByRole('tab', { name: 'Lịch sử (1)' }));
    expect(await screen.findByText(/Original request/)).toBeInTheDocument();
  });

});
