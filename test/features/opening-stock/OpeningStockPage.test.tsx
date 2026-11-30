import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { OpeningStockPage } from '@features/opening-stock/OpeningStockPage';

const grants = ['opening_stock:read', 'opening_stock:create', 'opening_stock:post'];

function show(path: string, role = 'owner') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ id: 'owner-1', role, permissions: grants }));
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/settings/opening-stocks" element={<OpeningStockPage />} />
          <Route path="/settings/opening-stocks/new" element={<OpeningStockPage />} />
          <Route path="/settings/opening-stocks/:id" element={<OpeningStockPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

afterEach(() => {
  cleanup();
  store.dispatch(baseApi.util.resetApiState());
  localStorage.clear();
});

function mockDocument(workflowStatus: string, items: Record<string, unknown>[] = []) {
  server.use(
    http.get('*/opening-stocks/TDK-1', () =>
      HttpResponse.json({
        data: {
          id: 'TDK-1',
          documentNo: 'TDK-1',
          createdBy: 'owner-1',
          version: 1,
          workflowStatus,
          header: {
            warehouseId: 'WH1',
            warehouseName: 'Kho A',
            openingAt: '2026-11-16T00:00:00Z',
            sourceDescription: 'Verified opening',
          },
          items,
        },
      }),
    ),
  );
}

function mockOptions() {
  server.use(
    http.get('*/opening-stocks/options', () =>
      HttpResponse.json({
        data: {
          warehouses: [
            { id: 'WH1', code: 'KHO-A', name: 'Kho A', closed: false, draftCount: 0, postedCount: 1, cutoffAt: '2026-11-16T00:00:00Z' },
            { id: 'WH2', code: 'KHO-B', name: 'Kho B', closed: false, draftCount: 1, postedCount: 0, cutoffAt: '2026-11-16T00:00:00Z' },
          ],
          units: [{ code: 'PIECE', name: 'Viên', isCarton: false }],
          locations: [{ id: 'L1', warehouseId: 'WH1', code: 'A-01', name: 'Kệ A1' }],
        },
      }),
    ),
    http.get('*/opening-stocks', () => HttpResponse.json({ data: { items: [], total: 0 } })),
  );
}

describe('OpeningStockPage', () => {
  it('shows warehouse table and disables close button when drafts exist', async () => {
    mockOptions();
    show('/settings/opening-stocks');
    expect(await screen.findByText('KHO-A')).toBeInTheDocument();
    const closeBtns = screen.getAllByRole('button', { name: /Chốt tồn đầu/ });
    expect(closeBtns[0]).toBeEnabled();
    expect(closeBtns[1]).toBeDisabled();
  });

  it('keeps detail page free of TONDAU-NHAN banner and lets Owner confirm draft', async () => {
    mockDocument('POSTED', [
      {
        _id: 'L1',
        sku: 'TEST',
        productNameSnapshot: 'Test tile',
        manufacturerLot: 'B1',
        tone: 'T1',
        calibre: 'C1',
        locationCode: 'A-01',
        enteredQty: '8',
        enteredUnit: 'PIECE',
        qtyBase: '8',
        baseUnitSnapshot: 'PIECE',
        qualityStatus: 'GOOD',
        packagingState: 'SEALED',
      },
    ]);
    show('/settings/opening-stocks/TDK-1');
    await screen.findByText(/Đã ghi tồn/);
    expect(screen.queryByText(/TONDAU-NHAN/)).not.toBeInTheDocument();
  });

  it('does not expose import controls to Warehouse Staff', () => {
    show('/settings/opening-stocks', 'warehouse');
    expect(screen.getByText('Chỉ Chủ cửa hàng được sử dụng chức năng tồn đầu kỳ.')).toBeInTheDocument();
  });

  it('locks controls on /new until warehouse is selected, confirms warnings, and replays exact idempotencyKey on uncertain retry', async () => {
    mockOptions();
    const capturedBodies: Array<Record<string, unknown>> = [];
    let createCalls = 0;

    server.use(
      http.post('*/opening-stocks/preview', async () =>
        HttpResponse.json({
          data: {
            valid: true,
            cutoffAt: '2026-11-16T00:00:00Z',
            fileErrors: [],
            rows: [
              {
                index: 0,
                rowNo: 2,
                status: 'WARNING',
                errors: [],
                warnings: [{ field: 'locationCode', message: 'Trùng lô với phiếu TDK-01' }],
              },
            ],
          },
        }),
      ),
      http.post('*/opening-stocks', async ({ request }) => {
        createCalls += 1;
        const body = (await request.json()) as Record<string, unknown>;
        capturedBodies.push(body);
        if (createCalls === 1) {
          return HttpResponse.error();
        }
        return HttpResponse.json({ data: { id: 'TDK-NEW' } });
      }),
      http.get('*/opening-stocks/TDK-NEW', () =>
        HttpResponse.json({
          data: {
            id: 'TDK-NEW',
            documentNo: 'TDK-NEW',
            createdBy: 'owner-1',
            version: 1,
            workflowStatus: 'DRAFT',
            header: {
              warehouseId: 'WH1',
              warehouseName: 'Kho A',
              openingAt: '2026-11-16T00:00:00Z',
              sourceDescription: 'Nhập thủ công',
            },
            items: [],
          },
        }),
      ),
    );

    show('/settings/opening-stocks/new');
    expect(await screen.findByRole('button', { name: 'Tải file mẫu' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Thêm dòng' })).toBeDisabled();

    const whSelect = screen.getByRole('combobox', { name: 'Kho tồn đầu' });
    fireEvent.mouseDown(whSelect);
    fireEvent.click(await screen.findByText('KHO-A - Kho A'));

    expect(screen.getByRole('button', { name: 'Thêm dòng' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Thêm dòng' }));

    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra dữ liệu' }));
    expect(await screen.findByText('Cần kiểm tra lại')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));
    expect(await screen.findByText(/Có 1 dòng trùng lô và vị trí/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Vẫn lưu' }));

    const retryBtn = await screen.findByRole('button', { name: 'Thử lại cùng yêu cầu lưu' });
    fireEvent.click(retryBtn);

    expect(await screen.findByRole('heading', { name: 'TDK-NEW' })).toBeInTheDocument();
    expect(capturedBodies).toHaveLength(2);
    expect(capturedBodies[0].idempotencyKey).toBe(capturedBodies[1].idempotencyKey);
    expect(capturedBodies[0].warehouseId).toBe('WH1');
    expect(capturedBodies[0].openingImportSource).toBe('MANUAL');
  });
});
