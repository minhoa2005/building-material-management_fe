import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import type { PickPlanGroup, TransferDetail } from './api';
import { TransferPickConfirm, pickBody, pickError, type PickForm } from './TransferPickConfirm';

type Task = TransferDetail['tasks'][number];
const group: PickPlanGroup = { requestLineId: 'rl', productName: 'Gạch', lotLabel: 'L1', baseUnit: 'Viên', plannedQtyBase: '100',
  rows: [{ taskLineId: 't1', sourceBalanceId: 'b1', qtyBase: '50' }, { taskLineId: 't2', sourceBalanceId: 'b2', qtyBase: '50' }],
  bins: [{ sourceBalanceId: 'b1', locationCode: 'O1', availableQtyBase: '60', lockedByStocktake: false }, { sourceBalanceId: 'b2', locationCode: 'O2', availableQtyBase: '80', lockedByStocktake: false },
    { sourceBalanceId: 'b3', locationCode: 'O3', availableQtyBase: '20', lockedByStocktake: false }] };
const task = { id: 'to', documentNo: 'TO-1', version: 1, taskKind: 'PICK', status: 'OPEN', warehouseId: 'w', lines: [], pickPlan: [group] } as unknown as Task;
const line = { id: 'rl', enteredUnit: 'Thùng', baseUnit: 'Viên', baseUnitsPerUnit: '10', productName: 'Gạch' } as never;
const base: PickForm = { recipientName: 'An' };
const withAlloc = (alloc: Record<string, string>, extra: PickForm = {}): PickForm => ({ ...base, alloc, ...extra });

afterEach(cleanup);

it('sends no allocation when the planned bins are kept', () => {
  expect(pickError(task, base)).toBe('');
  expect(pickBody(task, base)).not.toHaveProperty('allocations');
});
it('sends the adjusted split per bin without a short reason when the total is unchanged', () => {
  const form = withAlloc({ 'rl:b1': '40', 'rl:b2': '60' });
  expect(pickError(task, form)).toBe('');
  const body = pickBody(task, form);
  expect((body as { allocations?: unknown }).allocations).toEqual([{ requestLineId: 'rl', sourceBalanceId: 'b1', qtyBase: '40' }, { requestLineId: 'rl', sourceBalanceId: 'b2', qtyBase: '60' }]);
  expect(body).not.toHaveProperty('shortReason');
});
it('moves stock to a new bin, keeps emptied bins as zero and rejects over-allocation', () => {
  const body = pickBody(task, withAlloc({ 'rl:b1': '0', 'rl:b3': '20', 'rl:b2': '80' }));
  expect((body as { allocations?: unknown }).allocations).toEqual([{ requestLineId: 'rl', sourceBalanceId: 'b1', qtyBase: '0' }, { requestLineId: 'rl', sourceBalanceId: 'b2', qtyBase: '80' }, { requestLineId: 'rl', sourceBalanceId: 'b3', qtyBase: '20' }]);
  expect(pickError(task, withAlloc({ 'rl:b1': '70' }))).toMatch(/vượt tồn khả dụng/);
  expect(pickError(task, withAlloc({ 'rl:b1': '60', 'rl:b2': '60' }))).toMatch(/vượt lượng trong lệnh/);
});
it('needs a reason for a short pick', () => {
  const form = withAlloc({ 'rl:b1': '30' });
  expect(pickError(task, form)).toBe('Nhập lý do lấy thiếu.');
  expect(pickBody(task, { ...form, shortReason: 'Hỏng' })).toMatchObject({ shortReason: 'Hỏng' });
});
it('lets the keeper type bin quantities in the ordered unit', () => {
  function Harness() {
    const [form, setForm] = useState<PickForm>(base);
    return <><TransferPickConfirm task={task} requestLines={[line]} form={form} onChange={setForm} /><output>{JSON.stringify(form.alloc ?? {})}</output></>;
  }
  render(<Harness />);
  expect(screen.getByLabelText('Lấy ở ô O1 (Thùng)')).toHaveValue('5');
  fireEvent.change(screen.getByLabelText('Lấy ở ô O1 (Thùng)'), { target: { value: '4' } });
  fireEvent.change(screen.getByLabelText('Lấy ở ô O2 (Thùng)'), { target: { value: '6' } });
  expect(JSON.parse(screen.getByRole('status').textContent!)).toEqual({ 'rl:b1': '40', 'rl:b2': '60' });
});
