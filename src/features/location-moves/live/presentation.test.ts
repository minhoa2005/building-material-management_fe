import { describe, expect, it } from 'vitest';
import { presentMove } from './presentation';

const document = (): Parameters<typeof presentMove>[0] => ({
  id: 'to', _id: 'to', documentNo: 'TO-1', workflowStatus: 'OPEN', version: 1,
  createdBy: 'user', createdAt: '2026-11-07', header: { warehouseId: 'wh', reason: 'move' },
  items: [{ _id: 'line', lineNo: 1, productNameSnapshot: 'Tile', lotId: 'lot', enteredUnit: 'PIECE',
    enteredQty: '4', qtyBase: '4', details: { sourceBalanceId: 'balance', sourceBalanceVersion: 1, fromLocationId: 'a', toLocationId: 'b' } }],
});

describe('BF03 committed quantities', () => {
  it('never displays an unposted plan as actual stock movement', () => {
    expect(presentMove(document()).lines[0]).toMatchObject({ actualQtyBase: '0', remainingQtyBase: '4' });
  });
  it('renders integer movement strings without a trailing decimal point', () => {
    const value = document();
    value.transactions = [{ _id: 'posting', occurredAt: '2026-11-07', operation: 'RELOCATE', movements: [{ sourceLineId: 'line', quantityBase: '4' }] }];
    expect(presentMove(value).lines[0].actualQtyBase).toBe('4');
  });
  it('sums ledger quantities exactly without floating point conversion', () => {
    const value = document();
    value.transactions = [{ _id: 'posting', occurredAt: '2026-11-07', operation: 'RELOCATE', movements: [{ sourceLineId: 'line', quantityBase: '0.1' }, { sourceLineId: 'line', quantityBase: '0.2' }] }];
    expect(presentMove(value).lines[0].actualQtyBase).toBe('0.3');
  });
});
