import { cleanup, render as renderRtl, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { store } from '@app/store';
import { PurchaseOrderProgressTable } from '@features/purchase-orders/detail/components/PurchaseOrderProgressTable';
import type { PurchaseOrderDetail, ReceivingSummaryQuantity } from '@shared/types/purchase-orders/purchase-order.types';

const line = (lineId: string, name: string) => ({
  lineId, lineNo: 1, product: { id: lineId, name, sku: null }, baseUom: { id: 'v', code: 'Viên', name: 'Viên' },
  orderedQtyBase: '24', confirmedQtyBase: null, receivedQtyBase: '0', outstandingQtyBase: '0', quantityState: 'KNOWN' as const,
});
const quantity = (lineId: string, received: string, outstanding: string, cancelled: string): ReceivingSummaryQuantity => ({
  lineId, orderedQtyBase: '24', receivedQtyBase: received, cancelledQtyBase: cancelled, outstandingQtyBase: outstanding,
  openDraftCommitmentQtyBase: '0', acceptanceHeadroomQtyBase: outstanding,
});

afterEach(cleanup);
// The table reads unit names from the catalogue (useUnitName); the default MSW catalogue is empty, so codes show as-is.
const render = (ui: ReactElement) => renderRtl(<Provider store={store}>{ui}</Provider>);

describe('PurchaseOrderProgressTable', () => {
  it('labels short-closed lines instead of "not received" or "fully received"', () => {
    const order = { lines: [line('a', 'Gạch A'), line('b', 'Gạch B'), line('c', 'Gạch C'), line('d', 'Gạch D')] } as unknown as PurchaseOrderDetail;
    render(<PurchaseOrderProgressTable order={order} quantities={[
      quantity('a', '0', '0', '24'),   // whole line short-closed
      quantity('b', '10', '0', '14'),  // part received, rest short-closed
      quantity('c', '24', '0', '0'),   // fully received
      quantity('d', '0', '14', '10'),  // partly short-closed, still waiting
    ]} />);
    const rows = screen.getAllByRole('row').slice(1).map(row => row.textContent ?? '');
    expect(rows.find(row => row.includes('Gạch A'))).toContain('Đã chốt thiếu');
    expect(rows.find(row => row.includes('Gạch B'))).toContain('Đã chốt thiếu');
    expect(rows.find(row => row.includes('Gạch C'))).toContain('Nhập đủ');
    expect(rows.find(row => row.includes('Gạch D'))).toContain('Chưa nhận');
  });

  // QĐ-02: quantities read "X Thùng + Y Viên" by the line's carton snapshot, else the newest lot in use; never m².
  it('shows ordered quantities in cartons and loose pieces from the snapshot or the fallback carton', () => {
    const order = { lines: [
      { ...line('a', 'Gạch A'), orderedQtyBase: '26', packagingSnapshot: { packageUnit: 'Thùng', baseUnitsPerPackage: '5' }, fallbackPiecesPerCarton: 4 },
      { ...line('b', 'Gạch B'), orderedQtyBase: '26', packagingSnapshot: null, fallbackPiecesPerCarton: 4, fallbackPackageUnit: 'Thùng' },
      { ...line('c', 'Gạch C'), orderedQtyBase: '26', packagingSnapshot: null },
    ] } as unknown as PurchaseOrderDetail;
    render(<PurchaseOrderProgressTable order={order} quantities={[]} />);
    const rows = screen.getAllByRole('row').slice(1).map(row => row.textContent ?? '');
    expect(rows.find(row => row.includes('Gạch A'))).toContain('5 Thùng + 1 Viên');
    expect(rows.find(row => row.includes('Gạch B'))).toContain('6 Thùng + 2 Viên');
    expect(rows.find(row => row.includes('Gạch C'))).toContain('26 Viên');
    expect(rows.join(' ')).not.toContain('m²');
  });
});
