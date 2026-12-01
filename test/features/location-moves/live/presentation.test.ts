import { expect, it } from "vitest";
import { presentMove, presentMoveSummary } from "@features/location-moves/live/presentation";

it('UC-68 Normal | Open move M-1 at North | Summary retains document number, warehouse and open status', () => {
  const warehouse = { id: 'w1', code: 'W1', name: 'North' };
  const move = {
    id: 'm1', _id: 'm1', documentNo: 'M-1', workflowStatus: 'OPEN' as const, version: 1,
    createdBy: 'staff', createdAt: '2026-11-28', header: { warehouseId: 'w1', reason: 'Restock' }, warehouse,
  };

  expect(presentMoveSummary(move)).toMatchObject({ documentNo: 'M-1', warehouseName: 'North', workflowStatus: 'OPEN' as const });
});

it('UC-69 Normal | Move plans 9 pieces with no postings | Actual quantity is 0 and remaining quantity is 9', () => {
  const warehouse = { id: 'w1', code: 'W1', name: 'North' };
  const move = {
    id: 'm1', _id: 'm1', documentNo: 'M-1', workflowStatus: 'OPEN' as const, version: 1,
    createdBy: 'staff', createdAt: '2026-11-28', header: { warehouseId: 'w1', reason: 'Restock' }, warehouse,
  };
  const line = { _id: 'line', lineNo: 1, productNameSnapshot: 'Tile', lotId: 'lot', enteredUnit: 'PIECE',
    enteredQty: '9', qtyBase: '9', details: { sourceBalanceId: 'stock', sourceBalanceVersion: 1, fromLocationId: 'a', toLocationId: 'b' } };
  expect(presentMove({ ...move, items: [line] }).lines[0]).toMatchObject({ actualQtyBase: '0', remainingQtyBase: '9' });
});

it('UC-69 Boundary | Final posting matches the full plan of 9 pieces | Actual is 9 and remaining quantity reaches exactly zero', () => {
  const warehouse = { id: 'w1', code: 'W1', name: 'North' };
  const move = {
    id: 'm1', _id: 'm1', documentNo: 'M-1', workflowStatus: 'OPEN' as const, version: 1,
    createdBy: 'staff', createdAt: '2026-11-28', header: { warehouseId: 'w1', reason: 'Restock' }, warehouse,
  };
  const line = { _id: 'line', lineNo: 1, productNameSnapshot: 'Tile', lotId: 'lot', enteredUnit: 'PIECE',
    enteredQty: '9', qtyBase: '9', details: { sourceBalanceId: 'stock', sourceBalanceVersion: 1, fromLocationId: 'a', toLocationId: 'b' } };
  const posting = { _id: 'posted', occurredAt: '2026-11-28', operation: 'RELOCATE', movements: [{ sourceLineId: 'line', quantityBase: '9' }] };
  expect(presentMove({ ...move, items: [line], transactions: [posting] }).lines[0]).toMatchObject({ actualQtyBase: '9', remainingQtyBase: '0' });
});
