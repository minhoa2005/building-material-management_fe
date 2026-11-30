import { render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { server } from '@test/msw/server';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { LiveStocktakesPage } from '@features/stocktakes/list/LiveStocktakesPage';

const planned = { id: 'st-1', documentNo: 'KK-HN-261101-0001', workflowStatus: 'PLANNED', createdAt: '2026-11-01T00:00:00Z', header: { warehouseId: 'wh-1', plannedAt: '2026-11-10T01:00:00Z', scopeLocationIds: ['loc-1'] } };
const counting = { id: 'st-2', documentNo: 'KK-HN-261102-0002', workflowStatus: 'COUNTING', createdAt: '2026-11-02T00:00:00Z', header: { warehouseId: 'wh-1', plannedAt: '2026-11-03T01:00:00Z', cutoffAt: '2026-11-04T02:30:00Z', scopeLocationIds: ['loc-1', 'loc-2'] } };

let requests: URL[] = [];
const mockList = (items: unknown[] = [planned, counting]) => {
  requests = [];
  server.use(
    http.get('*/inventory/options', () => HttpResponse.json({ success: true, data: {
      warehouses: [{ id: 'wh-1', code: 'WH-HN', name: 'Kho Hà Nội' }],
      locations: [{ id: 'loc-1', warehouseId: 'wh-1', code: 'A-01', name: 'Kệ A' }, { id: 'loc-2', warehouseId: 'wh-1', code: 'A-02', name: 'Kệ B' }],
    } })),
    http.get('*/stocktakes', ({ request }) => {
      const url = new URL(request.url);
      requests.push(url);
      return HttpResponse.json({ success: true, data: { items: url.searchParams.get('status') === 'NOMATCH' ? [] : items, total: items.length } });
    }),
  );
};
const lastQuery = () => requests.at(-1)!.searchParams;

const setUser = (permissions: string[]) => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'owner', name: 'Chủ Cửa Hàng', permissions }));
  window.dispatchEvent(new Event('storage'));
};
const renderPage = () => render(<Provider store={store}><MemoryRouter><LiveStocktakesPage /></MemoryRouter></Provider>);
const openDrawer = () => fireEvent.click(screen.getByRole('button', { name: 'Tìm kiếm nâng cao' }));
const apply = () => fireEvent.click(screen.getByRole('button', { name: 'Áp dụng' }));
const pickOption = async (label: string, option: string) => {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: label }));
  fireEvent.click(await screen.findByText(option, { selector: '.ant-select-item-option-content' }));
};

afterEach(() => {
  cleanup();
  localStorage.clear();
  store.dispatch(baseApi.util.resetApiState());
});

