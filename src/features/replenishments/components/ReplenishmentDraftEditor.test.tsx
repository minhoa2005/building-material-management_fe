import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReplenishmentDraftEditor } from './ReplenishmentDraftEditor';

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  evaluate: vi.fn(),
  create: vi.fn(),
  sources: [] as Array<{
    id: string;
    documentNo: string;
    documentType: string;
    version: number;
    items: Array<{ id: string; productId: string; label: string }>;
  }>,
  lots: [] as Array<{ id: string; productId: string; manufacturerLot: string }>,
}));

vi.mock('@shared/hooks', () => ({ useHasPermission: () => true, useCurrentRole: () => 'warehouse' }));

const lotQuery = vi.hoisted(() => vi.fn());

vi.mock('../api/replenishmentsApi', () => ({
  useGetReplenishmentOptionsQuery: () => ({
    data: {
      data: {
        warehouses: [{ id: 'w', code: 'W', name: 'Kho A' }],
        products: [{ id: 'p', sku: 'P', name: 'Gạch A', baseUnit: 'PIECE' }],
        sources: mocks.sources,
      },
    },
    isLoading: false,
  }),
  useGetReplenishmentSourceOptionsQuery: () => ({
    data: { data: { items: mocks.sources, total: mocks.sources.length, page: 1, limit: 100 } },
    isLoading: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useGetReplenishmentLotOptionsInfiniteQuery: lotQuery,
  useCreateReplenishmentMutation: () => [mocks.create, { isLoading: false }],
  useUpdateReplenishmentMutation: () => [mocks.update, { isLoading: false }],
  useEvaluateReplenishmentMutation: () => [mocks.evaluate, { isLoading: false }],
}));

const evaluation = {
  lineNo: 1,
  productId: 'p',
  source: { triggerType: 'MANUAL_OTHER' as const },
  availableQtyBase: '0',
  minimumQtyBase: null,
  targetQtyBase: null,
  pendingRequestQtyBase: '0',
  relatedRequests: [] as Array<{ id: string; documentNo: string; workflowStatus: string; qtyBase: string }>,
  incomingQtyBase: '0',
  incomingPurchaseOrders: [] as Array<{ id: string; documentNo: string; workflowStatus: string; expectedOn: string | null; outstandingQtyBase: string }>,
  otherWarehouseAvailableQtyBase: '0',
  restrictedOtherWarehouseQtyBase: '0',
  otherWarehouseOptions: [] as Array<{ warehouseId: string; qtyBase: string }>,
  warnings: [] as Array<'OPEN_REQUEST' | 'INCOMING_PO' | 'STOCK_SUFFICIENT'>,
  warningRequired: false,
  evaluatedAt: '2026-11-07',
};

const initialData = {
  id: 'rr',
  version: 1,
  warehouseId: 'w',
  neededOn: '2026-12-01',
  triggerReason: 'Bổ sung hàng',
  lines: [
    {
      id: 'line',
      productId: 'p',
      enteredUnit: 'PIECE',
      enteredQty: '20',
      reasonNote: 'Dự trữ mới',
      source: { triggerType: 'MANUAL_OTHER' as const },
    },
  ],
};

async function prepare() {
  const user = userEvent.setup();
  await waitFor(() => expect(mocks.evaluate).toHaveBeenCalled(), { timeout: 5000 });
  return user;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.sources.length = 0;
  mocks.lots.length = 0;
  lotQuery.mockImplementation(() => ({ currentData: { pages: [{ data: { items: mocks.lots } }] } }));
  mocks.evaluate.mockReturnValue({ unwrap: () => Promise.resolve({ data: [evaluation] }) });
  mocks.create.mockReturnValue({ unwrap: () => Promise.resolve({ data: { id: 'new-rr', workflowStatus: 'SUBMITTED' } }) });
  mocks.update.mockReturnValue({ unwrap: () => Promise.resolve({ data: { id: 'rr', workflowStatus: 'DRAFT' } }) });
});

describe('ReplenishmentDraftEditor native coverage', () => {
  it('preserves the Saigon need date when editing a native UTC timestamp', async () => {
    render(
      <ReplenishmentDraftEditor
        initialData={{ ...initialData, neededOn: '2026-11-30T17:00:00.000Z' }}
        onSaved={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    await prepare();
    expect(screen.getByLabelText('Ngày cần hàng')).toHaveValue('2026-12-01');
    expect(mocks.evaluate.mock.calls[0][0].neededOn).toBe('2026-12-01');
  });

  it('keeps decimal input and retries update after a 409 review-required conflict', async () => {
    const onSaved = vi.fn();
    mocks.update
      .mockReturnValueOnce({
        unwrap: () =>
          Promise.reject({
            status: 409,
            data: {
              code: 'ERR-RR-409-004',
              message: 'Cần xác nhận và giải trình các cảnh báo bổ sung hàng',
              details: {
                latestEvaluations: [{ ...evaluation, warnings: ['OPEN_REQUEST' as const], warningRequired: true }],
                invalidLines: [{ lineNo: 1, message: 'Cần xác nhận nhu cầu và giải trình cảnh báo' }],
              },
            },
          }),
      })
      .mockReturnValue({ unwrap: () => Promise.resolve({ data: { id: 'rr', workflowStatus: 'DRAFT' } }) });

    render(<ReplenishmentDraftEditor initialData={initialData} onSaved={onSaved} onCancel={vi.fn()} />);
    const user = await prepare();
    await user.click(screen.getByRole('button', { name: /^Lưu$/ }));
    expect(await screen.findByText('Cần xác nhận và giải trình các cảnh báo bổ sung hàng')).toBeInTheDocument();
    expect(screen.getByLabelText('Số lượng yêu cầu')).toHaveValue('20');
    expect(onSaved).not.toHaveBeenCalled();

    // After 409, clicking save opens confirmation dialog for the warning
    await user.click(screen.getByRole('button', { name: /^Lưu$/ }));
    expect(await screen.findByText(/Cần xác nhận trước khi lưu/)).toBeInTheDocument();

    // Confirm and enter reason
    await user.click(screen.getByRole('checkbox'));
    await user.type(screen.getByPlaceholderText(/Ví dụ: có đơn hàng mới/), 'Nhu cầu đột xuất từ khách VIP');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^Lưu$/ }));

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(mocks.update.mock.calls[1][0].lines[0]).toMatchObject({
      enteredUnit: 'PIECE',
      enteredQty: '20',
      independentNeedConfirmed: true,
      independentNeedReason: 'Nhu cầu đột xuất từ khách VIP',
    });
    expect(mocks.update.mock.calls[1][0].lines[0]).not.toHaveProperty('evaluationKey');
    expect(mocks.update.mock.calls[1][0].lines[0]).not.toHaveProperty('quantityAdjustmentReason');
  });

  it('retries an uncertain outcome with exactly the same key and payload', async () => {
    mocks.update
      .mockReturnValueOnce({ unwrap: () => Promise.reject({ status: 'FETCH_ERROR' }) })
      .mockReturnValue({ unwrap: () => Promise.resolve({ data: { id: 'rr', workflowStatus: 'DRAFT' } }) });
    render(<ReplenishmentDraftEditor initialData={initialData} onSaved={vi.fn()} onCancel={vi.fn()} />);
    const user = await prepare();
    await user.click(screen.getByRole('button', { name: /^Lưu$/ }));
    await user.click(await screen.findByRole('button', { name: 'Thử lại' }));
    await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(2));
    expect(mocks.update.mock.calls[1][0]).toEqual(mocks.update.mock.calls[0][0]);
  });
});

