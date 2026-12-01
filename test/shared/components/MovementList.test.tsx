import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { useMovementFilters } from '@shared/hooks/useMovementFilters';
import { MovementList } from '@shared/components/MovementList';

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
