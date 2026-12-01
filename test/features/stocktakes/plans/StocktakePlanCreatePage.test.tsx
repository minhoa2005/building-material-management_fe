import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { store } from '@app/store';
import { baseApi, vnToday } from '@shared/lib';
import { server } from '@test/msw/server';
import { StocktakePlanCreatePage } from '@features/stocktakes/plans/StocktakePlanCreatePage';

function offsetDay(days: number): string {
  const [y, m, d] = vnToday().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function renderCreatePage() {
  localStorage.setItem('tile_erp_user', JSON.stringify({ id: 'u-1', role: 'owner', name: 'Chủ cửa hàng', permissions: ['stocktake:create'] }));
  window.dispatchEvent(new Event('storage'));
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/stocktake-plans/create']}>
        <Routes>
          <Route path="/stocktake-plans/create" element={<StocktakePlanCreatePage />} />
          <Route path="/stocktake-plans/:id" element={<div>Plan detail</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  store.dispatch(baseApi.util.resetApiState());
});

describe('StocktakePlanCreatePage date validation', () => {
  it('sets min to today on date inputs and rejects past startDate/endDate or endDate before startDate', async () => {
    let submittedCount = 0;
    server.use(
      http.get('*/stocktakes/options', () => HttpResponse.json({
        success: true,
        data: {
          warehouses: [{ id: 'wh-1', code: 'WH-1', name: 'Kho 1' }],
          locations: [{ id: 'loc-1', warehouseId: 'wh-1', code: 'A-01', name: 'Kệ A1' }],
          counters: [{ id: 'u-2', fullName: 'Thủ kho', warehouseIds: ['wh-1'] }],
          products: [],
          lockedLocationIds: [],
        },
      })),
      http.post('*/stocktake-plans', () => {
        submittedCount += 1;
        return HttpResponse.json({ success: true, data: { id: 'KHKK-1' } });
      }),
    );

    renderCreatePage();
    const today = vnToday();
    const yesterday = offsetDay(-1);
    const nextWeek = offsetDay(7);
    const tomorrow = offsetDay(1);

    const startInput = await screen.findByLabelText('Ngày bắt đầu');
    const endInput = screen.getByLabelText('Ngày kết thúc');

    expect(startInput).toHaveAttribute('min', today);
    expect(endInput).toHaveAttribute('min', today);

    // Past startDate and past endDate should show validation errors and block submission.
    fireEvent.change(startInput, { target: { value: yesterday } });
    fireEvent.change(endInput, { target: { value: yesterday } });
    fireEvent.click(screen.getByRole('button', { name: 'Tạo kế hoạch kiểm kê' }));

    expect(await screen.findByText('Ngày bắt đầu không được ở trong quá khứ')).toBeInTheDocument();
    expect(await screen.findByText('Ngày kết thúc không được ở trong quá khứ')).toBeInTheDocument();
    expect(submittedCount).toBe(0);

    // Future startDate updates endDate min and rejects an endDate before startDate.
    fireEvent.change(startInput, { target: { value: nextWeek } });
    await waitFor(() => expect(endInput).toHaveAttribute('min', nextWeek));
    fireEvent.change(endInput, { target: { value: tomorrow } });
    fireEvent.click(screen.getByRole('button', { name: 'Tạo kế hoạch kiểm kê' }));

    expect(await screen.findByText('Ngày kết thúc phải sau ngày bắt đầu')).toBeInTheDocument();
    expect(submittedCount).toBe(0);

    // Selecting QUARTERLY with startDate sets endDate min to +3 months (period 2).
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Tần suất' }));
    fireEvent.click(await screen.findByText('Hằng quý'));
    const [y, m, d] = nextWeek.split('-').map(Number);
    const qTotal = m - 1 + 3;
    const qYear = y + Math.floor(qTotal / 12);
    const qMonth = qTotal % 12;
    const qLast = new Date(Date.UTC(qYear, qMonth + 1, 0)).getUTCDate();
    const expectedQuarterMin = `${qYear}-${String(qMonth + 1).padStart(2, '0')}-${String(Math.min(d, qLast)).padStart(2, '0')}`;
    await waitFor(() => expect(endInput).toHaveAttribute('min', expectedQuarterMin));
  });
});
