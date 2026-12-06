import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@test/msw/server';
import { store } from '@app/store';
import { mockReplenishmentDetail } from '@test/msw/handlers';
import { uomCatalogue } from '@test/msw/uoms';
import { ReplenishmentDetailPage } from '@features/replenishments/detail/ReplenishmentDetailPage';

// QĐ-02 (02/12/2026): RR lines read "X Thùng + Y Viên", never m². Pieces per carton come from
// the line's lot, else its packaging snapshot, else the newest lot in use (fallbackPiecesPerCarton).
const piece = { id: 'uom-p', code: 'PIECE', name: 'Viên' };
const baseLine = mockReplenishmentDetail.lines[0];
const line = (id: string, sku: string, fields: object) => ({
  ...baseLine,
  id,
  product: { ...baseLine.product, id: `p-${id}`, sku, name: `Gạch ${sku}` },
  enteredQty: '26',
  enteredUom: piece,
  conversionSnapshot: '1',
  qtyBase: '26',
  baseUom: piece,
  currentStock: { ...baseLine.currentStock, baseUom: piece, availableQtyBase: '0' },
  ...fields,
});

afterEach(() => { cleanup(); localStorage.clear(); });

describe('RR detail carton display', () => {
  it('shows each line in cartons and pieces by lot, snapshot, then fallback, and shows the chosen lot', async () => {
    // Units are shown by catalogue name: PIECE is "Viên"; the stored code "Thùng" is not in the catalogue and shows as itself.
    server.use(uomCatalogue(), http.get('*/replenishments/:id', ({ params }) => HttpResponse.json({ success: true, data: {
      ...mockReplenishmentDetail,
      id: String(params.id),
      workflowStatus: 'APPROVED',
      lines: [
        line('l-lot', 'LOT', {
          lotId: 'lot-1', lot: { id: 'lot-1', manufacturerLot: 'LOT-A1', piecesPerCarton: 6 },
          packagingSnapshot: { packageUnit: 'Thùng', baseUnitsPerPackage: '5' },
        }),
        line('l-snap', 'SNAP', { packagingSnapshot: { packageUnit: 'Thùng', baseUnitsPerPackage: '5' } }),
        line('l-fallback', 'FALLBACK', { packagingSnapshot: null, fallbackPiecesPerCarton: 4, fallbackPackageUnit: 'Thùng' }),
      ],
    } }) ));
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', permissions: ['replenishment_request:read'] }));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/replenishments/671e00000000000000000777']}>
          <Routes><Route path="/replenishments/:id" element={<ReplenishmentDetailPage />} /></Routes>
        </MemoryRouter>
      </Provider>,
    );

    const rowOf = async (sku: string) => (await screen.findByText(new RegExp(`Gạch ${sku}`))).closest('tr')!;
    expect(await rowOf('LOT')).toHaveTextContent('4 Thùng + 2 Viên');
    expect(await rowOf('LOT')).toHaveTextContent('LOT-A1');
    expect(await rowOf('SNAP')).toHaveTextContent('5 Thùng + 1 Viên');
    expect(await rowOf('FALLBACK')).toHaveTextContent('6 Thùng + 2 Viên');
    expect(screen.queryByText(/m²/)).not.toBeInTheDocument();
  });
});