it('evaluates a closed stocktake choice using the native stocktake source and native lot productId', async () => {
  mocks.sources.push({
    id: 'kk',
    documentNo: 'KK-001',
    documentType: 'stocktakes',
    version: 2,
    items: [{ id: 'snapshot', productId: 'p', label: 'Gạch A' }],
  });
  mocks.lots.push({ id: 'lot', productId: 'p', manufacturerLot: 'LOT-NATIVE' });
  render(<ReplenishmentDraftEditor initialData={initialData} onSaved={vi.fn()} onCancel={vi.fn()} />);
  const user = userEvent.setup();
  await user.click(screen.getByLabelText('Nguồn nhu cầu'));
  await user.click(await screen.findByText('KK-001 · Gạch A'));
  await user.click(screen.getByLabelText('Lô và quy cách thùng'));
  await user.click(await screen.findByText('LOT-NATIVE'));
  expect(lotQuery).toHaveBeenCalledWith({ productId: 'p', warehouseId: 'w', requestId: 'rr' }, { skip: false });
  await waitFor(() => {
    const calls = mocks.evaluate.mock.calls;
    const matchingCall = calls.find(
      (c) =>
        c[0].lines[0]?.source?.triggerType === 'STOCKTAKE_LOW_STOCK' &&
        c[0].lines[0]?.source?.documentId === 'kk',
    );
    expect(matchingCall).toBeTruthy();
  });
});

