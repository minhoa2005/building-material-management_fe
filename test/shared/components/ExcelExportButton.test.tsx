import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { store } from '@app/store';
import { server } from '@test/msw/server';
import { baseApi } from '@shared/lib';
import { downloadWorkbook } from '@shared/lib/excel';
import { ExcelExportButton, exportPayload } from '@shared/components/ExcelExportButton';

vi.mock('@shared/lib/excel', () => ({ downloadWorkbook: vi.fn().mockResolvedValue(undefined) }));
afterEach(() => { cleanup(); store.dispatch(baseApi.util.resetApiState()); vi.clearAllMocks(); });
describe('list export', () => {
  it('understands both paged envelope formats', () => {
    expect(exportPayload({ data: [{ id: 'A' }], meta: { total: 40 } }).total).toBe(40);
    expect(exportPayload({ data: { items: [{ id: 'A' }], total: 40 } }).total).toBe(40);
  });
  it('fetches every matching page with the same filters, irrespective of the visible page', async () => {
    const requests: string[] = [];
    server.use(http.get('*/products', ({ request }) => {
      const params = new URL(request.url).searchParams; requests.push(params.get('page')!);
      expect(params.get('search')).toBe('tile'); expect(params.get('sortOrder')).toBe('asc');
      return HttpResponse.json({ data: { items: [{ id: params.get('page'), sku: 'SKU' }], total: 3 } });
    }));
    render(<Provider store={store}><ExcelExportButton url="/products" title="Products" params={{ page: 8, limit: 1, search: 'tile', sortOrder: 'asc' }} /></Provider>);
    fireEvent.click(screen.getByRole('button', { name: 'Xuất Excel' }));
    await waitFor(() => expect(downloadWorkbook).toHaveBeenCalled());
    expect(requests).toEqual(['1', '2', '3']);
    expect(vi.mocked(downloadWorkbook).mock.calls[0][1]).toHaveLength(3);
  });
  it('never downloads partial results when a later page fails', async () => {
    server.use(http.get('*/products', ({ request }) => new URL(request.url).searchParams.get('page') === '1'
      ? HttpResponse.json({ data: { items: [{ id: '1' }], total: 2 } }) : HttpResponse.json({ message: 'Failed page' }, { status: 500 })));
    render(<Provider store={store}><ExcelExportButton url="/products" title="Products" params={{ limit: 1 }} /></Provider>);
    fireEvent.click(screen.getByRole('button', { name: 'Xuất Excel' }));
    await screen.findByText('Failed page');
    expect(downloadWorkbook).not.toHaveBeenCalled();
  });
  it('continues array-only paged endpoints until their last short page', async () => {
    const pages: number[] = [];
    server.use(http.get('*/external-references', ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get('page')); pages.push(page);
      return HttpResponse.json({ data: page <= 2 ? [{ id: String(page), code: 'EXT' }] : [] });
    }));
    render(<Provider store={store}><ExcelExportButton url="/external-references" title="References" params={{ limit: 1 }} /></Provider>);
    fireEvent.click(screen.getByRole('button', { name: 'Xuất Excel' }));
    await waitFor(() => expect(downloadWorkbook).toHaveBeenCalled());
    expect(pages).toEqual([1, 2, 3]);
    expect(vi.mocked(downloadWorkbook).mock.calls[0][1]).toHaveLength(2);
  });
});
