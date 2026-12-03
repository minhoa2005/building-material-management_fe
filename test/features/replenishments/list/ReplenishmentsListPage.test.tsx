import { cleanup, render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@test/msw/server';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { ReplenishmentsListPage } from '@features/replenishments/list/ReplenishmentsListPage';

function renderListPage(role = 'owner') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role }));
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <ReplenishmentsListPage />
      </MemoryRouter>
    </Provider>,
  );
}

describe('UC-01 View replenishment request list (ReplenishmentsListPage)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders page header without subtitle and renders action buttons for warehouse', async () => {
    renderListPage('warehouse');

    expect(await screen.findByRole('heading', { name: /Đề nghị nhập hàng/ })).toBeInTheDocument();
    expect(screen.queryByText(/Quản lý và theo dõi danh sách các phiếu/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tạo mới/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Làm mới/ })).toBeInTheDocument();
  });

  it('does not render scoping notice alert or KPI metric cards', async () => {
    renderListPage('owner');

    // Scoping notice alert should be gone
    expect(screen.queryByText(/Phạm vi dữ liệu/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Chủ cửa hàng \(Owner\)/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Kế toán \(Accountant\)/i)).not.toBeInTheDocument();

    // Metric cards should be gone
    expect(screen.queryByText(/Yêu cầu cần duyệt/i)).not.toBeInTheDocument();
  });

  it('renders search and filter date controls in top toolbar', async () => {
    renderListPage('owner');

    expect(await screen.findByPlaceholderText(/Tìm theo số đề nghị/)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Tất cả' })).toBeInTheDocument();
    expect(screen.getByText('Từ ngày:')).toBeInTheDocument();
    expect(screen.getByText('Đến:')).toBeInTheDocument();
  });

  it('renders replenishment items loaded from backend API into table', async () => {
    renderListPage('owner');

    // Document number
    expect(await screen.findByText('RR-20261027-0001')).toBeInTheDocument();
    const row = screen.getByRole('row', { name: /RR-20261027-0001/ });
    // Warehouse name
    expect(within(row).getByText('Kho Hà Nội (Kho Tổng)')).toBeInTheDocument();
    // Product in preview
    expect(within(row).getByText('Gạch Prime Khắc Kim 80x80')).toBeInTheDocument();
    // Status tag or tab
    expect(screen.getAllByText('Chờ duyệt').length).toBeGreaterThanOrEqual(1);
  });

  it('switches status tabs properly including Đã hủy and omits Quyết định mới nhất column', async () => {
    renderListPage('owner');

    const approvedTab = await screen.findByRole('tab', { name: 'Đã duyệt' });
    fireEvent.click(approvedTab);
    expect(approvedTab).toHaveAttribute('aria-selected', 'true');

    const cancelledTab = screen.getByRole('tab', { name: 'Đã hủy' });
    fireEvent.click(cancelledTab);
    expect(cancelledTab).toHaveAttribute('aria-selected', 'true');

    const draftTab = screen.getByRole('tab', { name: 'Bản nháp' });
    fireEvent.click(draftTab);
    expect(draftTab).toHaveAttribute('aria-selected', 'true');

    expect(screen.queryByRole('columnheader', { name: 'Quyết định mới nhất' })).not.toBeInTheDocument();
  });

  it('allows entering a debounced search term for documentNo without a search button', async () => {
    renderListPage('owner');

    const searchInput = await screen.findByPlaceholderText(/Tìm theo số đề nghị/);
    expect(screen.queryByRole('button', { name: /Tìm kiếm/ })).not.toBeInTheDocument();
    fireEvent.change(searchInput, { target: { value: 'RR-20261027-0001' } });
    expect(searchInput).toHaveValue('RR-20261027-0001');
    await waitFor(() => {
      expect(screen.getByText('RR-20261027-0001')).toBeInTheDocument();
    });
  });

  // QĐ-05: a draft returned via "Yêu cầu sửa" displays a "Cần sửa" tag in the list.
  it('shows the "Cần sửa" tag only for draft requests returned for revision', async () => {
    store.dispatch(baseApi.util.resetApiState());
    server.use(
      http.get('*/replenishments', () =>
        HttpResponse.json({
          success: true,
          data: {
            items: [
              {
                _id: '671e00000000000000000801',
                documentNo: 'RR-REVISE-01',
                workflowStatus: 'DRAFT',
                version: 2,
                createdBy: 'w1',
                createdAt: '2026-12-02T08:00:00.000Z',
                header: { warehouseId: 'wh-1', neededOn: '2026-12-05', triggerReason: 'Bổ sung', latestDecisionId: 'dec-1' },
                items: [],
              },
              {
                _id: '671e00000000000000000802',
                documentNo: 'RR-PLAIN-DRAFT-02',
                workflowStatus: 'DRAFT',
                version: 1,
                createdBy: 'w1',
                createdAt: '2026-12-02T09:00:00.000Z',
                header: { warehouseId: 'wh-1', neededOn: '2026-12-05', triggerReason: 'Bổ sung mới' },
                items: [],
              },
            ],
            total: 2,
            page: 1,
            limit: 10,
          },
        }),
      ),
    );
    renderListPage('warehouse');

    const revisedRow = (await screen.findByText('RR-REVISE-01')).closest('tr')!;
    const plainDraftRow = screen.getByText('RR-PLAIN-DRAFT-02').closest('tr')!;
    expect(within(revisedRow).getByText('Cần sửa')).toBeInTheDocument();
    expect(within(plainDraftRow).queryByText('Cần sửa')).not.toBeInTheDocument();
  });
});
