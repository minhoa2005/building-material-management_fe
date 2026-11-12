import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { baseApi } from '@shared/lib';
import { server } from '../../../../../test/msw/server';
import { ReceivingWorkspace } from './ReceivingWorkspace';

const poId = '111111111111111111111111';
const inspectionId = '222222222222222222222222';
const grId = '333333333333333333333333';

const contextData = {
  purchaseOrder: { _id: poId, version: 1, workflowStatus: 'OPEN' },
  lines: [
    {
      _id: 'po-line-1',
      productId: 'prod-1',
      productNameSnapshot: 'Gạch Porcelain 60x60',
      conversionSnapshot: '1',
    },
  ],
  locations: [
    { _id: 'loc-custody-1', code: 'CUSTODY-01', name: 'Khu giữ hộ', kind: 'CUSTODY' },
    { _id: 'loc-rec-1', code: 'REC-01', name: 'Khu tiếp nhận', kind: 'RECEIVING' },
  ],
  quantities: [
    {
      lineId: 'po-line-1',
      outstandingQtyBase: '50',
      openDraftCommitmentQtyBase: '0',
      acceptanceHeadroomQtyBase: '50',
    },
  ],
};

const inspectionData = {
  _id: inspectionId,
  documentNo: 'KIEM-2026-001',
  workflowStatus: 'CONFIRMED',
  version: 2,
  header: {
    purchaseOrderId: poId,
    arrivedAt: '2026-11-03T08:00:00Z',
    delivererName: 'Tài xế Nguyễn Văn A',
    deliveryReference: 'PG-0099',
  },
  lines: [
    {
      _id: 'insp-line-1',
      productNameSnapshot: 'Gạch Porcelain 60x60',
      enteredQty: '10',
      qtyBase: '10',
      lotId: 'lot-1',
      details: {
        poLineId: 'po-line-1',
        lotId: 'lot-1',
        enteredQty: '10',
        qualityCode: 'GOOD',
        disposition: 'PENDING',
        keptOnSite: true,
        holdingLocationId: 'loc-custody-1',
        packagingCondition: 'SEALED',
        handlingNote: 'Chờ kiểm định độ bóng',
      },
    },
  ],
  goodsReceiptId: grId,
};

const grData = {
  _id: grId,
  documentNo: 'GR-2026-001',
  workflowStatus: 'DRAFT',
  version: 1,
  header: {
    purchaseOrderId: poId,
  },
  lines: [
    {
      _id: 'gr-line-1',
      productNameSnapshot: 'Gạch Porcelain 60x60',
      enteredQty: '40',
      qtyBase: '40',
      lotId: 'lot-1',
      details: {
        poLineId: 'po-line-1',
        lotId: 'lot-1',
        enteredQty: '40',
        qualityCode: 'GOOD',
        disposition: 'ACCEPT',
        keptOnSite: true,
        packagingCondition: 'SEALED',
      },
    },
  ],
};

const historyData = {
  items: [
    {
      _id: 'audit-1',
      actorId: 'warehouse-user',
      action: 'PO_INSPECTION_CONFIRM',
      eventAt: '2026-11-03T08:30:00Z',
      changes: { workflowStatus: 'CONFIRMED' },
    },
  ],
};