it('skips lot loading until the warehouse and product are selected', () => {
  render(<ReplenishmentDraftEditor onSaved={vi.fn()} onCancel={vi.fn()} />);
  expect(lotQuery).toHaveBeenCalledWith({ productId: '', warehouseId: '', requestId: undefined }, { skip: true });
});

it('auto-evaluates when warehouse is set and a product is added', async () => {
  render(<ReplenishmentDraftEditor onSaved={vi.fn()} onCancel={vi.fn()} />);
  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText(/Tìm kiếm sản phẩm/i), 'Gạch A');
  await user.click(await screen.findByText('Gạch A'));
  await waitFor(() => expect(mocks.evaluate).toHaveBeenCalled(), { timeout: 5000 });
  expect(mocks.evaluate.mock.calls[0][0].lines[0]).toMatchObject({
    productId: 'p',
  });
});

it('shows confirmation dialog on "Gửi duyệt ngay" when open requests exist, and submits on confirm', async () => {
  const onSaved = vi.fn();
  const evaluationWithOpenRequest = {
    ...evaluation,
    warnings: ['OPEN_REQUEST' as const],
    warningRequired: true,
    relatedRequests: [{ id: 'rr-prev', documentNo: 'RR-PREV-01', workflowStatus: 'SUBMITTED', qtyBase: '15' }],
    pendingRequestQtyBase: '15',
  };
  mocks.evaluate.mockReturnValue({ unwrap: () => Promise.resolve({ data: [evaluationWithOpenRequest] }) });
  mocks.create.mockReturnValue({ unwrap: () => Promise.resolve({ data: { id: 'created-id', workflowStatus: 'SUBMITTED' } }) });

  render(<ReplenishmentDraftEditor onSaved={onSaved} onCancel={vi.fn()} />);
  const user = userEvent.setup();

  await user.type(screen.getByPlaceholderText(/Tìm kiếm sản phẩm/i), 'Gạch A');
  await user.click(await screen.findByText('Gạch A'));

  // Ensure warnings are NOT displayed in the table under the product
  expect(screen.queryByText(/Nguồn hàng vẫn còn/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Có yêu cầu bổ sung đang mở trước đó/)).not.toBeInTheDocument();

  await user.type(screen.getByPlaceholderText('Mô tả lý do bổ sung hàng cho đợt này...'), 'Cần hàng gấp');
  await user.type(screen.getByLabelText('Số lượng yêu cầu'), '10');

  await waitFor(() => expect(mocks.evaluate).toHaveBeenCalled(), { timeout: 5000 });

  await user.click(screen.getByRole('button', { name: 'Gửi duyệt' }));

  expect(await screen.findByText(/Cần xác nhận trước khi gửi duyệt/)).toBeInTheDocument();
  expect(screen.getAllByText(/RR-PREV-01/).length).toBeGreaterThanOrEqual(1);

  // If user tries to confirm without checking independent need confirmation
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Gửi duyệt' }));
  expect(await screen.findByText(/Vui lòng xác nhận nhu cầu độc lập và nhập lý do giải trình/)).toBeInTheDocument();

  // Tick checkbox and provide explanation
  await user.click(screen.getByRole('checkbox'));
  await user.type(screen.getByPlaceholderText(/Ví dụ: có đơn hàng mới/), 'Nhu cầu dự án độc lập');

  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Gửi duyệt' }));

  await waitFor(() => expect(mocks.create).toHaveBeenCalled());
  expect(mocks.create.mock.calls[0][0]).toMatchObject({
    action: 'SUBMIT',
    warehouseId: 'w',
    lines: [
      expect.objectContaining({
        productId: 'p',
        enteredQty: '10',
        independentNeedConfirmed: true,
        independentNeedReason: 'Nhu cầu dự án độc lập',
      }),
    ],
  });
  expect(onSaved).toHaveBeenCalledWith({ id: 'created-id', status: 'SUBMITTED' });
});

