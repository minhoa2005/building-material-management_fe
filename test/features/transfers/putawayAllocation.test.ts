// 09/12/2026 — frontend presentation checks (not counted as backend UT): partial putaway rows and suggestion prefill.
import { describe, expect, it } from 'vitest';
import { loadHint, loadNote, pickerAdvice, putawayDestinations, putawayGroups, rowQtyText, rowUnit, withQtyText, withUnit } from '@features/transfers/live/putawayAllocation';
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

// 10/12/2026: one unit column (cartons by default, 10 pieces each here) and one quantity column per putaway row.
describe('đơn vị tính và số lượng của dòng cất', () => {
  it('mặc định là hộp; lượng lẻ hoặc hàng không có quy cách hộp thì là đơn vị gốc', () => {
    expect([rowUnit({ key: 'a', qtyBase: '60' }, '10'), rowQtyText({ key: 'a', qtyBase: '60' }, '10')]).toEqual(['CARTON', '6']);
    expect(rowUnit({ key: 'a', qtyBase: '65' }, '10')).toBe('BASE');
    expect(rowUnit({ key: 'a', qtyBase: '60', unit: 'CARTON' }, null)).toBe('BASE');
  });
  it('nhập theo hộp chỉ nhận số nguyên; nhập theo đơn vị gốc nhận số lẻ', () => {
    expect(withQtyText({ key: 'a', qtyBase: '' }, '7', '10').qtyBase).toBe('70');
    expect(withQtyText({ key: 'a', qtyBase: '' }, '7,5', '10').qtyBase).toBe('');
    expect(withQtyText({ key: 'a', qtyBase: '', unit: 'BASE' }, '65', '10').qtyBase).toBe('65');
  });
  it('đổi sang hộp thì làm tròn xuống hộp nguyên, đổi sang đơn vị gốc giữ nguyên lượng', () => {
    const row = withUnit({ key: 'a', qtyBase: '65', unit: 'BASE' }, 'CARTON', '10');
    expect([row.qtyBase, rowQtyText(row, '10')]).toEqual(['60', '6']);
    expect(rowQtyText(withUnit({ key: 'a', qtyBase: '60' }, 'BASE', '10'), '10')).toBe('60');
  });
});

// 09/12/2026: location picker groups (Gợi ý / Vị trí khác / Không phù hợp) and load notes under the chosen location.
describe('pickerAdvice và loadNote', () => {
  const ok = { status: 'OK' as const, reason: null, maxLoadKg: '100', occupiedKg: '40', reservedKg: '0', remainingKg: '60' };
  const missing = { status: 'WEIGHT_NOT_CONFIGURED' as const, reason: 'LOCATION_MAX_LOAD_MISSING' as const, maxLoadKg: null, occupiedKg: null, reservedKg: null, remainingKg: null };
  it('gộp gợi ý của các dòng trong nhóm, mỗi ô một lần; ô không phù hợp không trùng ô gợi ý', () => {
    const groups = putawayGroups([line({ remainingQtyBase: '60' }), line({ receiptLineId: 'R2', qtyBase: '30', remainingQtyBase: '30' })]);
    const candidate = (locationId: string) => ({ locationId, locationCode: locationId, priority: 4, priorityCode: 'EMPTY' as const, remainingQuantityBase: '50', fitsWholeRemaining: true, load: ok });
    const suggestions = { weightEnforcement: 'ENFORCED', locationLoads: [{ locationId: 'S9', load: missing }], lines: [
      { receiptLineId: 'R1', unitWeightKg: '2', candidates: [candidate('S1'), candidate('S2')], unavailable: [{ locationId: 'S3', locationCode: 'S3', reason: 'NO_ROOM' }] },
      { receiptLineId: 'R2', unitWeightKg: '2', candidates: [candidate('S2')], unavailable: [{ locationId: 'S1', locationCode: 'S1', reason: 'NO_ROOM' }, { locationId: 'S3', locationCode: 'S3', reason: 'NO_ROOM' }] },
    ] } as unknown as PutawaySuggestions;
    const advice = pickerAdvice(groups[0], suggestions)!;
    expect(advice.candidates.map(row => row.locationId)).toEqual(['S1', 'S2']);
    expect(advice.unavailable.map(row => row.locationId)).toEqual(['S3']);
    expect([advice.enforced, advice.unitWeightKg, advice.loads.get('S9')?.reason, advice.loads.get('S1')?.remainingKg]).toEqual([true, '2', 'LOCATION_MAX_LOAD_MISSING', '60']);
    expect(pickerAdvice(groups[0], undefined)).toBeUndefined();
  });
  it('cảnh báo tải trọng: thiếu dữ liệu không bao giờ là đạt; kho bắt buộc thì là lỗi, kho theo dõi thì là cảnh báo', () => {
    expect(loadNote(ok, '20', '2', true)).toEqual({ tone: 'info', text: 'Tải +40 kg, còn 20/100 kg' });
    expect(loadNote(ok, '40', '2', true)).toMatchObject({ tone: 'danger', text: 'Vượt tải: +80 kg, ô còn 60/100 kg — hệ thống sẽ từ chối' });
    expect(loadNote(ok, '40', '2', false)).toMatchObject({ tone: 'warning', text: expect.stringContaining('chỉ cảnh báo') });
    expect(loadNote(missing, '1', '2', true)?.tone).toBe('danger');
    expect(loadNote(missing, '1', '2', false)).toMatchObject({ tone: 'warning', text: expect.stringContaining('chưa kiểm tải trọng') });
    expect(loadNote(ok, '1', null, false)?.text).toContain('chưa khai báo khối lượng');
    expect([loadHint(ok), loadHint(missing), loadHint({ ...ok, status: 'EXCEEDED' })]).toEqual(['', 'Chưa khai báo tải trọng', 'Vượt tải']);
  });
});
