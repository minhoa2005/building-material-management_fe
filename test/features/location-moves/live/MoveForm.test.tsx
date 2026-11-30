import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MoveForm } from '@features/location-moves/live/MoveForm';

const mocks = vi.hoisted(() => ({ create: vi.fn(), edit:vi.fn(), loading: false, qty:'8', packaging: undefined as {sealedCartons:string;openQtyBase:string;looseQtyBase:string}|undefined }));
vi.mock('@features/location-moves/live/api', () => ({
  useGetLocationMoveOptionsQuery: (warehouseId?: string) => {
    const data = {
      warehouses: [{ id: 'wh', code: 'K1', name: 'Kho 1' }],
      locations: [
        { id: 'src', code: 'A' },
        { id: 'dst', code: 'B' },
      ],
      balances: ['one', 'two'].map((id, i) => ({
        id,
        version: 2,
        locationId: 'src',
        locationCode: 'A',
        productName: i ? 'Gạch trắng' : 'Gạch xanh',
        productSku: i ? 'SP02' : 'SP01',
        manufacturerLot: 'L1',
        qtyBase: mocks.qty,
        baseUnit: 'Viên',
        piecesPerCarton: '4',
        sealedOnly: true,
        qualityCode: 'GOOD',
        ownerType: 'STORE',
        packaging: mocks.packaging,
        units: [
          { unit: 'Viên', basePerUnit: '1', isCarton: false },
          { unit: 'BOX', basePerUnit: '4', isCarton: true },
        ],
      })),
    };
    if (warehouseId && mocks.loading) return { isFetching: true };
    return { data, currentData: data };
  },
  useCreateLiveLocationMoveMutation: () => [mocks.create, { isLoading: false }],
  useEditLiveLocationMoveMutation: () => [mocks.edit, { isLoading: false }],
}));

afterEach(cleanup);
beforeEach(() => {
  mocks.loading = false;
  mocks.packaging = undefined;
  mocks.qty = '8';
  mocks.edit.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({ id: 'edited' }) });
  mocks.create.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({ id: 'new' }) });
});

it('selects the available receipt balance once after the options load', async () => {
  mocks.loading = true;
  const done = vi.fn();
  const form = <MoveForm
    onDone={done}
    onClose={vi.fn()}
    prefill={{ warehouseId: 'wh', fromLocationId: 'src', balanceIds: ['one', 'missing'], reason: 'Cất hàng phiếu GR-1' }}
  />;
  const view = render(form);
  expect(screen.queryByLabelText('Chọn SP01 L1')).not.toBeInTheDocument();
  mocks.loading = false;
  view.rerender(<MoveForm {...form.props} />);
  expect(screen.getByLabelText('Lý do chuyển')).toHaveValue('Cất hàng phiếu GR-1');
  expect(screen.getByLabelText('Chọn SP01 L1')).toBeChecked();
  expect(screen.getByLabelText('Chọn SP02 L1')).not.toBeChecked();
  await selectOption('Vị trí đích', 'B');
  fireEvent.click(screen.getByRole('button', { name: 'Lưu lệnh chuyển' }));
  await waitFor(() => expect(done).toHaveBeenCalledWith('new'));
  expect(mocks.create.mock.calls[0][0]).toMatchObject({
    warehouseId: 'wh',
    lines: [{ sourceBalanceId: 'one', toLocationId: 'dst', enteredUnit: 'BOX', enteredQty: '2' }],
  });
  fireEvent.click(screen.getByLabelText('Chọn SP01 L1'));
  view.rerender(<MoveForm {...form.props} />);
  expect(screen.getByLabelText('Chọn SP01 L1')).not.toBeChecked();
});

async function selectOption(label: string, optionText: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  const matches = await screen.findAllByText(optionText);
  fireEvent.click(matches[matches.length - 1]);
}

