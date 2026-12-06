import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@test/msw/server';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { ReplenishmentCreatePage } from '@features/replenishments/step/ReplenishmentCreatePage';

const alpha = { id: 'product-a', sku: 'RR-ALPHA', name: 'Gạch Alpha', baseUnit: 'PIECE' };
const beta = { id: 'product-b', sku: 'RR-BETA', name: 'Gạch Beta', baseUnit: 'M2' };
const products = [alpha, beta];
const optionsUrl = '*/replenishments/options';
const productsUrl = `${optionsUrl}/products`;
const basePiece = { id: 'u-piece', code: 'PIECE', name: 'Viên', basePerUnit: '1' };
const carton = { id: 'u-box', code: 'BOX', name: 'Thùng', basePerUnit: '6', isCarton: true };
const squareMetre = { id: 'u-m2', code: 'M2', name: 'Mét vuông', basePerUnit: '1' };
const details = {
  [alpha.id]: { ...alpha, wholeBaseUnits: true, units: [basePiece, carton] },
  [beta.id]: { ...beta, wholeBaseUnits: false, units: [squareMetre] },
};

function renderCreatePage() {
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/replenishments/create']}>
        <ReplenishmentCreatePage />
      </MemoryRouter>
    </Provider>,
  );
}

function searchForProduct(term: string, submitImmediately = false) {
  const input = screen.getByPlaceholderText(/Tìm kiếm sản phẩm theo tên/);
  fireEvent.change(input, { target: { value: term } });
  if (submitImmediately) fireEvent.keyDown(input, { key: 'Enter' });
  return input;
}

const resultFor = (product: typeof alpha) => screen.findByRole('option', { name: new RegExp(product.sku) });
async function rowFor(product: typeof alpha) {
  const name = await screen.findByText(product.name);
  const row = name.closest('tr');
  if (!row) throw new Error(`Missing table row for ${product.sku}`);
  return row;
}

