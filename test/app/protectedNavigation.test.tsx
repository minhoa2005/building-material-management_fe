import { configureStore } from '@reduxjs/toolkit';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { Provider } from 'react-redux';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { appRoutes } from '@app/router';
import { baseApi } from '@shared/lib/apiClient';
import { clearSession, saveSessionProfile } from '@shared/lib/authSession';
import { setAccessToken } from '@shared/lib/authToken';
import { renderPage } from '@test/helpers/renderPage';
import { server } from '@test/msw/server';
import { OperationalReportsPage } from '@features/operational-reports/live';
import { ReceiptCreatePage } from '@features/receipts/create/ReceiptCreatePage';

function signIn(role: string, permissions: string[]) {
  setAccessToken('test-token');
  saveSessionProfile({
    id: role,
    username: role,
    fullName: 'Tài khoản kiểm thử',
    role,
    permissions,
    warehouseIds: ['650000000000000000000001'],
  });
}

const disposers: Array<() => void> = [];

function openRoute(path: string) {
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });
  const store = configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer },
    middleware: getDefault => getDefault().concat(baseApi.middleware),
  });
  render(<Provider store={store}><RouterProvider router={router} /></Provider>);
  disposers.push(() => {
    router.dispose();
    store.dispatch(baseApi.util.resetApiState());
  });
  return router;
}

function menu() {
  const toggle = screen.getByRole('button', { name: 'Đóng / Mở menu' });
  if (toggle.getAttribute('aria-expanded') === 'false') fireEvent.click(toggle);
  return within(screen.getByRole('navigation', { name: 'Menu nghiệp vụ' }));
}

afterEach(() => {
  cleanup();
  for (const dispose of disposers.splice(0)) dispose();
  clearSession();
});

