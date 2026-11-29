import { expect, it } from 'vitest';
import { presentMove, presentMoveSummary } from './presentation';
import { presentTransfer, presentTransferSummary } from '@features/transfers/live/presentation';

const warehouse = { id: 'w1', code: 'W1', name: 'North' };
const destination = { id: 'w2', code: 'W2', name: 'South' };
const move = {
  id: 'm1', _id: 'm1', documentNo: 'M-1', workflowStatus: 'OPEN' as const, version: 1,
  createdBy: 'staff', createdAt: '2026-11-28', header: { warehouseId: 'w1', reason: 'Restock' }, warehouse,
};
const transfer = {
  id: 't1', _id: 't1', documentNo: 'T-1', workflowStatus: 'OPEN' as const, version: 1,
  createdBy: 'staff', createdAt: '2026-11-28', header: { sourceWarehouseId: 'w1', destinationWarehouseId: 'w2' },
  sourceWarehouse: warehouse, destinationWarehouse: destination,
};

it('UC-68 Normal | Open move M-1 at North | Summary retains document number, warehouse and open status', () => {
  expect(presentMoveSummary(move)).toMatchObject({ documentNo: 'M-1', warehouseName: 'North', workflowStatus: 'OPEN' as const });
});

it('UC-69 Normal | Move plans 9 pieces with no postings | Actual quantity is 0 and remaining quantity is 9', () => {
  const line = { _id: 'line', lineNo: 1, productNameSnapshot: 'Tile', lotId: 'lot', enteredUnit: 'PIECE',
    enteredQty: '9', qtyBase: '9', details: { sourceBalanceId: 'stock', sourceBalanceVersion: 1, fromLocationId: 'a', toLocationId: 'b' } };
  expect(presentMove({ ...move, items: [line] }).lines[0]).toMatchObject({ actualQtyBase: '0', remainingQtyBase: '9' });
});

it('UC-79 Normal | Transfer T-1 from North to South | Summary preserves source, destination and document number', () => {
  expect(presentTransferSummary(transfer)).toMatchObject({ documentNo: 'T-1', sourceWarehouseName: 'North', destinationWarehouseName: 'South' });
});

it('UC-80 Normal | Transfer line requests 3 boxes of 6 pieces | Detail shows 3 BOX and 18 PIECE', () => {
  const line = { _id: 'l1', lineNo: 1, productId: 'tile', productNameSnapshot: 'Tile', enteredUnit: 'BOX',
    enteredQty: '3', baseUnitSnapshot: 'PIECE', baseUnitsPerUnit: '6', qtyBase: '18' };
  expect(presentTransfer({ ...transfer, items: [line] }).lines[0]).toMatchObject({ enteredUnit: 'BOX', enteredQty: '3', baseUnit: 'PIECE', qtyBase: '18' });
});

it('UC-69 Boundary | Final posting matches the full plan of 9 pieces | Actual is 9 and remaining quantity reaches exactly zero', () => {
  const line = { _id: 'line', lineNo: 1, productNameSnapshot: 'Tile', lotId: 'lot', enteredUnit: 'PIECE',
    enteredQty: '9', qtyBase: '9', details: { sourceBalanceId: 'stock', sourceBalanceVersion: 1, fromLocationId: 'a', toLocationId: 'b' } };
  const posting = { _id: 'posted', occurredAt: '2026-11-28', operation: 'RELOCATE', movements: [{ sourceLineId: 'line', quantityBase: '9' }] };
  expect(presentMove({ ...move, items: [line], transactions: [posting] }).lines[0]).toMatchObject({ actualQtyBase: '9', remainingQtyBase: '0' });
});
it('UC-80 Boundary | One line requests a single whole base unit | Detail retains exactly one line and the quantity 1', () => {
  const line = { _id: 'single', lineNo: 1, productId: 'tile', productNameSnapshot: 'Tile', enteredUnit: 'PIECE',
    enteredQty: '1', baseUnitSnapshot: 'PIECE', baseUnitsPerUnit: '1', qtyBase: '1' };
  const detail = presentTransfer({ ...transfer, items: [line] });
  expect(detail.lines).toHaveLength(1);
  expect(detail.lines[0]).toMatchObject({ enteredUnit: 'PIECE', baseUnit: 'PIECE', qtyBase: '1' });
});

