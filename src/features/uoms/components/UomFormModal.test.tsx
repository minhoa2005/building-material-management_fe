import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UomFormModal } from './UomFormModal';

const create = vi.fn(() => ({ unwrap: () => Promise.resolve({}) }));
vi.mock('../api/uomsApi', () => ({
  useCreateUomMutation: () => [create, { isLoading: false }],
  useUpdateUomMutation: () => [vi.fn(), { isLoading: false }],
}));

describe('UomFormModal area field', () => {
  afterEach(() => { cleanup(); create.mockClear(); });

  it('sends areaMm2 on create and rejects non-positive values', async () => {
    render(<UomFormModal open onClose={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText(/VD: VIEN/), { target: { value: 'm2' } });
    fireEvent.change(screen.getByPlaceholderText(/VD: Viên/), { target: { value: 'Mét vuông' } });
    fireEvent.change(screen.getByPlaceholderText(/1000000 cho M2/), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: /Tạo đơn vị/ }));
    expect(await screen.findByText(/phải là số dương/)).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();

    fireEvent.change(screen.getByPlaceholderText(/1000000 cho M2/), { target: { value: '1000000' } });
    fireEvent.click(screen.getByRole('button', { name: /Tạo đơn vị/ }));
    await waitFor(() => expect(create).toHaveBeenCalledWith({ code: 'M2', name: 'Mét vuông', areaMm2: '1000000' }));
  });

  it('omits areaMm2 for non-area units and shows it read-only on edit', async () => {
    const { unmount } = render(<UomFormModal open onClose={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText(/VD: VIEN/), { target: { value: 'box' } });
    fireEvent.change(screen.getByPlaceholderText(/VD: Viên/), { target: { value: 'Hộp' } });
    fireEvent.click(screen.getByRole('button', { name: /Tạo đơn vị/ }));
    await waitFor(() => expect(create).toHaveBeenCalledWith({ code: 'BOX', name: 'Hộp' }));
    unmount();

    render(<UomFormModal open onClose={vi.fn()} editingUom={{ _id: '1', code: 'M2', name: 'Mét vuông', isActive: true, areaMm2: '1000000', createdAt: '', updatedAt: '' }} />);
    expect(screen.getByPlaceholderText(/1000000 cho M2/)).toBeDisabled();
    expect(screen.getByPlaceholderText(/1000000 cho M2/)).toHaveValue('1000000');
  });
});
