import { render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { server } from '@test/msw/server';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { LiveAdjustmentsPage } from './LiveAdjustmentsPage';

const returned = {
  id: 'p1', documentNo: 'DC-HN-261101-0001', planVersion: 1, workflowStatus: 'REJECTED', reason: 'Lệch do vỡ khi bốc xếp',
  proposedBy: 'u1', proposedAt: '2026-11-02T01:00:00Z', scopeVersion: 1, lineCount: 2,
  stocktakeId: 'st-1', stocktakeNo: 'KK-HN-261101-0001', stocktakeStatus: 'RECONCILING', warehouseId: 'wh-1',
};
const pending = { ...returned, id: 'p2', documentNo: 'DC-HN-261101-0002', planVersion: 2, workflowStatus: 'PENDING_APPROVAL', reason: 'Đã chỉnh số lượng', proposedAt: '2026-11-03T02:30:00Z', lineCount: 3 };

let requests: URL[] = [];
const mockList = (items: unknown[] = [pending, returned]) => {
  requests = [];
  server.use(
    http.get('*/inventory/options', () => HttpResponse.json({ success: true, data: {
      warehouses: [{ id: 'wh-1', code: 'WH-HN', name: 'Kho Hà Nội' }],
      locations: [{ id: 'loc-1', warehouseId: 'wh-1', code: 'A-01', name: 'Kệ A' }, { id: 'loc-2', warehouseId: 'wh-1', code: 'A-02', name: 'Kệ B' }],
    } })),
    http.get('*/lots', () => HttpResponse.json({ success: true, data: { items: [{ id: 'lot-9', manufacturerLot: 'L-009', product: { id: 'p', sku: 'SKU-9', name: 'Gạch men' } }] } })),
    http.get('*/stocktakes/resolution-plans', ({ request }) => {
      const url = new URL(request.url);
      requests.push(url);
      const none = url.searchParams.get('status') === 'CANCELLED';
      return HttpResponse.json({ success: true, data: {
        items: none ? [] : items, total: none ? 0 : items.length, page: 1, limit: 20,
        lookups: { warehouses: [{ id: 'wh-1', code: 'WH-HN', name: 'Kho Hà Nội' }], users: [{ id: 'u1', username: 'thukho', fullName: 'Nguyễn Thủ Kho' }] },
      } });
    }),
  );
};
const lastQuery = () => requests.at(-1)!.searchParams;

const setUser = (permissions: string[]) => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'owner', name: 'Chủ Cửa Hàng', permissions }));
  window.dispatchEvent(new Event('storage'));
};
const full = ['stock_adjustment:read', 'stocktake:read', 'inventory:read', 'product_lot:read'];
const renderPage = () => render(<Provider store={store}><MemoryRouter><LiveAdjustmentsPage /></MemoryRouter></Provider>);
const openDrawer = () => fireEvent.click(screen.getByRole('button', { name: 'Tìm kiếm nâng cao' }));
const apply = () => fireEvent.click(screen.getByRole('button', { name: 'Áp dụng' }));
const pickOption = async (label: string, option: string) => {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: label }));
  fireEvent.click(await screen.findByText(option, { selector: '.ant-select-item-option-content' }));
};
const placeholder = 'Tìm theo mã yêu cầu hoặc mã đợt kiểm kê';

afterEach(() => {
  cleanup();
  localStorage.clear();
  store.dispatch(baseApi.util.resetApiState());
});

