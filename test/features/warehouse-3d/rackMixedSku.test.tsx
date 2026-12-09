// Phase 5A (09/12/2026): the 3D view accepts occupied destinations, lists every balance of a location and checks the
// move with volumes the server already computed (every product and lot), so the server RACK_FIT_WARNING matches.
// Phase 5D/5E: other tasks' reserved volume counts in the move check; the load line never shows missing data as OK.
import { cleanup, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { server } from '@test/msw/server';
import { loginAs, renderPage } from '@test/helpers/renderPage';
import type { Location, RackContents, RackEntry } from '@features/warehouse-stock/api';
import { destinationProblem, freeVolume, loadSummary, moveVolumeFit } from '@features/warehouse-3d/rackMoveFit';
import { maxLoadKgValue } from '@features/warehouse-stock/locationLoad';
import { RackPanel } from '@features/warehouse-3d/RackPanel';

afterEach(() => { cleanup(); localStorage.clear(); });

// 600 × 600 × 10 mm tile = 3 600 000 mm³; 600 × 600 × 1000 mm cell = 360 000 000 mm³ (100 tiles).
const TILE = 3_600_000;
const CELL = 360_000_000;
const entry = (fields: Partial<RackEntry>): RackEntry => ({ balanceId: 'b', batchId: 'lot', quantityBase: '10', baseUnit: 'PIECE', cartons: 1,
  qualityStatus: 'GOOD', ownerType: 'STORE', ...fields });
/** Contents the way the server builds them: occupied volume adds every balance with its own product volume. */
function contents(entries: RackEntry[], unitVolume: Record<string, number> = {}): RackContents {
  const occupied = entries.reduce((sum, row) => sum + Number(row.quantityBase) * (unitVolume[row.productId ?? ''] ?? TILE), 0);
  return { entries, quantityBase: entries[0].quantityBase, lot: entries[0].lot ?? '', cartons: entries[0].cartons,
    productIds: [...new Set(entries.map(row => row.productId ?? ''))], batchIds: [...new Set(entries.map(row => row.batchId))],
    occupiedVolumeMm3: String(occupied), capacityVolumeMm3: String(CELL), remainingVolumeMm3: String(Math.max(0, CELL - occupied)),
    lengthMm: '600', widthMm: '600', heightMm: '0' };
}
const slot = (id: string, fields: Partial<Location> = {}): Location => ({ id, code: id, name: id, warehouseId: 'wh1', warehouse: 'Kho', locationType: 'STORAGE',
  isPickable: true, isActive: true, version: 1, usableLengthMm: '600', usableWidthMm: '600', capacityVolumeMm3: String(CELL),
  rack: { code: 'K1', level: 1, bay: 1, heightMm: '1000', liftMm: '0' }, ...fields });

const mixed = contents([
  entry({ balanceId: 'b1', productId: 'P1', sku: 'SKU-A', productName: 'Gạch A', batchId: 'L1', lot: 'LOT-1', quantityBase: '20', cartons: 2 }),
  entry({ balanceId: 'b2', productId: 'P1', sku: 'SKU-A', productName: 'Gạch A', batchId: 'L2', lot: 'LOT-2', quantityBase: '10', cartons: 1 }),
  entry({ balanceId: 'b3', productId: 'P2', sku: 'SKU-B', productName: 'Gạch B', batchId: 'L3', lot: 'LOT-3', quantityBase: '5', cartons: 0,
    qualityStatus: 'DAMAGED', ownerType: 'SUPPLIER', ownerName: 'NCC Một' }),
]);

describe('chọn ô đích trên sơ đồ 3D', () => {
  const source = slot('SRC', { contents: contents([entry({ productId: 'P1', quantityBase: '10' })]) });
  it('nhận ô đang có hàng nhiều mã, nhiều lô', () => {
    expect(destinationProblem(source, slot('DST', { contents: mixed }))).toBeUndefined();
    expect(destinationProblem(source, slot('EMPTY'))).toBeUndefined();
  });
  it('từ chối ô nguồn, ô ngưng hoạt động, ô không phải kệ lưu trữ', () => {
    expect(destinationProblem(source, source)).toMatch(/khác ô nguồn/);
    expect(destinationProblem(source, slot('OFF', { isActive: false }))).toMatch(/ngưng hoạt động/);
    expect(destinationProblem(source, slot('DOCK', { locationType: 'RECEIVING', rack: undefined }))).toMatch(/ô lưu trữ/);
    expect(destinationProblem(source, undefined)).toMatch(/ô lưu trữ/);
  });
});

describe('sức chứa khi chuyển nguyên ô', () => {
  it('cộng thể tích mọi dòng tồn của ô đích (nhiều mã, nhiều lô)', () => {
    // 35 tiles already there (all products), 65 free.
    expect(Number(freeVolume(slot('DST', { contents: mixed })))).toBe(CELL - 35 * TILE);
    expect(Number(freeVolume(slot('EMPTY')))).toBe(CELL);
  });
  it('vừa đủ thì không cảnh báo; vượt thì báo đúng phần vượt như máy chủ', () => {
    const fits = slot('SRC', { contents: contents([entry({ productId: 'P1', quantityBase: '65' })]) });
    expect(moveVolumeFit(fits, slot('DST', { contents: mixed }))).toBeUndefined();
    const source = slot('SRC', { contents: contents([entry({ productId: 'P1', quantityBase: '60' }), entry({ balanceId: 'x', productId: 'P2', batchId: 'L9', quantityBase: '10' })]) });
    const warning = moveVolumeFit(source, slot('DST', { contents: mixed }))!;
    // Server (checkBinCapacity): excess = Σ every balance of the destination after the move × unit volume − capacity.
    const serverExcess = (35 + 60 + 10) * TILE - CELL;
    expect(warning).toMatchObject({ kind: 'lift', locationId: 'DST', excessVolumeMm3: String(serverExcess) });
  });
  it('thiếu kích thước thì chặn, không coi là đạt', () => {
    const unknown = slot('SRC', { contents: { ...contents([entry({ productId: 'P1' })]), capacityUnknown: true } });
    expect(moveVolumeFit(unknown, slot('DST'))?.kind).toBe('base');
    const source = slot('SRC', { contents: contents([entry({ productId: 'P1' })]) });
    expect(moveVolumeFit(source, slot('DST', { capacityVolumeMm3: undefined }))?.kind).toBe('base');
  });
});

describe('panel ô trên sơ đồ 3D', () => {
  const uoms = { items: [{ code: 'PIECE', name: 'Viên', isCarton: false, isActive: true }, { code: 'BOX', name: 'Hộp', isCarton: true, isActive: true }] };
  function renderPanel(location: Location) {
    loginAs(['warehouse_location:read']);
    server.use(http.get('*/uoms/lookup', () => HttpResponse.json({ success: true, data: uoms })));
    const warehouse = { id: 'wh1', code: 'K', name: 'Kho', isActive: true, locations: [location] } as unknown as Parameters<typeof RackPanel>[0]['warehouse'];
    renderPage({ '/': <RackPanel warehouse={warehouse} location={location} cellSelected onSelect={() => undefined} /> }, '/');
  }
  it('liệt kê mọi mã hàng, mọi lô, chất lượng và chủ hàng; không hiện tối đa theo một mã', async () => {
    renderPanel(slot('O-MIX', { contents: mixed }));
    const list = screen.getByText(/Hàng trong ô \(3 dòng tồn\)/).closest('details')!;
    expect(within(list).getAllByText('SKU-A')).toHaveLength(2);
    expect(within(list).getByText('SKU-B')).toBeTruthy();
    for (const lot of ['LOT-1', 'LOT-2', 'LOT-3']) expect(within(list).getByText(new RegExp(`Lô ${lot}`))).toBeTruthy();
    expect(within(list).getByText(/Hư hỏng · Nhà cung cấp NCC Một/)).toBeTruthy();
    expect(await within(list).findByText('20 Viên')).toBeTruthy();
    expect(screen.getByText('2 mã · 3 lô')).toBeTruthy();
    expect(screen.queryByText('Tối đa theo thể tích')).toBeNull();
    expect(screen.getByText('Có hàng')).toBeTruthy();
  });
  it('ô một mã hàng vẫn hiện số lượng tối đa như trước', async () => {
    const single = { ...contents([entry({ productId: 'P1', sku: 'SKU-A', lot: 'LOT-1', quantityBase: '30' })]), baseUnit: 'PIECE', maxQuantityBase: '100', remainingQuantityBase: '70' };
    renderPanel(slot('O-ONE', { contents: single }));
    expect(screen.getByText('Tối đa theo thể tích')).toBeTruthy();
    expect(await screen.findByText('70 Viên')).toBeTruthy();
  });
  it('ô trống hiện kích thước ô', () => {
    renderPanel(slot('O-EMPTY'));
    expect(screen.getByText('Ô trống')).toBeTruthy();
    expect(screen.queryByText(/Hàng trong ô/)).toBeNull();
  });
});

describe('tải trọng và chỗ đã giữ (Phase 5D/5E)', () => {
  it('chỗ lệnh cất khác đang giữ làm giảm chỗ trống và tăng phần vượt, khớp máy chủ', () => {
    const destination = slot('DST', { contents: contents([entry({ productId: 'P1', quantityBase: '60' })]), reservedVolumeMm3: String(30 * TILE) });
    expect(freeVolume(destination)?.toNumber()).toBe(10 * TILE);
    const source = slot('SRC', { contents: contents([entry({ productId: 'P1', quantityBase: '20' })]) });
    const fit = moveVolumeFit(source, destination);
    expect(fit?.kind).toBe('lift');
    expect(fit && 'excessVolumeMm3' in fit ? fit.excessVolumeMm3 : undefined).toBe(String(10 * TILE));
  });
  it('dòng tải trọng: số liệu đủ, thiếu giới hạn, thiếu khối lượng', () => {
    expect(loadSummary({ status: 'OK', maxLoadKg: '500', occupiedKg: '120', reservedKg: '30', remainingKg: '350' })).toBe('120 (+30 kg đã giữ chỗ) / 500 kg · còn 350 kg');
    expect(loadSummary({ status: 'WEIGHT_NOT_CONFIGURED', reason: 'LOCATION_MAX_LOAD_MISSING', maxLoadKg: null, occupiedKg: null, reservedKg: null, remainingKg: null })).toBe('Chưa khai báo tải trọng tối đa · chưa kiểm tải trọng');
    expect(loadSummary({ status: 'WEIGHT_NOT_CONFIGURED', reason: 'LOCATION_MAX_LOAD_MISSING', maxLoadKg: null, occupiedKg: null, reservedKg: null, remainingKg: null, enforced: true })).toBe('Chưa khai báo tải trọng tối đa · chưa cất thêm được');
    expect(loadSummary({ status: 'WEIGHT_NOT_CONFIGURED', reason: 'PRODUCT_WEIGHT_MISSING', maxLoadKg: '500', occupiedKg: null, reservedKg: null, remainingKg: null })).toContain('chưa khai báo khối lượng');
  });
  it('ô nhập tải trọng tối đa: trống là chưa khai báo; số dương tối đa 3 chữ số thập phân', () => {
    expect(maxLoadKgValue('  ')).toBeNull();
    expect(maxLoadKgValue('1200,5')).toBe('1200.5');
    for (const bad of ['0', '-3', '1.2345', 'abc']) expect(() => maxLoadKgValue(bad)).toThrow();
  });
});