describe('menu và kiểm tra URL trực tiếp', () => {
  it('chuyển phiên chưa đăng nhập sang màn đăng nhập khi mở tab bảo vệ', async () => {
    clearSession();
    const router = openRoute('/owner');

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });

  it('chặn Chủ cửa hàng khỏi Tổng quan kho trước khi gửi request', async () => {
    signIn('owner', ['dashboard:read', 'inventory:read']);
    const requests: string[] = [];
    server.use(http.get('*/warehouse-overview', ({ request }) => {
      requests.push(request.url);
      return HttpResponse.json({ message: 'Bạn không có quyền xem tổng quan kho' }, { status: 403 });
    }));

    const router = openRoute('/warehouse');
    await waitFor(() => expect(router.state.location.pathname === '/forbidden' || requests.length > 0).toBe(true));
    expect.soft(router.state.location.pathname).toBe('/forbidden');
    expect.soft(menu().queryByRole('link', { name: 'Tổng quan kho' })).not.toBeInTheDocument();
    expect(requests).toEqual([]);
  });

  it('chặn phiên hợp lệ thiếu quyền trên URL tạo kiểm nhận', async () => {
    signIn('owner', ['dashboard:read', 'goods_receipt_inspection:read']);
    const router = openRoute('/inspections/create');

    await waitFor(() => {
      const formLoaded = screen.queryByRole('heading', { name: 'Tạo phiếu nhập kho' }) !== null;
      expect(router.state.location.pathname === '/forbidden' || formLoaded).toBe(true);
    });
    expect(router.state.location.pathname).toBe('/forbidden');
    expect(await screen.findByText('Không có quyền truy cập')).toBeInTheDocument();
  });

  it('chặn URL chi tiết lệnh giao cũ kể cả khi phiên có quyền đọc cũ', async () => {
    signIn('warehouse', ['delivery_order:read']);
    const requests: string[] = [];
    server.use(http.get('*/delivery-orders/DO-01', ({ request }) => {
      requests.push(request.url);
      return HttpResponse.json({ message: 'Không tìm thấy API' }, { status: 404 });
    }));

    const router = openRoute('/delivery-orders/DO-01');
    await waitFor(() => expect(router.state.location.pathname === '/forbidden' || requests.length > 0).toBe(true));
    expect.soft(router.state.location.pathname).toBe('/forbidden');
    expect(requests).toEqual([]);
  });

  it('cập nhật menu khi phiên chuyển từ Chủ cửa hàng sang Quản trị viên', () => {
    signIn('owner', ['dashboard:read', 'inventory:read']);
    openRoute('/forbidden');
    expect(menu().getByRole('link', { name: 'Bảng điều hành' })).toBeInTheDocument();

    act(() => signIn('admin', ['user:read', 'system_setting:read']));

    expect(menu().queryByRole('link', { name: 'Bảng điều hành' })).not.toBeInTheDocument();
    expect(menu().queryByRole('link', { name: 'Tổng quan kho' })).not.toBeInTheDocument();
  });

  it('đóng trang đang mở khi hồ sơ phiên mất quyền', async () => {
    signIn('warehouse', ['inventory:read']);
    server.use(http.get('*/warehouse-overview', () => HttpResponse.json({
      data: { warehouses: [], warehouseCount: 1, storageLocationCount: 2, balanceCount: 3 },
    })));
    const router = openRoute('/warehouse');
    expect(await screen.findByText('Vị trí lưu trữ', { exact: true })).toBeInTheDocument();
    act(() => signIn('warehouse', []));
    await waitFor(() => expect(router.state.location.pathname).toBe('/forbidden'));
    expect(menu().queryByRole('link', { name: 'Tổng quan kho' })).not.toBeInTheDocument();
  });

  it('bỏ tải form khi URL chọn loại phiếu nhập ngoài quyền', async () => {
    signIn('warehouse', ['goods_receipt_other:create']);
    const requested: string[] = [];
    const recordRequest = ({ request }: { request: Request }) => { requested.push(request.url); };
    server.events.on('request:start', recordRequest);
    try {
      renderPage(
        { '/receipts/create': <ReceiptCreatePage /> },
        '/receipts/create?kind=CUSTOMER_RETURN&sourceId=CR-01',
      );
      expect(await screen.findByText('Bạn không có quyền lập loại phiếu nhập này')).toBeInTheDocument();
      expect(requested).toEqual([]);
    } finally {
      server.events.removeListener('request:start', recordRequest);
    }
  });

  it.each([
    ['admin', ['system_setting:read'], false],
    ['owner', ['system_setting:read', 'system_setting:update'], true],
  ] satisfies [string, string[], boolean][])('cấu hình hệ thống với phiên %s', async (role, grants, canSave) => {
    signIn(role, grants);
    const settings = {
      defaultMinimumQty: '15', nearThresholdPercent: 10, dashboardLowStockRows: 5,
      dashboardAgingLotRows: 5, dashboardApprovalItems: 5, dashboardRecentDecisions: 5,
    };
    server.use(http.get('*/settings/system', () => HttpResponse.json({
      data: { settings, defaults: settings, version: 1, updatedAt: null, updatedBy: null, changeLog: [] },
    })));

    openRoute('/system/settings');

    const form = await screen.findByRole('form', { name: 'Cấu hình hệ thống' });
    const save = within(form).queryByRole('button', { name: 'Lưu cấu hình' });
    if (canSave) {
      expect(save).toBeEnabled();
    } else {
      expect(save).not.toBeInTheDocument();
      for (const input of within(form).getAllByRole('spinbutton')) {
        expect(input).toBeDisabled();
      }
    }
  });
});

