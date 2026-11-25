import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { OwnerDashboardPage } from '@features/dashboard/list/OwnerDashboardPage';
import { StockAlertsPage } from '@features/dashboard/list/StockAlertsPage';
import { GlobalSearch } from '@features/search/GlobalSearch';
import { ApiCataloguePage, AuditLogPage, SystemMonitorPage, SystemSettingsPage } from './index';

const ok = (data: unknown) => HttpResponse.json({ success: true, data });
function renderWith(node: ReactNode) {
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: (g) => g().concat(baseApi.middleware) });
  return render(<Provider store={store}><MemoryRouter>{node}</MemoryRouter></Provider>);
}
const session = (permissions: string[]) => localStorage.setItem('tile_erp_user', JSON.stringify({ id: 'u1', role: 'owner', permissions }));

beforeEach(() => session(['dashboard:read', 'inventory:read', 'product:update', 'audit_log:read', 'api_catalogue:read', 'api_catalogue:update', 'system_monitor:read', 'system_setting:read', 'system_setting:update']));
afterEach(() => { cleanup(); localStorage.clear(); });

const lowRow = { product: { id: 'p1', sku: 'GACH-01', name: 'Gạch 60x60', baseUnit: 'm2' }, warehouse: { id: 'w1', code: 'KHO1', name: 'Kho Một' }, minimumQty: '50', targetQty: '80', availableQty: '12', shortageQty: '68', status: 'BELOW', source: 'PRODUCT' };

describe('Bảng điều hành (dữ liệu thật)', () => {
  it('renders live KPIs, approval queues and low-stock warnings from the API', async () => {
    server.use(http.get('*/dashboard/owner', () => ok({
      generatedAt: '2026-11-23T08:00:00Z',
      kpis: { pendingApprovals: 3, lowStockItems: 1, nearThresholdItems: 0, thresholdsConfigured: 4, qualityHoldLines: 2, agingLots: 0, activeProducts: 20, activeWarehouses: 2 },
      approvals: [{ key: 'replenishments', label: 'Đề nghị nhập hàng chờ duyệt', count: 3, href: '/replenishments', items: [{ id: 'RR-1', documentNo: 'RR-KHO1-261123-0001', updatedAt: '2026-11-23T07:00:00Z', href: '/replenishments/RR-1' }] }],
      warnings: { lowStock: [lowRow], qualityHolds: { DAMAGED: 2 }, agingLots: { count: 0, items: [] }, agingThresholdDays: 180 },
      monthlyActivity: [{ month: '2026-11', inbound: 4, outbound: 2, internal: 1 }],
      recentDecisions: [],
    })));
    renderWith(<OwnerDashboardPage />);
    expect(await screen.findByText('RR-KHO1-261123-0001')).toHaveAttribute('href', '/replenishments/RR-1');
    expect(screen.getByText('GACH-01, Gạch 60x60')).toBeInTheDocument();
    expect(screen.getByText((_, el) => el?.tagName === 'SPAN' && el.textContent === 'Hư hỏng: 2 dòng tồn')).toBeInTheDocument();
    expect(screen.queryByText(/Doanh thu|Lợi nhuận/)).not.toBeInTheDocument();
  });
});

describe('Cảnh báo tồn thấp', () => {
  it('lists items below threshold and runs a scan', async () => {
    let scans = 0;
    server.use(
      http.get('*/stock-alerts', () => ok({ items: [lowRow], summary: { total: 4, below: 1, near: 0 } })),
      http.post('*/stock-alerts/scan', () => { scans += 1; return ok({ evaluated: 4, below: 1, created: 1 }); }),
    );
    renderWith(<StockAlertsPage />);
    expect(await screen.findByText('GACH-01')).toBeInTheDocument();
    expect(screen.getByText('68 m2')).toBeInTheDocument();
    expect(screen.getByText('Riêng sản phẩm')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Kiểm tra và gửi cảnh báo/ }));
    await waitFor(() => expect(scans).toBe(1));
  });

  it('hides the scan button without product:update', async () => {
    session(['inventory:read']);
    server.use(http.get('*/stock-alerts', () => ok({ items: [], summary: { total: 0, below: 0, near: 0 } })));
    renderWith(<StockAlertsPage />);
    expect(await screen.findByText('Không có mặt hàng nào dưới ngưỡng.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Kiểm tra và gửi cảnh báo/ })).not.toBeInTheDocument();
  });
});

