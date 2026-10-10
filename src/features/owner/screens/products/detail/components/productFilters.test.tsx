import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { ownerStore } from '../../../../ownerStore';
import { ProductPurchaseHistoryTab, type PurchaseHistoryItem } from './ProductPurchaseHistoryTab';
import { ProductLotsTab } from './ProductLotsTab';

const history: PurchaseHistoryItem[] = [
  { key: 'early', poId: 'early', poCode: 'PO-EARLY', date: '2026-09-30', supplier: 'Prime', qty: '100 hộp', unitPrice: 100000, receivedQty: '0 hộp', status: 'Đã gửi NCC' },
  { key: 'from', poId: 'from', poCode: 'PO-FROM', date: '2026-10-01', supplier: 'Prime', qty: '100 hộp', unitPrice: 100000, receivedQty: '0 hộp', status: 'Đã gửi NCC' },
  { key: 'to', poId: 'to', poCode: 'PO-TO', date: '2026-10-05', supplier: 'Prime', qty: '100 hộp', unitPrice: 100000, receivedQty: '0 hộp', status: 'Đã gửi NCC' },
  { key: 'other', poId: 'other', poCode: 'PO-OTHER-SUPPLIER', date: '2026-10-03', supplier: 'Taicera', qty: '100 hộp', unitPrice: 100000, receivedQty: '0 hộp', status: 'Đã gửi NCC' },
  { key: 'late', poId: 'late', poCode: 'PO-LATE', date: '2026-10-06', supplier: 'Prime', qty: '100 hộp', unitPrice: 100000, receivedQty: '0 hộp', status: 'Đã gửi NCC' },
];

afterEach(cleanup);

describe('product purchase history filtering', () => {
  it('combines supplier with inclusive date bounds and shows active criteria', async () => {
    render(<MemoryRouter><ProductPurchaseHistoryTab purchaseHistory={history} formatVND={(price) => `${price} đ`} /></MemoryRouter>);
    await userEvent.click(screen.getByRole('button', { name: 'Tìm kiếm nâng cao' }));
    fireEvent.change(screen.getByLabelText('Ngày đặt từ'), { target: { value: '2026-10-01' } });
    fireEvent.change(screen.getByLabelText('Ngày đặt đến'), { target: { value: '2026-10-05' } });
    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.click(screen.getByText('Prime', { selector: '.ant-select-item-option-content' }));
    await userEvent.click(screen.getByRole('button', { name: 'Áp dụng' }));

    expect(screen.getByRole('button', { name: 'PO-FROM' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'PO-TO' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'PO-EARLY' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'PO-LATE' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'PO-OTHER-SUPPLIER' })).not.toBeInTheDocument();
    expect(screen.getByText('NCC: Prime')).toBeInTheDocument();
    expect(screen.getByText('Từ: 2026-10-01')).toBeInTheDocument();
    expect(screen.getByText('Đến: 2026-10-05')).toBeInTheDocument();
  });
});

describe('product stock totals', () => {
  it('subtracts reservations, excludes quarantine from availability and converts each lot by its own packaging', () => {
    const seed = ownerStore.getLots()[0];
    render(<ProductLotsTab lots={[
      { ...seed, id: 'one', lotNumber: 'LOT-ONE', warehouseName: 'Kho A', qualityStatus: 'normal', remainingBoxes: 100, remainingSqm: 144, sqmPerBox: 1.44, reservedBoxes: 20 },
      { ...seed, id: 'two', lotNumber: 'LOT-TWO', warehouseName: 'Kho B', qualityStatus: 'monitoring', remainingBoxes: 50, remainingSqm: 96, sqmPerBox: 1.92, reservedBoxes: 10 },
      { ...seed, id: 'blocked', lotNumber: 'LOT-QUARANTINE', qualityStatus: 'quarantine', remainingBoxes: 30, remainingSqm: 43.2, sqmPerBox: 1.44, reservedBoxes: 0 },
    ]} warehouseFilter="all" onWarehouseFilterChange={() => {}} />);

    expect(screen.getByText('120 hộp · 192 m²')).toBeInTheDocument();
    expect(screen.getByText('30 hộp · 48 m²')).toBeInTheDocument();
    expect(screen.getByText('Chờ xử lý · 30 hộp · 43,2 m²')).toBeInTheDocument();
  });

  it('limits available/reserved totals to the selected warehouse and handles legacy lots without a conversion field', () => {
    const seed = ownerStore.getLots()[0];
    render(<ProductLotsTab lots={[
      { ...seed, id: 'one', warehouseName: 'Kho A', qualityStatus: 'normal', remainingBoxes: 100, remainingSqm: 144, sqmPerBox: undefined, reservedBoxes: 20 },
      { ...seed, id: 'two', warehouseName: 'Kho B', qualityStatus: 'normal', remainingBoxes: 50, remainingSqm: 96, sqmPerBox: 1.92, reservedBoxes: 10 },
    ]} warehouseFilter="Kho A" onWarehouseFilterChange={() => {}} />);
    expect(screen.getAllByText('80 hộp · 115,2 m²').length).toBe(2);
    expect(screen.getAllByText('20 hộp · 28,8 m²').length).toBe(2);
    expect(screen.queryByText('Kho B')).not.toBeInTheDocument();
  });
});