describe('lối tắt theo quyền truy cập đích', () => {
  it('tìm kiếm loại nhóm chứa đích ngoài quyền của phiên', async () => {
    signIn('owner', ['inventory:read', 'dashboard:read']);
    server.use(http.get('*/search', () => HttpResponse.json({
      data: {
        q: 'tổng quan', total: 2, groups: [
          { key: 'owner', label: 'Điều hành', items: [{ id: '1', title: 'Tổng quan điều hành', subtitle: null, href: '/owner' }] },
          { key: 'accounts', label: 'Tài khoản', items: [{ id: '2', title: 'Tổng quan tài khoản', subtitle: null, href: '/accounts' }] },
        ],
      },
    })));

    openRoute('/forbidden');
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    fireEvent.change(await screen.findByRole('textbox', { name: 'Từ khoá tìm kiếm' }), {
      target: { value: 'tổng quan' },
    });

    const results = within(screen.getByRole('listbox', { name: 'Kết quả tìm kiếm' }));
    expect(await results.findByRole('option', { name: 'Tổng quan điều hành' })).toBeInTheDocument();
    expect(results.queryByRole('option', { name: 'Tổng quan tài khoản' })).not.toBeInTheDocument();
    expect(results.queryByRole('heading', { name: 'Tài khoản' })).not.toBeInTheDocument();
  });

  it('giữ nội dung thông báo và ẩn liên kết có đích ngoài quyền', async () => {
    signIn('owner', ['notification:read', 'inventory:read', 'dashboard:read']);
    const occurredAt = '2027-01-01T02:00:00.000Z';
    server.use(
      http.get('*/notifications/unread-count', () => HttpResponse.json({ data: { count: 2 } })),
      http.get('*/notifications', () => HttpResponse.json({ data: {
        nextCursor: null,
        items: [
          { id: '1', title: 'Cập nhật điều hành', href: '/owner', occurredAt, readAt: null },
          { id: '2', title: 'Cập nhật tài khoản', href: '/accounts', occurredAt, readAt: null },
        ],
      } })),
    );

    openRoute('/notifications');

    expect(await screen.findByText('Cập nhật tài khoản')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Cập nhật điều hành/ })).toHaveAttribute('href', '/owner');
    expect(screen.queryByRole('link', { name: /Cập nhật tài khoản/ })).not.toBeInTheDocument();
  });
});

