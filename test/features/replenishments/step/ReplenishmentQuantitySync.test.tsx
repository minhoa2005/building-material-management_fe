import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@test/msw/server';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { ReplenishmentCreatePage } from '@features/replenishments/step/ReplenishmentCreatePage';
import type { ReplenishmentOptionProduct } from '@shared/types/replenishments/replenishment.types';

const warehouseId = '671e00000000000000000011';
const wholeProduct: ReplenishmentOptionProduct = {
  id: '671e00000000000000000041',
  sku: 'TILE-WHOLE',
  name: 'Gạch nguyên viên 60x60',
  baseUnit: 'PIECE',
  wholeBaseUnits: true,
  units: [
    { id: 'u-piece', code: 'PIECE', name: 'Viên', basePerUnit: '1' },
    { id: 'u-box', code: 'BOX', name: 'Thùng', basePerUnit: '4', isCarton: true },
    { id: 'u-m2', code: 'M2', name: 'm²', basePerUnit: '2.777777777778', areaMm2: '1000000' },
  ],
};
const fractionalProduct: ReplenishmentOptionProduct = {
  id: '671e00000000000000000042',
  sku: 'GROUT-KG',
  name: 'Keo chà ron (Kg)',
  baseUnit: 'KG',
  wholeBaseUnits: false,
  units: [{ id: 'u-kg', code: 'KG', name: 'Kg', basePerUnit: '1' }],
};

function setupOptionHandlers(products: ReplenishmentOptionProduct[]) {
  return [
    http.get('*/replenishments/options', () =>
      HttpResponse.json({
        success: true,
        data: { warehouses: [{ id: warehouseId, code: 'WH-HN', name: 'Kho Hà Nội', isActive: true }] },
      }),
    ),
    http.get('*/replenishments/options/products', ({ request }) => {
      const q = (new URL(request.url).searchParams.get('q') ?? '').toLowerCase();
      const items = products
        .filter((p) => p.sku.toLowerCase().includes(q) || p.name.toLowerCase().includes(q))
        .map(({ id, sku, name, baseUnit }) => ({ id, sku, name, baseUnit }));
      return HttpResponse.json({ success: true, data: { items } });
    }),
    http.get('*/replenishments/options/products/:productId', ({ params }) =>
      HttpResponse.json({ success: true, data: products.find((p) => p.id === params.productId) }),
    ),
    http.post('*/replenishments/suggestions', () => HttpResponse.json({ success: true, data: [] })),
  ];
}

function renderCreatePage() {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({ role: 'warehouse', permissions: ['replenishment_request:create'], name: 'Nhân viên kho' }),
  );
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/replenishments/create']}>
        <ReplenishmentCreatePage />
      </MemoryRouter>
    </Provider>,
  );
}

async function addProductBySku(sku: string) {
  const search = await screen.findByPlaceholderText(/Tìm kiếm sản phẩm/i);
  fireEvent.change(search, { target: { value: sku } });
  fireEvent.keyDown(search, { key: 'Enter' });
  const option = await screen.findByText(new RegExp(`${sku}\\s*-`));
  fireEvent.click(option);
  await waitFor(() => expect(screen.getAllByLabelText('Số lượng yêu cầu').length).toBeGreaterThan(0));
}

async function fillRequiredHeader() {
  await screen.findByText(/Kho Hà Nội/);
  const dateInput = document.querySelector('input[type="date"]') as HTMLInputElement;
  fireEvent.change(dateInput, { target: { value: '2026-12-20' } });
  fireEvent.change(screen.getByLabelText('Lý do bổ sung chung'), { target: { value: 'Bổ sung tồn kho' } });
}

