import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { MoveActions } from './MoveActions';
import type { LocationMoveDetail } from './api';
const mocks = vi.hoisted(() => ({ confirm: vi.fn(), cancel: vi.fn() }));
vi.mock('./api', () => ({ useConfirmLiveLocationMoveMutation: () => [mocks.confirm, { isLoading: false }], useCancelLiveLocationMoveMutation: () => [mocks.cancel, { isLoading: false }] }));
const doc: LocationMoveDetail = { id: 'LCV-01', documentNo: 'LCV-01', warehouseId: 'warehouse', warehouseName: 'Kho A', workflowStatus: 'PARTIAL', version: 2, reason: 'Move', createdBy: 'me', createdAt: '2026-11-17', operations: [], postings: [], lines: [{ id: 'line', lineNo: 1, productName: 'Gạch', lot: { manufacturerLot: 'L1' }, fromLocationId: 'a', fromLocationCode: 'A', toLocationCode: 'B', fromLocationLabel: 'A', toLocationLabel: 'B', sourceBalanceId: 'balance', sourceBalanceVersion: 2, toLocationId: 'b', enteredUnit: 'PIECE', enteredQty: '10', enteredUomCode: 'PIECE', baseUnit: 'PIECE', plannedQtyBase: '10', actualQtyBase: '4', remainingQtyBase: '6' }] };
afterEach(() => { cleanup(); vi.resetAllMocks(); });
const setup = () => { mocks.confirm.mockReturnValue({ unwrap: () => Promise.resolve({}) }); mocks.cancel.mockReturnValue({ unwrap: () => Promise.resolve({}) }); const done = vi.fn(); render(<MemoryRouter><MoveActions doc={doc} canConfirm canCancel onDone={done} /></MemoryRouter>); return done; };
const enter = (value: string) => fireEvent.change(screen.getByRole('textbox', { name: 'Thực chuyển Gạch dòng 1 - số PIECE lẻ' }), { target: { value } });
it('requires an actual quantity and blocks quantities exceeding the remaining amount', () => {
  setup(); fireEvent.click(screen.getByRole('button', { name: 'Xác nhận lượng vừa chuyển' })); expect(screen.getByRole('alert')).toHaveTextContent('ít nhất một dòng');
  enter('7'); fireEvent.click(screen.getByRole('button', { name: 'Xác nhận lượng vừa chuyển' })); expect(screen.getByRole('alert')).toHaveTextContent('tối đa 6 PIECE'); expect(mocks.confirm).not.toHaveBeenCalled();
});
it('confirms the entered trip quantity and preserves its exact payload after an uncertain result', async () => {
  const done = setup(); mocks.confirm.mockReturnValueOnce({ unwrap: () => Promise.reject({ status: 'FETCH_ERROR' }) }).mockReturnValueOnce({ unwrap: () => Promise.resolve({}) });
  enter('2'); fireEvent.click(screen.getByRole('button', { name: 'Xác nhận lượng vừa chuyển' })); expect(screen.getByRole('dialog')).toHaveTextContent('2 PIECE');
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận chuyển' })); await screen.findByRole('button', { name: 'Kiểm tra / thử lại' });
  expect(screen.getByRole('textbox', { name: 'Thực chuyển Gạch dòng 1 - số PIECE lẻ' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra / thử lại' })); await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
  expect(mocks.confirm.mock.calls[0][0]).toEqual(mocks.confirm.mock.calls[1][0]); expect(mocks.confirm.mock.calls[0][0].body).toMatchObject({ expectedVersion: 2, lines: [{ lineId: 'line', actualQtyBase: '2' }] });
});
it('cancels only the untransferred remainder with an explicit reason', async () => {
  const done = setup(); fireEvent.click(screen.getByRole('button', { name: 'Hủy phần chưa chuyển' })); expect(screen.getByRole('dialog')).toHaveTextContent('hủy 6 PIECE'); expect(screen.getByRole('dialog')).toHaveTextContent('được giữ nguyên');
  fireEvent.change(screen.getByRole('textbox', { name: 'Lý do hủy' }), { target: { value: 'Dừng chuyển' } }); fireEvent.click(screen.getByRole('button', { name: 'Xác nhận hủy' }));
  await waitFor(() => expect(done).toHaveBeenCalledTimes(1)); expect(mocks.cancel.mock.calls[0][0].body).toMatchObject({ expectedVersion: 2, reason: 'Dừng chuyển' }); expect(mocks.confirm).not.toHaveBeenCalled();
});
