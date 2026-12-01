import { expect, it } from "vitest";
import { presentTransfer, presentTransferSummary } from "@features/transfers/live/presentation";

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

it('shows an approved transfer with goods on the road as "IN_TRANSIT" in the list (30/11/2026)', () => {
  const base = { id: 't1', _id: 't1', documentNo: 'T-1', workflowStatus: 'APPROVED', version: 1, createdBy: 'staff', header: {} };
  expect(presentTransferSummary({ ...base, inTransit: true }).status).toBe('IN_TRANSIT');
  expect(presentTransferSummary({ ...base, inTransit: false }).status).toBe('APPROVED');
  expect(presentTransferSummary({ ...base, workflowStatus: 'COMPLETED', inTransit: true }).status).toBe('COMPLETED');
  // Received at the destination and nothing left on the road: 'Đã nhập kho'.
  expect(presentTransferSummary({ ...base, received: true }).status).toBe('RECEIVED');
  expect(presentTransferSummary({ ...base, received: true, inTransit: true }).status).toBe('IN_TRANSIT');
  expect(presentTransferSummary({ ...base, workflowStatus: 'COMPLETED', received: true }).status).toBe('COMPLETED');
});

// 01/12/2026 (user request): the handover entered at "Bàn giao" reaches the detail page as "Thông tin người giao".
it('keeps the handover of a posted dispatch on the transfer detail', () => {
  const warehouse = { id: 'w1', code: 'W1', name: 'North' };
  const dispatch = { id: 'd1', _id: 'd1', documentNo: 'PXĐC-1', workflowStatus: 'POSTED', version: 3, createdBy: 'staff', header: {},
    handovers: [{ _id: 'h1', documentNo: 'HO-1', header: { recipientName: 'Nguyễn Văn A', vehiclePlate: '29C-12345', driverPhone: '0912345678', handedOverAt: '2026-12-01T03:00:00Z' } }] };
  const detail = presentTransfer({ id: 't1', _id: 't1', documentNo: 'T-1', workflowStatus: 'APPROVED', version: 4, createdBy: 'staff',
    header: { sourceWarehouseId: 'w1', destinationWarehouseId: 'w2' }, sourceWarehouse: warehouse, destinationWarehouse: { ...warehouse, id: 'w2' }, dispatches: [dispatch] });
  expect(detail.dispatches[0].handovers).toEqual([{ id: 'h1', documentNo: 'HO-1', recipientName: 'Nguyễn Văn A', vehiclePlate: '29C-12345',
    driverPhone: '0912345678', handedOverAt: '2026-12-01T03:00:00Z' }]);
});