beforeEach(() => {
  const tripsHandler = () =>
    HttpResponse.json({
      success: true,
      data: {
        items: [
          {
            _id: inspectionId,
            documentNo: 'KIEM-2026-001',
            workflowStatus: 'CONFIRMED',
            version: 2,
            header: {
              purchaseOrderId: poId,
              arrivedAt: '2026-11-03T08:00:00Z',
              delivererName: 'Tài xế Nguyễn Văn A',
            },
            goodsReceiptId: grId,
          },
        ],
        total: 1,
      },
    });

  server.use(
    http.get('*/purchase-orders/:id/receiving-trips', tripsHandler),
    http.get('*/goods-inspections', tripsHandler),
    http.get('*/po-inspections', tripsHandler),
    http.get('*/purchase-orders/:id/inspection-context', () =>
      HttpResponse.json({ success: true, data: contextData })
    ),
    http.get('*/goods-inspections/:id', () =>
      HttpResponse.json({ success: true, data: inspectionData })
    ),
    http.get('*/po-inspections/:id', () =>
      HttpResponse.json({ success: true, data: inspectionData })
    ),
    http.get('*/purchase-receipts/:id', () =>
      HttpResponse.json({ success: true, data: grData })
    ),
    http.get('*/goods-receipts/purchase/:id', () =>
      HttpResponse.json({ success: true, data: grData })
    ),
    http.get('*/lots', () =>
      HttpResponse.json({ success: true, data: { items: [], total: 0 } })
    ),
    http.get('*/goods-inspections/:id/history', () =>
      HttpResponse.json({ success: true, data: historyData })
    ),
    http.get('*/po-inspections/:id/history', () =>
      HttpResponse.json({ success: true, data: historyData })
    )
  );
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function mount(role: string = 'warehouse') {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({
      id: 'actor',
      role,
      permissions: [
        'goods_receipt_inspection:read',
        'goods_receipt_inspection:create',
        'goods_receipt_inspection:update',
        'goods_receipt_inspection:post',
        'purchase_receipt:read',
        'purchase_receipt:post',
        'putaway_task:read',
        'putaway_task:create',
        'putaway_task:confirm',
        'putaway_task:cancel',
      ],
    })
  );
  const store = configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer },
    middleware: (g) => g().concat(baseApi.middleware),
  });
  return render(
    <Provider store={store}>
      <ReceivingWorkspace poId={poId} status="OPEN" />
    </Provider>
  );
}

it('renders the trips list with Stepper and Tabs navigation inside Trip Detail', async () => {
  mount('warehouse');

  // Should see the list of trips
  await screen.findByText('KIEM-2026-001');
  expect(screen.getByText('Tài xế Nguyễn Văn A')).toBeInTheDocument();

  // Open the trip
  fireEvent.click(screen.getByRole('button', { name: 'Mở đợt nhận' }));

  // Should see Stepper items
  await screen.findByText('1. Tiếp nhận');
  expect(screen.getByText('2. Kiểm hàng & Lô')).toBeInTheDocument();
  expect(screen.getByText('3. Nhập kho')).toBeInTheDocument();
  expect(screen.getByText('4. Xếp kệ')).toBeInTheDocument();

  // Should see Tabs
  expect(screen.getByRole('tab', { name: /Mặt hàng & Phân bổ Lô/ })).toBeInTheDocument();
  expect(screen.getByRole('tab', { name: /Hàng giữ hộ & Chờ xử lý/ })).toBeInTheDocument();
  expect(screen.getByRole('tab', { name: /Phiếu nhập kho/ })).toBeInTheDocument();
  expect(screen.getByRole('tab', { name: /Xếp kệ/ })).toBeInTheDocument();
  expect(screen.getByRole('tab', { name: /Lịch sử thao tác/ })).toBeInTheDocument();
});

