import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { InspectionsListPage } from '@features/inspections/list/InspectionsListPage';

afterEach(() => cleanup());

it('searches the full inspection list on page one and retains a status filter', async () => {
  store.dispatch(baseApi.util.resetApiState());
  const requests: Array<{ q: string | null; page: string | null; status: string | null }> = [];
  server.use(http.get('*/goods-inspections', ({ request }) => {
    const params = new URL(request.url).searchParams;
    const q = params.get('q');
    const page = params.get('page');
    const status = params.get('status');
    requests.push({ q, page, status });
    const documentNo = q || page === '2' ? 'PKN-OLD' : 'PKN-NEW';
    const items = status === 'CANCELLED' ? [] : [{ _id: documentNo, documentNo, header: {}, workflowStatus: 'DRAFT' }];
    return HttpResponse.json({ success: true, data: { items, total: status ? 0 : q ? 1 : 11, page: Number(page), limit: 10 } });
  }));
  render(<Provider store={store}><MemoryRouter><InspectionsListPage /></MemoryRouter></Provider>);

  expect(await screen.findByRole('link', { name: 'PKN-NEW' })).toBeVisible();
  fireEvent.click(screen.getByTitle('2'));
  expect(await screen.findByRole('link', { name: 'PKN-OLD' })).toBeVisible();
  fireEvent.change(screen.getByRole('textbox', { name: 'Tìm phiếu kiểm hàng' }), { target: { value: ' pkn-old ' } });
  await waitFor(() => expect(requests.at(-1)).toEqual({ q: 'pkn-old', page: '1', status: null }));
  expect(await screen.findByRole('link', { name: 'PKN-OLD' })).toBeVisible();
  expect(screen.getByText('Tổng số:', { exact: false })).toHaveTextContent('Tổng số: 1 phiếu');

  fireEvent.click(screen.getByRole('tab', { name: 'Đã hủy' }));
  expect(await screen.findByText('Không tìm thấy phiếu kiểm phù hợp.')).toBeVisible();
  expect(requests.at(-1)).toEqual({ q: 'pkn-old', page: '1', status: 'CANCELLED' });
});

it('reads initial status tab from URL query param', async () => {
  store.dispatch(baseApi.util.resetApiState());
  const requests: Array<string | null> = [];
  server.use(http.get('*/goods-inspections', ({ request }) => {
    requests.push(new URL(request.url).searchParams.get('status'));
    return HttpResponse.json({ success: true, data: { items: [], total: 0, page: 1, limit: 10 } });
  }));

  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/inspections?status=draft']}>
        <InspectionsListPage />
      </MemoryRouter>
    </Provider>,
  );

  expect(screen.getByRole('tab', { name: 'Bản nháp' })).toHaveAttribute('aria-selected', 'true');
  await waitFor(() => expect(requests).toContain('DRAFT'));
});
