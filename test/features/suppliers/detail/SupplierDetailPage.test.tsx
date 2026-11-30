import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { HttpResponse, http } from 'msw';
import { store } from '@app/store';
import { server } from '@test/msw/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupplierDetailPage } from '@features/suppliers/detail/SupplierDetailPage';

function renderPage(supplierId = 'sup-01', role = 'accountant') {
  const permissions = ['owner', 'accountant'].includes(role)
    ? [
        'supplier:read',
        'purchase_order:read',
        'goods_receipt_inspection:read',
        'supplier_return:read',
        'warehouse_location:read',
        role === 'owner' ? 'supplier:activate' : 'supplier:update',
      ]
    : [];
  localStorage.setItem('tile_erp_user', JSON.stringify({ role, warehouseId: 'wh-01', permissions }));
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[`/suppliers/${supplierId}`]}>
        <Routes>
          <Route path="/suppliers/:id" element={<SupplierDetailPage />} />
          <Route path="/suppliers" element={<div data-testid="suppliers-list">Suppliers List Page</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

describe('SupplierDetailPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders 404 Result when supplier ID does not exist', async () => {
    renderPage('sup-not-exist');
    expect(await screen.findByText(/Không tìm thấy nhà cung cấp/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Quay lại/i })).toBeInTheDocument();
  });

  it('renders header, contact sidebar, status tag and workspace tabs for accountant without Thông tin chung tab', async () => {
    renderPage('sup-01', 'accountant');

    expect(await screen.findByRole('heading', { name: /Công ty Cổ phần Prime Group/i })).toBeInTheDocument();
    expect(screen.getByText(/Mã: SUP-PRIME/)).toBeInTheDocument();
    expect(screen.getByText(/Đang hợp tác/i)).toBeInTheDocument();
    expect(screen.getByText('Trần Đại Diện')).toBeInTheDocument();

    expect(screen.getByText('02431234567')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /02431234567/i })).not.toBeInTheDocument();
    expect(screen.getByText('contact@prime.vn')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /contact@prime\.vn/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sao chép số điện thoại/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sao chép email/i })).toBeInTheDocument();

    expect(screen.getByRole('button', { name: /Sửa thông tin/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Khóa \/ Trạng thái/i })).not.toBeInTheDocument();

    expect(screen.queryByRole('tab', { name: /Thông tin chung/i })).not.toBeInTheDocument();
    const docsTab = screen.getByRole('tab', { name: 'Phiếu liên quan' });
    expect(docsTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Đơn mua hàng' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Lịch sử thay đổi/i })).toBeInTheDocument();

    expect(await screen.findByText('PO-202610-001')).toBeInTheDocument();
  });

  it('shows contextual suspension alert when supplier is not ACTIVE', async () => {
    server.use(
      http.get('*/suppliers/:id', ({ params }) =>
        HttpResponse.json({
          success: true,
          data: {
            id: params.id || 'sup-suspended',
            _id: params.id || 'sup-suspended',
            code: 'SUP-SUSP',
            name: 'NCC Tạm Dừng',
            status: 'SUSPENDED',
            statusReason: 'Đang đối soát chất lượng gạch mẻ cạnh',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-10-01T00:00:00.000Z',
          },
        }),
      ),
    );

    renderPage('sup-suspended', 'owner');

    expect(await screen.findByRole('heading', { name: /NCC Tạm Dừng/i })).toBeInTheDocument();
    expect(
      screen.getByText(/Nhà cung cấp đang tạm dừng hợp tác, Không thể chọn khi lập đơn mua hàng mới/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Lý do: Đang đối soát chất lượng gạch mẻ cạnh/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Mở khóa \/ Trạng thái/i })).toBeInTheDocument();
  });

  it('renders read-only view for owner and allows locking/changing supplier status', async () => {
    renderPage('sup-01', 'owner');

    expect(await screen.findByRole('heading', { name: /Công ty Cổ phần Prime Group/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sửa thông tin/i })).not.toBeInTheDocument();

    const lockBtn = screen.getByRole('button', { name: /Khóa \/ Trạng thái/i });
    await userEvent.click(lockBtn);

    expect(await screen.findByText(/Khóa \/ thay đổi trạng thái nhà cung cấp/i)).toBeInTheDocument();
    expect(screen.queryByText(/\(Hiện tại\)/i)).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Đang hợp tác/i })).toBeDisabled();
    expect(screen.getByRole('radio', { name: /Tạm dừng/i })).toBeEnabled();

    const confirmBtn = screen.getByRole('button', { name: /Xác nhận tạm dừng/i });
    await userEvent.click(confirmBtn);
    expect(await screen.findByText(/Vui lòng nhập lý do thay đổi trạng thái hợp tác/i)).toBeInTheDocument();

    const reasonInput = screen.getByLabelText(/Lý do thay đổi/i);
    await userEvent.type(reasonInput, 'Tạm dừng rà soát chất lượng lô gạch');
    await userEvent.click(confirmBtn);

    await waitFor(() => {
      expect(screen.queryByText(/Khóa \/ thay đổi trạng thái nhà cung cấp/i)).not.toBeInTheDocument();
    });
  });

  it('blocks unauthorized roles with 403 Result', () => {
    renderPage('sup-01', 'sales');
    expect(screen.getByText(/Truy cập bị từ chối/i)).toBeInTheDocument();
  });

  it('opens edit modal with prefilled contactName and saves changes for accountant', async () => {
    renderPage('sup-01', 'accountant');

    const editBtn = await screen.findByRole('button', { name: /Sửa thông tin/i });
    await userEvent.click(editBtn);

    expect(await screen.findByText(/Cập nhật thông tin nhà cung cấp/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue('Công ty Cổ phần Prime Group')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Trần Đại Diện')).toBeInTheDocument();

    const nameInput = screen.getByDisplayValue('Công ty Cổ phần Prime Group');
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, 'Prime Group Updated');

    await userEvent.click(screen.getByRole('button', { name: /Lưu thay đổi/i }));

    await waitFor(() => {
      expect(screen.queryByText(/Cập nhật thông tin nhà cung cấp/i)).not.toBeInTheDocument();
    });
  });

  it('switches document kinds via sub-tabs and navigates to history tab', async () => {
    const requestedKinds: string[] = [];
    server.use(
      http.get('*/suppliers/:id/documents', ({ request }) => {
        const kind = new URL(request.url).searchParams.get('kind') || 'PO';
        requestedKinds.push(kind);
        return HttpResponse.json({
          success: true,
          data: {
            items: [
              {
                id: `doc-${kind}`,
                _id: `doc-${kind}`,
                documentNo: `${kind}-202610-001`,
                documentKind: kind,
                workflowStatus: 'SUBMITTED',
                version: 1,
                header: { warehouseId: 'wh-01' },
                createdAt: '2026-10-20T00:00:00.000Z',
                updatedAt: '2026-10-20T00:00:00.000Z',
              },
            ],
            total: 1,
            page: 1,
            limit: 10,
          },
        });
      }),
    );

    renderPage('sup-01', 'accountant');

    expect(await screen.findByText('PO-202610-001')).toBeInTheDocument();
    expect(screen.getByText('Đã gửi duyệt')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: /Phiếu nhập kho/i }));
    expect(await screen.findByText('GR_PURCHASE-202610-001')).toBeInTheDocument();
    expect(requestedKinds).toContain('GR_PURCHASE');

    const historyTab = screen.getByRole('tab', { name: /Lịch sử thay đổi/i });
    await userEvent.click(historyTab);
    expect(await screen.findByText('Tạo nhà cung cấp')).toBeInTheDocument();
    expect(screen.getByText(/Lý do: Tạm dừng kiểm tra chất lượng/i)).toBeInTheDocument();
    expect(screen.getByText(/Trạng thái: Đang hợp tác → Tạm dừng/i)).toBeInTheDocument();
  });

  it('navigates back to the previous page or falls back to /suppliers on direct entry', async () => {
    localStorage.setItem(
      'tile_erp_user',
      JSON.stringify({
        role: 'accountant',
        warehouseId: 'wh-01',
        permissions: ['supplier:read'],
      }),
    );
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/purchase-orders/po-1', '/suppliers/sup-01']}>
          <Routes>
            <Route path="/purchase-orders/:id" element={<div data-testid="prev-po">Prev PO</div>} />
            <Route path="/suppliers/:id" element={<SupplierDetailPage />} />
            <Route path="/suppliers" element={<div data-testid="suppliers-list">Suppliers List Page</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await userEvent.click(await screen.findByRole('button', { name: /Quay lại/i }));
    expect(await screen.findByTestId('prev-po')).toBeInTheDocument();

    cleanup();
    renderPage('sup-01', 'accountant');
    await userEvent.click(await screen.findByRole('button', { name: /Quay lại/i }));
    expect(await screen.findByTestId('suppliers-list')).toBeInTheDocument();
  });

  it('disables save when unchanged, supports reset and dirty close confirmation', async () => {
    renderPage('sup-01', 'accountant');

    await userEvent.click(await screen.findByRole('button', { name: /Sửa thông tin/i }));

    const saveBtn = await screen.findByRole('button', { name: /Lưu thay đổi/i });
    expect(saveBtn).toBeDisabled();
    expect(screen.getByText('Chưa có thay đổi')).toBeInTheDocument();

    const nameInput = screen.getByDisplayValue('Công ty Cổ phần Prime Group');
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, 'Prime Group Mới');

    expect(screen.getByText('Đã chỉnh sửa 1 trường')).toBeInTheDocument();
    expect(saveBtn).toBeEnabled();

    await userEvent.click(screen.getByRole('button', { name: /Khôi phục/i }));
    expect(screen.getByDisplayValue('Công ty Cổ phần Prime Group')).toBeInTheDocument();
    expect(saveBtn).toBeDisabled();

    await userEvent.type(nameInput, ' V2');
    expect(saveBtn).toBeEnabled();

    await userEvent.click(screen.getByRole('button', { name: /Hủy/i }));
    expect(await screen.findByText(/Bỏ các thay đổi chưa lưu\?/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Tiếp tục chỉnh sửa/i }));
    await waitFor(() => {
      expect(screen.queryByText(/Bỏ các thay đổi chưa lưu\?/i)).not.toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole('button', { name: /Hủy/i }));
    await userEvent.click(screen.getByRole('button', { name: /Bỏ thay đổi/i }));
    await waitFor(() => {
      expect(screen.queryByText(/^Cập nhật thông tin nhà cung cấp$/i)).not.toBeInTheDocument();
    });
  });

  it('shows non-ACTIVE cooperation warning banner inside edit modal for suspended supplier', async () => {
    server.use(
      http.get('*/suppliers/:id', ({ params }) =>
        HttpResponse.json({
          success: true,
          data: {
            id: params.id || 'sup-suspended-edit',
            _id: params.id || 'sup-suspended-edit',
            code: 'SUP-SUSP',
            name: 'NCC Tạm Dừng',
            status: 'SUSPENDED',
            statusReason: 'Đang rà soát chất lượng',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-10-01T00:00:00.000Z',
          },
        }),
      ),
    );

    renderPage('sup-suspended-edit', 'accountant');
    await userEvent.click(await screen.findByRole('button', { name: /Sửa thông tin/i }));

    expect(
      await screen.findByText(/Chỉnh sửa hồ sơ không làm thay đổi trạng thái hợp tác/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Lý do hiện tại: Đang rà soát chất lượng/i)).toBeInTheDocument();
  });

  it('shows 409 conflict guidance, locks submit on stale edit, and reloads latest data', async () => {
    let editGetCount = 0;
    server.use(
      http.get('*/suppliers/:id', ({ params }) => {
        if (params.id === 'sup-stale-status') {
          return HttpResponse.json({
            success: true,
            data: {
              id: 'sup-stale-status',
              _id: 'sup-stale-status',
              code: 'SUP-STALE-2',
              name: 'NCC Stale Status',
              status: 'ACTIVE',
              contactName: 'Người B',
              createdAt: '2026-01-01T00:00:00.000Z',
              updatedAt: '2020-01-01T00:00:00.000Z',
            },
          });
        }
        editGetCount += 1;
        return HttpResponse.json({
          success: true,
          data: {
            id: params.id || 'sup-stale-edit',
            _id: params.id || 'sup-stale-edit',
            code: 'SUP-STALE',
            name: editGetCount === 1 ? 'NCC Stale Test' : 'NCC Mới Nhất',
            status: 'ACTIVE',
            contactName: 'Người A',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt:
              editGetCount === 1 ? '2020-01-01T00:00:00.000Z' : '2026-11-17T09:00:00.000Z',
          },
        });
      }),
    );

    renderPage('sup-stale-edit', 'accountant');
    await userEvent.click(await screen.findByRole('button', { name: /Sửa thông tin/i }));

    const nameInput = await screen.findByDisplayValue('NCC Stale Test');
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, 'NCC Sửa Trước');

    const saveBtn = screen.getByRole('button', { name: /Lưu thay đổi/i });
    await userEvent.click(saveBtn);

    expect(
      await screen.findByText(/Thông tin nhà cung cấp vừa được người khác cập nhật/i),
    ).toBeInTheDocument();
    expect(saveBtn).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: /Tải dữ liệu mới nhất/i }));
    expect(await screen.findByDisplayValue('NCC Mới Nhất')).toBeInTheDocument();
    expect(
      screen.queryByText(/Thông tin nhà cung cấp vừa được người khác cập nhật/i),
    ).not.toBeInTheDocument();

    cleanup();
    renderPage('sup-stale-status', 'owner');
    await userEvent.click(await screen.findByRole('button', { name: /Khóa \/ Trạng thái/i }));

    await userEvent.type(await screen.findByLabelText(/Lý do thay đổi/i), 'Kiểm tra xung đột');
    const statusConfirmBtn = screen.getByRole('button', { name: /Xác nhận tạm dừng/i });
    await userEvent.click(statusConfirmBtn);

    expect(
      await screen.findByText(/Thông tin nhà cung cấp vừa được người khác cập nhật/i),
    ).toBeInTheDocument();
    expect(statusConfirmBtn).toBeDisabled();
  });
});