it('allows viewing and updating handling notes on custody items tab', async () => {
  let notePatched: Record<string, unknown> | undefined;
  const noteHandler = async ({ request }: any) => {
    notePatched = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ success: true, data: { id: inspectionId } });
  };
  server.use(
    http.patch('*/po-inspections/:id/handling-note', noteHandler),
    http.patch('*/goods-inspections/:id/handling-note', noteHandler)
  );

  mount('warehouse');

  // Should see the list of trips
  await screen.findByText('KIEM-2026-001');
  expect(screen.getByText('Tài xế Nguyễn Văn A')).toBeInTheDocument();

  // Open the trip
  fireEvent.click(screen.getByRole('button', { name: 'Mở đợt nhận' }));

  // Should see Stepper items
  await screen.findByText('1. Tiếp nhận');
  expect(screen.getByText('2. Kiểm hàng & Lô')).toBeInTheDocument();
  expect(screen.getByText('3. Nhập kho')).toBeInTheDocument();
  expect(screen.getByText('4. Xếp kệ')).toBeInTheDocument();

  // Switch to Custody Tab
  const custodyTab = screen.getByRole('tab', { name: /Hàng giữ hộ & Chờ xử lý/ });
  fireEvent.click(custodyTab);

  expect(await screen.findByText(/Xử Lý Hàng Giữ Hộ NCC/)).toBeInTheDocument();
  const editBtn = (await screen.findByText('Sửa ghi chú')).closest('button')!;
  fireEvent.click(editBtn);

  // Modal appears
  const textArea = (await screen.findByPlaceholderText(/Ví dụ: Đã liên hệ NCC thống nhất/)) as HTMLTextAreaElement;
  fireEvent.change(textArea, { target: { value: 'Đã kiểm định xong, đạt chuẩn' } });

  const saveBtn = screen.getByText('Lưu ghi chú').closest('button')!;
  fireEvent.click(saveBtn);

  await waitFor(() => expect(notePatched).toBeDefined());
  expect(notePatched?.handlingNote).toBe('Đã kiểm định xong, đạt chuẩn');
  expect(notePatched?.lineId).toBe('insp-line-1');
  expect(notePatched?.expectedVersion).toBe(2);
  expect(typeof notePatched?.operationKey).toBe('string');
});

it('allows viewing and posting GR on the Goods Receipt tab', async () => {
  let grPosted: Record<string, unknown> | undefined;
  const handlePost = async ({ request }: { request: Request }) => {
    grPosted = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ success: true, data: { id: grId } });
  };
  server.use(
    http.post('*/purchase-receipts/:id/post', handlePost),
    http.post('*/goods-receipts/purchase/:id/post', handlePost)
  );

  mount('warehouse');
  await screen.findByText('KIEM-2026-001');
  fireEvent.click(screen.getByRole('button', { name: 'Mở đợt nhận' }));

  // Switch to GR Tab
  const grTab = await screen.findByRole('tab', { name: /Phiếu nhập kho/ });
  fireEvent.click(grTab);

  // Should see GR Document
  await screen.findByText('Phiếu nhập kho: GR-2026-001');

  // Click Review button
  const reviewBtn = screen.getByRole('button', { name: 'Xem lại trước khi Ghi nhận nhập kho' });
  fireEvent.click(reviewBtn);

  // Click Confirm Post button
  const postBtn = screen.getByRole('button', { name: 'Xác nhận ghi nhận nhập kho' });
  fireEvent.click(postBtn);

  await waitFor(() => expect(grPosted).toBeDefined());
  expect(grPosted?.expectedVersion).toBe(1);
  expect(grPosted?.expectedPoVersion).toBe(1);
  expect(typeof grPosted?.operationKey).toBe('string');
});