describe('hợp đồng dữ liệu của các mục menu đang được căn chỉnh', () => {
  it('xếp việc trong ngày theo lịch hẹn và chỉ tải nhóm kho được quyền đọc', async () => {
    signIn('warehouse', ['inventory:read', 'goods_issue:read', 'customer_return:read', 'purchase_order:read']);
    const loaded = new Map<string, URLSearchParams>();
    server.use(
      http.get('*/goods-issues', ({ request }) => {
        loaded.set('issues', new URL(request.url).searchParams);
        return HttpResponse.json({ data: { total: 1, items: [{
          id: 'PXK-01', documentNo: 'PXK-01', workflowStatus: 'RELEASED',
          header: { issueKind: 'SALE', plannedDeliveryOn: '2027-02-09T17:00:00.000Z', customerName: 'Khách A' },
        }] } });
      }),
      http.get('*/purchase-orders', ({ request }) => {
        loaded.set('purchases', new URL(request.url).searchParams);
        return HttpResponse.json({ data: { total: 1, items: [{
          id: 'PO-01', documentNo: 'PO-01', workflowStatus: 'OPEN', expectedOn: '2027-02-10',
        }] } });
      }),
      http.get('*/customer-returns', ({ request }) => {
        loaded.set('returns', new URL(request.url).searchParams);
        return HttpResponse.json({
          data: [{ _id: 'CR-01', documentNo: 'CR-01', workflowStatus: 'OPEN',
            items: [{ details: { plannedDate: '2027-02-10' } }, { details: { plannedDate: '2027-02-11' } }],
          }],
          meta: { total: 1 },
        });
      }),
      http.get('*/customer-requests', () => {
        loaded.set('requests', new URLSearchParams());
        return HttpResponse.json({ data: { items: [], total: 0 } });
      }),
      http.get('*/supplier-returns', () => {
        loaded.set('supplier-returns', new URLSearchParams());
        return HttpResponse.json({ data: [], meta: { total: 0 } });
      }),
    );

    const router = openRoute('/delivery-calendar?day=2027-02-10');
    await screen.findByRole('heading', { name: 'Công việc trong ngày' });
    const sidebar = menu();
    expect(sidebar.getAllByRole('link').slice(0, 2).map(link => link.textContent)).toEqual(['Tổng quan kho', 'Công việc trong ngày']);
    fireEvent.click(screen.getByRole('button', { name: 'Đóng / Mở menu' }));
    const day = within(await screen.findByRole('list', { name: 'Việc ngày 10/02/2027' }));
    expect(await day.findByRole('link', { name: 'PXK-01' })).toHaveAttribute('href', '/goods-issues/PXK-01');
    expect(await day.findByRole('link', { name: 'PO-01' })).toHaveAttribute('href', '/purchase-orders/PO-01');
    expect(await day.findByRole('link', { name: 'CR-01' })).toHaveAttribute('href', '/returns/CR-01');
    expect(loaded.get('issues')?.get('deliveryFrom')).toBe('2027-02-01');
    expect(loaded.get('purchases')?.get('expectedTo')).toBe('2027-02-28');
    expect(loaded.get('returns')?.get('compact')).toBeNull();
    expect(loaded.has('requests')).toBe(false);
    expect(loaded.has('supplier-returns')).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Ngày sau' }));
    const nextDay = within(await screen.findByRole('list', { name: 'Việc ngày 11/02/2027' }));
    expect(nextDay.getByRole('link', { name: 'CR-01' })).toBeInTheDocument();
    expect(nextDay.queryByRole('link', { name: 'PXK-01' })).not.toBeInTheDocument();
    expect(router.state.location.search).toBe('?day=2027-02-11');
  });

  it('ẩn lịch và từ chối URL trực tiếp khi chỉ có quyền đọc tồn kho', async () => {
    signIn('warehouse', ['inventory:read']);
    const router = openRoute('/delivery-calendar');

    await waitFor(() => expect(router.state.location.pathname).toBe('/forbidden'));
    expect(menu().queryByRole('link', { name: 'Công việc trong ngày' })).not.toBeInTheDocument();
  });

  it('Tổng quan của Nhân viên kho lấy danh sách việc từ API work-queue', async () => {
    signIn('warehouse', ['inventory:read', 'stock_transfer:receive', 'stocktake:read']);
    const views: Array<string | null> = [];
    server.use(
      http.get('*/warehouse-overview', () => HttpResponse.json({
        data: {
          warehouses: [], warehouseCount: 1, locationCount: 4, storageLocationCount: 3,
          occupiedLocationCount: 1, productCount: 1, balanceCount: 1,
        },
      })),
      http.get('*/dashboard/work-queue', ({ request }) => {
        views.push(new URL(request.url).searchParams.get('view'));
        return HttpResponse.json({
          data: {
            view: 'warehouse', today: '2027-01-01', generatedAt: '2027-01-01T02:00:00.000Z',
            items: [{
              key: 'stocktakes-planned', label: 'Phiếu kiểm kê chờ kích hoạt',
              hint: 'Kích hoạt để bắt đầu đếm', href: '/stocktakes', count: 2,
            }],
          },
        });
      }),
    );

    openRoute('/warehouse');

    await screen.findByText('Vị trí lưu trữ');
    expect(await screen.findByText('Phiếu kiểm kê chờ kích hoạt')).toBeInTheDocument();
    expect(views).toEqual(['warehouse']);
  });

  it('bỏ qua API công việc khi Nhân viên kho chỉ có quyền xem tồn', async () => {
    signIn('warehouse', ['inventory:read']);
    const requests: string[] = [];
    server.use(
      http.get('*/warehouse-overview', () => HttpResponse.json({
        data: { warehouses: [], warehouseCount: 1, storageLocationCount: 2, balanceCount: 3 },
      })),
      http.get('*/dashboard/work-queue', ({ request }) => {
        requests.push(request.url);
        return HttpResponse.json({ message: 'Không có quyền' }, { status: 403 });
      }),
    );
    openRoute('/warehouse');
    expect(await screen.findByText('Vị trí lưu trữ', { exact: true })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Việc cần làm' })).not.toBeInTheDocument();
    expect(requests).toEqual([]);
  });

  it('Cất hàng tải danh sách từ API nội kho với bộ lọc hiện tại', async () => {
    signIn('warehouse', ['stock_transfer:read', 'stock_transfer:receive']);
    const listRequests: URL[] = [];
    const respond = ({ request }: { request: Request }) => {
      listRequests.push(new URL(request.url));
      return HttpResponse.json({ data: {
        items: [{ id: 'TO-01', documentNo: 'TO-01', requirementNo: 'ITR-01', status: 'OPEN', sourceKind: 'PURCHASE' }],
        total: 1,
      } });
    };
    server.use(http.get('*/putaway/tasks', respond), http.get('*/warehouse-transfers/tasks', respond));

    openRoute('/putaways');

    expect(await screen.findByRole('link', { name: 'ITR-01' })).toHaveAttribute('href', '/transfer-tasks/TO-01');
    expect(listRequests.map(url => url.pathname)).toEqual(['/api/putaway/tasks']);
    expect(listRequests[0]?.searchParams.get('status')).toBe('OPEN');
  });

  it('mở danh sách Yêu cầu khách cho vai trò bán hàng có quyền đọc', async () => {
    signIn('sales', ['customer_request:read', 'customer_request:create']);
    const listRequests: string[] = [];
    const respond = ({ request }: { request: Request }) => {
      listRequests.push(new URL(request.url).pathname);
      return HttpResponse.json({
        data: {
          items: [{
            id: 'CRQ-01', documentNo: 'CRQ-01', workflowStatus: 'DRAFT', version: 1,
            createdAt: '2027-01-01T02:00:00.000Z',
            header: { customerName: 'Khách kiểm thử', customerPhone: '0900000000', neededOn: '2027-01-01' },
          }],
          total: 1, page: 1, limit: 20,
        },
      });
    };
    server.use(http.get('*/customer-requests', respond), http.get('*/sales-orders', respond));
    const router = openRoute('/orders');

    await waitFor(() => expect(router.state.location.pathname === '/forbidden' || listRequests.length > 0).toBe(true));
    expect(router.state.location.pathname).toBe('/orders');
    expect(listRequests).toEqual(['/api/customer-requests']);
    expect(await screen.findByRole('link', { name: 'CRQ-01' })).toHaveAttribute('href', '/orders/CRQ-01');
  });

  it('báo cáo gửi warehouseIds và hai mốc ngày khi chọn kho', async () => {
    signIn('owner', ['report:read']);
    const warehouseId = '650000000000000000000001';
    const requests: URLSearchParams[] = [];
    server.use(
      http.get('*/reports/options', () => HttpResponse.json({
        data: { groups: ['stockBalance', 'stockLedger'], warehouses: [{ id: warehouseId, name: 'Kho kiểm thử' }] },
      })),
      http.get('*/reports', ({ request }) => {
        const params = new URL(request.url).searchParams;
        requests.push(params);
        return HttpResponse.json({ data: { group: params.get('group'), capturedAt: '2027-01-01T02:00:00.000Z', rows: [] } });
      }),
    );
    renderPage({ '/reports/stock-balance': <OperationalReportsPage /> }, '/reports/stock-balance');
    await waitFor(() => expect(requests.length).toBeGreaterThan(0));

    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho' }));
    fireEvent.click(await screen.findByText('Kho kiểm thử'));

    await waitFor(() => expect(requests.some(params => params.has('warehouseId') || params.has('warehouseIds'))).toBe(true));
    const params = requests.at(-1);
    expect(params?.get('warehouseIds')).toBe(warehouseId);
    expect(params?.has('warehouseId')).toBe(false);
    expect(params?.get('group')).toBe('stockBalance');
    const from = params?.get('from') ?? '';
    const to = params?.get('to') ?? '';
    expect(from).toMatch(/T.+(?:Z|[+-]\d{2}:\d{2})$/);
    expect(to).toMatch(/T.+(?:Z|[+-]\d{2}:\d{2})$/);
    expect(Date.parse(from)).toBeLessThanOrEqual(Date.parse(to));
  });
});
