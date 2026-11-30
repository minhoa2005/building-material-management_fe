import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '@test/msw/server';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { OperationalReportsPage } from '@features/operational-reports/live';

const ALL = ['inventory', 'purchases', 'receipts', 'issues', 'sales', 'transfers', 'defects', 'returns', 'supplierReturns', 'stocktakes', 'adjustments'];
const ROLE_GROUPS: Record<string, string[]> = {
  OWNER: ALL,
  ACCOUNTANT: ['purchases', 'receipts'],
  WAREHOUSE: ['inventory', 'transfers', 'stocktakes', 'adjustments'],
  CUSTOM: [],
};
const FIRST_LABEL: Record<string, string> = { inventory: 'Tồn kho, giữ hàng và đang chuyển', purchases: 'Đơn mua và lượng đã nhận' };
const warehouses = [{ id: 'wh-1', code: 'WH-HN', name: 'Kho Hà Nội' }];
const purchaseRows = [
  { id: 'po-1', documentNo: 'DM-261101-0001', kind: 'PURCHASE', status: 'OPEN', createdAt: '2026-11-01T00:00:00Z', items: [
    { product: 'Gạch men', qtyBase: '4.25', unit: 'PIECE', receivedQtyBase: '1', outstandingQtyBase: '3.25' },
    { product: 'Keo dán', qtyBase: '25', unit: 'KG', receivedQtyBase: '25', outstandingQtyBase: '0' },
  ] },
  { id: 'po-2', documentNo: 'DM-261102-0002', kind: 'PURCHASE', status: 'CLOSED', createdAt: '2026-11-02T00:00:00Z', items: [
    { product: 'Sơn', qtyBase: '10', unit: 'L', receivedQtyBase: '10', outstandingQtyBase: '0' },
  ] },
];

let requests: URL[] = [];
const mockReports = (role: string, rows: unknown[] = purchaseRows) => {
  requests = [];
  server.use(
    http.get('*/reports/options', () => HttpResponse.json({ success: true, data: { groups: ROLE_GROUPS[role], warehouses } })),
    http.get('*/reports', ({ request }) => {
      const url = new URL(request.url);
      requests.push(url);
      return HttpResponse.json({ success: true, data: { group: url.searchParams.get('group'), capturedAt: '2026-11-15T03:00:00Z', rows } });
    }),
  );
};
const renderPage = (path = '/reports') => render(<Provider store={store}><MemoryRouter initialEntries={[path]}><OperationalReportsPage /></MemoryRouter></Provider>);
const groupSelect = () => screen.findByRole('combobox', { name: 'Nhóm báo cáo' });
const offered = async () => {
  fireEvent.mouseDown(await groupSelect());
  return Array.from(document.querySelectorAll('.ant-select-item-option')).map(el => el.getAttribute('title') ?? el.textContent);
};
const setRange = (from: string, to: string) => {
  fireEvent.change(screen.getByLabelText('Từ'), { target: { value: from } });
  fireEvent.change(screen.getByLabelText('Đến'), { target: { value: to } });
};

beforeEach(() => { requests = []; });
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  store.dispatch(baseApi.util.resetApiState());
});

