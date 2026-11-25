import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { useMovementFilters } from '@shared/hooks/useMovementFilters';
import { MovementList } from './MovementList';

afterEach(cleanup);

function Fixture() {
  const controls = useMovementFilters();
  return (
    <MemoryRouter>
      <output data-testid="query">{JSON.stringify(controls.query)}</output>
      <MovementList
        mode="move"
        controls={controls}
        loading={false}
        onRefresh={() => {}}
        data={{
          total: 45,
          page: 1,
          limit: 20,
          summary: { total: 80, incomplete: 24, completed: 50, cancelled: 6 },
          warehouses: [{ id: 'wh1', code: 'K1', name: 'Kho 1' }],
        }}
        rows={[
          {
            id: 'one',
            documentNo: 'LCV-001',
            status: 'OPEN',
            warehouse: 'Kho 1',
            createdAt: '2026-11-11T17:00:00Z',
          },
        ]}
      />
    </MemoryRouter>
  );
}

it('shows a full overview independently from filtered totals, date-only createdAt, and numbers across pages', () => {
  render(<Fixture />);
  // Counts sit in the quick-filter row instead of separate summary cards (25/11/2026).
  expect(screen.getByRole('button', { name: 'Tất cả (80)' })).toBeInTheDocument();
  expect(screen.getByText('24 đơn chưa hoàn thành, 50 đã hoàn thành, 6 đã hủy')).toBeInTheDocument();
  expect(screen.getByText('45 đơn phù hợp')).toBeInTheDocument();
  expect(screen.getByText('12/11/2026')).toBeInTheDocument();
  expect(screen.queryByText(/00:00/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Sau' }));
  expect(screen.getByRole('cell', { name: '21' })).toBeInTheDocument();
  expect(screen.getByRole('columnheader', { name: 'Mã đơn' })).toBeInTheDocument();
});

it('applies debounced search, resets pagination on filters and clears all filters', async () => {
  render(<Fixture />);
  expect(screen.queryByRole('button', { name: 'Tìm kiếm' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Sau' }));
  fireEvent.change(screen.getByLabelText('Tìm mã đơn'), { target: { value: ' LCV-001 ' } });
  await waitFor(() =>
    expect(JSON.parse(screen.getByTestId('query').textContent!)).toMatchObject({ q: 'LCV-001', page: 1 }),
  );
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho' }));
  const whMatches = await screen.findAllByText('Kho 1');
  fireEvent.click(whMatches[whMatches.length - 1]);
  expect(JSON.parse(screen.getByTestId('query').textContent!)).toMatchObject({ warehouseId: 'wh1' });
  fireEvent.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }));
  expect(JSON.parse(screen.getByTestId('query').textContent!)).not.toHaveProperty('q');
  expect(screen.getByLabelText('Tìm mã đơn')).toHaveValue('');
});

it('filters complete calendar days in Vietnam and prevents invalid ranges displaying results', () => {
  render(<Fixture />);
  fireEvent.change(screen.getByLabelText('Từ ngày tạo'), { target: { value: '2026-11-12' } });
  fireEvent.change(screen.getByLabelText('Đến ngày tạo'), { target: { value: '2026-11-12' } });
  expect(JSON.parse(screen.getByTestId('query').textContent!)).toMatchObject({
    from: '2026-11-11T17:00:00.000Z',
    to: '2026-11-12T16:59:59.999Z',
  });
  fireEvent.change(screen.getByLabelText('Đến ngày tạo'), { target: { value: '2026-11-10' } });
  expect(screen.getByText('Khoảng ngày không hợp lệ')).toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
});