it('allows creating and confirming a put-away task after posting the receipt', async () => {
  const postedGr = {
    ...grData,
    workflowStatus: 'POSTED',
    version: 2,
  };

  let createdPutawayPayload: Record<string, unknown> | undefined;
  let confirmedPutawayPayload: Record<string, unknown> | undefined;

  const grGetter = () => HttpResponse.json({ success: true, data: postedGr });
  const putawayContextGetter = () =>
    HttpResponse.json({
      success: true,
      data: {
        receiptId: grId,
        receiptVersion: 2,
        locations: [
          { _id: 'loc-storage-a1', code: 'KE-A1', name: 'Kệ lưu trữ A1', kind: 'STORAGE' },
        ],
        tasks: [
          {
            _id: 'task-put-1',
            documentNo: 'XK-2026-001',
            workflowStatus: 'OPEN',
            version: 1,
            header: {
              warehouseId: 'wh-1',
              taskKind: 'PUTAWAY',
              receiptId: grId,
            },
          },
        ],
        lines: [
          {
            _id: 'gr-line-1',
            productNameSnapshot: 'Gạch Porcelain 60x60',
            enteredQty: '40',
            qtyBase: '40',
            lotId: 'lot-1',
            receivedQtyBase: '40',
            placedQtyBase: '0',
            claimedQtyBase: '20',
            unplacedQtyBase: '40',
            unplannedQtyBase: '20',
            placementVersion: 1,
            sourceBalanceId: 'bal-1',
            sourceBalanceVersion: 3,
            details: {
              poLineId: 'po-line-1',
              lotId: 'lot-1',
              enteredQty: '40',
              qualityCode: 'GOOD',
              disposition: 'ACCEPT',
              keptOnSite: true,
              packagingCondition: 'SEALED',
            },
          },
        ],
      },
    });
  const putawayTasksPoster = async ({ request }: { request: Request }) => {
    createdPutawayPayload = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({
      success: true,
      data: { id: 'task-put-1', version: 1, workflowStatus: 'OPEN' },
    });
  };

  server.use(
    http.get('*/purchase-receipts/:id', grGetter),
    http.get('*/goods-receipts/purchase/:id', grGetter),
    http.get('*/purchase-receipts/:id/putaway-context', putawayContextGetter),
    http.get('*/goods-receipts/purchase/:id/putaway-context', putawayContextGetter),
    http.post('*/purchase-receipts/:id/putaway-tasks', putawayTasksPoster),
    http.post('*/goods-receipts/purchase/:id/putaway-tasks', putawayTasksPoster),
    http.get('*/putaway-tasks/:id', () =>
      HttpResponse.json({
        success: true,
        data: {
          _id: 'task-put-1',
          documentNo: 'XK-2026-001',
          workflowStatus: 'OPEN',
          version: 1,
          header: {
            warehouseId: 'wh-1',
            taskKind: 'PUTAWAY',
            receiptId: grId,
          },
          lines: [
            {
              _id: 'tline-1',
              productId: 'prod-1',
              lotId: 'lot-1',
              productNameSnapshot: 'Gạch Porcelain 60x60',
              enteredQty: '20',
              qtyBase: '20',
              actualQtyBase: '0',
              remainingQtyBase: '20',
              details: {
                fromLocationId: 'loc-rec-1',
                toLocationId: 'loc-storage-a1',
                qualityCode: 'GOOD',
                sourceBalanceId: 'bal-1',
                sourceBalanceVersion: 3,
                receiptLineId: 'gr-line-1',
                placementId: 'place-1',
              },
            },
          ],
        },
      })
    ),
    http.post('*/putaway-tasks/:id/confirm', async ({ request }) => {
      confirmedPutawayPayload = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({
        success: true,
        data: { id: 'task-put-1', version: 2, workflowStatus: 'CONFIRMED' },
      });
    })
  );

  mount('warehouse');
  await screen.findByText('KIEM-2026-001');
  fireEvent.click(screen.getByRole('button', { name: 'Mở đợt nhận' }));

  const putawayTab = await screen.findByRole('tab', { name: /Xếp kệ/ });
  fireEvent.click(putawayTab);

  // Wait for putaway workspace to render
  const createTaskBtn = await screen.findByRole('button', { name: 'Tạo phiếu xếp kệ' });
  fireEvent.click(createTaskBtn);

  await waitFor(() => expect(createdPutawayPayload).toBeDefined());
  expect(createdPutawayPayload?.expectedVersion).toBe(2);
  expect(createdPutawayPayload?.lines).toEqual([
    {
      receiptLineId: 'gr-line-1',
      expectedPlacementVersion: 1,
      expectedSourceVersion: 3,
      qtyBase: '20',
      toLocationId: 'loc-storage-a1',
    },
  ]);

  const confirmPutawayBtn = await screen.findByRole('button', { name: 'Xác nhận cất hàng' });
  fireEvent.click(confirmPutawayBtn);

  await waitFor(() => expect(confirmedPutawayPayload).toBeDefined());
  expect(confirmedPutawayPayload?.expectedVersion).toBe(1);
  expect(confirmedPutawayPayload?.lines).toEqual([
    {
      taskLineId: 'tline-1',
      actualQtyBase: '20',
    },
  ]);
});

