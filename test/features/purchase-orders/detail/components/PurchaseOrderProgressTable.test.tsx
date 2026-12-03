import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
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
});