describe('resolution request list (UC-100)', () => {
  it('shows number, stocktake, version, status, reason, proposer and time, with no decision control', async () => {
    mockList();
    setUser(full);
    renderPage();
    const row = (await screen.findByRole('link', { name: pending.documentNo })).closest('tr')!;
    expect(screen.getByRole('link', { name: pending.documentNo })).toHaveAttribute('href', '/adjustments/p2');
    expect(within(row).getByRole('link', { name: pending.stocktakeNo })).toHaveAttribute('href', '/stocktakes/st-1');
    expect(within(row).getByText('v2 · 3 dòng')).toBeInTheDocument();
    expect(within(row).getByText('Chờ duyệt')).toBeInTheDocument();
    expect(within(row).getByText('Đã chỉnh số lượng')).toBeInTheDocument();
    expect(within(row).getByText('Nguyễn Thủ Kho')).toBeInTheDocument();
    expect(within(row).getByText('WH-HN · Kho Hà Nội')).toBeInTheDocument();
    expect(screen.getAllByText('Đã từ chối').length).toBeGreaterThan(0);
    for (const name of [/Duyệt/, /Từ chối/, /Lập/, /Tạo/, /Ghi sổ/]) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
  });

  it('applies combined filters, then removes one tag and keeps the rest', async () => {
    mockList();
    setUser(full);
    renderPage();
    await screen.findByRole('link', { name: pending.documentNo });
    expect(lastQuery().get('status')).toBeNull();
    openDrawer();
    await pickOption('Kho', 'WH-HN · Kho Hà Nội');
    await pickOption('Trạng thái duyệt', 'Chờ duyệt');
    await pickOption('Vị trí', 'A-02 · Kệ B');
    fireEvent.change(screen.getByLabelText('Đợt kiểm kê'), { target: { value: ' KK-HN-261101-0001 ' } });
    await pickOption('Lô hàng', 'SKU-9 · Gạch men · Lô L-009');
    apply();
    await waitFor(() => expect(lastQuery().get('status')).toBe('PENDING_APPROVAL'));
    expect(lastQuery().get('warehouseId')).toBe('wh-1');
    expect(lastQuery().get('locationId')).toBe('loc-2');
    expect(lastQuery().get('stocktakeId')).toBe('KK-HN-261101-0001');
    expect(lastQuery().get('lotId')).toBe('lot-9');
    expect(lastQuery().get('page')).toBe('1');
    expect(await screen.findByText('Trạng thái: Chờ duyệt')).toBeInTheDocument();
    expect(screen.getByText('Lô: SKU-9 · Gạch men · Lô L-009')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Trạng thái: Chờ duyệt').closest('.ant-tag')!.querySelector('.ant-tag-close-icon')!);
    await waitFor(() => expect(lastQuery().get('status')).toBeNull());
    expect(lastQuery().get('lotId')).toBe('lot-9');
    expect(lastQuery().get('warehouseId')).toBe('wh-1');
    expect(screen.queryByText('Trạng thái: Chờ duyệt')).not.toBeInTheDocument();
  });

  it('searches by number with debounce and resets to page one', async () => {
    mockList();
    setUser(full);
    renderPage();
    await screen.findByRole('link', { name: pending.documentNo });
    fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value: ' DC-HN-2611 ' } });
    await waitFor(() => expect(lastQuery().get('q')).toBe('DC-HN-2611'));
    expect(lastQuery().get('page')).toBe('1');
  });

  it('distinguishes a filtered no-match from an empty dataset and offers to clear', async () => {
    mockList();
    setUser(full);
    renderPage();
    await screen.findByRole('link', { name: pending.documentNo });
    openDrawer();
    await pickOption('Trạng thái duyệt', 'Đã hủy');
    apply();
    expect(await screen.findByText('Không có yêu cầu điều chỉnh nào khớp tìm kiếm và bộ lọc.')).toBeInTheDocument();
    expect(screen.queryByText('Chưa có yêu cầu điều chỉnh nào')).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Xóa bộ lọc' }).at(-1)!);
    expect(await screen.findByRole('link', { name: pending.documentNo })).toBeInTheDocument();
    expect(screen.queryByText('Trạng thái: Đã hủy')).not.toBeInTheDocument();
  });

  it('states that no request exists when the unfiltered list is empty', async () => {
    mockList([]);
    setUser(full);
    renderPage();
    expect(await screen.findByText('Chưa có yêu cầu điều chỉnh nào')).toBeInTheDocument();
    expect(screen.queryByText(/khớp tìm kiếm và bộ lọc/)).not.toBeInTheDocument();
  });

  it('keeps the typed search and filter tags when the request fails, and can retry', async () => {
    mockList();
    setUser(full);
    renderPage();
    await screen.findByRole('link', { name: pending.documentNo });
    openDrawer();
    await pickOption('Trạng thái duyệt', 'Đã duyệt');
    apply();
    await screen.findByText('Trạng thái: Đã duyệt');
    server.use(http.get('*/stocktakes/resolution-plans', () => HttpResponse.json({ success: false, message: 'Bộ lọc không hợp lệ' }, { status: 400 })));
    fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value: 'DC-ERR' } });
    expect((await screen.findAllByText('Bộ lọc không hợp lệ')).length).toBeGreaterThan(0);
    expect(screen.getByPlaceholderText(placeholder)).toHaveValue('DC-ERR');
    expect(screen.getByText('Trạng thái: Đã duyệt')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
  });

  it('refuses without stock_adjustment:read and never requests the list', async () => {
    mockList();
    setUser(['stocktake:read', 'inventory:read']);
    renderPage();
    expect(await screen.findByText('Bạn không có quyền xem yêu cầu điều chỉnh tồn kho')).toBeInTheDocument();
    expect(requests).toHaveLength(0);
    expect(screen.queryByPlaceholderText(placeholder)).not.toBeInTheDocument();
  });

  it('hides warehouse, location and lot pickers when the user lacks the lookup permissions', async () => {
    mockList();
    setUser(['stock_adjustment:read']);
    renderPage();
    await screen.findByRole('link', { name: pending.documentNo });
    expect(within(screen.getByRole('link', { name: pending.documentNo }).closest('tr')!).queryByRole('link', { name: pending.stocktakeNo })).not.toBeInTheDocument();
    openDrawer();
    expect(await screen.findByLabelText('Đợt kiểm kê')).toBeInTheDocument();
    for (const name of ['Kho', 'Vị trí', 'Lô hàng']) expect(screen.queryByRole('combobox', { name })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Trạng thái duyệt' })).toBeInTheDocument();
  });
});