it('shows confirmation dialog on "Lưu nháp" when warnings exist, and saves draft on confirm', async () => {
  const onSaved = vi.fn();
  const evaluationWithStock = {
    ...evaluation,
    warnings: ['STOCK_SUFFICIENT' as const],
    warningRequired: true,
    availableQtyBase: '25',
    minimumQtyBase: '20',
  };
  mocks.evaluate.mockReturnValue({ unwrap: () => Promise.resolve({ data: [evaluationWithStock] }) });
  mocks.create.mockReturnValue({ unwrap: () => Promise.resolve({ data: { id: 'draft-id', workflowStatus: 'DRAFT' } }) });

  render(<ReplenishmentDraftEditor onSaved={onSaved} onCancel={vi.fn()} />);
  const user = userEvent.setup();

  await user.type(screen.getByPlaceholderText(/Tìm kiếm sản phẩm/i), 'Gạch A');
  await user.click(await screen.findByText('Gạch A'));

  await user.type(screen.getByPlaceholderText('Mô tả lý do bổ sung hàng cho đợt này...'), 'Lưu tạm');
  await user.type(screen.getByLabelText('Số lượng yêu cầu'), '5');

  await waitFor(() => expect(mocks.evaluate).toHaveBeenCalled(), { timeout: 5000 });

  // Click "Lưu nháp"
  await user.click(screen.getByRole('button', { name: 'Lưu nháp' }));

  // Confirmation dialog should appear
  expect(await screen.findByText(/Cần xác nhận trước khi lưu/)).toBeInTheDocument();
  expect(screen.getAllByText(/25/).length).toBeGreaterThanOrEqual(1);
  expect(screen.getByText(/Tồn kho hiện tại đã đáp ứng/)).toBeInTheDocument();

  // Tick checkbox and provide explanation
  await user.click(screen.getByRole('checkbox'));
  await user.type(screen.getByPlaceholderText(/Ví dụ: có đơn hàng mới/), 'Dự phòng đợt lễ');

  // Click "Lưu nháp" in dialog
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Lưu nháp' }));

  await waitFor(() => expect(mocks.create).toHaveBeenCalled());
  expect(mocks.create.mock.calls[0][0]).toMatchObject({
    action: 'SAVE_DRAFT',
    lines: [
      expect.objectContaining({
        productId: 'p',
        enteredQty: '5',
        independentNeedConfirmed: true,
        independentNeedReason: 'Dự phòng đợt lễ',
      }),
    ],
  });
  expect(onSaved).toHaveBeenCalledWith({ id: 'draft-id', status: 'DRAFT' });
});

it('shows incoming PO warning details when INCOMING_PO warning is present', async () => {
  const evaluationWithPo = {
    ...evaluation,
    warnings: ['INCOMING_PO' as const],
    warningRequired: true,
    incomingQtyBase: '40',
    incomingPurchaseOrders: [
      { id: 'po-1', documentNo: 'PO-2026-001', workflowStatus: 'OPEN', expectedOn: '2026-11-25T00:00:00.000Z', outstandingQtyBase: '40' },
    ],
  };
  mocks.evaluate.mockReturnValue({ unwrap: () => Promise.resolve({ data: [evaluationWithPo] }) });

  render(<ReplenishmentDraftEditor onSaved={vi.fn()} onCancel={vi.fn()} />);
  const user = userEvent.setup();

  await user.type(screen.getByPlaceholderText(/Tìm kiếm sản phẩm/i), 'Gạch A');
  await user.click(await screen.findByText('Gạch A'));

  await user.type(screen.getByPlaceholderText('Mô tả lý do bổ sung hàng cho đợt này...'), 'Đang có PO');
  await user.type(screen.getByLabelText('Số lượng yêu cầu'), '10');

  await waitFor(() => expect(mocks.evaluate).toHaveBeenCalled(), { timeout: 5000 });

  await user.click(screen.getByRole('button', { name: 'Lưu nháp' }));

  expect(await screen.findByText(/Đã có đơn mua hàng chưa nhận đủ/)).toBeInTheDocument();
  expect(screen.getByText(/PO-2026-001/)).toBeInTheDocument();
  expect(screen.getAllByText(/40/).length).toBeGreaterThanOrEqual(1);
});

