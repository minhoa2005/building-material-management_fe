vi.mock('@shared/components/ExcelExportButton', () => ({ ExcelDocumentExportButton: () => null, ExcelExportButton: () => null }));
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkflowDetailPage, WorkflowListPage } from '@features/return-workflows/pages';
import { WorkflowCreatePage } from '@features/return-workflows/create';
import { SupplierIssueWorkspace } from '@features/goods-issues/SupplierIssueWorkspace';
import type { GoodsIssue } from '@features/goods-issues/api';
import type { WorkflowDocument } from '@features/return-workflows/api';
const state = vi.hoisted(() => ({ calls: [] as Record<string, unknown>[], role: 'warehouse', document: {} as WorkflowDocument, error: undefined as unknown, items: [] as WorkflowDocument[], command: vi.fn(), getEvidence: vi.fn() }));
vi.mock('@shared/hooks', () => ({ useCurrentRole: () => state.role }));
vi.mock('@features/return-workflows/api', () => ({
  useWorkflowListQuery: (args: Record<string, unknown>) => { state.calls.push(args); return { data: { items: state.items, total: 60 }, error: state.error, refetch: vi.fn() }; },
  useWorkflowDetailQuery: () => ({ data: state.error ? undefined : state.document, currentData: state.error ? undefined : state.document, error: state.error, refetch: vi.fn() }),
  useWorkflowOptionsQuery: () => ({ data: { warehouses: [{ _id: 'wh1', name: 'Kho mẫu' }], locations: [], lots: [], parties: [], sourceDocuments: [], sourceLines: [], balances: [], accounts: [], conversions: [], permissions: state.role === 'warehouse' ? ['customer_return:inspect', 'customer_return:post', 'defect:create', 'defect:execute', 'supplier_return:create', 'supplier_return:dispatch'] : state.role === 'sales' ? ['customer_return:accept', 'customer_return:create'] : state.role === 'owner' ? ['defect:approve', 'customer_return:approve_exception'] : ['supplier_return:record_agreement', 'supplier_return:close'] } }),
  useWorkflowCommandMutation: () => [state.command, { isLoading: false }],
  useLazyReturnDraftReviewQuery: () => [vi.fn(), {}],
  useLazyWorkflowEvidenceQuery: () => [state.getEvidence, { isFetching: false }],
  useWorkflowTraceQuery: () => ({}),
  useWorkflowLookupQuery: () => ({ currentData: { items: [], total: 0 } }),
}));
function detail(resource: 'customer-returns' | 'supplier-returns', search = '') {
  return render(<MemoryRouter initialEntries={[`${resource === 'customer-returns' ? '/returns' : '/supplier-returns'}/test${search}`]}><Routes>
    <Route path={resource === 'customer-returns' ? '/returns/:id' : '/supplier-returns/:id'} element={<WorkflowDetailPage resource={resource} />} />
    <Route path={resource === 'customer-returns' ? '/returns/:id/edit' : '/supplier-returns/:id/edit'} element={<WorkflowDetailPage resource={resource} editDraft />} />
    <Route path="/goods-issues/PXGH-TEST" element={<p>Đã mở PXGH nháp</p>} />
  </Routes></MemoryRouter>);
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
  it.each([
    ['customer-returns', 'Ngày khách dự kiến mang hàng đến'],
    ['supplier-returns', 'Ngày dự kiến bàn giao'],
  ] as const)('rejects a past planned date when creating %s', async (resource, label) => {
    state.role = resource === 'customer-returns' ? 'sales' : 'warehouse';
    render(<MemoryRouter><WorkflowCreatePage resource={resource} /></MemoryRouter>);
    const input = screen.getByLabelText(label);
    fireEvent.change(input, { target: { value: '2000-01-01' } });
    expect(await screen.findByText('Ngày hẹn không được trước hôm nay.')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: '' } });
    await waitFor(() => expect(screen.queryByText('Ngày hẹn không được trước hôm nay.')).not.toBeInTheDocument());
  });
  it('shows server records and creates links using the real document identity', () => {
    render(<MemoryRouter><WorkflowListPage resource="customer-returns" /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'CR-API-01' })).toHaveAttribute('href', '/returns/test');
    expect(screen.queryByRole('button', { name: 'Tạo hồ sơ' })).not.toBeInTheDocument();
  });
  it.each(['customer-returns', 'supplier-returns', 'failed-deliveries', 'defects'] as const)('filters %s by warehouse and resets the filter', (resource) => {
    render(<MemoryRouter><WorkflowListPage resource={resource} /></MemoryRouter>);
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho' }));
    fireEvent.click(screen.getByText('Kho mẫu', { exact: true }));
    expect(state.calls.at(-1)).toMatchObject({ resource, page: 1, filters: { warehouseId: 'wh1' } });
    fireEvent.click(screen.getByRole('button', { name: /Xóa bộ lọc/ }));
    expect(state.calls.at(-1)).toMatchObject({ page: 1, filters: {} });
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
    state.document.header = { intakeMode: 'DIRECT', arrivalMode: 'MULTIPLE' };
    state.document.lines = [
      { _id: 'line-1', productId: 'product-1', qtyBase: '5', productNameSnapshot: 'Gạch mẫu', lotCode: 'LOT-01', baseUnitsPerPackage: '4', baseUnitSnapshot: 'Viên' },
    ];
    detail('customer-returns');
    expect(screen.getByText('Đang mở', { exact: true })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Chấp nhận trả hàng' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ghi nhận kiểm tra' }));
    expect(screen.getByRole('heading', { name: 'Kiểm hàng khách trả' })).toBeInTheDocument();
    expect(screen.getByText('Thông tin chung')).toBeInTheDocument();
    expect(screen.getByText('Theo dõi tình trạng')).toBeInTheDocument();
    expect(screen.getByText('Chi tiết kiểm hàng')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Đơn vị kiểm hàng dòng 1' })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Gạch mẫu.*LOT-01/ })).toBeInTheDocument();
    expect(screen.getByText('1 thùng = 4 viên')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Về đề nghị trả hàng' }));
    expect(screen.getByRole('button', { name: 'Ghi nhận kiểm tra' })).toBeInTheDocument();
  });
  it('links a saved customer inspection only to its own receipt in the action toolbar', () => {
    state.document = {
      ...state.document,
      inspections: [
        { _id: 'first-check', returnVersion: 2, returnLineId: 'line', portions: [] },
        { _id: 'second-check', returnVersion: 5, returnLineId: 'line', portions: [] },
      ],
      linkedDocuments: ['first', 'second'].map(batch => ({
        relationCode: 'CUSTOMER_RETURN',
        document: { _id: batch + '-receipt', documentNo: 'PNKT-' + batch, documentKind: 'CUSTOMER_RETURN', workflowStatus: 'POSTED', version: 1 },
        lines: [{ _id: batch + '-line', productId: 'p', qtyBase: '1', inspectionId: batch + '-check' }],
      })),
    };
    detail('customer-returns');
    fireEvent.click(screen.getByText('Chứng từ liên quan (4)', { exact: true }));
    const secondBatch = screen.getByText('Đợt 2', { exact: true }).closest('tr')!;
    expect(within(secondBatch).getByText(/PNKT-second/)).toHaveAttribute('href', '/receipts/second-receipt?kind=CUSTOMER_RETURN');
    expect(within(secondBatch).queryByText(/PNKT-first/)).not.toBeInTheDocument();
    cleanup();
    detail('customer-returns', '?inspectionRecord=second-check');
    expect(screen.getByRole('link', { name: 'Phiếu nhập' })).toHaveAttribute('href', '/receipts/second-receipt?kind=CUSTOMER_RETURN');
    expect(screen.queryByRole('link', { name: 'PNKT-first' })).not.toBeInTheDocument();
  });
  it('preserves inspection entries when an evidence upload refreshes the document version', () => {
    state.document = { ...state.document, header: { intakeMode: 'DIRECT', arrivalMode: 'MULTIPLE' }, arrivalLineIds: ['arrival'],
      lines: [{ _id: 'arrival', productId: 'p', qtyBase: '4', baseUnitSnapshot: 'Viên' }] };
    const page = () => <MemoryRouter initialEntries={['/records/test?inspection=inspect']}><Routes>
      <Route path="/records/:id" element={<WorkflowDetailPage resource="customer-returns" />} />
    </Routes></MemoryRouter>;
    const view = render(page());
    const quantity = () => view.container.querySelector('input[inputmode="decimal"]')!;
    const note = () => screen.getByRole('textbox', { name: 'Lý do / ghi chú' });
    fireEvent.change(quantity(), { target: { value: '1' } });
    fireEvent.change(note(), { target: { value: 'Đã kiểm một viên' } });
    state.document = { ...state.document, version: 2, evidence: [{ _id: 'photo', mediaType: 'image/png' }] };
    view.rerender(page());
    expect(quantity()).toHaveValue('1');
    expect(note()).toHaveValue('Đã kiểm một viên');
  });
  it.each([
    { revisions: [1, 2], expectedVersion: 3 },
    { revisions: [3], expectedVersion: 1 },
  ])('confirms a supplier agreement with its own evidence revisions $revisions before the detail refresh', async ({ revisions, expectedVersion }) => {
    state.role = 'accountant';
    state.document = { ...state.document, documentKind: 'SUPPLIER_RETURN', workflowStatus: 'AGREEMENT_PENDING',
      lines: [{ _id: 'line', productId: 'p', qtyBase: '4', baseUnitSnapshot: 'Viên', progress: { requested: '4', remaining: '0' } }] };
    const attachments = revisions.map(ownerRevision => ({ _id: `photo-${ownerRevision}`, ownerRevision }));
    const uploaded = [...attachments];
    state.command.mockReset().mockImplementation(({ path }) => ({ unwrap: async () => ({
      data: path.endsWith('/evidence') ? uploaded.shift() : {},
    }) }));
    detail('supplier-returns');
    fireEvent.click(screen.getByRole('button', { name: 'Xác minh thỏa thuận NCC' }));
    const form = within(screen.getByRole('dialog', { name: 'Xác minh thỏa thuận NCC' }));
    const quantity = form.getByRole('textbox', { name: 'Số lượng thực tế (Viên)' });
    const note = form.getByRole('textbox', { name: 'Lý do / ghi chú' });
    fireEvent.change(quantity, { target: { value: '4' } });
    fireEvent.change(note, { target: { value: 'NCC đồng ý nhận 4 viên' } });
    fireEvent.change(form.getByRole('textbox', { name: 'Số / nội dung thỏa thuận NCC' }), { target: { value: 'XN-001' } });
    for (const { _id } of attachments) {
      fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [new File(['proof'], `${_id}.png`, { type: 'image/png' })] } });
      expect(await form.findByText(`Đã lưu: ${_id}.png`)).toBeInTheDocument();
    }
    expect(quantity).toHaveValue('4');
    expect(note).toHaveValue('NCC đồng ý nhận 4 viên');
    fireEvent.click(form.getByRole('button', { name: 'Kiểm tra trước khi xác nhận' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Xác nhận thực hiện' }));
    await waitFor(() => expect(state.command).toHaveBeenLastCalledWith(expect.objectContaining({
      path: 'supplier-returns/test/agreement',
      body: expect.objectContaining({ expectedVersion, evidenceIds: attachments.map(({ _id }) => _id), note: 'NCC đồng ý nhận 4 viên',
        lines: [expect.objectContaining({ lineId: 'line', qtyBase: '4' })] }),
    })));
  });
  it('shows the customer inspection result inline without the old assessment fields', () => {
    state.document = { ...state.document, header: { intakeMode: 'DIRECT', arrivalMode: 'MULTIPLE' }, arrivalLineIds: ['arrival'],
      lines: [{ _id: 'arrival', productId: 'p', qtyBase: '4', baseUnitSnapshot: 'Viên' }] };
    detail('customer-returns', '?inspection=inspect');
    expect(screen.getByRole('columnheader', { name: 'Chất lượng' })).toBeVisible();
    expect(screen.getByRole('columnheader', { name: 'Bao bì' })).toBeVisible();
    expect(screen.getByRole('columnheader', { name: 'Quyết định' })).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Ghi chú dòng hàng 1' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Đánh giá dòng hàng' })).not.toBeInTheDocument();
  });
  it('shows the supplier inspection layout and saves cartons as exact base pieces', async () => {
    state.command.mockReset().mockReturnValue({ unwrap: () => Promise.resolve() });
    state.document = { ...state.document, documentKind: 'SUPPLIER_RETURN', workflowStatus: 'READY',
      header: { inspectionRequired: 'true' }, note: 'Trả gạch nứt', lines: [{ _id: 'line', productId: 'p', qtyBase: '8',
        baseUnitsPerPackage: '4', baseUnitSnapshot: 'Viên', sourceBinCode: 'CUSTODY-05', progress: { requested: '8', agreed: '6', remaining: '6' } }],
      evidence: [{ _id: 'photo', originalName: 'Ảnh kiểm', mediaType: 'image/png' }],
      preDispatchInspections: [{ _id: 'inspection', status: 'DRAFT', note: 'Đã kiểm', evidenceIds: ['photo'],
        lines: [{ itemId: 'line', qtyBase: '0', condition: 'Hàng tốt' }] }] };
    detail('supplier-returns', '?inspection=supplier');
    expect(screen.getByText('Thông tin chung')).toBeInTheDocument();
    expect(screen.getByText('Theo dõi tình trạng')).toBeInTheDocument();
    expect(screen.getByText('Chi tiết kiểm hàng')).toBeInTheDocument();
    expect(screen.getByText('CUSTODY-05')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'NCC đã đồng ý nhận' })).toBeInTheDocument();
    expect(screen.getByText(/Còn theo thỏa thuận.*1 Thùng.*2 Viên/i)).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Thực kiểm đợt này' })).toBeInTheDocument();
    expect(screen.getByText('Trả gạch nứt')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lưu nháp phiếu kiểm' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Chốt kiểm' })).toBeEnabled();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Đơn vị kiểm hàng dòng 1' }));
    fireEvent.click(await screen.findByText('Thùng', { exact: true }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Thực kiểm' }), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu nháp phiếu kiểm' }));
    await waitFor(() => expect(state.command).toHaveBeenCalledWith(expect.objectContaining({
      path: 'supplier-returns/test/inspection',
      body: expect.objectContaining({ saveDraft: true, lines: [{ lineId: 'line', qtyBase: '4', condition: 'Hàng tốt' }] }),
    })));
    state.command.mockReturnValue({ unwrap: () => Promise.resolve({ data: { resultRefs: [{ documentType: 'custody_releases', documentId: 'PXGH-TEST' }] } }) });
    fireEvent.click(screen.getByRole('button', { name: 'Tách dòng' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Thực kiểm phần 2' }), { target: { value: '1' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Ghi chú phần 2' }), { target: { value: 'Hỏng' } });
    fireEvent.click(screen.getByRole('button', { name: 'Chốt kiểm' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Xác nhận chốt kiểm' }));
    expect(await screen.findByText('Đã mở PXGH nháp')).toBeInTheDocument();
    expect(state.command).toHaveBeenLastCalledWith(expect.objectContaining({
      body: expect.objectContaining({ lines: [{ lineId: 'line', qtyBase: '5', condition: 'Hàng tốt',
        parts: [{ qtyBase: '4', condition: 'Hàng tốt' }, { qtyBase: '1', condition: 'Hỏng', packagingCondition: 'LOOSE' }] }] }),
    }));
  });
  it('shows the active receipt to resolve before correcting a checked customer arrival', () => {
    state.document = { ...state.document, workflowStatus: 'ACCEPTED', header: { arrivalMode: 'MULTIPLE' },
      inspectionCorrection: { inspectionVersion: 2, blockers: [{ id: 'PNKT-TEST', documentNo: 'PNKT-TEST', status: 'DRAFT' }] } };
    detail('customer-returns');
    fireEvent.click(screen.getByRole('button', { name: 'Sửa kết quả kiểm' }));
    expect(screen.getByRole('link', { name: 'Hủy phiếu nhập nháp PNKT-TEST' })).toHaveAttribute('href', '/receipts/PNKT-TEST?kind=CUSTOMER_RETURN');
    expect(screen.getByRole('button', { name: 'Mở phiếu kiểm thay thế' })).toBeDisabled();
  });
  it('passes the checked arrival version and reason when opening a replacement', async () => {
    state.command.mockReset().mockReturnValue({ unwrap: () => Promise.resolve() });
    state.document = { ...state.document, workflowStatus: 'ACCEPTED', header: { arrivalMode: 'MULTIPLE' },
      inspectionCorrection: { inspectionVersion: 8, blockers: [] } };
    detail('customer-returns');
    fireEvent.click(screen.getByRole('button', { name: 'Sửa kết quả kiểm' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Lý do sửa kết quả kiểm' }), { target: { value: 'Đếm lại được 6' } });
    fireEvent.click(screen.getByRole('button', { name: 'Mở phiếu kiểm thay thế' }));
    await waitFor(() => expect(state.command).toHaveBeenCalledWith({
      path: 'customer-returns/test/inspection/replace',
      body: { expectedVersion: 1, inspectionVersion: 8, idempotencyKey: expect.any(String), note: 'Đếm lại được 6' },
    }));
  });
  it('waits for every agreement and shows the related stocktake on the supplier request', () => {
    state.document = { ...state.document, documentKind: 'SUPPLIER_RETURN', workflowStatus: 'READY', header: { inspectionRequired: 'true' },
      relatedStocktake: { id: 'stocktake', documentNo: 'KK-012' },
      lines: [
        { _id: 'ready', productId: 'a', qtyBase: '4', progress: { requested: '4', agreed: '4', remaining: '4' } },
        { _id: 'waiting', productId: 'b', qtyBase: '2', progress: { requested: '2', remaining: '0' } },
      ] };
    detail('supplier-returns');
    expect(screen.getByText('Chờ Kế toán xác minh tất cả các dòng trước khi lập phiếu kiểm.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lập phiếu kiểm' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'KK-012' })).toHaveAttribute('href', '/stocktakes/stocktake');
    cleanup();
    state.document.lines![1].progress!.agreed = '0';
    detail('supplier-returns');
    expect(screen.getByRole('button', { name: 'Lập phiếu kiểm' })).toBeEnabled();
  });
  it('adds a separate inspection part only to the current customer arrival', () => {
    state.document = { ...state.document, header: { intakeMode: 'DIRECT', arrivalMode: 'MULTIPLE' }, arrivalLineIds: ['arrival'],
      lines: [
        { _id: 'previous', productId: 'p', productNameSnapshot: 'Đã kiểm đợt trước', qtyBase: '6' },
        { _id: 'arrival', productId: 'p', productNameSnapshot: 'Hàng mang đến', lotCode: 'LOT-02', qtyBase: '4' },
      ] };
    detail('customer-returns', '?inspection=inspect');
    expect(screen.queryByText('Đã kiểm đợt trước')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tách dòng' }));
    expect(screen.getAllByRole('row', { name: /Hàng mang đến.*LOT-02/ })).toHaveLength(2);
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
  ])('places the $draft checked lines and handover details before posting controls', ({ draft, bin, ownerType, documentKind }) => {
    state.document = {
      ...state.document, documentNo: 'ĐTNCC-TEST', workflowStatus: 'READY', documentKind: 'SUPPLIER_RETURN',
      header: { inspectionRequired: 'true' },
      lines: [{ _id: 'line-1', productId: 'product-1', qtyBase: '3', lotCode: 'LOT-01', sourceBinCode: bin,
        details: { ownerType }, progress: { requested: '3', agreed: '3', remaining: '3' } }],
      preDispatchInspections: [{ _id: 'check', status: 'CONFIRMED', note: 'Đã kiểm', evidenceIds: [],
        lines: [{ itemId: 'line-1', qtyBase: '3', condition: 'Đủ hàng' }] }],
      linkedDocuments: [{ relationCode: 'SUPPLIER_RETURN_DISPATCH', document: {
        _id: draft, documentNo: draft, documentKind, workflowStatus: 'DRAFT', version: 1,
      }, lines: [{ _id: 'stock-line', productId: 'product-1', qtyBase: '3', sources: [{ subjectCollection: 'supplier_returns', documentId: 'test', itemId: 'line-1' }] }] }],
    };
    const issue = { id: draft, documentNo: draft, workflowStatus: 'DRAFT', header: { issueKind: ownerType === 'STORE' ? 'SUPPLIER_RETURN' : 'SUPPLIER_CUSTODY_RELEASE' },
      items: [], supplierReturn: { id: 'test', documentNo: state.document.documentNo } } as unknown as GoodsIssue;
    render(<MemoryRouter initialEntries={['/supplier-returns/test']}><Routes>
      <Route path="/supplier-returns/:id" element={<WorkflowDetailPage resource="supplier-returns" />} />
      <Route path="/goods-issues/:id" element={<SupplierIssueWorkspace doc={issue} readError={false} refresh={vi.fn()} />} />
    </Routes></MemoryRouter>);
    fireEvent.click(screen.getByText('Chứng từ liên quan (2)', { exact: true }));
    const batch = screen.getByText('Đợt 1', { exact: true }).closest('tr')!;
    expect(within(batch).getByText(new RegExp(draft))).toHaveAttribute('href', `/goods-issues/${draft}`);
    const link = screen.getByRole('link', { name: 'Mở phiếu xuất nháp' });
    expect(link).toHaveAttribute('href', `/goods-issues/${draft}`);
    fireEvent.click(link);
    expect(screen.getByRole('heading', { name: draft })).toBeInTheDocument();
    const toolbar = screen.getByRole('group', { name: 'Thao tác xuất kho' });
    expect(within(toolbar).getByRole('button', { name: 'Lưu nháp phiếu xuất' })).toBeEnabled();
    expect(within(toolbar).getByRole('button', { name: 'Xuất kho' })).toBeEnabled();
    const table = screen.getByRole('columnheader', { name: 'Vị trí xuất' }).closest('table')!;
    expect(within(table).getByText(bin)).toBeInTheDocument();
    expect(within(table).getByText('LOT-01')).toBeInTheDocument();
    expect(toolbar.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(table.compareDocumentPosition(screen.getByRole('textbox', { name: 'Người thực nhận bàn giao' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(table.compareDocumentPosition(screen.getByRole('combobox', { name: 'Chứng cứ (tùy chọn)' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(within(toolbar).getByRole('button', { name: 'Xuất kho' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('shows customer return reasons to reviewers', () => {
    state.document.lines = [{ _id: 'line-1', productId: 'product-1', productNameSnapshot: 'Gạch mẫu', qtyBase: '1', baseUnitSnapshot: 'Viên', details: { reason: 'Khách trả do sai màu' } }];
    detail('customer-returns');
    fireEvent.click(screen.getByRole('button', { name: 'Xem tiến độ Gạch mẫu' }));
    expect(screen.getByText('Khách trả do sai màu')).toBeInTheDocument();
  });
  it('an older inspected customer return has no Sales or Owner approval action', () => {
    state.role = 'sales'; state.document.workflowStatus = 'INSPECTED'; detail('customer-returns');
    expect(screen.queryByRole('button', { name: 'Chấp nhận' })).not.toBeInTheDocument(); cleanup();
    state.role = 'owner'; state.document.assessments = [{ returnLineId: 'line', damageCause: 'CUSTOMER', eligibilityStatus: 'INELIGIBLE', assessmentReason: 'Customer damage' }]; detail('customer-returns');
    expect(screen.queryByRole('button', { name: 'Phê duyệt ngoại lệ' })).not.toBeInTheDocument();
  });
  it('routes a previously pending damaged arrival to Warehouse handback without an Owner decision', () => {
    state.role = 'owner';
    state.document.workflowStatus = 'INSPECTED';
    state.document.header = { intakeMode: 'DIRECT', arrivalMode: 'MULTIPLE' };
    state.document.lines = [{ _id: 'damaged', productId: 'product-1', qtyBase: '1', progress: { requested: '1', handbackAvailable: '1', remaining: '0' } }];
    state.document.assessments = [{ returnLineId: 'damaged', damageCause: 'SUPPLIER', eligibilityStatus: 'CASE_REVIEW', assessmentReason: 'Gạch nứt' }];
    detail('customer-returns');
    expect(screen.queryByRole('button', { name: 'Phê duyệt ngoại lệ' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Trả lại hàng bị từ chối cho khách' })).not.toBeInTheDocument();
    cleanup();
    state.role = 'warehouse';
    detail('customer-returns');
    expect(screen.getByRole('button', { name: 'Trả lại hàng bị từ chối cho khách' })).toBeInTheDocument();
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

  it('shows the reset action only for an active customer return search or status', () => {
    state.role = 'sales';
    render(<MemoryRouter><WorkflowListPage resource="customer-returns" /></MemoryRouter>);
    const input = screen.getByPlaceholderText('Tìm theo mã đề nghị khách trả hàng hoặc ghi chú');
    const reset = () => screen.queryByRole('button', { name: /Xóa bộ lọc/ });

    expect(reset()).not.toBeInTheDocument();
    fireEvent.change(input, { target: { value: '   ' } });
    expect(reset()).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Đang mở' }));
    expect(reset()).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /Xóa bộ lọc/ }));
    expect(screen.getByRole('tab', { name: 'Tất cả', selected: true })).toBeVisible();
    expect(input).toHaveValue('');
    expect(reset()).not.toBeInTheDocument();
  });

  it('combines status tabs with server search and resets pagination when changing status', async () => {
    render(<MemoryRouter><WorkflowListPage resource="customer-returns" /></MemoryRouter>);
    const input = screen.getByPlaceholderText('Tìm theo mã đề nghị khách trả hàng hoặc ghi chú');
    fireEvent.change(input, { target: { value: 'CR-API' } });
    fireEvent.click(screen.getByRole('listitem', { name: '2' }));
    await waitFor(() => expect(state.calls.at(-1)).toMatchObject({ page: 2, search: 'CR-API' }));
    expect(screen.queryByRole('tab', { name: 'Đã kiểm tra' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Đã nhận' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Đang mở' }));
    expect(state.calls.at(-1)).toMatchObject({ page: 1, search: 'CR-API', filters: { status: 'OPEN' } });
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
    state.document.history = [{ eventAt: '2026-11-12T12:00:00Z', action: 'CREATED', details: 'Original request', actorSnapshot: { username: 'Sales mẫu' } }];
    detail('customer-returns');
    fireEvent.click(screen.getByText('Lịch sử & chứng cứ', { exact: true }));
    expect(await screen.findByText(/Original request/)).toBeInTheDocument();
    expect(screen.getByText('Sales mẫu')).toBeInTheDocument();
  });

  it('shows the customer phone and saves a replacement from the draft editor', async () => {
    state.role = 'sales';
    state.document = {
      ...state.document, workflowStatus: 'DRAFT', canEditDraft: true, note: 'Ghi chú ban đầu',
      header: { warehouseId: 'wh1', customerPhone: '0901234567' },
      lines: [{ _id: 'line', productId: 'p', qtyBase: '1', details: { reason: 'Trả hàng' } }],
    };
    state.command.mockReturnValueOnce({ unwrap: async () => ({}) });
    detail('customer-returns');
    expect(screen.getByText('Số điện thoại liên hệ cho lần trả hàng (không bắt buộc)')).toBeVisible();
    expect(screen.getByText('0901234567')).toBeVisible();
    fireEvent.click(screen.getByRole('link', { name: 'Sửa bản nháp' }));
    const phone = screen.getByLabelText('Số điện thoại liên hệ cho lần trả hàng (không bắt buộc)');
    expect(phone).toHaveValue('0901234567');
    fireEvent.change(phone, { target: { value: '0907654321' } });
    const note = screen.getByLabelText('Ghi chú chung');
    expect(note).toHaveValue('Ghi chú ban đầu');
    fireEvent.change(note, { target: { value: 'Ghi chú đã sửa' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu chỉnh sửa' }));
    await waitFor(() => expect(state.command).toHaveBeenCalledWith(expect.objectContaining({
      path: 'customer-returns/test/draft/edit', body: expect.objectContaining({ customerPhone: '0907654321', note: 'Ghi chú đã sửa' }),
    })));
  });

  it('identifies each recorded supplier acknowledgement by dispatch line', () => {
    const line = { _id: 'issue-line-2', lineNo: 2, productId: 'tile', productNameSnapshot: 'Gạch mẫu', qtyBase: '2', lotCode: 'LÔ-02', baseUnitSnapshot: 'Viên' };
    state.document = { ...state.document, documentKind: 'SUPPLIER_RETURN', workflowStatus: 'COMPLETED',
      header: { agreementReference: 'Thỏa thuận AP-001' },
      sourceDocuments: [{ id: 'receipt-source', kind: 'PURCHASE', documentNo: 'PNM-NGUON' }],
      agreements: [{ itemId: 'return-line', agreedQtyBase: '2', verifiedBy: 'internal-user-id', verifiedByName: 'Nhân viên kế toán', verifiedAt: '2026-12-01T03:00:00Z', version: 1 }],
      linkedDocuments: [{ relationCode: 'SUPPLIER_RETURN_DISPATCH', lines: [line], document: {
        _id: 'issue', documentNo: 'PXNCC-01', workflowStatus: 'POSTED', documentKind: 'GI_SUPPLIER_RETURN', version: 1,
        acknowledgements: [{ _id: 'ack', documentNo: 'XNNCC-01', documentKind: 'SUPPLIER_ACK', workflowStatus: 'RECORDED', version: 1,
          note: 'Thiếu một viên', header: { recordedAt: '2026-12-01T03:30:00Z' },
          lines: [{ ...line, _id: 'ack-line', qtyBase: '1', details: { dispatchLineId: line._id, outcome: 'REJECTED' } }],
        }],
      } }],
    };
    detail('supplier-returns');
    expect(screen.getByRole('link', { name: 'PNM-NGUON' })).toHaveAttribute('href', '/receipts/receipt-source?kind=PURCHASE');
    expect(screen.getByText('Thỏa thuận AP-001')).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: /Chứng từ liên quan/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Mở chi tiết' }));
    expect(screen.getByText('Dòng 2 · LÔ-02')).toBeVisible();
    expect(screen.getByText('Từ chối / tranh chấp')).toBeVisible();
    expect(screen.getByText('Thiếu một viên')).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: 'Lịch sử & chứng cứ' }));
    expect(screen.getByText('Nhân viên kế toán')).toBeVisible();
    expect(screen.queryByText('internal-user-id')).not.toBeInTheDocument();
  });

  it.each(['customer-returns', 'supplier-returns'] as const)('shows the request overview and opens the line table for %s', (resource) => {
    state.document.canEditDraft = true;
    state.document.workflowStatus = 'DRAFT';
    state.document.lines = [
      { _id: 'line-1', productId: 'brick', qtyBase: '6', baseUnitSnapshot: 'Viên', productNameSnapshot: 'Gạch mẫu', progress: { requested: '6', remaining: '6' } },
      { _id: 'line-2', productId: 'brick', qtyBase: '3', baseUnitSnapshot: 'Viên' },
      { _id: 'line-3', productId: 'other', qtyBase: '1', baseUnitSnapshot: 'm²' },
    ];
    detail(resource);
    expect(screen.getByRole('heading', { name: /Đề nghị.*CR-API-01/ })).toBeInTheDocument();
    expect(screen.getByText('Thông tin chung', { exact: true })).toBeInTheDocument();
    expect(screen.getByText('Theo dõi tình trạng', { exact: true })).toBeInTheDocument();
    expect(screen.getByText('Số đợt kiểm', { exact: true })).toBeInTheDocument();
    expect(screen.getByText('Bản nháp', { exact: true })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: resource === 'customer-returns' ? 'Đã nhập' : 'Đã bàn giao' })).toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(screen.getByRole('tab', { name: 'Tiến độ mặt hàng', selected: true })).toBeInTheDocument();
    if (resource === 'customer-returns') {
      fireEvent.click(screen.getByRole('button', { name: 'Xem tiến độ Gạch mẫu' }));
      expect(screen.getByText('Tiến độ số lượng')).toBeInTheDocument();
      fireEvent.click(screen.getByText('Chứng từ liên quan (0)', { exact: true }));
      expect(screen.getByText('Chưa có chứng từ liên quan')).toBeInTheDocument();
      expect(screen.queryByText('Chưa có đợt kiểm')).not.toBeInTheDocument();
      fireEvent.click(screen.getByText('Lịch sử & chứng cứ', { exact: true }));
      expect(screen.getByText('Chứng cứ (0)')).toBeInTheDocument();
      fireEvent.click(screen.getByText('Tiến độ mặt hàng', { exact: true }));
    }
    expect(screen.getByRole('columnheader', { name: 'Số lượng đề nghị' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Sửa bản nháp' }));
    expect(screen.getByRole('heading', { name: /Cập nhật đề nghị.*CR-API-01/ })).toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gửi đề nghị' })).toBeEnabled();
  });


  it.each([
    ['customer-returns', 'CUSTOMER_RETURN', 'Đã nhập', 'Chưa mang đến', { requested: '9', received: '6', remaining: '0', awaitingArrival: '3' }],
    ['supplier-returns', 'SUPPLIER_RETURN', 'Đã bàn giao', 'Còn bàn giao', { requested: '9', agreed: '9', dispatched: '6', acknowledged: '5', remaining: '3' }],
  ] as const)('puts operational quantities in the main table for %s', (resource, documentKind, posted, remaining, progress) => {
    state.document = { ...state.document, documentKind, workflowStatus: 'PARTIAL',
      lines: [{ _id: 'line', productId: 'p', productNameSnapshot: 'Gạch mẫu', qtyBase: '9', baseUnitSnapshot: 'Viên', progress }] };
    detail(resource);
    expect(screen.getByText('Thông tin chung', { exact: true })).toBeInTheDocument();
    expect(screen.getByText('Theo dõi tình trạng', { exact: true })).toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(screen.getByRole('tab', { name: 'Tiến độ mặt hàng', selected: true })).toBeInTheDocument();
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByRole('columnheader', { name: posted })).toBeInTheDocument();
    expect(within(panel).getByRole('columnheader', { name: remaining })).toBeInTheDocument();
    expect(within(panel).getByText('6 Viên')).toBeInTheDocument();
    expect(within(panel).getByText('3 Viên')).toBeInTheDocument();
  });


  it.each(['customer-returns', 'supplier-returns'] as const)('downloads original evidence names for %s', async (resource) => {
    const filename = 'Ảnh kiểm hàng đợt 2 (bản gốc).png';
    const signed = 'https://evidence.example.invalid/file';
    const download = vi.fn();
    const fetchFile = vi.fn().mockResolvedValue(new Response(new Blob(['original'], { type: 'image/png' })));
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      download(this.href, this.download);
    });
    vi.stubGlobal('fetch', fetchFile);
    vi.stubGlobal('URL', class extends URL {
      static createObjectURL() { return 'blob:original-evidence'; }
      static revokeObjectURL() {}
    });
    state.getEvidence.mockReturnValue({ unwrap: async () => ({ url: signed }) });
    state.document.evidence = [{ _id: 'photo', originalName: filename, mediaType: 'image/png' }];
    try {
      detail(resource);
      fireEvent.click(screen.getByText('Lịch sử & chứng cứ', { exact: true }));
      fireEvent.click(screen.getByText(filename, { exact: true }));
      await waitFor(() => expect(download).toHaveBeenCalledWith('blob:original-evidence', filename));
      expect(state.getEvidence).toHaveBeenCalledWith({ id: 'test', evidenceId: 'photo' });
      expect(fetchFile).toHaveBeenCalledWith(signed, expect.anything());
      expect(open).not.toHaveBeenCalled();
    } finally {
      click.mockRestore();
      open.mockRestore();
      vi.unstubAllGlobals();
      state.getEvidence.mockReset();
    }
  });

});