describe('ReplenishmentCreatePage quantity sync', () => {
  beforeEach(() => {
    localStorage.clear();
    store.dispatch(baseApi.util.resetApiState());
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('defers new errors while typing "1," until blur, preserves pasted invalid text, and clears error immediately on fix', async () => {
    server.use(...setupOptionHandlers([fractionalProduct]));
    renderCreatePage();
    await addProductBySku('GROUT-KG');

    const qtyInput = screen.getByLabelText('Số lượng yêu cầu');
    // Typing an intermediate state should not show a new error before blur.
    fireEvent.change(qtyInput, { target: { value: '1,' } });
    expect(qtyInput).not.toHaveAttribute('aria-invalid', 'true');

    // Leaving the field reports the error and preserves the invalid text for editing.
    fireEvent.blur(qtyInput);
    expect(qtyInput).toHaveAttribute('aria-invalid', 'true');
    expect(qtyInput).toHaveValue('1,');

    // Pasting invalid text keeps the text intact so the user can edit it.
    fireEvent.change(qtyInput, { target: { value: '1.234,56' } });
    fireEvent.blur(qtyInput);
    expect(qtyInput).toHaveAttribute('aria-invalid', 'true');
    expect(qtyInput).toHaveValue('1.234,56');

    // Fixing an errored field clears the error immediately on change.
    fireEvent.change(qtyInput, { target: { value: '1,5' } });
    expect(qtyInput).not.toHaveAttribute('aria-invalid', 'true');
    fireEvent.change(qtyInput, { target: { value: '1,' } });
    expect(qtyInput).not.toHaveAttribute('aria-invalid', 'true');
    fireEvent.blur(qtyInput);
    expect(qtyInput).toHaveAttribute('aria-invalid', 'true');
  });

  it('normalizes comma and redundant zeros to "1.5" in evaluate and save payloads for wholeBaseUnits = false', async () => {
    const evaluateBodies: Array<Record<string, unknown>> = [];
    const saveBodies: Array<Record<string, unknown>> = [];
    server.use(
      ...setupOptionHandlers([fractionalProduct]),
      http.post('*/replenishments/evaluate', async ({ request }) => {
        evaluateBodies.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ success: true, data: [{ warningRequired: false, warnings: [] }] });
      }),
      http.post('*/replenishments', async ({ request }) => {
        saveBodies.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({
          success: true,
          data: { id: 'rr-new', version: 1, workflowStatus: 'DRAFT' },
        });
      }),
    );

    renderCreatePage();
    await fillRequiredHeader();
    await addProductBySku('GROUT-KG');

    const qtyInput = screen.getByLabelText('Số lượng yêu cầu');
    fireEvent.change(qtyInput, { target: { value: '001,500000000' } });
    fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/i }));

    await waitFor(() => expect(saveBodies).toHaveLength(1));
    expect(evaluateBodies[0].lines).toMatchObject([{ enteredQty: '1.5' }]);
    expect(saveBodies[0].lines).toMatchObject([{ enteredQty: '1.5' }]);
  });

  it('blocks ceiling/precision violations and wholeBaseUnits = true fractional values before evaluate or save', async () => {
    const evaluateSpy = vi.fn();
    const saveSpy = vi.fn();
    server.use(
      ...setupOptionHandlers([wholeProduct, fractionalProduct]),
      http.post('*/replenishments/evaluate', () => {
        evaluateSpy();
        return HttpResponse.json({ success: true, data: [] });
      }),
      http.post('*/replenishments', () => {
        saveSpy();
        return HttpResponse.json({ success: true, data: {} });
      }),
    );

    renderCreatePage();
    await fillRequiredHeader();
    await addProductBySku('TILE-WHOLE');

    const qtyInput = screen.getByLabelText('Số lượng yêu cầu');
    for (const invalid of ['1,5', '100000000000000', '0.0000001', '1e3']) {
      fireEvent.change(qtyInput, { target: { value: invalid } });
      fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/i }));
      expect(qtyInput).toHaveAttribute('aria-invalid', 'true');
    }
    expect(evaluateSpy).not.toHaveBeenCalled();
    expect(saveSpy).not.toHaveBeenCalled();
  });
});
