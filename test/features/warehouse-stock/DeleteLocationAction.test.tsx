import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DeleteLocationAction } from '@features/warehouse-stock/DeleteLocationAction';
import type { LocationDetail } from '@features/warehouse-stock/api';

const mocks = vi.hoisted(() => ({ remove: vi.fn() }));
vi.mock('@features/warehouse-stock/api', () => ({ useDeleteNativeLocationMutation: () => [mocks.remove, { isLoading: false }] }));
afterEach(cleanup);
beforeEach(() => { mocks.remove.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({ id: 'loc', workflowStatus: 'DELETED' }) }); });

const location = (overrides: Partial<LocationDetail> = {}) => ({
  id: 'loc', warehouseId: 'wh', code: 'A-01', name: 'Ô A-01', locationType: 'STORAGE', isPickable: true, isActive: true, version: 3,
  usableLengthMm: '1000', usableWidthMm: '1000', warehouse: null, locked: false, openTaskCount: 0, capacity: null, stock: [], ...overrides,
}) as LocationDetail;

const renderAction = (row: LocationDetail) => render(
  <MemoryRouter initialEntries={['/warehouses/locations/loc']}>
    <Routes>
      <Route path="/warehouses/locations/:id" element={<DeleteLocationAction location={row} />} />
      <Route path="/warehouses/:id" element={<p>Trang kho</p>} />
    </Routes>
  </MemoryRouter>,
);

it('asks for confirmation, then deletes with the shown version and returns to the warehouse', async () => {
  renderAction(location());
  fireEvent.click(screen.getByRole('button', { name: /Xóa vị trí/ }));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText('Xóa vị trí A-01?')).toBeInTheDocument();
  expect(mocks.remove).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole('button', { name: /Xóa vị trí/ }));
  await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith({ id: 'loc', body: { expectedVersion: 3, idempotencyKey: expect.any(String) } }));
  expect(await screen.findByText('Trang kho')).toBeInTheDocument();
});

it('keeps the button off while the location holds stock', () => {
  renderAction(location({ stock: [{ id: 'b', product: 'Gạch', sku: 'G', batch: 'L', unit: 'VIEN', quality: 'GOOD', ownerType: 'STORE', quantityBase: '4' }] }));
  expect(screen.getByRole('button', { name: /Xóa vị trí/ })).toBeDisabled();
});

it('shows the server refusal inside the dialog and stays on the page', async () => {
  mocks.remove.mockReturnValue({ unwrap: () => Promise.reject({ status: 400, data: { message: 'Không xóa được vị trí A-01: vị trí đã từng chứa hàng.', details: { note: 'Lưu ý: lịch sử nhập, xuất tại vị trí này phải được giữ để tra cứu.' } } }) });
  renderAction(location());
  fireEvent.click(screen.getByRole('button', { name: /Xóa vị trí/ }));
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Xóa vị trí/ }));
  expect(await screen.findByText('Không xóa được vị trí A-01: vị trí đã từng chứa hàng.')).toBeInTheDocument();
  expect(screen.getByText(/^Lưu ý: lịch sử nhập, xuất/)).toBeInTheDocument();
  expect(screen.queryByText('Trang kho')).not.toBeInTheDocument();
});