describe('product loading on the RR creation page', () => {
  const warehouseRequests = vi.fn<(query: string | null) => void>();
  const searchRequests = vi.fn<(query: string) => void>();
  const detailRequests = vi.fn<(id: string) => void>();

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem('tile_erp_user', JSON.stringify({
      role: 'warehouse', name: 'Nhân viên kho', permissions: ['replenishment_request:create'],
    }));
    store.dispatch(baseApi.util.resetApiState());
    server.use(
      http.get(optionsUrl, ({ request }) => {
        const query = new URL(request.url).searchParams;
        warehouseRequests(query.get('warehousesOnly'));
        return HttpResponse.json({ data: {
          warehouses: [{ id: 'warehouse', code: 'WH', name: 'Kho A' }],
        } });
      }),
      http.get(productsUrl, ({ request }) => {
        const q = new URL(request.url).searchParams.get('q') ?? '';
        searchRequests(q);
        return HttpResponse.json({ data: { items: products.filter(product => product.sku.includes(q)) } });
      }),
      http.get(`${productsUrl}/:productId`, ({ params }) => {
        const productId = String(params.productId);
        detailRequests(productId);
        return HttpResponse.json({ data: details[productId] });
      }),
      http.post('*/replenishments/suggestions', () => HttpResponse.json({ data: [] })),
      http.get('*/replenishments/options/lots', () => HttpResponse.json({
        data: { items: [], total: 0, page: 1, limit: 100 },
      })),
    );
  });

  afterEach(cleanup);

  it('loads only default warehouse options on mount and skips blank searches', async () => {
    renderCreatePage();
    expect(await screen.findByText('Kho A (WH)')).toBeInTheDocument();
    const input = searchForProduct('   ');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(warehouseRequests.mock.calls).toEqual([['true']]);
    expect(searchRequests).not.toHaveBeenCalled();
    expect(detailRequests).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox', { name: /kết quả tìm kiếm sản phẩm/i })).not.toBeInTheDocument();
  });

  it('searches the server and keeps results for the newest query', async () => {
    let releaseFirst = () => {};
    const firstResponse = new Promise<void>(resolve => { releaseFirst = resolve; });
    server.use(http.get(productsUrl, async ({ request }) => {
      const q = new URL(request.url).searchParams.get('q') ?? '';
      searchRequests(q);
      if (q === 'ALPHA') {
        await firstResponse;
        return HttpResponse.json({ data: { items: [alpha] } });
      }
      return HttpResponse.json({ data: { items: q === 'BETA' ? [beta] : [] } });
    }));
    renderCreatePage();
    try {
      searchForProduct('ALPHA');
      await waitFor(() => expect(searchRequests).toHaveBeenCalledWith('ALPHA'));
      const input = searchForProduct('BETA', true);
      expect(await resultFor(beta)).toBeInTheDocument();
      await act(async () => { releaseFirst(); });
      expect(screen.getByRole('option', { name: /RR-BETA/ })).toBeInTheDocument();
      expect(screen.queryByRole('option', { name: /RR-ALPHA/ })).not.toBeInTheDocument();
      fireEvent.change(input, { target: { value: '' } });
      expect(screen.queryByRole('option', { name: /RR-BETA/ })).not.toBeInTheDocument();
      expect(searchRequests.mock.calls).toEqual([['ALPHA'], ['BETA']]);
      expect(detailRequests).not.toHaveBeenCalled();
    } finally {
      releaseFirst();
    }
  });

  it('loads product details only after selection and keeps the units on each row', async () => {
    renderCreatePage();
    await screen.findByText('Kho A (WH)');
    searchForProduct('RR-', true);
    const alphaResult = await resultFor(alpha);
    expect(detailRequests).not.toHaveBeenCalled();
    fireEvent.click(alphaResult);
    await waitFor(() => expect(detailRequests.mock.calls).toEqual([[alpha.id]]));
    const alphaRow = await rowFor(alpha);
    expect(within(alphaRow).getByTitle('Viên')).toBeInTheDocument();

    searchForProduct('RR-', true);
    fireEvent.click(await resultFor(beta));
    await waitFor(() => expect(detailRequests.mock.calls).toEqual([[alpha.id], [beta.id]]));
    const betaRow = await rowFor(beta);
    expect(within(betaRow).getByTitle('Mét vuông')).toBeInTheDocument();
    expect(within(alphaRow).getByTitle('Viên')).toBeInTheDocument();
  });

  it('prevents saving an incomplete selection while the product detail is pending', async () => {
    let releaseDetails = () => {};
    const detailResponse = new Promise<void>(resolve => { releaseDetails = resolve; });
    server.use(http.get(`${productsUrl}/${alpha.id}`, async () => {
      detailRequests(alpha.id);
      await detailResponse;
      return HttpResponse.json({ data: details[alpha.id] });
    }));
    renderCreatePage();
    await screen.findByText('Kho A (WH)');
    searchForProduct('ALPHA', true);
    fireEvent.click(await resultFor(alpha));
    const saveDraft = () => screen.getByText('Lưu nháp').closest('button');
    const submit = () => screen.getByText('Gửi duyệt').closest('button');
    try {
      await waitFor(() => expect(detailRequests).toHaveBeenCalledOnce());
      expect(saveDraft()).toBeDisabled();
      expect(submit()).toBeDisabled();
      expect(screen.queryByText(alpha.name)).not.toBeInTheDocument();
    } finally {
      releaseDetails();
    }

    expect(await rowFor(alpha)).toBeInTheDocument();
    expect(saveDraft()).toBeEnabled();
    expect(submit()).toBeEnabled();
  });

  it('retries a failed lookup without adding a partial row or losing form input', async () => {
    server.use(http.get(`${productsUrl}/${alpha.id}`, () => {
      detailRequests(alpha.id);
      if (detailRequests.mock.calls.length === 1) {
        return HttpResponse.json({ message: 'Không thể tải sản phẩm' }, { status: 500 });
      }
      return HttpResponse.json({ data: details[alpha.id] });
    }));
    renderCreatePage();
    await screen.findByText('Kho A (WH)');
    const reason = screen.getByLabelText('Lý do bổ sung chung');
    fireEvent.change(reason, { target: { value: 'Bổ sung hàng' } });
    searchForProduct('ALPHA', true);
    fireEvent.click(await resultFor(alpha));
    await waitFor(() => expect(detailRequests).toHaveBeenCalledWith(alpha.id));
    const retry = await screen.findByRole('button', { name: /Thử lại/i });
    expect(screen.queryByText(alpha.name)).not.toBeInTheDocument();
    fireEvent.click(retry);

    expect(await rowFor(alpha)).toBeInTheDocument();
    expect(detailRequests.mock.calls).toEqual([[alpha.id], [alpha.id]]);
    expect(screen.getAllByText(alpha.name)).toHaveLength(1);
    expect(reason).toHaveValue('Bổ sung hàng');
  });
});
