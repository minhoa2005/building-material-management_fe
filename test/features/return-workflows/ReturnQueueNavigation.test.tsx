import { cleanup, fireEvent, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, expect, it } from 'vitest';
import { WorkflowDetailPage } from '@features/return-workflows/detail/WorkflowDetailPage';
import { WorkflowListPage } from '@features/return-workflows/list/WorkflowListPage';
import { renderPage } from '@test/helpers/renderPage';
import { server } from '@test/msw/server';

afterEach(cleanup);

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
