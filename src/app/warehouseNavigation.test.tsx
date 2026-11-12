import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { AppSidebar } from './AppSidebar';
import { groupWarehouseNavigation } from './warehouseNavigation';
vi.mock('@shared/hooks', () => ({ useCurrentRole: () => 'warehouse' }));
afterEach(cleanup);
const groups = groupWarehouseNavigation([
  { key: 'home', label: 'Kho', path: '/warehouse' },
  { key: 'inventory', label: 'Tồn kho', path: '/inventory' },
  { key: 'movements', label: 'Biến động tồn', path: '/inventory/movements' },
  { key: 'move', label: 'Chuyển vị trí', path: '/location-moves' },
]);
it('groups every authorized entry once and omits empty workflows', () => {
  expect(groups.map(g => g.label)).toEqual(['Tổng quan kho', 'Kho & hàng hóa', 'Di chuyển hàng']);
  expect(groups.flatMap(g => g.items?.map(i => i.path) ?? [g.path])).toEqual(['/warehouse', '/inventory', '/inventory/movements', '/location-moves']);
});
it('opens the current workflow and selects the most specific link on detail routes', () => {
  render(<MemoryRouter initialEntries={['/inventory/movements/example']}><AppSidebar groups={groups} isOpen /></MemoryRouter>);
  expect(screen.getByRole('button', { name: 'Kho & hàng hóa' })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('link', { name: 'Biến động tồn' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('link', { name: 'Tồn kho' })).not.toHaveAttribute('aria-current');
  expect(screen.queryByRole('link', { name: 'Chuyển vị trí' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Di chuyển hàng' }));
  expect(screen.getByRole('link', { name: 'Chuyển vị trí' })).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Biến động tồn' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Di chuyển hàng' }));
  expect(screen.queryByRole('link', { name: 'Chuyển vị trí' })).not.toBeInTheDocument();
});
