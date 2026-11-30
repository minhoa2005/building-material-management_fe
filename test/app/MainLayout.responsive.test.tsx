import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { MainLayout } from '@app/MainLayout';
import { store } from '@app/store';

vi.mock('@shared/hooks', () => ({ useCurrentRole: () => 'warehouse', getCurrentUser: () => ({ permissions: [] }), useSessionPermissions: () => [], useHasPermission: () => false }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
function setup(desktop: boolean) {
  let listener: (event: MediaQueryListEvent) => void = () => {};
  vi.spyOn(window, 'matchMedia').mockImplementation(query => ({ matches: desktop, media: query, onchange: null, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: (_: string, fn: unknown) => { listener = fn as typeof listener; }, removeEventListener: vi.fn(), dispatchEvent: () => false }));
  render(<Provider store={store}><MemoryRouter><Routes><Route element={<MainLayout groups={[{ key: 'demo', label: 'Phiếu demo', path: '/demo' }]} />}><Route path="/" element={<p>Nội dung biểu mẫu</p>} /><Route path="/demo" element={<p>Chi tiết phiếu demo</p>} /></Route></Routes></MemoryRouter></Provider>);
  return (matches: boolean) => act(() => listener({ matches } as MediaQueryListEvent));
}
it('keeps the form available on phones and closes the menu after navigation', () => {
  setup(false);
  expect(screen.getByText('Nội dung biểu mẫu')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Phiếu demo' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Đóng / Mở menu' }));
  expect(screen.getByRole('button', { name: 'Đóng menu' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: 'Phiếu demo' }));
  expect(screen.getByText('Chi tiết phiếu demo')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Phiếu demo' })).not.toBeInTheDocument();
});
it('shows desktop navigation and collapses it when crossing the phone breakpoint', () => {
  const resize = setup(true);
  expect(screen.getByRole('link', { name: 'Phiếu demo' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Đóng menu' })).not.toBeInTheDocument();
  resize(false);
  expect(screen.queryByRole('link', { name: 'Phiếu demo' })).not.toBeInTheDocument();
  resize(true);
  expect(screen.getByRole('link', { name: 'Phiếu demo' })).toBeInTheDocument();
});
