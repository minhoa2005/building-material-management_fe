import { expect, it } from "vitest";
import { presentTransfer, presentTransferSummary } from "./presentation";

it('UC-79 Normal | Transfer T-1 from North to South | Summary preserves source, destination and document number', () => {
  const warehouse = { id: 'w1', code: 'W1', name: 'North' };
  const destination = { id: 'w2', code: 'W2', name: 'South' };
  const transfer = {
    id: 't1', _id: 't1', documentNo: 'T-1', workflowStatus: 'OPEN' as const, version: 1,
    createdBy: 'staff', createdAt: '2026-11-28', header: { sourceWarehouseId: 'w1', destinationWarehouseId: 'w2' },
    sourceWarehouse: warehouse, destinationWarehouse: destination,
  };

  expect(presentTransferSummary(transfer)).toMatchObject({ documentNo: 'T-1', sourceWarehouseName: 'North', destinationWarehouseName: 'South' });
});

it('UC-80 Normal | Transfer line requests 3 boxes of 6 pieces | Detail shows 3 BOX and 18 PIECE', () => {
  const destination = { id: 'w2', code: 'W2', name: 'South' };
  const warehouse = { id: 'w1', code: 'W1', name: 'North' };
  const transfer = {
    id: 't1', _id: 't1', documentNo: 'T-1', workflowStatus: 'OPEN' as const, version: 1,
    createdBy: 'staff', createdAt: '2026-11-28', header: { sourceWarehouseId: 'w1', destinationWarehouseId: 'w2' },
    sourceWarehouse: warehouse, destinationWarehouse: destination,
  };
  const line = { _id: 'l1', lineNo: 1, productId: 'tile', productNameSnapshot: 'Tile', enteredUnit: 'BOX',
    enteredQty: '3', baseUnitSnapshot: 'PIECE', baseUnitsPerUnit: '6', qtyBase: '18' };
  expect(presentTransfer({ ...transfer, items: [line] }).lines[0]).toMatchObject({ enteredUnit: 'BOX', enteredQty: '3', baseUnit: 'PIECE', qtyBase: '18' });
});

it('UC-80 Boundary | One line requests a single whole base unit | Detail retains exactly one line and the quantity 1', () => {
  const destination = { id: 'w2', code: 'W2', name: 'South' };
  const warehouse = { id: 'w1', code: 'W1', name: 'North' };
  const transfer = {
    id: 't1', _id: 't1', documentNo: 'T-1', workflowStatus: 'OPEN' as const, version: 1,
    createdBy: 'staff', createdAt: '2026-11-28', header: { sourceWarehouseId: 'w1', destinationWarehouseId: 'w2' },
    sourceWarehouse: warehouse, destinationWarehouse: destination,
  };
  const line = { _id: 'single', lineNo: 1, productId: 'tile', productNameSnapshot: 'Tile', enteredUnit: 'PIECE',
    enteredQty: '1', baseUnitSnapshot: 'PIECE', baseUnitsPerUnit: '1', qtyBase: '1' };
  const detail = presentTransfer({ ...transfer, items: [line] });
  expect(detail.lines).toHaveLength(1);
  expect(detail.lines[0]).toMatchObject({ enteredUnit: 'PIECE', baseUnit: 'PIECE', qtyBase: '1' });
});
