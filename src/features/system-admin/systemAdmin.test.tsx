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
import { SalesPolicyPage } from '@features/dashboard/list/SalesPolicyPage';
import { GlobalSearch } from '@features/search/GlobalSearch';
import { ApiCataloguePage, AuditLogPage, SystemMonitorPage } from './index';

const ok = (data: unknown) => HttpResponse.json({ success: true, data });
function renderWith(node: ReactNode) {
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: (g) => g().concat(baseApi.middleware) });
  return render(<Provider store={store}><MemoryRouter>{node}</MemoryRouter></Provider>);
}
const session = (permissions: string[]) => localStorage.setItem('tile_erp_user', JSON.stringify({ id: 'u1', role: 'owner', permissions }));

beforeEach(() => session(['dashboard:read', 'sales_policy:read', 'sales_policy:update', 'audit_log:read', 'api_catalogue:read', 'api_catalogue:update', 'system_monitor:read']));
afterEach(() => { cleanup(); localStorage.clear(); });

const policy = { allowOverStockOrder: false, suggestedLossRate: 0, defaultOddLotThreshold: 10, returnDaysWindow: 30, agingInventoryThresholdDays: 180 };
const lowRow = { product: { id: 'p1', sku: 'GACH-01', name: 'Gạch 60x60', baseUnit: 'm2' }, warehouse: { id: 'w1', code: 'KHO1', name: 'Kho Một' }, minimumQty: '50', targetQty: '80', availableQty: '12', shortageQty: '68', status: 'BELOW' };

describe('Bảng điều hành (dữ liệu thật)', () => {
  it('renders live KPIs, approval queues and low-stock warnings from the API', async () => {
    server.use(http.get('*/dashboard/owner', () => ok({
      generatedAt: '2026-11-23T08:00:00Z',
      kpis: { pendingApprovals: 3, lowStockItems: 1, thresholdsConfigured: 4, qualityHoldLines: 2, agingLots: 0, activeProducts: 20, activeWarehouses: 2 },
      approvals: [{ key: 'replenishments', label: 'Đề nghị nhập hàng chờ duyệt', count: 3, href: '/replenishments', items: [{ id: 'RR-1', documentNo: 'RR-KHO1-261123-0001', updatedAt: '2026-11-23T07:00:00Z', href: '/replenishments/RR-1' }] }],
      warnings: { lowStock: [lowRow], qualityHolds: { DAMAGED: 2 }, agingLots: { count: 0, items: [] }, agingThresholdDays: 180 },
      monthlyActivity: [{ month: '2026-11', inbound: 4, outbound: 2, internal: 1 }],
      recentDecisions: [],
    })));
    renderWith(<OwnerDashboardPage />);
    expect(await screen.findByText('RR-KHO1-261123-0001')).toHaveAttribute('href', '/replenishments/RR-1');
    expect(screen.getByText('GACH-01 · Gạch 60x60')).toBeInTheDocument();
    expect(screen.getByText((_, el) => el?.tagName === 'SPAN' && el.textContent === 'Hư hỏng: 2 dòng tồn')).toBeInTheDocument();
    expect(screen.queryByText(/Doanh thu|Lợi nhuận/)).not.toBeInTheDocument();
  });
});

describe('Chính sách bán hàng & ngưỡng kho', () => {
  it('saves the policy with its version and lists thresholds below minimum', async () => {
    const writes: unknown[] = [];
    server.use(
      http.get('*/settings/sales-policy', () => ok({ policy, version: 2, updatedAt: null, updatedBy: null, changeLog: [] })),
      http.put('*/settings/sales-policy', async ({ request }) => { const body = await request.json(); writes.push(body); return ok({ policy: { ...policy, agingInventoryThresholdDays: 90 }, version: 3, updatedAt: '2026-11-23T08:00:00Z', updatedBy: 'Chủ', changeLog: [] }); }),
      http.get('*/stock-alerts', () => ok({ items: [lowRow], summary: { total: 4, below: 1 } })),
    );
    renderWith(<SalesPolicyPage />);
    expect(await screen.findByText('GACH-01')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Ngưỡng tồn lâu (ngày)'), { target: { value: '90' } });
    fireEvent.click(screen.getByRole('button', { name: /Lưu chính sách/ }));
    await waitFor(() => expect(writes).toEqual([{ ...policy, agingInventoryThresholdDays: 90, version: 2 }]));
  });

  it('is read-only without sales_policy:update', async () => {
    session(['sales_policy:read']);
    server.use(
      http.get('*/settings/sales-policy', () => ok({ policy, version: 1, updatedAt: null, updatedBy: null, changeLog: [] })),
      http.get('*/stock-alerts', () => ok({ items: [], summary: { total: 0, below: 0 } })),
    );
    renderWith(<SalesPolicyPage />);
    expect(await screen.findByLabelText('Ngưỡng tồn lâu (ngày)')).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Lưu chính sách/ })).not.toBeInTheDocument();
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
});

describe('Tìm kiếm nhanh', () => {
  it('opens with Ctrl+K and lists grouped results from the server', async () => {
    server.use(http.get('*/search', ({ request }) => ok({ q: new URL(request.url).searchParams.get('q'), total: 1, groups: [{ key: 'products', label: 'Sản phẩm', items: [{ id: 'p1', title: 'GACH-01 · Gạch 60x60', subtitle: 'Đơn vị gốc: m2', href: '/products/p1' }] }] })));
    renderWith(<GlobalSearch />);
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    fireEvent.change(await screen.findByLabelText('Từ khoá tìm kiếm'), { target: { value: 'gach' } });
    expect(await screen.findByText('GACH-01 · Gạch 60x60')).toBeInTheDocument();
    expect(screen.getByText('Sản phẩm')).toBeInTheDocument();
  });
});
