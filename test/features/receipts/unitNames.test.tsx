// Plan "Đơn vị tính lấy từ danh mục", Phần 3d (06/12/2026): receipt screens show unit names, never a typed "Thùng" or "Viên".
// Written before the implementation: these cases fail until ReceiptLinesTable and SourceReceiptLinesGrid use useUnitName/cartonLabel.
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { uomCatalogue } from '@test/msw/uoms';
import { ReceiptLinesTable } from '@features/receipts/detail/ReceiptLinesTable';
import { SourceReceiptLinesGrid } from '@features/receipts/create/SourceReceiptLinesGrid';
import type { ReceiptLineItem } from '@shared/types/receipts/receipt.types';
import type { EligibleLine } from '@shared/types/receipts/receipt-form.types';

const spec = { sku: 'TILE-1', name: 'Gạch men', baseUnit: 'PIECE' };

beforeEach(() => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse' }));
  store.dispatch(baseApi.util.resetApiState());
  server.use(uomCatalogue());
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('receipt unit names (Phần 3d)', () => {
  it('receipt lines name the carton by the snapshot code, and a line without one stays in base units', async () => {
    const lines = [
      { _id: 'a', productId: 'p1', productNameSnapshot: 'Gạch A', productSpec: spec, enteredUnit: 'BOX', enteredQty: '2', qtyBase: '10',
        baseUnitSnapshot: 'PIECE', packagingSnapshot: { packageUnit: 'BOX', baseUnitsPerPackage: '4' } },
      { _id: 'b', productId: 'p1', productNameSnapshot: 'Gạch B', productSpec: spec, enteredUnit: 'PIECE', enteredQty: '10', qtyBase: '10',
        baseUnitSnapshot: 'PIECE', lotSpec: { manufacturerLot: 'L1', piecesPerCarton: 4 } },
    ] as unknown as ReceiptLineItem[];
    const { container } = render(<Provider store={store}><ReceiptLinesTable lines={lines} /></Provider>);

    await waitFor(() => expect(container.textContent).toContain('2 Hộp + 2 Viên'));
    const rowB = screen.getAllByRole('row').find(row => row.textContent?.includes('Gạch B'))!;
    expect(rowB.textContent).toContain('10 Viên');
    expect(container.textContent).not.toContain('Thùng');
    expect(container.textContent).not.toMatch(/\bBOX\b|\bPIECE\b/);
  });

  it('source receipt lines name the carton by the packageUnit the BE returns and never default the base unit', async () => {
    const row = (id: string, extra: Partial<EligibleLine> & Record<string, unknown>) => ({
      id, productName: `Gạch ${id}`, lot: 'L1', whole: true, perPackage: '4',
      variants: [{ quality: 'GOOD', remaining: '10', packaging: 'SEALED' }], ...extra,
    }) as unknown as EligibleLine;
    const { container } = render(<Provider store={store}>
      <SourceReceiptLinesGrid kind="CUSTOMER_RETURN" rows={[row('A', { unit: 'PIECE', packageUnit: 'BOX' }), row('B', { unit: undefined, perPackage: undefined })]}
        entries={{}} onChange={() => {}} onQuantityBlur={() => {}} locations={[]} disabled={false} />
    </Provider>);

    await waitFor(() => expect(container.textContent).toContain('2 Hộp + 2 Viên'));
    expect(container.textContent).toContain('1 hộp = 4 viên');
    expect(container.textContent).not.toContain('Thùng');
    const rowB = screen.getAllByRole('row').find(tr => tr.textContent?.includes('Gạch B'))!;
    expect(rowB.textContent).not.toContain('Viên');
  });
});