const defaults = { defaultMinimumQty: '0', nearThresholdPercent: 0, dashboardLowStockRows: 10, dashboardAgingLotRows: 10, dashboardApprovalItems: 5, dashboardRecentDecisions: 10 };

describe('Cấu hình hệ thống', () => {
  it('saves the administrator numbers with the loaded version', async () => {
    const writes: unknown[] = [];
    server.use(
      http.get('*/settings/system', () => ok({ settings: defaults, defaults, version: 2, updatedAt: null, updatedBy: null, changeLog: [] })),
      http.put('*/settings/system', async ({ request }) => { const body = await request.json(); writes.push(body); return ok({ settings: { ...defaults, defaultMinimumQty: '20', nearThresholdPercent: 25 }, defaults, version: 3, updatedAt: '2026-11-25T08:00:00Z', updatedBy: 'Quản trị', changeLog: [] }); }),
    );
    renderWith(<SystemSettingsPage />);
    fireEvent.change(await screen.findByLabelText('Ngưỡng tồn tối thiểu mặc định'), { target: { value: '20' } });
    fireEvent.change(screen.getByLabelText('Mức cảnh báo sắp hết'), { target: { value: '25' } });
    fireEvent.click(screen.getByRole('button', { name: /Lưu cấu hình/ }));
    await waitFor(() => expect(writes).toEqual([{ ...defaults, defaultMinimumQty: '20', nearThresholdPercent: 25, version: 2 }]));
  });

  it('is read-only without system_setting:update', async () => {
    session(['system_setting:read']);
    server.use(http.get('*/settings/system', () => ok({ settings: defaults, defaults, version: 1, updatedAt: null, updatedBy: null, changeLog: [] })));
    renderWith(<SystemSettingsPage />);
    expect(await screen.findByLabelText('Ngưỡng tồn tối thiểu mặc định')).toBeDisabled();
    expect(screen.getByText('Bạn chỉ được xem cấu hình. Quản trị viên mới được thay đổi.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Lưu cấu hình/ })).not.toBeInTheDocument();
  });
});

describe('Quản trị hệ thống', () => {
  it('lists audit events and opens the change detail', async () => {
    server.use(
      http.get('*/system/audit-logs/options', () => ok({ actions: [], subjectTypes: [], actors: [] })),
      http.get('*/system/audit-logs/:id', () => ok({ id: 'e1', occurredAt: '2026-11-23T08:00:00Z', action: 'UPDATE_SALES_POLICY', actionLabel: 'Cập nhật chính sách bán hàng', result: 'SUCCESS', actorType: 'USER', actor: { id: 'u1', username: 'owner', fullName: 'Chủ' }, subjectType: 'app_settings', subjectLabel: 'Cài đặt', subjectId: 'x', reason: null, changeCount: 1, versionBefore: 1, versionAfter: 2, changes: [{ field: 'agingInventoryThresholdDays', before: 180, after: 90 }] })),
      http.get('*/system/audit-logs', () => ok({ items: [{ id: 'e1', occurredAt: '2026-11-23T08:00:00Z', action: 'UPDATE_SALES_POLICY', actionLabel: 'Cập nhật chính sách bán hàng', result: 'SUCCESS', actorType: 'USER', actor: { id: 'u1', username: 'owner', fullName: 'Chủ' }, subjectType: 'app_settings', subjectLabel: 'Cài đặt', subjectId: 'x', reason: null, changeCount: 1, versionBefore: 1, versionAfter: 2 }], total: 1, page: 1, limit: 20 })),
    );
    renderWith(<AuditLogPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Xem chi tiết Cập nhật chính sách bán hàng/ }));
    expect(await screen.findByText('agingInventoryThresholdDays')).toBeInTheDocument();
    expect(screen.getByText('Sau: 90')).toBeInTheDocument();
  });

  it('groups the loaded events by record and filters one record from the group (25/11/2026)', async () => {
    const event = (id: string, subjectId: string, label: string) => ({ id, occurredAt: '2026-11-23T08:00:00Z', action: 'POST_RECEIPT', actionLabel: 'Ghi sổ phiếu nhập', result: 'SUCCESS', actorType: 'USER', actor: { id: 'u1', username: 'kho', fullName: 'Thủ kho' }, subjectType: 'goods_receipts', subjectLabel: label, subjectId, reason: null, changeCount: 0, versionBefore: null, versionAfter: null });
    const searches: (string | null)[] = [];
    server.use(
      http.get('*/system/audit-logs/options', () => ok({ actions: [], subjectTypes: [], actors: [] })),
      http.get('*/system/audit-logs', ({ request }) => { searches.push(new URL(request.url).searchParams.get('search')); return ok({ items: [event('e1', 'PNK-01', 'Phiếu nhập PNK-01'), event('e2', 'PNK-01', 'Phiếu nhập PNK-01'), event('e3', 'PNK-02', 'Phiếu nhập PNK-02')], total: 3, page: 1, limit: 20 }); }),
    );
    renderWith(<AuditLogPage />);
    await screen.findAllByText('Phiếu nhập PNK-01');
    fireEvent.click(screen.getByRole('radio', { name: 'Gộp theo đối tượng' }));
    expect(screen.getByRole('heading', { name: 'Phiếu nhập PNK-01' })).toBeInTheDocument();
    expect(screen.getByText('2 thao tác')).toBeInTheDocument();
    expect(screen.getByText('1 thao tác')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Xem mọi thao tác' })[0]);
    await waitFor(() => expect(searches).toContain('PNK-01'));
    expect(screen.getByRole('button', { name: 'Xuất Excel' })).toBeEnabled();
  });

  it('lists modules with their API counts and opens one module (25/11/2026)', async () => {
    const modules: (string | null)[] = [];
    server.use(http.get('*/system/api-endpoints', ({ request }) => {
      modules.push(new URL(request.url).searchParams.get('module'));
      return ok({ items: [], total: 0, page: 1, limit: 50, modules: ['lots', 'users'], summary: { SYSTEM: 5 }, moduleCounts: [{ module: 'lots', count: 3, missing: 1 }, { module: 'users', count: 2, missing: 0 }] });
    }));
    renderWith(<ApiCataloguePage />);
    fireEvent.click(await screen.findByRole('radio', { name: 'Theo module' }));
    expect(await screen.findByRole('heading', { name: 'lots' })).toBeInTheDocument();
    expect(screen.getByText('1 không còn trong mã')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Xem API của module' })[0]);
    await waitFor(() => expect(modules).toContain('lots'));
  });

  it('adds a manual API entry with url, name and description', async () => {
    const created: unknown[] = [];
    server.use(
      http.get('*/system/api-endpoints', () => ok({ items: [{ id: 'a1', method: 'GET', url: '/api/lots', name: 'GET /api/lots', description: '', module: 'lots', source: 'SYSTEM', isPresent: true, isActive: true, discoveredAt: null, updatedAt: '2026-11-23T08:00:00Z' }], total: 1, page: 1, limit: 50, modules: ['lots'], summary: { SYSTEM: 1 } })),
      http.post('*/system/api-endpoints', async ({ request }) => { created.push(await request.json()); return ok({ id: 'a2' }); }),
    );
    renderWith(<ApiCataloguePage />);
    expect(await screen.findByText('/api/lots')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Thêm API/ }));
    fireEvent.change(await screen.findByLabelText('URL'), { target: { value: '/api/reports/custom' } });
    fireEvent.change(screen.getByLabelText('Tên'), { target: { value: 'Báo cáo tuỳ chỉnh' } });
    fireEvent.change(screen.getByLabelText('Mô tả'), { target: { value: 'Mô tả ngắn' } });
    fireEvent.click(screen.getAllByRole('button', { name: /Thêm API/ }).at(-1) as HTMLElement);
    await waitFor(() => expect(created).toEqual([expect.objectContaining({ method: 'GET', url: '/api/reports/custom', name: 'Báo cáo tuỳ chỉnh', description: 'Mô tả ngắn' })]));
  });

  it('shows server health and resolves an open error', async () => {
    const resolved: string[] = [];
    server.use(
      http.get('*/system/monitor', () => ok({ checkedAt: '2026-11-23T08:00:00Z', server: { status: 'OK', startedAt: '2026-11-23T07:00:00Z', uptimeSeconds: 3700, node: 'v22', platform: 'linux x64', hostname: null, memory: { rssMb: 120, heapUsedMb: 60, heapTotalMb: 90 }, loadAverage: null, environment: 'production' }, requests: { total: 10, errors5xx: 1, errors4xx: 2, last5Minutes: 4, last5MinutesErrors: 0, p50Ms: 12, p95Ms: 80, sample: 10 }, database: { state: 1, stateLabel: 'Đã kết nối', pingMs: 3, name: 'wmsd', collections: 61, dataSizeMb: 5 }, errors: { open: 1, last24h: 1 }, background: { emailEnabled: true, emails: {}, events: {}, lowStockLastScan: null } })),
      http.get('*/system/error-logs', () => ok({ items: [{ id: 'x1', level: 'ERROR', source: 'HTTP', statusCode: 500, method: 'GET', path: '/api/lots/:id', message: 'Boom', errorName: 'TypeError', stack: null, count: 3, firstSeenAt: '2026-11-23T07:00:00Z', lastSeenAt: '2026-11-23T08:00:00Z', lastUser: null, resolvedAt: null, resolvedBy: null }], total: 1, page: 1, limit: 20 })),
      http.post('*/system/error-logs/:id/resolve', ({ params }) => { resolved.push(String(params.id)); return ok({ id: params.id }); }),
    );
    renderWith(<SystemMonitorPage />);
    expect(await screen.findByText('Hoạt động bình thường')).toBeInTheDocument();
    expect(await screen.findByText('Boom')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Đã xử lý/ }));
    await waitFor(() => expect(resolved).toEqual(['x1']));
  });

  it('explains unmeasured memory and missing email configuration', async () => {
    server.use(
      http.get('*/system/monitor', () => ok({ checkedAt: '2026-11-23T08:00:00Z', server: { status: 'OK', startedAt: '2026-11-23T07:00:00Z', uptimeSeconds: 3700, node: 'v22', platform: 'workerd', hostname: null, memory: null, loadAverage: null, environment: 'production' }, requests: { total: 0, errors5xx: 0, errors4xx: 0, last5Minutes: 0, last5MinutesErrors: 0, p50Ms: null, p95Ms: null, sample: 0 }, database: { state: 1, stateLabel: 'Đã kết nối', pingMs: 3, name: 'wmsd', collections: 61, dataSizeMb: 5 }, errors: { open: 0, last24h: 0 }, background: { emailEnabled: false, emails: {}, events: {}, lowStockLastScan: null } })),
      http.get('*/system/error-logs', () => ok({ items: [], total: 0, page: 1, limit: 20 })),
    );
    renderWith(<SystemMonitorPage />);
    expect(await screen.findAllByText('Không đo được trên nền tảng này')).toHaveLength(2);
    expect(screen.getByText(/Email thông báo chưa được cấu hình/)).toBeInTheDocument();
  });
});

describe('Tìm kiếm nhanh', () => {
  it('opens with Ctrl+K and lists grouped results from the server', async () => {
    server.use(http.get('*/search', ({ request }) => ok({ q: new URL(request.url).searchParams.get('q'), total: 1, groups: [{ key: 'products', label: 'Sản phẩm', items: [{ id: 'p1', title: 'GACH-01, Gạch 60x60', subtitle: 'Đơn vị gốc: m2', href: '/products/p1' }] }] })));
    renderWith(<GlobalSearch />);
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    fireEvent.change(await screen.findByLabelText('Từ khoá tìm kiếm'), { target: { value: 'gach' } });
    expect(await screen.findByText('GACH-01, Gạch 60x60')).toBeInTheDocument();
    expect(screen.getByText('Sản phẩm')).toBeInTheDocument();
  });
});