describe('operational reports page (UC-113)', () => {
  it.each(['OWNER', 'ACCOUNTANT', 'WAREHOUSE'])('offers only the groups the server permits for %s and selects the first one', async role => {
    mockReports(role);
    renderPage();
    const first = ROLE_GROUPS[role][0];
    await waitFor(() => expect(requests.at(-1)?.searchParams.get('group')).toBe(first));
    expect(requests.every(r => r.searchParams.get('group') === first)).toBe(true);
    expect((await groupSelect()).closest('.ant-select')).toHaveTextContent(FIRST_LABEL[first]);
    const titles = await offered();
    if (role === 'ACCOUNTANT') expect(titles).toEqual(['Đơn mua và lượng đã nhận', 'Phiếu nhập']);
    if (role === 'WAREHOUSE') expect(titles).toEqual(['Tồn kho, giữ hàng và đang chuyển', 'Điều chuyển liên kho', 'Đợt kiểm kê', 'Điều chỉnh kiểm kê']);
    if (role === 'OWNER') expect(titles).toContain('Tồn kho, giữ hàng và đang chuyển');
  });

  it('shows no group and requests no report for a role without permitted groups', async () => {
    mockReports('CUSTOM');
    renderPage();
    expect(await screen.findByText('Vai trò của bạn chưa được cấp nhóm báo cáo nào.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(await groupSelect()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Xuất CSV' })).toBeDisabled();
    expect(requests).toHaveLength(0);
  });

  it('keeps a route hint only when the role may run that group', async () => {
    mockReports('ACCOUNTANT');
    renderPage('/reports/stocktake-adjustment');
    await waitFor(() => expect(requests.at(-1)?.searchParams.get('group')).toBe('purchases'));
    cleanup();
    store.dispatch(baseApi.util.resetApiState());
    mockReports('WAREHOUSE');
    renderPage('/reports/stocktake-adjustment');
    await waitFor(() => expect(requests.at(-1)?.searchParams.get('group')).toBe('adjustments'));
  });

  it('blocks a reversed date range without requesting, keeps the input and recovers when corrected', async () => {
    mockReports('ACCOUNTANT');
    renderPage();
    await screen.findByText('DM-261101-0001');
    setRange('2026-11-01T08:00', '');
    await waitFor(() => expect(requests.at(-1)?.searchParams.get('from')).not.toBeNull());
    const before = requests.length;
    fireEvent.change(screen.getByLabelText('Đến'), { target: { value: '2026-10-01T08:00' } });
    expect(await screen.findByText('Khoảng ngày không hợp lệ')).toBeInTheDocument();
    expect(screen.getByText(/Ngày bắt đầu phải trước hoặc bằng ngày kết thúc/)).toBeInTheDocument();
    expect(screen.getByLabelText('Từ')).toHaveValue('2026-11-01T08:00');
    expect(screen.getByLabelText('Đến')).toHaveValue('2026-10-01T08:00');
    expect(screen.queryByText('DM-261101-0001')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xuất CSV' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Tải lại' })).toBeDisabled();
    await new Promise(resolve => setTimeout(resolve, 100));
    expect(requests).toHaveLength(before);
    expect(requests.every(r => !(r.searchParams.get('from') && r.searchParams.get('to')))).toBe(true);
    fireEvent.change(screen.getByLabelText('Đến'), { target: { value: '2026-11-30T08:00' } });
    await waitFor(() => expect(requests.at(-1)?.searchParams.get('to')).toBe(new Date('2026-11-30T08:00').toISOString()));
    expect(screen.queryByText('Khoảng ngày không hợp lệ')).not.toBeInTheDocument();
    expect(await screen.findByText('DM-261101-0001')).toBeInTheDocument();
  });

  it('states explicitly that there is no data instead of showing an error', async () => {
    mockReports('WAREHOUSE', []);
    renderPage();
    expect(await screen.findByText('Không có dữ liệu cho lựa chọn này.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xuất CSV' })).toBeDisabled();
  });

  it('exports exactly the rows and columns shown for the selection', async () => {
    mockReports('ACCOUNTANT');
    let blob: Blob | undefined;
    Object.assign(URL, { createObjectURL: (b: Blob) => { blob = b; return 'blob:test'; }, revokeObjectURL: () => undefined });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    renderPage();
    await screen.findByText('DM-261101-0001');
    fireEvent.click(screen.getByRole('button', { name: 'Xuất CSV' }));
    expect(click).toHaveBeenCalledTimes(1);
    const text = await new Promise<string>(resolve => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.readAsText(blob!); });
    const lines = text.replace('﻿', '').split('\r\n');
    // One header plus one line per document item: 2 + 1.
    expect(lines).toHaveLength(4);
    const shown = screen.getAllByRole('row').map(row => row.textContent ?? '').join(' ');
    for (const row of purchaseRows) {
      expect(shown).toContain(row.documentNo);
      expect(lines.filter(line => line.includes(`"${row.documentNo}"`))).toHaveLength(row.items.length);
    }
    expect(lines[0]).toContain('"Mã chứng từ"');
    expect(lines[0]).toContain('"Còn chờ"');
    expect(lines.some(line => line.includes('"4.25"') && line.includes('"PIECE"') && line.includes('"3.25"'))).toBe(true);
    expect(lines.filter(line => line.includes('DM-26110') === false && line !== lines[0])).toHaveLength(0);
  });
});
