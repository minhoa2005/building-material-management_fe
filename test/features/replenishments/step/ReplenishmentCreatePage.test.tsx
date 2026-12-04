import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@test/msw/server';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { ReplenishmentCreatePage } from '@features/replenishments/step/ReplenishmentCreatePage';
import type { ReplenishmentOptionProduct } from '@shared/types/replenishments/replenishment.types';

function renderCreatePage(role: string, permissions: string[] = []) {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role, permissions, name: 'Nhân viên kho' }));
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/replenishments/create']}>
        <ReplenishmentCreatePage />
      </MemoryRouter>
    </Provider>,
  );
}

function createProductOptionHandlers(products: ReplenishmentOptionProduct[]) {
  return [
    http.get('*/replenishments/options', () => HttpResponse.json({ success: true, data: {
      warehouses: [{ id: '671e00000000000000000011', code: 'WH-HN', name: 'Kho Hà Nội', isActive: true }],
    } })),
    http.get('*/replenishments/options/products', ({ request }) => {
      const q = new URL(request.url).searchParams.get('q') ?? '';
      const items = products.filter(product => product.sku.includes(q))
        .map(({ id, sku, name, baseUnit }) => ({ id, sku, name, baseUnit }));
      return HttpResponse.json({ success: true, data: { items } });
    }),
    http.get('*/replenishments/options/products/:productId', ({ params }) =>
      HttpResponse.json({ success: true, data: products.find(product => product.id === params.productId) }),
    ),
  ];
}

