import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkflowDetailPage, WorkflowListPage } from './pages';
import type { WorkflowDocument } from './api';
const state = vi.hoisted(() => ({ role: 'warehouse', document: {} as WorkflowDocument, error: undefined as unknown, items: [] as WorkflowDocument[] }));
vi.mock('@shared/hooks', () => ({ useCurrentRole: () => state.role }));
vi.mock('./api', () => ({
  useWorkflowListQuery: () => ({ data: { items: state.items, total: state.items.length }, error: state.error, refetch: vi.fn() }),
  useWorkflowDetailQuery: () => ({ data: state.error ? undefined : state.document, error: state.error, refetch: vi.fn() }),
  useWorkflowOptionsQuery: () => ({ data: { warehouses: [], locations: [], lots: [], parties: [], sourceDocuments: [], sourceLines: [], balances: [], accounts: [], conversions: [], permissions: state.role === 'warehouse' ? ['customer_return:inspect', 'customer_return:post', 'defect:create', 'defect:execute', 'supplier_return:create', 'supplier_return:dispatch'] : state.role === 'sales' ? ['customer_return:accept', 'customer_return:create'] : state.role === 'owner' ? ['defect:approve', 'customer_return:approve_exception'] : ['supplier_return:record_agreement', 'supplier_return:close'] } }),
  useWorkflowCommandMutation: () => [vi.fn(), { isLoading: false }],
  useLazyWorkflowEvidenceQuery: () => [vi.fn()],
  useWorkflowTraceQuery: () => ({}),
}));
function detail(resource: 'customer-returns' | 'supplier-returns') {
  return render(<MemoryRouter initialEntries={['/records/test']}><Routes><Route path="/records/:id" element={<WorkflowDetailPage resource={resource} />} /></Routes></MemoryRouter>);
}
describe('API return workflow screens', () => {
  beforeEach(() => { state.role = 'warehouse'; state.error = undefined; state.document = { _id: 'test', documentNo: 'CR-API-01', documentKind: 'CUSTOMER_RETURN', workflowStatus: 'OPEN', version: 1, lines: [], evidence: [] }; state.items = [state.document]; });
  afterEach(cleanup);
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
  it('Sales decides an inspected CR; an Owner cannot override an excluded assessment', () => {
    state.role = 'sales'; state.document.workflowStatus = 'INSPECTED'; detail('customer-returns');
    expect(screen.getByRole('button', { name: 'Chấp nhận / từ chối trả hàng' })).toBeInTheDocument(); cleanup();
    state.role = 'owner'; state.document.assessments = [{ returnLineId: 'line', damageCause: 'CUSTOMER', eligibilityStatus: 'INELIGIBLE', assessmentReason: 'Customer damage' }]; detail('customer-returns');
    expect(screen.queryByRole('button', { name: 'Phê duyệt ngoại lệ' })).not.toBeInTheDocument();
  });
  it('supplier agreement belongs to Accountant and has no Owner approval action', () => {
    state.document.workflowStatus = 'AGREEMENT_PENDING'; state.role = 'accountant'; detail('supplier-returns');
    expect(screen.getByRole('button', { name: 'Xác minh thỏa thuận NCC' })).toBeInTheDocument(); cleanup();
    state.role = 'owner'; detail('supplier-returns');
    expect(screen.queryByRole('button', { name: 'Xác minh thỏa thuận NCC' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Duyệt / từ chối xử lý' })).not.toBeInTheDocument();
  });
});
