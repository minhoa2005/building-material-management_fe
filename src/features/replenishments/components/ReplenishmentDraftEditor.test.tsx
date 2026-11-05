import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { store } from '@app/store';
import { ReplenishmentDraftEditor } from './ReplenishmentDraftEditor';

function renderEditor(role = 'warehouse') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role, name: 'Thủ kho A' }));
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <ReplenishmentDraftEditor onCancel={vi.fn()} onSaved={vi.fn()} />
      </MemoryRouter>
    </Provider>,
  );
}

describe('ReplenishmentDraftEditor', () => {
  beforeEach(() => {
    localStorage.clear();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders creation form with header fields and line controls for warehouse', async () => {
    renderEditor('warehouse');
    expect(await screen.findByText('Kho nhận hàng')).toBeInTheDocument();
    expect(screen.getByText('Ngày cần hàng')).toBeInTheDocument();
    expect(screen.getByText('Lý do bổ sung chung')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lưu nháp/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi duyệt ngay/i })).toBeInTheDocument();
  });

  it('renders line item inputs for product specification and reason', async () => {
    renderEditor('sales');
    expect(await screen.findByText('Sản phẩm')).toBeInTheDocument();
    expect(screen.getByText('Quy cách đóng gói / Đơn vị')).toBeInTheDocument();
    expect(screen.getByText('Số lượng yêu cầu')).toBeInTheDocument();
    expect(screen.getByText('Lý do chi tiết cho dòng này')).toBeInTheDocument();
  });
});