it('toggles accordion line items expand and collapse in items tab', async () => {
  const draftInspection = {
    ...inspectionData,
    documentNo: 'KIEM-2026-002',
    workflowStatus: 'DRAFT',
    goodsReceiptId: undefined,
  };

  const tripsHandler = () =>
    HttpResponse.json({
      success: true,
      data: {
        items: [draftInspection],
        total: 1,
      },
    });

  server.use(
    http.get('*/purchase-orders/:id/receiving-trips', tripsHandler),
    http.get('*/goods-inspections', tripsHandler),
    http.get('*/po-inspections', tripsHandler),
    http.get('*/goods-inspections/:id', () =>
      HttpResponse.json({ success: true, data: draftInspection })
    ),
    http.get('*/po-inspections/:id', () =>
      HttpResponse.json({ success: true, data: draftInspection })
    )
  );

  mount('warehouse');
  await screen.findByText('KIEM-2026-002');
  fireEvent.click(screen.getByRole('button', { name: 'Mở đợt nhận' }));

  // Initially, line item is expanded
  expect(await screen.findByPlaceholderText('Nhập số lượng...')).toBeInTheDocument();

  // Click 'Thu gọn tất cả'
  fireEvent.click(screen.getByRole('button', { name: 'Thu gọn tất cả' }));
  expect(screen.queryByPlaceholderText('Nhập số lượng...')).not.toBeInTheDocument();

  // Click 'Mở tất cả'
  fireEvent.click(screen.getByRole('button', { name: 'Mở tất cả' }));
  expect(await screen.findByPlaceholderText('Nhập số lượng...')).toBeInTheDocument();

  // Click on the accordion header itself to toggle collapsed
  const accordionHeader = screen.getByRole('button', { name: /Dòng #1/ });
  fireEvent.click(accordionHeader);
  expect(screen.queryByPlaceholderText('Nhập số lượng...')).not.toBeInTheDocument();

  // Click again to expand
  fireEvent.click(accordionHeader);
  expect(await screen.findByPlaceholderText('Nhập số lượng...')).toBeInTheDocument();
});

it('opens confirm inspection modal when clicking Chốt kiểm and dispatches confirm command', async () => {
  const draftInspection = {
    ...inspectionData,
    documentNo: 'KIEM-2026-003',
    workflowStatus: 'DRAFT',
    version: 1,
    goodsReceiptId: undefined,
    lines: [
      {
        _id: 'insp-line-1',
        productNameSnapshot: 'Gạch Porcelain 60x60',
        enteredQty: '10',
        qtyBase: '10',
        lotId: 'lot-1',
        details: {
          poLineId: 'po-line-1',
          lotId: 'lot-1',
          enteredQty: '10',
          qualityCode: 'GOOD',
          disposition: 'ACCEPT',
          keptOnSite: true,
          packagingCondition: 'SEALED',
        },
      },
    ],
  };

  let confirmPayload: Record<string, unknown> | undefined;
  const tripsHandler = () =>
    HttpResponse.json({
      success: true,
      data: {
        items: [draftInspection],
        total: 1,
      },
    });
  const confirmHandler = async ({ request }: any) => {
    confirmPayload = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ success: true, data: { id: inspectionId } });
  };

  server.use(
    http.get('*/purchase-orders/:id/receiving-trips', tripsHandler),
    http.get('*/goods-inspections', tripsHandler),
    http.get('*/po-inspections', tripsHandler),
    http.get('*/goods-inspections/:id', () =>
      HttpResponse.json({ success: true, data: draftInspection })
    ),
    http.get('*/po-inspections/:id', () =>
      HttpResponse.json({ success: true, data: draftInspection })
    ),
    http.post('*/goods-inspections/:id/confirm', confirmHandler),
    http.post('*/po-inspections/:id/confirm', confirmHandler)
  );

  mount('warehouse');
  await screen.findByText('KIEM-2026-003');
  fireEvent.click(screen.getByRole('button', { name: 'Mở đợt nhận' }));

  // Find Chốt kiểm button
  const chotKiemBtn = await screen.findByRole('button', { name: 'Chốt kiểm' });
  expect(chotKiemBtn).toBeInTheDocument();
  fireEvent.click(chotKiemBtn);

  // Modal appears
  await screen.findByText('Xác nhận chốt kiểm đếm đợt hàng');
  expect(screen.getByText(/Lưu ý quan trọng trước khi chốt kiểm/)).toBeInTheDocument();
  expect(screen.getByText('Nhập vào Cửa hàng')).toBeInTheDocument();
  expect(screen.getByText('Kho giữ hộ NCC')).toBeInTheDocument();
  expect(screen.getByText('Trả về xe ngay')).toBeInTheDocument();

  // Click modal confirm button
  const confirmBtn = screen.getByRole('button', { name: 'Xác nhận chốt kiểm' });
  fireEvent.click(confirmBtn);

  await waitFor(() => expect(confirmPayload).toBeDefined());
  expect(confirmPayload?.expectedVersion).toBe(1);
  expect(confirmPayload?.expectedPoVersion).toBe(1);
  expect(typeof confirmPayload?.operationKey).toBe('string');
  expect(confirmPayload?.destinations).toBeDefined();
});