describe('ReplenishmentCreatePage', () => {
  beforeEach(() => {
    localStorage.clear();
    store.dispatch(baseApi.util.resetApiState());
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('blocks accountant role with 403', () => {
    renderCreatePage('accountant');
    expect(
      screen.getByText('Bạn chưa có quyền tạo đề nghị nhập hàng.'),
    ).toBeInTheDocument();
  });

  it('blocks owner role with 403', () => {
    renderCreatePage('owner');
    expect(
      screen.getByText('Bạn chưa có quyền tạo đề nghị nhập hàng.'),
    ).toBeInTheDocument();
  });

  it('renders creation form for warehouse role', async () => {
    renderCreatePage('warehouse', ['replenishment_request:create']);
    expect(await screen.findByText('Kho nhận hàng')).toBeInTheDocument();
    expect(screen.getByText('Ngày cần hàng')).toBeInTheDocument();
    expect(screen.getByText('Lý do bổ sung chung')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lưu nháp/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi duyệt/i })).toBeInTheDocument();
    const neededOnInput = document.querySelector('input[type="date"]') as HTMLInputElement | null;
    expect(neededOnInput).not.toBeNull();
    expect(neededOnInput?.value).toBe('');
  });

  it('shows all invalid draft fields and stops before evaluate or save', async () => {
    const evaluate = vi.fn();
    const save = vi.fn();
    server.use(
      http.get('*/replenishments/options', () => HttpResponse.json({ data: {
        warehouses: [{ id: 'warehouse', name: 'Kho A', code: 'WH' }], products: [], sources: [],
      } })),
      http.post('*/replenishments/evaluate', () => { evaluate(); return HttpResponse.json({ data: [] }); }),
      http.post('*/replenishments', () => { save(); return HttpResponse.json({ data: {} }); }),
    );
    renderCreatePage('warehouse', ['replenishment_request:create']);
    const reason = await screen.findByLabelText('Lý do bổ sung chung');
    fireEvent.change(reason, { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/i }));

    expect(screen.getByLabelText('Ngày cần hàng')).toHaveAccessibleDescription('Chọn ngày cần hàng.');
    expect(reason).toHaveAccessibleDescription('Nhập lý do bổ sung.');
    expect(reason).toHaveValue('   ');
    expect(screen.getByText('Vui lòng thêm ít nhất một sản phẩm vào danh sách yêu cầu.')).toBeInTheDocument();
    expect(evaluate).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
    fireEvent.change(reason, { target: { value: 'Bổ sung hàng' } });
    expect(reason).not.toHaveAttribute('aria-invalid');
    expect(screen.getByLabelText('Ngày cần hàng')).toHaveAttribute('aria-invalid', 'true');
  });

  it('renders creation form for sales role', async () => {
    renderCreatePage('sales', ['replenishment_request:create']);
    expect(await screen.findByText('Kho nhận hàng')).toBeInTheDocument();
  });

  it('navigates back to the previous page or falls back to /replenishments when opened directly', async () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', permissions: ['replenishment_request:create'] }));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/dashboard', '/replenishments/create']}>
          <Routes>
            <Route path="/dashboard" element={<div>Dashboard Page</div>} />
            <Route path="/replenishments/create" element={<ReplenishmentCreatePage />} />
            <Route path="/replenishments" element={<div>Replenishments List Page</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Quay lại/i }));
    expect(await screen.findByText('Dashboard Page')).toBeInTheDocument();

    cleanup();
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/replenishments/create']}>
          <Routes>
            <Route path="/replenishments/create" element={<ReplenishmentCreatePage />} />
            <Route path="/replenishments" element={<div>Replenishments List Page</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Quay lại/i }));
    expect(await screen.findByText('Replenishments List Page')).toBeInTheDocument();
  });

  it('blocks edit mode with 403 when lacking replenishment_request:update permission', () => {
    localStorage.setItem(
      'tile_erp_user',
      JSON.stringify({ role: 'accountant', permissions: ['replenishment_request:read'] }),
    );
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/replenishments/671e00000000000000000001/edit']}>
          <Routes>
            <Route path="/replenishments/:id/edit" element={<ReplenishmentCreatePage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByText('Bạn chưa có quyền sửa đề nghị nhập hàng.')).toBeInTheDocument();
  });

  it('loads a DRAFT replenishment in edit mode', async () => {
    const { mockReplenishmentDetail } = await import('@test/msw/handlers');
    server.use(
      http.get('*/replenishments/:id', () =>
        HttpResponse.json({
          success: true,
          data: {
            ...mockReplenishmentDetail,
            id: '671e00000000000000000201',
            documentNo: 'RR-EDIT-001',
            workflowStatus: 'DRAFT',
          },
        }),
      ),
    );

    localStorage.setItem(
      'tile_erp_user',
      JSON.stringify({
        role: 'warehouse',
        permissions: ['replenishment_request:read', 'replenishment_request:update'],
      }),
    );

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/replenishments/671e00000000000000000201/edit']}>
          <Routes>
            <Route path="/replenishments/:id/edit" element={<ReplenishmentCreatePage />} />
            <Route path="/replenishments/:id" element={<div>Replenishment Detail Page</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    expect(
      await screen.findByRole('heading', { name: /Cập nhật đề nghị nhập hàng, RR-EDIT-001/ }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Lý do bổ sung chung')).toHaveValue(
      mockReplenishmentDetail.triggerReason,
    );
    expect(screen.getByRole('button', { name: /(?:save\s+)?Lưu$/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Quay lại/i }));
    expect(await screen.findByText('Replenishment Detail Page')).toBeInTheDocument();
  });

  it('blocks editing when replenishment is already SUBMITTED', async () => {
    const { mockReplenishmentDetail } = await import('@test/msw/handlers');
    server.use(
      http.get('*/replenishments/:id', () =>
        HttpResponse.json({
          success: true,
          data: {
            ...mockReplenishmentDetail,
            id: '671e00000000000000000202',
            documentNo: 'RR-SUBMITTED-001',
            workflowStatus: 'SUBMITTED',
          },
        }),
      ),
    );

    localStorage.setItem(
      'tile_erp_user',
      JSON.stringify({
        role: 'warehouse',
        permissions: ['replenishment_request:read', 'replenishment_request:update'],
      }),
    );

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/replenishments/671e00000000000000000202/edit']}>
          <Routes>
            <Route path="/replenishments/:id/edit" element={<ReplenishmentCreatePage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    expect(await screen.findByText('Không thể chỉnh sửa đề nghị này')).toBeInTheDocument();
  });

  it('locks warehouse selection in edit mode and triggers one lazy suggestion fetch for existing lines', async () => {
    const { mockReplenishmentDetail } = await import('@test/msw/handlers');
    const suggestionCalls: Array<Record<string, unknown>> = [];
    server.use(
      http.get('*/replenishments/options', () =>
        HttpResponse.json({
          success: true,
          data: {
            warehouses: [
              { id: '671e00000000000000000011', code: 'WH-HN', name: 'Kho Hà Nội', isActive: true },
            ],
            products: [
              {
                id: '671e00000000000000000041',
                sku: 'TILE-PRIM-80',
                name: 'Gạch Prime Khắc Kim 80x80',
                baseUnit: 'PIECE',
                wholeBaseUnits: true,
                units: [{ id: 'u1', code: 'PIECE', name: 'viên', basePerUnit: '1' }],
              },
            ],
            sources: [],
          },
        }),
      ),
      http.get('*/replenishments/:id', () =>
        HttpResponse.json({
          success: true,
          data: {
            ...mockReplenishmentDetail,
            id: '671e00000000000000000203',
            documentNo: 'RR-EDIT-LOCK',
            workflowStatus: 'DRAFT',
          },
        }),
      ),
      http.post('*/replenishments/suggestions', async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        suggestionCalls.push(body);
        return HttpResponse.json({
          success: true,
          data: [
            {
              lineNo: 1,
              productId: '671e00000000000000000041',
              basis: 'MIN_STOCK',
              suggestedQtyBase: '25',
              availableQtyBase: '5',
              minimumQtyBase: '30',
              status: 'OK',
            },
          ],
        });
      }),
    );

    localStorage.setItem(
      'tile_erp_user',
      JSON.stringify({
        role: 'warehouse',
        permissions: ['replenishment_request:read', 'replenishment_request:update'],
      }),
    );

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/replenishments/671e00000000000000000203/edit']}>
          <Routes>
            <Route path="/replenishments/:id/edit" element={<ReplenishmentCreatePage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    const applyBtn = await screen.findByLabelText(/Áp dụng đề xuất 25/, {}, { timeout: 5000 });
    expect(applyBtn).toBeInTheDocument();
    expect(suggestionCalls).toHaveLength(1);
    expect(suggestionCalls[0].requestId).toBe('671e00000000000000000203');

    const warehouseCombobox = screen.getByLabelText(/Kho nhận hàng/i);
    expect(warehouseCombobox).toBeDisabled();
  });

  it('calls suggestions lazily on add/source change, never on empty form or qty/note/apply edits, and ignores stale or deleted-row responses', async () => {
    const suggestionCalls: Array<{ warehouseId: string; lines: Array<{ productId: string; source?: Record<string, unknown> }> }> = [];
    const evaluateCalls: Array<unknown> = [];

    const optionsProducts = [
      {
        id: '671e00000000000000000041',
        sku: 'TILE-A',
        name: 'Gạch A 60x60',
        baseUnit: 'PIECE',
        wholeBaseUnits: true,
        units: [
          { id: 'u-piece', code: 'PIECE', name: 'viên', basePerUnit: '1' },
          { id: 'u-box', code: 'BOX', name: 'Thùng', basePerUnit: '4', isCarton: true },
        ],
      },
      {
        id: '671e00000000000000000042',
        sku: 'TILE-B',
        name: 'Gạch B 80x80',
        baseUnit: 'PIECE',
        wholeBaseUnits: true,
        units: [{ id: 'u-piece', code: 'PIECE', name: 'viên', basePerUnit: '1' }],
      },
    ];

    server.use(
      ...createProductOptionHandlers(optionsProducts),
      http.get('*/replenishments/options/sources', () =>
        HttpResponse.json({
          success: true,
          data: {
            items: [
              {
                id: '671e00000000000000000501',
                documentNo: 'SO-261129-0001',
                documentType: 'sales_orders',
                version: 1,
                items: [
                  {
                    id: '671e00000000000000000511',
                    productId: '671e00000000000000000041',
                    label: 'Gạch A 60x60 - 45 viên',
                  },
                ],
              },
            ],
            total: 1,
            page: 1,
            limit: 100,
          },
        }),
      ),
      http.post('*/replenishments/evaluate', async ({ request }) => {
        evaluateCalls.push(await request.json());
        return HttpResponse.json({ success: true, data: [] });
      }),
      http.post('*/replenishments/suggestions', async ({ request }) => {
        const body = (await request.json()) as {
          warehouseId: string;
          lines: Array<{ productId: string; source?: { triggerType?: string } }>;
        };
        suggestionCalls.push(body);
        return HttpResponse.json({
          success: true,
          data: body.lines.map((line, index) => ({
            lineNo: index + 1,
            productId: line.productId,
            basis: line.source?.triggerType === 'SALES_SHORTAGE' ? 'SALES_SHORTAGE' : 'MIN_STOCK',
            suggestedQtyBase: line.source?.triggerType === 'SALES_SHORTAGE' ? '45' : line.productId.endsWith('41') ? '30' : '15',
            availableQtyBase: '10',
            minimumQtyBase: line.source?.triggerType === 'SALES_SHORTAGE' ? null : '40',
            status: 'OK',
          })),
        });
      }),
    );

    renderCreatePage('sales', ['replenishment_request:create', 'sales_order:read']);

    const searchInput = await screen.findByPlaceholderText(/Tìm kiếm sản phẩm/i);
    // Wait briefly to confirm empty form fires 0 suggestion / evaluate calls
    await new Promise((r) => setTimeout(r, 260));
    expect(suggestionCalls).toHaveLength(0);
    expect(evaluateCalls).toHaveLength(0);

    // Add first product
    fireEvent.change(searchInput, { target: { value: 'TILE-A' } });
    fireEvent.keyDown(searchInput, { key: 'Enter' });
    fireEvent.click(await screen.findByText(/TILE-A - Gạch A 60x60/));

    const apply30 = await screen.findByLabelText('Áp dụng đề xuất 30 viên', {}, { timeout: 5000 });
    expect(apply30).toBeInTheDocument();
    expect(suggestionCalls).toHaveLength(1);
    expect(evaluateCalls).toHaveLength(0);

    // Edit quantity, reason note, and click Apply -> 0 additional suggestion or evaluate calls
    const qtyInput = screen.getByLabelText('Số lượng yêu cầu');
    fireEvent.change(qtyInput, { target: { value: '12' } });
    const noteInput = screen.getByLabelText('Lý do cho dòng này');
    fireEvent.change(noteInput, { target: { value: 'Cần gấp' } });
    fireEvent.click(apply30);

    await waitFor(() => expect(qtyInput).toHaveValue('30'));
    await new Promise((r) => setTimeout(r, 260));
    expect(suggestionCalls).toHaveLength(1);
    expect(evaluateCalls).toHaveLength(0);

    // Attach SO source -> triggers suggestion refresh with SALES_SHORTAGE -> 45 viên
    fireEvent.click(screen.getByLabelText('Nguồn nhu cầu'));
    const selectSoBtn = await screen.findByText('Chọn', {}, { timeout: 5000 });
    fireEvent.click(selectSoBtn);

    expect(await screen.findByLabelText('Áp dụng đề xuất 45 viên', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(suggestionCalls).toHaveLength(2);
    expect(suggestionCalls[1].lines[0].source?.triggerType).toBe('SALES_SHORTAGE');

    // Clear SO source -> returns to MIN_STOCK -> 30 viên
    fireEvent.click(screen.getByLabelText('Xóa chứng từ nguồn'));
    expect(await screen.findByLabelText('Áp dụng đề xuất 30 viên', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(suggestionCalls).toHaveLength(3);
    expect(evaluateCalls).toHaveLength(0);
  });

  it('does not misassign suggestion when deleting a row while a request is in flight and keeps Save/Submit enabled on suggestion error', async () => {
    let releaseRequest!: () => void;
    const inFlightGate = new Promise<void>((resolve) => {
      releaseRequest = resolve;
    });

    server.use(
      ...createProductOptionHandlers([
        {
          id: '671e00000000000000000041',
          sku: 'TILE-A',
          name: 'Gạch A',
          baseUnit: 'PIECE',
          wholeBaseUnits: true,
          units: [{ id: 'u1', code: 'PIECE', name: 'viên', basePerUnit: '1' }],
        },
        {
          id: '671e00000000000000000042',
          sku: 'TILE-B',
          name: 'Gạch B',
          baseUnit: 'PIECE',
          wholeBaseUnits: true,
          units: [{ id: 'u1', code: 'PIECE', name: 'viên', basePerUnit: '1' }],
        },
      ]),
      http.post('*/replenishments/suggestions', async ({ request }) => {
        const body = (await request.json()) as { lines: Array<{ productId: string }> };
        await inFlightGate;
        return HttpResponse.json({
          success: true,
          data: body.lines.map((line, index) => ({
            lineNo: index + 1,
            productId: line.productId,
            basis: 'MIN_STOCK',
            suggestedQtyBase: line.productId.endsWith('41') ? '99' : '17',
            availableQtyBase: '0',
            minimumQtyBase: line.productId.endsWith('41') ? '99' : '17',
            status: 'OK',
          })),
        });
      }),
    );

    renderCreatePage('warehouse', ['replenishment_request:create']);
    const searchInput = await screen.findByPlaceholderText(/Tìm kiếm sản phẩm/i);

    // Add TILE-A and TILE-B quickly within debounce window
    fireEvent.change(searchInput, { target: { value: 'TILE-A' } });
    fireEvent.keyDown(searchInput, { key: 'Enter' });
    fireEvent.click(await screen.findByText(/TILE-A - Gạch A/));
    await screen.findByText('Gạch A');

    fireEvent.change(searchInput, { target: { value: 'TILE-B' } });
    fireEvent.keyDown(searchInput, { key: 'Enter' });
    fireEvent.click(await screen.findByText(/TILE-B - Gạch B/));
    await screen.findByText('Gạch B');

    // Wait for debounced request to be dispatched and in-flight
    await new Promise((r) => setTimeout(r, 260));

    // Delete first row (TILE-A) while request for [TILE-A, TILE-B] is in flight
    fireEvent.click(screen.getByLabelText('Xóa mặt hàng 1'));

    // Release in-flight response -> remaining TILE-B must get 17 viên, NOT 99 viên
    releaseRequest();
    expect(await screen.findByLabelText('Áp dụng đề xuất 17 viên', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByLabelText('Áp dụng đề xuất 99 viên')).not.toBeInTheDocument();

    // Now test suggestion API error -> buttons stay enabled and manual input remains usable
    cleanup();
    server.use(
      http.post('*/replenishments/suggestions', () =>
        HttpResponse.json({ success: false, message: 'Server error' }, { status: 500 }),
      ),
    );

    renderCreatePage('warehouse', ['replenishment_request:create']);
    const searchInput2 = await screen.findByPlaceholderText(/Tìm kiếm sản phẩm/i);
    fireEvent.change(searchInput2, { target: { value: 'TILE-A' } });
    fireEvent.keyDown(searchInput2, { key: 'Enter' });
    fireEvent.click(await screen.findByText(/TILE-A - Gạch A/));

    expect(await screen.findByText('Chưa lấy được đề xuất', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText('Lưu nháp').closest('button')).not.toBeDisabled();
    expect(screen.getByText('Gửi duyệt').closest('button')).not.toBeDisabled();
    const qtyInput = screen.getByLabelText('Số lượng yêu cầu');
    expect(qtyInput).not.toBeDisabled();
    fireEvent.change(qtyInput, { target: { value: '22' } });
    expect(qtyInput).toHaveValue('22');
  });

  // QĐ-06: the creator may edit a SUBMITTED request; saving calls PUT only with "Lưu và gửi lại".
  it('lets only the creator edit a SUBMITTED request and saves via PUT "Lưu và gửi lại"', async () => {
    const requestId = '671e00000000000000000906';
    const warehouseId = '671e00000000000000000011';
    const productId = '671e00000000000000000041';
    let putBody: Record<string, unknown> | null = null;
    let submitCalled = false;

    server.use(
      ...createProductOptionHandlers([
        {
          id: productId,
          sku: 'TILE-A',
          name: 'Gạch A',
          baseUnit: 'PIECE',
          wholeBaseUnits: true,
          units: [{ id: 'u1', code: 'PIECE', name: 'Viên', basePerUnit: '1' }],
        },
      ]),
      http.get(`*/replenishments/${requestId}`, () =>
        HttpResponse.json({
          success: true,
          data: {
            _id: requestId,
            documentNo: 'RR-SUBMITTED-01',
            workflowStatus: 'SUBMITTED',
            version: 3,
            createdBy: 'u-creator',
            createdByUser: { id: 'u-creator', fullName: 'Kho A' },
            createdAt: '2026-12-02T08:00:00.000Z',
            header: {
              warehouseId,
              neededOn: '2026-12-10',
              triggerReason: 'Bổ sung tồn kho',
            },
            items: [
              {
                _id: 'line-1',
                lineNo: 1,
                productId,
                productNameSnapshot: 'Gạch A',
                enteredUnit: 'PIECE',
                enteredQty: '10',
                qtyBase: '10',
                baseUnitSnapshot: 'PIECE',
                baseUnitsPerUnit: '1',
                details: { triggerType: 'MANUAL_OTHER', source: { triggerType: 'MANUAL_OTHER' } },
              },
            ],
          },
        }),
      ),
      http.post('*/replenishments/evaluate', () =>
        HttpResponse.json({
          success: true,
          data: [{ lineNo: 1, warnings: [], requiresIndependentConfirmation: false }],
        }),
      ),
      http.put(`*/replenishments/${requestId}`, async ({ request }) => {
        putBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ success: true, data: { id: requestId, workflowStatus: 'SUBMITTED', version: 4 } });
      }),
      http.post(`*/replenishments/${requestId}/submit`, () => {
        submitCalled = true;
        return HttpResponse.json({ success: true, data: { id: requestId, workflowStatus: 'SUBMITTED' } });
      }),
    );

    const renderEditAs = (userId: string) => {
      store.dispatch(baseApi.util.resetApiState());
      localStorage.setItem(
        'tile_erp_user',
        JSON.stringify({ id: userId, role: 'warehouse', permissions: ['replenishment_request:read', 'replenishment_request:update'] }),
      );
      return render(
        <Provider store={store}>
          <MemoryRouter initialEntries={[`/replenishments/${requestId}/edit`]}>
            <Routes>
              <Route path="/replenishments/:id/edit" element={<ReplenishmentCreatePage />} />
              <Route path="/replenishments/:id" element={<div>Detail {requestId}</div>} />
            </Routes>
          </MemoryRouter>
        </Provider>,
      );
    };

    // Non-creator is blocked with 403.
    renderEditAs('u-other');
    expect(await screen.findByText('Không thể chỉnh sửa đề nghị này')).toBeInTheDocument();
    cleanup();

    // Creator can edit and sees "Lưu và gửi lại" instead of "Lưu nháp"/"Gửi duyệt".
    renderEditAs('u-creator');
    const resubmitBtn = await screen.findByRole('button', { name: /Lưu và gửi lại/ });
    expect(resubmitBtn).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Gửi duyệt$/ })).not.toBeInTheDocument();

    const qtyInput = await screen.findByLabelText('Số lượng yêu cầu');
    fireEvent.change(qtyInput, { target: { value: '15' } });
    fireEvent.click(resubmitBtn);

    await waitFor(() => expect(putBody).not.toBeNull());
    expect(putBody).toMatchObject({
      expectedVersion: 3,
      lines: [expect.objectContaining({ id: 'line-1', enteredQty: '15' })],
    });
    expect(submitCalled).toBe(false);
    expect(await screen.findByText(`Detail ${requestId}`)).toBeInTheDocument();
  });
});
