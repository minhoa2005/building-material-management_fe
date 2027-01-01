import { cleanup, fireEvent, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, expect, it } from 'vitest';
import { WorkflowDetailPage } from '@features/return-workflows/detail/WorkflowDetailPage';
import { WorkflowListPage } from '@features/return-workflows/list/WorkflowListPage';
import { ReturnInspectionsPage } from '@features/return-workflows/list/ReturnInspectionsPage';
import { clearSession, saveSessionProfile } from '@shared/lib/authSession';
import { renderPage } from '@test/helpers/renderPage';
import { server } from '@test/msw/server';

afterEach(() => { cleanup(); clearSession(); });

it('returns to the same review filters and page after opening a customer return', async () => {
  const doc = { _id: 'return-1', documentNo: 'CR-1', workflowStatus: 'PENDING_APPROVAL', version: 1 };
  const seen: URL[] = [];
  server.use(
    http.get('*/customer-returns', ({ request }) => {
      seen.push(new URL(request.url));
      return HttpResponse.json({ data: [doc], meta: { total: 40 } });
    }),
    http.get('*/customer-returns/return-1', () => HttpResponse.json({ data: doc })),
    http.get('*/return-workflows/options', () => HttpResponse.json({ data: {
      warehouses: [], locations: [], balances: [], customers: [], suppliers: [], sourceDocuments: [], permissions: [],
    } })),
    http.get('*/uoms/lookup', () => HttpResponse.json({ data: [] })),
  );
  const queue = '/returns?q=CR&status=PENDING_APPROVAL&page=2';
  renderPage({
    '/returns': <WorkflowListPage resource="customer-returns" />,
    '/returns/:id': <WorkflowDetailPage resource="customer-returns" />,
  }, queue);

  fireEvent.click(await screen.findByRole('link', { name: 'CR-1' }));
  const back = await screen.findByText('Quay lại');
  fireEvent.click(back);

  expect(await screen.findByRole('link', { name: 'CR-1' })).toBeInTheDocument();
  expect(screen.getByTestId('location')).toHaveTextContent(queue);
  expect(seen.at(-1)?.searchParams.get('status')).toBe('PENDING_APPROVAL');
  expect(seen.at(-1)?.searchParams.get('page')).toBe('2');
});

it.each([
  { grants: ['customer_return:read', 'customer_return:inspect'], disallowed: 'STORE', expected: 'CUSTOMER', hiddenRow: 'SR-01' },
  { grants: ['supplier_return:read', 'supplier_return:dispatch'], disallowed: 'CUSTOMER', expected: null, hiddenRow: 'CR-01' },
])('lọc các luồng kiểm hàng theo quyền $grants', async ({ grants, disallowed, expected, hiddenRow }) => {
  saveSessionProfile({ id: 'worker', username: 'worker', fullName: 'Nhân viên kho', role: 'warehouse', permissions: grants });
  const seen: (string | null)[] = [];
  const base = { status: 'WAITING', warehouseCode: 'K01', recordedAt: '2027-01-01T02:00:00Z' };
  server.use(http.get('*/return-workflows/inspections', ({ request }) => {
    seen.push(new URL(request.url).searchParams.get('flow'));
    return HttpResponse.json({ data: [
      { ...base, flow: 'CUSTOMER', returnId: 'CR-01', returnNo: 'CR-01' },
      { ...base, flow: 'STORE', returnId: 'SR-01', returnNo: 'SR-01' },
    ] });
  }));
  renderPage({ '/return-inspections': <ReturnInspectionsPage /> }, '/return-inspections?flow=' + disallowed);
  const visibleRow = hiddenRow === 'CR-01' ? 'SR-01' : 'CR-01';
  expect(await screen.findByRole('link', { name: visibleRow })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: hiddenRow })).not.toBeInTheDocument();
  expect(seen).toEqual([expected]);
});
