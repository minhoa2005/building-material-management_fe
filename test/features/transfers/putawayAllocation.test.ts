// 09/12/2026 — frontend presentation checks (not counted as backend UT): partial putaway rows and suggestion prefill.
import { describe, expect, it } from 'vitest';
import { putawayDestinations, putawayGroups, suggestedAllocations } from '@features/transfers/live/putawayAllocation';
import type { PutawaySuggestions, TransferPutawayTask } from '@features/transfers/live/api';

type Line = TransferPutawayTask['lines'][number];
const line = (fields: Partial<Line>): Line => ({
  receiptLineId: 'R1', productId: 'P1', lotId: 'B1', receivingLocationId: 'IN', productName: 'Gạch', lotLabel: 'L1', fromLocationLabel: 'IN',
  qtyBase: '100', baseUnit: 'Viên', piecesPerCarton: '10', toLocationId: null, toLocationLabel: null, ...fields,
} as Line);

describe('putawayGroups', () => {
  it('cộng lượng còn chờ cất, đã cất và yêu cầu của các dòng cùng mã, lô, ô nhận', () => {
    const [group] = putawayGroups([line({ remainingQtyBase: '60', confirmedQtyBase: '40', requestedQtyBase: '100' }),
      line({ receiptLineId: 'R2', qtyBase: '50', remainingQtyBase: '50', confirmedQtyBase: '0', requestedQtyBase: '50' })]);
    expect([group.total, group.confirmed, group.requested]).toEqual(['110', '40', '150']);
  });
  it('máy chủ cũ không có trường tiến độ thì coi như chưa cất', () => {
    expect(putawayGroups([line({})])[0].total).toBe('100');
  });
});

describe('putawayDestinations', () => {
  const groups = putawayGroups([line({ remainingQtyBase: '60' }), line({ receiptLineId: 'R2', qtyBase: '30', remainingQtyBase: '30' })]);
  const key = groups[0].key;

  it('cho phép cất một phần và chia theo lượng còn lại của từng dòng phiếu nhận', () => {
    const result = putawayDestinations(groups, { [key]: [{ key: 'a', locationId: 'S1', qtyBase: '70' }] });
    expect(result).toEqual({ destinations: [{ receiptLineId: 'R1', locationId: 'S1', qtyBase: '60' }, { receiptLineId: 'R2', locationId: 'S1', qtyBase: '10' }] });
  });
  it('dòng chưa chọn vị trí được bỏ qua; không chọn gì thì báo lỗi', () => {
    expect(putawayDestinations(groups, { [key]: [{ key: 'a', qtyBase: '90' }] })).toEqual({ error: 'Chọn vị trí cất cho ít nhất một dòng hàng.' });
  });
  it('vượt lượng còn chờ cất thì báo lỗi', () => {
    const result = putawayDestinations(groups, { [key]: [{ key: 'a', locationId: 'S1', qtyBase: '91' }] });
    expect('error' in result && result.error).toMatch(/vượt lượng còn chờ cất/);
  });
});

describe('suggestedAllocations', () => {
  it('gộp kế hoạch gợi ý của các dòng theo từng ô', () => {
    const groups = putawayGroups([line({ remainingQtyBase: '60' }), line({ receiptLineId: 'R2', qtyBase: '30', remainingQtyBase: '30' })]);
    const plan = (locationId: string, qtyBase: string) => ({ locationId, locationCode: locationId, qtyBase, priority: 4, priorityCode: 'EMPTY' as const });
    const suggestions = { lines: [{ receiptLineId: 'R1', plan: [plan('S1', '40'), plan('S2', '20')] }, { receiptLineId: 'R2', plan: [plan('S2', '30')] }] } as unknown as PutawaySuggestions;
    expect(suggestedAllocations(groups, suggestions)[groups[0].key].map(row => [row.locationId, row.qtyBase, row.priorityCode])).toEqual([['S1', '40', 'EMPTY'], ['S2', '50', 'EMPTY']]);
  });
});
