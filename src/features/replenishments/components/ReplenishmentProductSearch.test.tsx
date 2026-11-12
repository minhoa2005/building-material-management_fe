import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ReplenishmentProductSearch } from './ReplenishmentProductSearch';
import type { ReplenishmentOptionProduct } from '../replenishmentTypes';

const mockProducts: ReplenishmentOptionProduct[] = [
  {
    id: 'p1',
    sku: 'GAC-001',
    name: 'Gạch lát nền Prime 60x60',
    baseUnit: 'PIECE',
    lengthMm: '600',
    widthMm: '600',
    imageUrls: ['https://example.com/tile1.jpg'],
  },
  {
    id: 'p2',
    sku: 'GAC-002',
    name: 'Gạch ốp tường Viglacera 30x60',
    baseUnit: 'PIECE',
    lengthMm: '300',
    widthMm: '600',
  },
];

describe('ReplenishmentProductSearch', () => {
  it('renders search input and does not open suggestions on focus when input is empty', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(<ReplenishmentProductSearch products={mockProducts} onSelectProduct={onSelect} />);

    const searchInput = screen.getByPlaceholderText(
      /Tìm kiếm sản phẩm theo tên, mã SKU, kích thước để thêm vào bảng.../i,
    );
    expect(searchInput).toBeInTheDocument();

    await user.click(searchInput);

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.queryByText('GAC-001')).not.toBeInTheDocument();
    expect(screen.queryByText('Gạch lát nền Prime 60x60')).not.toBeInTheDocument();
  });

  it('filters products by SKU or name with 300ms debounce and triggers onSelectProduct when clicked', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(<ReplenishmentProductSearch products={mockProducts} onSelectProduct={onSelect} />);

    const searchInput = screen.getByPlaceholderText(/Tìm kiếm sản phẩm/i);
    await user.type(searchInput, 'Viglacera');

    // Wait for 300ms debounce to settle and results to display
    await waitFor(() => {
      expect(screen.getByText('Gạch ốp tường Viglacera 30x60')).toBeInTheDocument();
    });
    expect(screen.queryByText('Gạch lát nền Prime 60x60')).not.toBeInTheDocument();

    await user.click(screen.getByText('Gạch ốp tường Viglacera 30x60'));
    expect(onSelect).toHaveBeenCalledWith(mockProducts[1]);
    expect(searchInput).toHaveValue('');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('triggers search immediately on Enter key press without waiting for debounce', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(<ReplenishmentProductSearch products={mockProducts} onSelectProduct={onSelect} />);

    const searchInput = screen.getByPlaceholderText(/Tìm kiếm sản phẩm/i);
    await user.type(searchInput, 'Prime{Enter}');

    expect(screen.getByText('Gạch lát nền Prime 60x60')).toBeInTheDocument();
    expect(screen.queryByText('Gạch ốp tường Viglacera 30x60')).not.toBeInTheDocument();
  });

  it('closes dropdown and clears results when clear button is clicked or input is erased', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(<ReplenishmentProductSearch products={mockProducts} onSelectProduct={onSelect} />);

    const searchInput = screen.getByPlaceholderText(/Tìm kiếm sản phẩm/i);
    await user.type(searchInput, 'Prime{Enter}');
    expect(screen.getByText('Gạch lát nền Prime 60x60')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Xóa tìm kiếm' }));
    expect(searchInput).toHaveValue('');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
});
