// Plan "Đơn vị tính lấy từ danh mục", Phần 3a (06/12/2026): RR screens show unit names, never a typed "Thùng".
// Written before the implementation: these cases fail until the RR mapping and list use useUnitName/cartonLabel.
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { uomCatalogue } from '@test/msw/uoms';
import { adaptReplenishmentDetail } from '@features/replenishments/api/nativeReplenishmentMapping';
import { ReplenishmentsListPage } from '@features/replenishments/list/ReplenishmentsListPage';

const line = (id: string, extra: Record<string, unknown>) => ({
  _id: id, lineNo: 1, productId: `p-${id}`, productNameSnapshot: `Gạch ${id}`, enteredUnit: 'PIECE', enteredQty: '10',
  qtyBase: '10', baseUnitSnapshot: 'PIECE', baseUnitsPerUnit: '1', ...extra,
});
const request = {
  _id: '671e00000000000000000901', documentNo: 'RR-UNIT-01', workflowStatus: 'DRAFT', version: 1, createdBy: 'w1',
  createdAt: '2026-12-06T08:00:00.000Z', header: { warehouseId: 'wh-1', neededOn: '2026-12-10', triggerReason: 'Bổ sung' },
  items: [
    line('A', { packagingSnapshot: { packageUnit: 'BOX', baseUnitsPerPackage: '4' } }),
    line('B', { fallbackPiecesPerCarton: '4', fallbackPackageUnit: 'CRATE' }),
  ],
};

beforeEach(() => {
  localStorage.clear();
  store.dispatch(baseApi.util.resetApiState());
});
afterEach(cleanup);

describe('RR unit names (Phần 3a)', () => {
  it('keeps the fallback carton unit the BE returns on a line without a snapshot', () => {
    const detail = adaptReplenishmentDetail(request);
    expect(detail.lines[1]).toMatchObject({ fallbackPiecesPerCarton: '4', fallbackPackageUnit: 'CRATE' });
    expect(detail.lines[0]).toMatchObject({ fallbackPackageUnit: null });
  });

  it('list preview names the carton and base unit from the catalogue, and an unknown code by the code', async () => {
    server.use(
      uomCatalogue(),
      http.get('*/replenishments', () => HttpResponse.json({ success: true, data: { items: [request], total: 1, page: 1, limit: 10 } })),
    );
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse' }));
    render(<Provider store={store}><MemoryRouter><ReplenishmentsListPage /></MemoryRouter></Provider>);

    const row = (await screen.findByText('RR-UNIT-01')).closest('tr')!;
    expect(await within(row).findByText(/2 Hộp \+ 2 Viên/)).toBeInTheDocument();
    expect(within(row).getByText(/2 CRATE \+ 2 Viên/)).toBeInTheDocument();
    expect(row.textContent).not.toContain('Thùng');
    expect(row.textContent).not.toContain('PIECE');
  });
});
