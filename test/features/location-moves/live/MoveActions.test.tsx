import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MoveActions } from '@features/location-moves/live/MoveActions';
import type { LocationMoveDetail } from '@features/location-moves/live/api';

const mocks = vi.hoisted(() => ({ confirm: vi.fn(), cancel: vi.fn() }));
vi.mock('@features/location-moves/live/api', () => ({
  useConfirmLiveLocationMoveMutation: () => [mocks.confirm, { isLoading: false }],
  useCancelLiveLocationMoveMutation: () => [mocks.cancel, { isLoading: false }],
}));
afterEach(cleanup);
beforeEach(() => { mocks.confirm.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({}) }); });

const doc = {
  id: 'mv', version: 2, documentNo: 'LCV-1',
  lines: [{ id: 'l1', lineNo: 1, productName: 'Gạch', packagingState: 'LOOSE', perCarton: null, lot: { manufacturerLot: 'A1' },
    fromLocationLabel: 'Bãi nhận hàng', toLocationLabel: 'T-06', baseUnit: 'Viên', actualQtyBase: '0', remainingQtyBase: '32' }],
} as unknown as LocationMoveDetail;

it('sends the quantities as soon as "Xác nhận số lượng" is pressed, without a second confirmation', async () => {
  const onDone = vi.fn();
  render(<MoveActions doc={doc} canConfirm canCancel onDone={onDone} open onClose={() => {}} />);
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: /Điền hết/ }));
  fireEvent.click(within(dialog).getByRole('button', { name: /Xác nhận số lượng/ }));
  await waitFor(() => expect(mocks.confirm).toHaveBeenCalledWith({ id: 'mv', body: { expectedVersion: 2, idempotencyKey: expect.any(String), lines: [{ lineId: 'l1', actualQtyBase: '32' }] } }));
  expect(onDone).toHaveBeenCalled();
  expect(screen.queryByText(/Xác nhận chuyển vị trí lần này/)).not.toBeInTheDocument();
});

it('shows the server error in the same dialog', async () => {
  mocks.confirm.mockReturnValue({ unwrap: () => Promise.reject({ status: 409, data: { message: 'Phiếu vừa được cập nhật.' } }) });
  render(<MoveActions doc={doc} canConfirm canCancel onDone={() => {}} open onClose={() => {}} />);
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: /Điền hết/ }));
  fireEvent.click(within(dialog).getByRole('button', { name: /Xác nhận số lượng/ }));
  expect(await within(dialog).findByText('Phiếu vừa được cập nhật.')).toBeInTheDocument();
});

it.each([false, true])('asks before overriding rack fit (accept = %s)', async accept => {
  mocks.confirm.mockReturnValueOnce({unwrap: () => Promise.reject({status:400, data:{
    code:'RACK_FIT_WARNING', message:'Ô T-06 thiếu khoảng nâng.', details:{token:'reviewed'},
  }})});
  const onDone = vi.fn();
  render(<MoveActions doc={doc} canConfirm canCancel onDone={onDone} open />);
  const fill = await screen.findByRole('button', {name:/Điền hết/});
  const dialog = fill.closest('[role=dialog]') as HTMLElement;
  fireEvent.click(fill);
  fireEvent.click(within(dialog).getByRole('button', {name:/Xác nhận số lượng/}));
  const button = await screen.findByRole('button', {name:accept ? 'Đã kiểm tra, vẫn xếp hàng' : 'Quay lại kiểm tra'});
  fireEvent.click(button);
  if (accept) {
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
    expect(mocks.confirm.mock.lastCall?.[0].body.acceptedRackFit).toBe('reviewed');
  } else {
    expect(await within(dialog).findByText('Ô T-06 thiếu khoảng nâng.')).toBeInTheDocument();
    expect(mocks.confirm).toHaveBeenCalledTimes(1);
  }
  await waitFor(() => expect(button).not.toBeInTheDocument(), {timeout: 3000});
});