it('allows entering arbitrarily large quantity without restriction', async () => {
  const onSaved = vi.fn();
  mocks.evaluate.mockReturnValue({ unwrap: () => Promise.resolve({ data: [evaluation] }) });
  mocks.create.mockReturnValue({ unwrap: () => Promise.resolve({ data: { id: 'large-qty-id', workflowStatus: 'DRAFT' } }) });

  render(<ReplenishmentDraftEditor onSaved={onSaved} onCancel={vi.fn()} />);
  const user = userEvent.setup();

  await user.type(screen.getByPlaceholderText(/Tìm kiếm sản phẩm/i), 'Gạch A');
  await user.click(await screen.findByText('Gạch A'));

  await user.type(screen.getByPlaceholderText('Mô tả lý do bổ sung hàng cho đợt này...'), 'Lượng siêu lớn');
  const qtyInput = screen.getByLabelText('Số lượng yêu cầu');
  await user.type(qtyInput, '999999.5');

  await waitFor(() => expect(mocks.evaluate).toHaveBeenCalled(), { timeout: 5000 });

  await user.click(screen.getByRole('button', { name: 'Lưu nháp' }));

  await waitFor(() => expect(mocks.create).toHaveBeenCalled());
  expect(mocks.create.mock.calls[0][0].lines[0]).toMatchObject({
    enteredQty: '999999.5',
  });
});

it('disables changing source for already-saved line with document source', async () => {
  render(
    <ReplenishmentDraftEditor
      initialData={{
        ...initialData,
        lines: [
          {
            id: 'line-saved-doc',
            productId: 'p',
            enteredUnit: 'PIECE',
            enteredQty: '20',
            reasonNote: 'Nhu cầu kiểm kê',
            source: { triggerType: 'STOCKTAKE_LOW_STOCK' as const, documentId: 'kk-01', documentType: 'stocktakes' as const },
          },
        ],
      }}
      onSaved={vi.fn()}
      onCancel={vi.fn()}
    />,
  );

  const docBtn = await screen.findByRole('button', { name: /Chứng từ nguồn/i });
  expect(docBtn).toBeDisabled();
  expect(screen.getByText(/Dòng đã lưu: xóa dòng để đổi nguồn/i)).toBeInTheDocument();
}, 60000);

it('saves directly without modal when no warnings exist', async () => {
  const onSaved = vi.fn();
  mocks.evaluate.mockReturnValue({ unwrap: () => Promise.resolve({ data: [evaluation] }) });
  mocks.create.mockReturnValue({ unwrap: () => Promise.resolve({ data: { id: 'clean-draft-id', workflowStatus: 'DRAFT' } }) });

  render(<ReplenishmentDraftEditor onSaved={onSaved} onCancel={vi.fn()} />);
  const user = userEvent.setup();

  await user.type(screen.getByPlaceholderText(/Tìm kiếm sản phẩm/i), 'Gạch A');
  await user.click(await screen.findByText('Gạch A'));

  await user.type(screen.getByPlaceholderText('Mô tả lý do bổ sung hàng cho đợt này...'), 'Lưu sạch');
  await user.type(screen.getByLabelText('Số lượng yêu cầu'), '5');

  await waitFor(() => expect(mocks.evaluate).toHaveBeenCalled(), { timeout: 5000 });

  await user.click(screen.getByRole('button', { name: 'Lưu nháp' }));

  // Dialog should NOT appear because there are no warnings
  expect(screen.queryByText(/Cảnh báo nguồn hàng/)).not.toBeInTheDocument();

  await waitFor(() => expect(mocks.create).toHaveBeenCalled());
  expect(mocks.create.mock.calls[0][0]).toMatchObject({
    action: 'SAVE_DRAFT',
  });
  expect(onSaved).toHaveBeenCalledWith({ id: 'clean-draft-id', status: 'DRAFT' });
});

it('does not display API connection error when form validation fails due to missing fields', async () => {
  render(<ReplenishmentDraftEditor onSaved={vi.fn()} onCancel={vi.fn()} />);
  const user = userEvent.setup();

  // Click "Lưu nháp" directly without filling required fields
  await user.click(screen.getByRole('button', { name: 'Lưu nháp' }));

  // Form error should not trigger connection error alert
  expect(
    screen.queryByText('Không thể xử lý yêu cầu. Kiểm tra kết nối và thử lại.'),
  ).not.toBeInTheDocument();
  expect(mocks.create).not.toHaveBeenCalled();
});
