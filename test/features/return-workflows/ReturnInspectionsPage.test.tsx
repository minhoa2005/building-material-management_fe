import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import type { ReturnInspectionRow } from '@features/return-workflows/api';
import { ReturnInspectionsPage } from '@features/return-workflows/list/ReturnInspectionsPage';

const state = vi.hoisted(() => ({ items: [] as ReturnInspectionRow[] }));
vi.mock('@features/return-workflows/api', () => ({
  useReturnInspectionsQuery: () => ({ currentData: { items: state.items, total: state.items.length } }),
  useWorkflowOptionsQuery: () => ({}),
}));

it('links each return inspection to its next action', () => {
  const customer = { returnId: 'CR-1', returnNo: 'CR-1', warehouseId: 'wh1', lineCount: 1, flow: 'CUSTOMER' } as const;
  state.items = [
    { ...customer, status: 'CONFIRMED', inspectionId: 'first', nextAction: 'REVIEW_REVERSED_RECEIPT' },
    { ...customer, status: 'CONFIRMED', inspectionId: 'second', nextAction: 'OPEN_RECEIPT_DRAFT', postingDraftId: 'PNKT-1' },
    { ...customer, status: 'WAITING', editMode: 'inspect' },
    { ...customer, returnId: 'CR-2', status: 'DRAFT', editMode: 'inspect', nextAction: 'REPLACE_INSPECTION' },
    { ...customer, returnId: 'SR-1', flow: 'MIXED', status: 'CONFIRMED', inspectionId: 'mixed', nextAction: 'OPEN_DISPATCH_DRAFT' },
    { ...customer, returnId: 'SR-1', flow: 'MIXED', status: 'DISPATCHED', inspectionId: 'old', nextAction: 'REVIEW_REVERSED_DISPATCH' },
    { ...customer, returnId: 'SR-2', flow: 'CUSTODY', status: 'CONFIRMED', inspectionId: 'custody', nextAction: 'OPEN_DISPATCH_DRAFT', postingDraftId: 'PXGH-1' },
  ];
  render(<MemoryRouter><ReturnInspectionsPage /></MemoryRouter>);

  expect(screen.getByRole('link', { name: 'Đối chiếu nhập đã hoàn tác' })).toHaveAttribute('href', '/returns/CR-1?from=return-inspections&inspectionRecord=first');
  expect(screen.getByRole('link', { name: 'Mở phiếu nhập nháp' })).toHaveAttribute('href', '/receipts/PNKT-1?kind=CUSTOMER_RETURN');
  expect(screen.getByRole('link', { name: 'Bắt đầu kiểm' })).toHaveAttribute('href', '/returns/CR-1?from=return-inspections&inspection=inspect');
  expect(screen.getByRole('link', { name: 'Mở phiếu kiểm thay thế' })).toHaveAttribute('href', '/returns/CR-2?from=return-inspections&inspection=inspect');
  expect(screen.getAllByRole('link', { name: 'Mở phiếu xuất nháp' }).map(link => link.getAttribute('href')))
    .toEqual(['/supplier-returns/SR-1?posting=dispatch', '/goods-issues/PXGH-1']);
  expect(screen.getByRole('link', { name: 'Đối chiếu xuất đã hoàn tác' })).toHaveAttribute('href', '/supplier-returns/SR-1?from=return-inspections&inspectionRecord=old');
});