describe('stocktake list search (UC-93)', () => {
  it('separates the scheduled time from the activation cutoff and marks frozen sessions in text', async () => {
    mockList();
    setUser(['stocktake:read', 'inventory:read']);
    renderPage();
    const planRow = (await screen.findByRole('link', { name: planned.documentNo })).closest('tr')!;
    const countRow = screen.getByRole('link', { name: counting.documentNo }).closest('tr')!;
    expect(within(planRow).getByText('Chưa kích hoạt')).toBeInTheDocument();
    expect(within(planRow).queryByText('Đang đóng băng')).not.toBeInTheDocument();
    expect(within(countRow).getByText('Đang đóng băng')).toBeInTheDocument();
    expect(within(countRow).queryByText('Chưa kích hoạt')).not.toBeInTheDocument();
    expect(within(countRow).getByText('2 vị trí')).toBeInTheDocument();
    expect(screen.getAllByText('WH-HN, Kho Hà Nội').length).toBe(2);
  });

  it('applies warehouse, scope, status and cutoff filters together, then removes one tag', async () => {
    mockList();
    setUser(['stocktake:read', 'inventory:read']);
    renderPage();
    await screen.findByRole('link', { name: planned.documentNo });
    expect(lastQuery().get('status')).toBeNull();
    openDrawer();
    await pickOption('Kho', 'WH-HN, Kho Hà Nội');
    await pickOption('Phạm vi', 'A-02, Kệ B');
    await pickOption('Trạng thái', 'Đang đếm (đóng băng)');
    fireEvent.change(screen.getByLabelText('Cutoff từ ngày'), { target: { value: '2026-11-01' } });
    fireEvent.change(screen.getByLabelText('Cutoff đến ngày'), { target: { value: '2026-11-05' } });
    apply();
    await waitFor(() => expect(lastQuery().get('status')).toBe('COUNTING'));
    expect(lastQuery().get('warehouseId')).toBe('wh-1');
    expect(lastQuery().get('locationId')).toBe('loc-2');
    expect(new Date(lastQuery().get('from')!).getDate()).toBe(1);
    expect(new Date(lastQuery().get('to')!).getHours()).toBe(23);
    expect(lastQuery().get('page')).toBe('1');
    expect(await screen.findByText('Trạng thái: Đang đếm (đóng băng)')).toBeInTheDocument();
    expect(screen.getByText('Cutoff: 01/11/2026 – 05/11/2026')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Trạng thái: Đang đếm (đóng băng)').closest('.ant-tag')!.querySelector('.ant-tag-close-icon')!);
    await waitFor(() => expect(lastQuery().get('status')).toBeNull());
    expect(lastQuery().get('warehouseId')).toBe('wh-1');
    expect(screen.queryByText('Trạng thái: Đang đếm (đóng băng)')).not.toBeInTheDocument();
  });

  it('keeps entered values and sends nothing when the cutoff range is reversed', async () => {
    mockList();
    setUser(['stocktake:read', 'inventory:read']);
    renderPage();
    await screen.findByRole('link', { name: planned.documentNo });
    const before = requests.length;
    openDrawer();
    fireEvent.change(screen.getByLabelText('Cutoff từ ngày'), { target: { value: '2026-11-06' } });
    fireEvent.change(screen.getByLabelText('Cutoff đến ngày'), { target: { value: '2026-11-05' } });
    apply();
    // The same message shows live in the drawer and, after Apply, in the page alert.
    expect((await screen.findAllByText(/Ngày bắt đầu cutoff phải trước hoặc bằng ngày kết thúc/)).length).toBeGreaterThan(0);
    expect(await screen.findByText(/Bộ lọc chưa được áp dụng/)).toBeInTheDocument();
    expect(requests.length).toBe(before);
    fireEvent.click(screen.getByRole('button', { name: 'Sửa bộ lọc' }));
    expect(await screen.findByLabelText('Cutoff từ ngày')).toHaveValue('2026-11-06');
    expect(screen.getByLabelText('Cutoff đến ngày')).toHaveValue('2026-11-05');
  });

  it('searches by document number with debounce and resets to page one', async () => {
    mockList();
    setUser(['stocktake:read', 'inventory:read']);
    renderPage();
    await screen.findByRole('link', { name: planned.documentNo });
    fireEvent.change(screen.getByPlaceholderText('Tìm theo mã phiếu kiểm kho'), { target: { value: ' KK-HN-2611 ' } });
    await waitFor(() => expect(lastQuery().get('q')).toBe('KK-HN-2611'));
    expect(lastQuery().get('page')).toBe('1');
  });

  it('distinguishes a filtered no-match from an empty dataset and offers to clear', async () => {
    mockList();
    setUser(['stocktake:read', 'inventory:read']);
    renderPage();
    await screen.findByRole('link', { name: planned.documentNo });
    fireEvent.change(screen.getByPlaceholderText('Tìm theo mã phiếu kiểm kho'), { target: { value: 'ZZZ' } });
    server.use(http.get('*/stocktakes', ({ request }) => {
      requests.push(new URL(request.url));
      return HttpResponse.json({ success: true, data: { items: [], total: 0 } });
    }));
    expect(await screen.findByText('Không có phiếu kiểm kho nào khớp tìm kiếm và bộ lọc.')).toBeInTheDocument();
    expect(screen.queryByText('Chưa có phiếu kiểm kho nào')).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Xóa bộ lọc' }).at(-1)!);
    // Clearing returns to the unfiltered (cached) query: rows are back and the input is empty.
    expect(await screen.findByRole('link', { name: planned.documentNo })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Tìm theo mã phiếu kiểm kho')).toHaveValue('');
  });

  it('hides warehouse and scope pickers when the user cannot read inventory options', async () => {
    mockList();
    setUser(['stocktake:read']);
    renderPage();
    await screen.findByRole('link', { name: planned.documentNo });
    openDrawer();
    expect(await screen.findByLabelText('Cutoff từ ngày')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Kho' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Phạm vi' })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Trạng thái' })).toBeInTheDocument();
  });
});
