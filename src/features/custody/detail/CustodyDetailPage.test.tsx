import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { baseApi } from '@shared/lib';
import { server } from '../../../test/msw/server';
import { CustodyDetailPage } from './CustodyDetailPage';

const wrap = (data: unknown) => HttpResponse.json({ success: true, data });
const draft = {
  _id: 'hold', documentNo: 'CRCV-1', version: 3, workflowStatus: 'DRAFT',
  header: { warehouseId: 'wh', ownerType: 'SUPPLIER', purchaseOrderNo: 'PO-1', supplierName: 'NCC A', warehouseName: 'Kho A' },
  sourceInspection: { id: 'inspection', documentNo: 'GIN-1' },
  capabilities: { post: true },
  items: [
    { _id: 'sealed', productNameSnapshot: 'Gạch men', lotId: 'lot', qtyBase: '8', inspectionResult: { qualityCode: 'DAMAGED', packagingCondition: 'SEALED' } },
    { _id: 'opened', productNameSnapshot: 'Gạch lát', lotId: 'lot', qtyBase: '3', inspectionResult: { qualityCode: 'DAMAGED', packagingCondition: 'OPENED' } },
  ],
};

function renderPage() {
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
  return render(<Provider store={store}><MemoryRouter initialEntries={['/custody-receipts/hold']}><Routes>
    <Route path="/custody-receipts/:id" element={<CustodyDetailPage />} />
  </Routes></MemoryRouter></Provider>);
}

beforeEach(() => localStorage.setItem('tile_erp_user', JSON.stringify({
  role: 'warehouse', permissions: ['goods_receipt_inspection:read', 'goods_receipt_inspection:post'],
})));
afterEach(() => { cleanup(); localStorage.clear(); });

it('posts to a custody location only, with the handover person, version and measured volume', async () => {
  let body: unknown;
  server.use(
    http.get('*/custody-receipts/hold', () => wrap(draft)),
    http.get('*/warehouse-locations', () => wrap({ items: [
      { _id: 'yard', id: 'yard', code: 'RCV-1', locationType: 'RECEIVING' },
      { _id: 'quarantine', id: 'quarantine', code: 'QA-1', locationType: 'QUARANTINE' },
    ], total: 2 })),
    http.post('*/custody-receipts/hold/post', async ({ request }) => {
      body = await request.json();
      return wrap({ id: 'hold', version: 4, workflowStatus: 'POSTED', resultRefs: [] });
    }),
  );
  renderPage();
  expect(await screen.findByText('GIN-1')).toHaveAttribute('href', '/inspections/inspection');
  const submit = await screen.findByRole('button', { name: /Đưa vào khu tạm giữ/ });
  await waitFor(() => expect(screen.getAllByText('QA-1')).toHaveLength(2));
  expect(screen.queryByText('RCV-1')).not.toBeInTheDocument();
  expect(submit).toBeDisabled();

  fireEvent.change(screen.getByLabelText(/Người bàn giao/), { target: { value: '  Tài xế A ' } });
  expect(submit).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Thể tích thực đo'), { target: { value: '1200' } });
  fireEvent.click(submit);

  await waitFor(() => expect(body).toMatchObject({
    expectedVersion: 3, handedOverBy: 'Tài xế A',
    destinations: [{ lineId: 'sealed', locationId: 'quarantine' }, { lineId: 'opened', locationId: 'quarantine' }],
    packaging: [{ lineId: 'opened', portions: [{ packagingState: 'OPEN', quantityBase: '3', measuredVolumeMm3: '1200' }] }],
  }));
  expect(typeof (body as { operationKey?: unknown }).operationKey).toBe('string');
});

it('blocks posting when the warehouse has no custody or quarantine location', async () => {
  server.use(
    http.get('*/custody-receipts/hold', () => wrap(draft)),
    http.get('*/warehouse-locations', () => wrap({ items: [{ _id: 'yard', id: 'yard', code: 'RCV-1', locationType: 'RECEIVING' }], total: 1 })),
  );
  renderPage();
  expect(await screen.findByText('Hãy thiết lập vị trí tạm giữ hoặc cách ly cho kho này')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Người bàn giao/), { target: { value: 'Tài xế A' } });
  expect(screen.getByRole('button', { name: /Đưa vào khu tạm giữ/ })).toBeDisabled();
});

it('shows a posted receipt read-only without resolution actions', async () => {
  server.use(http.get('*/custody-receipts/hold', () => wrap({
    ...draft, workflowStatus: 'POSTED', capabilities: { post: false }, header: { ...draft.header, handedOverBy: 'Tài xế A' },
    items: [{ ...draft.items[0], holdingLocationCode: 'QA-1' }],
  })));
  renderPage();
  expect(await screen.findByText('Chờ quyết định xử lý')).toBeInTheDocument();
  expect(screen.getByText('Tài xế A')).toBeInTheDocument();
  expect(screen.getByText('QA-1')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Đưa vào khu|Quyết định|Kiểm định lại|Trả NCC/ })).not.toBeInTheDocument();
});
