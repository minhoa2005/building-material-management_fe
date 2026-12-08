// Phase 4 (PLAN_doi_luong_mua_nhap_hang_2026-12-07.md, 4.C.3 D21, 4.D): the list maps the BE displayStatus to five labels
// and shows the GR code as the main document number. Black-box: expectations come from the plan.
import { cleanup, screen, within } from '@testing-library/react';
import { http } from 'msw';
import { afterEach, expect, it } from 'vitest';
import { server } from '@test/msw/server';
import { loginAs, renderPage } from '@test/helpers/renderPage';
import { InspectionsListPage } from '@features/inspections/list/InspectionsListPage';
import { PERMS_RECEIVE, uoms, wrap } from '../phase4Fixture';

afterEach(() => { cleanup(); localStorage.clear(); });

const row = (n: number, workflowStatus: string, displayStatus: string, receipt?: string) => ({
  _id: `ins${n}`, id: `ins${n}`, documentNo: `INS-${n}`, workflowStatus, displayStatus,
  receiptCode: receipt ? `GR-${n}` : null, receiptId: receipt ? `gr${n}` : null,
  header: { purchaseOrderId: 'po', deliveryReference: `SG-${n}`, arrivedAt: '2026-12-08T03:00:00.000Z' },
});

const items = [
  row(1, 'DRAFT', 'DRAFT'),
  row(2, 'CONFIRMED', 'RECEIVED', 'gr'),
  row(3, 'CONFIRMED', 'REVERSED', 'gr'),
  row(4, 'CANCELLED', 'CANCELLED'),
  row(5, 'CONFIRMED', 'CONFIRMED'),
];
const expectedLabel: Record<string, string> = {
  // PLAN_chuan_hoa_trang_thai_2026-12-08.md S3/S4: Nháp / Sẵn sàng / Hoàn tất, giữ Đã đảo / Đã hủy.
  'INS-1': 'Nháp', 'INS-2': 'Hoàn tất', 'INS-3': 'Đã đảo', 'INS-4': 'Đã hủy', 'INS-5': 'Sẵn sàng',
};

function renderList() {
  loginAs(PERMS_RECEIVE);
  server.use(
    http.get('*/goods-inspections', () => wrap({ items, total: items.length, page: 1, limit: 10 })),
    http.get('*/uoms/lookup', () => wrap(uoms)),
  );
  renderPage({ '/inspections': <InspectionsListPage /> }, '/inspections');
}

const rowOf = async (code: string) => (await screen.findAllByText(code))[0].closest('tr')!;

it('D21: shows the label of each of the five display statuses', async () => {
  renderList();
  for (const [code, label] of Object.entries(expectedLabel)) {
    const tr = await rowOf(code);
    expect(within(tr).getByText(label, { exact: true })).toBeInTheDocument();
  }
});

it('S3: status tabs use "Hoàn tất" instead of "Đã nhập kho"', async () => {
  renderList();
  await rowOf('INS-1');
  expect(screen.getByRole('tab', { name: 'Hoàn tất' })).toBeInTheDocument();
  expect(screen.getByRole('tab', { name: 'Nháp' })).toBeInTheDocument();
  expect(screen.queryByRole('tab', { name: 'Đã nhập kho' })).not.toBeInTheDocument();
});

it('"Số phiếu" shows the GR code first and the draft code as secondary', async () => {
  renderList();
  const tr = await rowOf('INS-2');
  const headers = screen.getAllByRole('columnheader').map((cell) => cell.textContent?.trim());
  const cell = within(tr).getAllByRole('cell')[headers.indexOf('Số phiếu')];
  expect(cell.textContent).toMatch(/^GR-2/);
  expect(cell).toHaveTextContent('INS-2');
});

it('the search box mentions GR code, draft code and delivery reference', async () => {
  renderList();
  await rowOf('INS-1');
  const box = screen.getAllByRole('textbox').find((input) => /GR/.test(input.getAttribute('placeholder') ?? ''));
  expect(box).toBeDefined();
  expect(box!.getAttribute('placeholder')).toMatch(/số chứng từ giao/i);
  expect(box!.getAttribute('placeholder')).toMatch(/nháp/i);
});
