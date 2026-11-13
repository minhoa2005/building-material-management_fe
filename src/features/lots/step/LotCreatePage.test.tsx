import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from '@app/store';
import { LotCreatePage } from './LotCreatePage';

// Probe component to verify navigation to /lots/:id or /lots
const ProbeLotDetail = () => {
  const { id } = useParams();
  return <div data-testid='probe-lot-detail'>Detail of lot: {id}</div>;
};

const ProbeLotsList = () => {
  return <div data-testid='probe-lots-list'>Lots List Page</div>;
};

const renderPage = (initialEntry = '/lots/create') => {
  const entry = initialEntry.includes('?')
    ? {
        pathname: initialEntry.split('?')[0],
        search: `?${initialEntry.split('?')[1]}`,
      }
    : { pathname: initialEntry };

  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path='/lots/create' element={<LotCreatePage />} />
          <Route path='/lots/:id' element={<ProbeLotDetail />} />
          <Route path='/lots' element={<ProbeLotsList />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
};

describe('LotCreatePage', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(
      'tile_erp_user',
      JSON.stringify({ role: 'owner', name: 'Chủ Cửa Hàng' }),
    );
    vi.clearAllMocks();
  });

  it('renders header, breadcrumbs, back button and form', async () => {
    renderPage();

    expect(await screen.findByText('Tạo định danh lô hàng mới')).toBeInTheDocument();
    expect(screen.getByText('Lô hàng')).toBeInTheDocument();
    expect(screen.getByText('Tạo mới')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Quay lại danh sách/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('1. Sản phẩm & Lô sản xuất nhà máy')).toBeInTheDocument();
  });

  it('renders the fields the backend accepts', async () => {
    renderPage();

    expect(await screen.findByText(/Sản phẩm gạch áp dụng/i)).toBeInTheDocument();
    expect(screen.getByText(/Số lô nhà máy \/ Lô NSX/i)).toBeInTheDocument();
    expect(screen.getByText(/Số viên \/ thùng/i)).toBeInTheDocument();
    expect(screen.getByText(/Dài thùng \(mm\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Rộng thùng \(mm\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Cao thùng \(mm\)/i)).toBeInTheDocument();
    expect(screen.queryByText(/Tone màu/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Căn cứ xác minh/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lưu lô hàng/i })).toBeInTheDocument();
  });

  it('shows inline validation when required fields are empty on submit', async () => {
    const user = userEvent.setup();
    renderPage();

    const submitBtn = await screen.findByRole('button', { name: /Lưu lô hàng/i });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText('Vui lòng chọn sản phẩm đang kinh doanh.')).toBeInTheDocument();
      expect(screen.getByText('Nhập số lô do nhà máy in trên vỏ bao bì.')).toBeInTheDocument();
      expect(screen.getByText('Nhập số viên mỗi thùng.')).toBeInTheDocument();
    });
  });

  it('switches to UNKNOWN identification status', async () => {
    const user = userEvent.setup();
    renderPage();

    const unknownRadio = await screen.findByDisplayValue('UNKNOWN');
    await user.click(unknownRadio);

    expect(unknownRadio).toBeChecked();
    expect(
      screen.getByText(/Lô ở trạng thái UNKNOWN sẽ không thể phân bổ/i),
    ).toBeInTheDocument();
  });
});