it('sanitizes lines when saving draft to exclude client-only keys and match backend strict schema', async () => {
  const draftInspection = {
    ...inspectionData,
    documentNo: 'KIEM-2026-004',
    workflowStatus: 'DRAFT',
    version: 1,
    goodsReceiptId: undefined,
    lines: [
      {
        _id: 'insp-line-1',
        productNameSnapshot: 'Gạch Porcelain 60x60',
        enteredQty: '10',
        qtyBase: '10',
        lotId: 'lot-1',
        details: {
          clientLineKey: 'client-key-1',
          poLineId: 'po-line-1',
          lotId: 'lot-1',
          enteredQty: '10',
          qualityCode: 'GOOD',
          plannedReceiptLocationId: 'loc-rec-1',
        },
      },
    ],
  };

  let putPayload: Record<string, unknown> | undefined;
  const tripsHandler = () =>
    HttpResponse.json({
      success: true,
      data: {
        items: [draftInspection],
        total: 1,
      },
    });
  const putHandler = async ({ request }: any) => {
    putPayload = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ success: true, data: { id: inspectionId } });
  };

  server.use(
    http.get('*/purchase-orders/:id/receiving-trips', tripsHandler),
    http.get('*/goods-inspections', tripsHandler),
    http.get('*/po-inspections', tripsHandler),
    http.get('*/goods-inspections/:id', () =>
      HttpResponse.json({ success: true, data: draftInspection })
    ),
    http.get('*/po-inspections/:id', () =>
      HttpResponse.json({ success: true, data: draftInspection })
    ),
    http.put('*/goods-inspections/:id', putHandler),
    http.put('*/po-inspections/:id', putHandler)
  );

  mount('warehouse');
  await screen.findByText('KIEM-2026-004');
  fireEvent.click(screen.getByRole('button', { name: 'Mở đợt nhận' }));

  // Modify quantity
  const qtyInput = await screen.findByPlaceholderText('Nhập số lượng...');
  fireEvent.change(qtyInput, { target: { value: '25' } });

  // Click Lưu nháp
  const saveBtn = screen.getByRole('button', { name: 'Lưu nháp' });
  fireEvent.click(saveBtn);

  await waitFor(() => expect(putPayload).toBeDefined());
  const linesSent = putPayload?.lines as Array<Record<string, unknown>>;
  expect(linesSent).toHaveLength(1);
  const firstLine = linesSent[0];
  expect(firstLine.poLineId).toBe('po-line-1');
  expect(firstLine.lotId).toBe('lot-1');
  expect(firstLine.enteredQty).toBe('25');
  expect(firstLine.qualityCode).toBe('GOOD');
  expect(firstLine.ownershipDecision).toBe('ACCEPT');
  expect(firstLine.packagingCondition).toBe('UNKNOWN');

  // Verify client-only keys are stripped
  expect(firstLine).not.toHaveProperty('clientLineKey');
  expect(firstLine).not.toHaveProperty('plannedReceiptLocationId');
  expect(firstLine).not.toHaveProperty('disposition');
  expect(firstLine).not.toHaveProperty('keptOnSite');
  expect(firstLine).not.toHaveProperty('holdingLocationId');
});
