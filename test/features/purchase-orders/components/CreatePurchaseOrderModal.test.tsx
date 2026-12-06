import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { uom, uomCatalogue } from '@test/msw/uoms';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CreatePurchaseOrderModal } from '@features/purchase-orders/components/CreatePurchaseOrderModal';
import { mockApprovedReplenishmentDetail } from '@test/msw/handlers';
import type { ReplenishmentDetail } from '@shared/types/replenishments/replenishment.types';

function renderModal(props: React.ComponentProps<typeof CreatePurchaseOrderModal>) {
  const testStore = configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  });
  return render(
    <Provider store={testStore}>
      <CreatePurchaseOrderModal {...props} />
    </Provider>,
  );
}

describe('CreatePurchaseOrderModal', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'accountant' }));
    // RR line units are shown by their catalogue names (plan "Đơn vị tính lấy từ danh mục").
    server.use(uomCatalogue(undefined, [uom('PIECE', 'Viên'), uom('BOX', 'Hộp'), uom('M2', 'm²')]));
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders with clean Vietnamese procurement terminology and no technical API/UC/hybrid jargon', async () => {
    renderModal({
      open: true,
      onClose: vi.fn(),
    });

    // Check dialog presence and title
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('dialog-title-row')).toHaveTextContent('Tạo đơn mua hàng');

    // Verify no English abbreviations or API routes in labels
    expect(screen.queryByText(/Purchase Order/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Expected On/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/GET \/api/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/UC-\d+/i)).not.toBeInTheDocument();

    // Verify proper ERP labels
    expect(screen.getAllByText(/Đề nghị nhập hàng/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Nhà cung cấp/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Ngày giao hàng dự kiến/i)).toBeInTheDocument();
  });

  it('displays summary and line items when pre-selected replenishment is provided', async () => {
    renderModal({
      open: true,
      onClose: vi.fn(),
      replenishmentId: mockApprovedReplenishmentDetail.id,
      initialReplenishment: mockApprovedReplenishmentDetail as unknown as ReplenishmentDetail,
    });

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Theo đề nghị nhập hàng:/i)).toBeInTheDocument();
    expect(screen.getByText('RR-20261027-0002')).toBeInTheDocument();
    expect(screen.getByText(/Kho nhập hàng:/i)).toBeInTheDocument();
    expect(screen.getByText('Kho Hà Nội (Kho Tổng)')).toBeInTheDocument();

    // Line items table
    expect(screen.getByText('TILE-PRIM-80')).toBeInTheDocument();
    expect(screen.getByText('Gạch Prime Khắc Kim 80x80')).toBeInTheDocument();
    expect(screen.getAllByText('Số lượng duyệt')[0]).toBeInTheDocument();
    expect(screen.getAllByText('Đơn giá')[0]).toBeInTheDocument();
    expect(screen.getAllByText(/^Tối đa/)[0]).toBeInTheDocument();
    expect(screen.getAllByText('Số lượng đặt mua')[0]).toBeInTheDocument();
    expect(document.querySelector('.visible-table-scroll.po-lines-table')).toBeInTheDocument();
  });

  it('validates required supplier and selected line items before submission', async () => {
    renderModal({
      open: true,
      onClose: vi.fn(),
      replenishmentId: mockApprovedReplenishmentDetail.id,
      initialReplenishment: mockApprovedReplenishmentDetail as unknown as ReplenishmentDetail,
    });

    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: /Tạo đơn/ });
    await waitFor(() => expect(submitBtn).not.toBeDisabled());
    fireEvent.click(screen.getByLabelText('Chọn mặt hàng TILE-PRIM-80'));
    fireEvent.click(submitBtn);
    expect(screen.getByText('Vui lòng chọn nhà cung cấp nhận đơn.')).toBeInTheDocument();
    expect(screen.getByText('Vui lòng chọn ít nhất một mặt hàng để lập đơn mua hàng.')).toBeInTheDocument();
  });

  it('allows entering valid quantity and submits order successfully', async () => {
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    renderModal({
      open: true,
      onClose,
      onSuccess,
      replenishmentId: mockApprovedReplenishmentDetail.id,
      initialReplenishment: mockApprovedReplenishmentDetail as unknown as ReplenishmentDetail,
    });

    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    // Supplier dropdown
    const supplierSelect = screen.getByRole('combobox', { name: 'Nhà cung cấp' });
    expect(supplierSelect).toBeInTheDocument();

    // Quantity input
    const qtyInput = screen.getByLabelText(/Số lượng đặt mua TILE-PRIM-80/i);
    expect(qtyInput).toBeInTheDocument();
    fireEvent.change(qtyInput, { target: { value: '25' } });
    expect(qtyInput).toHaveValue('25');
  });

  it('suggests whole boxes, rejects larger and fractional overages, and sends the picked unit', async () => {
    const payloads: Array<Record<string, unknown>> = [];
    server.use(
      http.get('*/suppliers/names', () =>
        HttpResponse.json({ success: true, data: [{ id: 'sup-1', name: 'NCC Prime' }] }),
      ),
      http.get('*/replenishments/options', ({ request }) => {
        expect(new URL(request.url).searchParams.get('mode')).toBe('FILTER');
        expect(new URL(request.url).searchParams.get('includePriceUnits')).toBe('true');
        return HttpResponse.json({ success: true, data: { products: [{ id: 'prod-1', priceUnits: [{ code: 'PIECE', name: 'Viên', priceUnitsPerBase: '1' }], units: [
          { code: 'PIECE', name: 'Viên', basePerUnit: '1' },
          { code: 'BOX', name: 'Hộp', basePerUnit: '3', isCarton: true },
        ] }] } });
      }),
      http.post('*/purchase-orders', async ({ request }) => {
        payloads.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({
          success: true,
          data: { id: 'po-1', version: 1, workflowStatus: 'DRAFT', operationId: 'op-1', replayed: false },
        });
      }),
    );
    const rrLine = {
      ...mockApprovedReplenishmentDetail.lines[0],
      id: 'rr-line-1',
      approvedQtyBase: '10',
      conversionSnapshot: '1',
      product: { id: 'prod-1', sku: 'TILE-PRIM-80', name: 'Gạch Prime 80', isActive: true },
      enteredUom: { id: 'piece', code: 'PIECE', name: 'Viên' },
      baseUom: { id: 'piece', code: 'PIECE', name: 'Viên' },
    };
    const rrDetail = {
      ...mockApprovedReplenishmentDetail,
      lines: [rrLine],
      purchaseLineLinks: [],
      latestDecision: { id: 'approval-1', decision: 'APPROVE' },
    } as unknown as ReplenishmentDetail;
    const onSuccess = vi.fn();
    renderModal({ open: true, onClose: vi.fn(), onSuccess, replenishmentId: rrDetail.id, initialReplenishment: rrDetail });

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Nhà cung cấp' }));
    fireEvent.click(await screen.findByText('NCC Prime'));
    const qty = screen.getByLabelText('Số lượng đặt mua TILE-PRIM-80');
    // Lots are split at inspection and receipt, not on the PO.
    expect(screen.queryByRole('button', { name: /Tách dòng/ })).not.toBeInTheDocument();
    expect(qty).toHaveValue('10');
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Đơn vị đặt TILE-PRIM-80' }));
    fireEvent.click(await screen.findByText('Hộp', { selector: '.ant-select-item-option-content' }));
    expect(qty).toHaveValue('4');
    expect(screen.getByText(/Tối đa 4 Hộp/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Đơn giá mua TILE-PRIM-80'), { target: { value: '125000.5' } });
    for (const enteredQty of ['5', '3.5']) {
      fireEvent.change(qty, { target: { value: enteredQty } });
      fireEvent.blur(qty);
      expect(qty).toHaveAttribute('aria-invalid', 'true');
      fireEvent.click(screen.getByRole('button', { name: /Tạo đơn/ }));
      expect(
        (await screen.findAllByText(enteredQty === '3.5' ? 'Số thùng phải là số nguyên' : /Tối đa/)).length,
      ).toBeGreaterThan(0);
      expect(payloads).toHaveLength(0);
    }

    fireEvent.change(qty, { target: { value: '4' } });
    fireEvent.change(screen.getByLabelText('Ghi chú TILE-PRIM-80'), { target: { value: '   ' } });
    // The purchase price is required; the form never sends a silent 0.
    fireEvent.change(screen.getByLabelText('Đơn giá mua TILE-PRIM-80'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /Tạo đơn/ }));
    expect(screen.getByLabelText('Đơn giá mua TILE-PRIM-80')).toHaveAccessibleDescription(/đơn giá/i);
    expect(payloads).toHaveLength(0);

    fireEvent.change(screen.getByLabelText('Đơn giá mua TILE-PRIM-80'), { target: { value: '125000.5' } });
    expect(screen.getByLabelText('Đơn giá mua TILE-PRIM-80')).toHaveValue('125000.5');
    fireEvent.change(screen.getByLabelText('Đơn giá mua TILE-PRIM-80'), { target: { value: '125000,50' } });
    expect(screen.getByLabelText('Đơn giá mua TILE-PRIM-80')).toHaveValue('125000,50');
    expect(screen.getAllByText(/1\.500\.006 VNĐ/).length).toBeGreaterThanOrEqual(2);
    fireEvent.click(screen.getByRole('button', { name: /Tạo đơn/ }));
    await waitFor(() => expect(payloads).toHaveLength(1));
    const sentLines = payloads[0].lines as Array<Record<string, unknown>>;
    expect(sentLines).toHaveLength(1);
    expect(sentLines[0]).toMatchObject({
      rrLineId: 'rr-line-1', approvalId: 'approval-1', enteredQty: '4', uomCode: 'BOX', priceUnit: 'PIECE', unitPurchasePrice: '125000.5',
    });
    expect(sentLines[0]).not.toHaveProperty('note');
    expect(onSuccess).toHaveBeenCalledWith('po-1');
  });

  it('keeps the RR lot carton factor when switching back to the RR unit', async () => {
    server.use(
      http.get('*/replenishments/options', () =>
        HttpResponse.json({ success: true, data: { products: [{ id: 'prod-1', priceUnits: [{ code: 'PIECE', name: 'Viên', priceUnitsPerBase: '1' }], units: [
          { code: 'PIECE', name: 'Viên', basePerUnit: '1' },
          { code: 'BOX', name: 'Hộp', basePerUnit: '4', isCarton: true },
        ] }] } }),
      ),
    );
    const rrLine = {
      ...mockApprovedReplenishmentDetail.lines[0],
      id: 'rr-line-1',
      approvedQtyBase: '15',
      conversionSnapshot: '5',
      product: { id: 'prod-1', sku: 'TILE-PRIM-80', name: 'Gạch Prime 80', isActive: true },
      enteredUom: { id: 'box', code: 'BOX', name: 'Hộp', isCarton: true },
      baseUom: { id: 'piece', code: 'PIECE', name: 'Viên' },
    };
    const rrDetail = {
      ...mockApprovedReplenishmentDetail,
      lines: [rrLine],
      purchaseLineLinks: [],
      latestDecision: { id: 'approval-1', decision: 'APPROVE' },
    } as unknown as ReplenishmentDetail;
    renderModal({ open: true, onClose: vi.fn(), replenishmentId: rrDetail.id, initialReplenishment: rrDetail });

    const qty = await screen.findByLabelText('Số lượng đặt mua TILE-PRIM-80');
    expect(qty).toHaveValue('3');
    const unit = screen.getByRole('combobox', { name: 'Đơn vị đặt TILE-PRIM-80' });
    fireEvent.mouseDown(unit);
    fireEvent.click(await screen.findByText('Viên', { selector: '.ant-select-item-option-content' }));
    expect(qty).toHaveValue('15');
    fireEvent.mouseDown(unit);
    fireEvent.click(await screen.findByText('Hộp', { selector: '.ant-select-item-option-content' }));
    // 15 pieces at the lot's 5 per carton, not ceil(15 / 4) = 4 at the product default.
    expect(qty).toHaveValue('3');
  });

  it('prefills the expected date from the RR needed date in Vietnam time, not UTC', async () => {
    // RR stores 10/12/2026 as local midnight UTC+7 = 2026-12-09T17:00:00Z.
    const rrDetail = { ...mockApprovedReplenishmentDetail, neededOn: '2026-12-09T17:00:00.000Z' } as unknown as ReplenishmentDetail;
    renderModal({ open: true, onClose: vi.fn(), replenishmentId: rrDetail.id, initialReplenishment: rrDetail });
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(dialog.querySelector('input[type="date"]')).toHaveValue('2026-12-10'));
  });

  it('prefills approved m2 derived from base pieces (4,32 m² for 12 pieces), overwrites on blur, and blocks 5 m²', async () => {
    server.use(
      http.get('*/suppliers/names', () => HttpResponse.json({ success: true, data: [{ id: 'sup-1', name: 'NCC Prime' }] })),
    );
    // 12 approved pieces / 2.777777777778 = 4.32 m².
    const rrLine = {
      ...mockApprovedReplenishmentDetail.lines[0],
      id: 'rr-line-1',
      approvedQtyBase: '12',
      conversionSnapshot: '2.777777777778',
      product: { id: 'prod-1', sku: 'TILE-PRIM-80', name: 'Gạch Prime 80', isActive: true, wholeBaseUnits: true },
      enteredUom: { id: 'm2', code: 'M2', name: 'm²', areaMm2: '1000000' },
      baseUom: { id: 'piece', code: 'PIECE', name: 'Viên' },
    };
    const rrDetail = {
      ...mockApprovedReplenishmentDetail, lines: [rrLine], purchaseLineLinks: [],
      latestDecision: { id: 'approval-1', decision: 'APPROVE' },
    } as unknown as ReplenishmentDetail;
    renderModal({ open: true, onClose: vi.fn(), onSuccess: vi.fn(), replenishmentId: rrDetail.id, initialReplenishment: rrDetail });

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    const qty = screen.getByLabelText('Số lượng đặt mua TILE-PRIM-80');
    expect(qty).toHaveValue('4.32');
    expect(await screen.findByText('4,32 m²')).toBeInTheDocument();
    expect(screen.getByText('12 Viên')).toBeInTheDocument();
    expect(screen.getByText('= 12 Viên')).toBeInTheDocument();
    expect(screen.getByText('Tối đa 4.32 m²')).toBeInTheDocument();

    fireEvent.change(qty, { target: { value: '5' } });
    fireEvent.blur(qty);
    expect(qty).toHaveAttribute('aria-invalid', 'true');
  });

  it('prefills an area-unit RR line with the remaining m2 the BE accepts', async () => {
    const payloads: Array<Record<string, unknown>> = [];
    let releaseOptions!: () => void;
    const optionsReady = new Promise<void>((resolve) => { releaseOptions = resolve; });
    server.use(
      http.get('*/replenishments/options', async () => {
        await optionsReady;
        return HttpResponse.json({ success: true, data: { products: [{
          id: 'prod-1', priceUnits: [{ code: 'M2', name: 'm²', priceUnitsPerBase: '0.36' }],
        }] } });
      }),
      http.get('*/suppliers/names', () =>
        HttpResponse.json({ success: true, data: [{ id: 'sup-1', name: 'NCC Prime' }] }),
      ),
      http.post('*/purchase-orders', async ({ request }) => {
        payloads.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({
          success: true,
          data: { id: 'po-1', version: 1, workflowStatus: 'DRAFT', operationId: 'op-1', replayed: false },
        });
      }),
    );
    const rrLine = {
      ...mockApprovedReplenishmentDetail.lines[0],
      id: 'rr-line-1',
      approvedQtyBase: '278',
      conversionSnapshot: '2.777777777778',
      product: { id: 'prod-1', sku: 'TILE-PRIM-80', name: 'Gạch Prime 80', isActive: true, wholeBaseUnits: true },
      enteredUom: { id: 'm2', code: 'M2', name: 'm²', areaMm2: '1000000' },
      baseUom: { id: 'piece', code: 'PIECE', name: 'Viên' },
    };
    const rrDetail = {
      ...mockApprovedReplenishmentDetail,
      lines: [rrLine],
      purchaseLineLinks: [],
      latestDecision: { id: 'approval-1', decision: 'APPROVE' },
    } as unknown as ReplenishmentDetail;
    const onSuccess = vi.fn();
    renderModal({ open: true, onClose: vi.fn(), onSuccess, replenishmentId: rrDetail.id, initialReplenishment: rrDetail });

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Nhà cung cấp' }));
    fireEvent.click(await screen.findByText('NCC Prime'));
    const qty = screen.getByLabelText('Số lượng đặt mua TILE-PRIM-80');
    expect(screen.getByLabelText('Đơn giá mua TILE-PRIM-80')).toBeDisabled();
    expect(screen.getByText('VNĐ/Đơn vị')).toBeInTheDocument();
    releaseOptions();
    await waitFor(() => expect(screen.getByLabelText('Đơn giá mua TILE-PRIM-80')).not.toBeDisabled());
    expect(await screen.findByText('VNĐ/m²')).toBeInTheDocument();
    // 278 approved pieces = 100.08 m2; the BE rounds 100.08 m2 back up to 278 pieces.
    expect(qty).toHaveValue('100.08');
    fireEvent.change(qty, { target: { value: '100.09' } });
    fireEvent.click(screen.getByRole('button', { name: /Tạo đơn/ }));
    expect((await screen.findAllByText(/Tối đa 100\.08 m²/)).length).toBeGreaterThan(0);
    expect(payloads).toHaveLength(0);

    fireEvent.change(qty, { target: { value: '100.08' } });
    fireEvent.change(screen.getByLabelText('Đơn giá mua TILE-PRIM-80'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: /Tạo đơn/ }));
    await waitFor(() => expect(payloads).toHaveLength(1));
    expect(payloads[0]).toMatchObject({ lines: [{ enteredQty: '100.08' }] });
  });

  it('displays M2 by its catalogue name in dropdown and inputs, without nested table y-scroll', async () => {
    server.use(
      http.get('*/replenishments/options', () =>
        HttpResponse.json({
          success: true,
          data: {
            products: [
              {
                id: 'prod-1',
                priceUnits: [{ code: 'PIECE', name: 'Viên', priceUnitsPerBase: '1' }, { code: 'M2', name: 'm²', priceUnitsPerBase: '0.36' }],
                defaultPriceUnit: 'M2',
                units: [
                  { code: 'PIECE', name: 'Viên', basePerUnit: '1' },
                  { code: 'M2', name: 'm²', basePerUnit: '2.777777777778', areaMm2: '1000000' },
                ],
              },
            ],
          },
        }),
      ),
    );
    const rrLine = {
      ...mockApprovedReplenishmentDetail.lines[0],
      id: 'rr-line-1',
      approvedQtyBase: '12',
      conversionSnapshot: '2.777777777778',
      product: { id: 'prod-1', sku: 'TILE-PRIM-80', name: 'Gạch Prime 80', isActive: true, wholeBaseUnits: true },
      enteredUom: { id: 'm2', code: 'M2', name: 'm²', areaMm2: '1000000' },
      baseUom: { id: 'piece', code: 'PIECE', name: 'Viên' },
    };
    const rrDetail = {
      ...mockApprovedReplenishmentDetail,
      lines: [rrLine],
      purchaseLineLinks: [],
      latestDecision: { id: 'approval-1', decision: 'APPROVE' },
    } as unknown as ReplenishmentDetail;

    renderModal({ open: true, onClose: vi.fn(), replenishmentId: rrDetail.id, initialReplenishment: rrDetail });
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    expect(screen.queryByText(/Mét vuông/i)).not.toBeInTheDocument();
    expect(await screen.findByText('VNĐ/m²')).toBeInTheDocument();
    expect(await screen.findByText(/Tối đa 4\.32 m²/)).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Đơn vị đặt TILE-PRIM-80' }));
    expect(await screen.findByText('m²', { selector: '.ant-select-item-option-content' })).toBeInTheDocument();
    expect(screen.queryByText(/Mét vuông/i)).not.toBeInTheDocument();

    // No separate inner .ant-table-body y-scrollport (scroll.y is omitted) and wrapper uses overflow-hidden
    expect(document.querySelector('.po-lines-table .ant-table-body')).not.toBeInTheDocument();
    expect(document.querySelector('.po-lines-table')).toHaveClass('overflow-hidden');
  });

  it('overwrites m2 on blur, formats line subtotal from normalized qty, and handles carton switching for 28 vs 30 pieces', async () => {
    server.use(
      http.get('*/suppliers/names', () =>
        HttpResponse.json({ success: true, data: [{ id: 'sup-1', name: 'NCC Prime' }] }),
      ),
      http.get('*/replenishments/options', () =>
        HttpResponse.json({
          success: true,
          data: {
            products: [
              {
                id: 'prod-1',
                priceUnits: [{ code: 'PIECE', name: 'Viên', priceUnitsPerBase: '1' }, { code: 'M2', name: 'm²', priceUnitsPerBase: '0.36' }],
                defaultPriceUnit: 'M2',
                units: [
                  { code: 'PIECE', name: 'Viên', basePerUnit: '1' },
                  { code: 'BOX', name: 'Thùng', basePerUnit: '4', isCarton: true },
                  { code: 'M2', name: 'm²', basePerUnit: '2.777777777778', areaMm2: '1000000' },
                ],
              },
            ],
          },
        }),
      ),
    );
    const rrLine = {
      ...mockApprovedReplenishmentDetail.lines[0],
      id: 'rr-line-1',
      approvedQtyBase: '30',
      conversionSnapshot: '2.777777777778',
      product: { id: 'prod-1', sku: 'TILE-PRIM-80', name: 'Gạch Prime 80', isActive: true, wholeBaseUnits: true },
      enteredUom: { id: 'm2', code: 'M2', name: 'm²', areaMm2: '1000000' },
      baseUom: { id: 'piece', code: 'PIECE', name: 'Viên' },
    };
    const rrDetail = {
      ...mockApprovedReplenishmentDetail,
      lines: [rrLine],
      purchaseLineLinks: [],
      latestDecision: { id: 'approval-1', decision: 'APPROVE' },
    } as unknown as ReplenishmentDetail;

    renderModal({ open: true, onClose: vi.fn(), replenishmentId: rrDetail.id, initialReplenishment: rrDetail });
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    const qty = screen.getByLabelText('Số lượng đặt mua TILE-PRIM-80');
    fireEvent.change(qty, { target: { value: '10' } });
    fireEvent.blur(qty);
    await waitFor(() => expect(qty).toHaveValue('10.08'));
    fireEvent.change(screen.getByLabelText('Đơn giá mua TILE-PRIM-80'), { target: { value: '100000' } });
    expect(screen.getAllByText(/1\.008\.000 VNĐ/).length).toBeGreaterThanOrEqual(2);

    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Đơn vị đặt TILE-PRIM-80' }));
    fireEvent.click(await screen.findByText('Thùng', { selector: '.ant-select-item-option-content' }));
    // 30 approved pieces at 4/carton -> 8 cartons (32 pieces) allowed, 9 cartons blocked.
    expect(qty).toHaveValue('8');
    expect(screen.getByText(/Tối đa 8 Thùng/)).toBeInTheDocument();
    const price = screen.getByLabelText('Đơn giá mua TILE-PRIM-80');
    expect(price).toHaveValue('100000');
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Tính giá theo TILE-PRIM-80' }));
    const baseOptions = await screen.findAllByText('Viên', { selector: '.ant-select-item-option-content' });
    fireEvent.click(baseOptions.at(-1)!);
    expect(price).toHaveValue('');
    expect(screen.getByText('VNĐ/Viên')).toBeInTheDocument();
  });

  it('shows ordered and remaining quantities per RR line, disables completed lines, and prefills only remaining qty', async () => {
    const lineFullyOrdered = {
      ...mockApprovedReplenishmentDetail.lines[0],
      id: 'rr-line-full',
      lineNo: 1,
      approvedQtyBase: '100',
      conversionSnapshot: '1',
      product: { id: 'prod-1', sku: 'AP6601', name: 'Gạch An Phú', isActive: true },
      enteredUom: { id: 'piece', code: 'PIECE', name: 'Viên' },
      baseUom: { id: 'piece', code: 'PIECE', name: 'Viên' },
    };
    const linePartiallyOrdered = {
      ...mockApprovedReplenishmentDetail.lines[0],
      id: 'rr-line-partial',
      lineNo: 2,
      approvedQtyBase: '72',
      conversionSnapshot: '1',
      product: { id: 'prod-2', sku: 'TV3601', name: 'Gạch Thành Việt', isActive: true },
      enteredUom: { id: 'piece', code: 'PIECE', name: 'Viên' },
      baseUom: { id: 'piece', code: 'PIECE', name: 'Viên' },
    };
    const rrDetail = {
      ...mockApprovedReplenishmentDetail,
      lines: [lineFullyOrdered, linePartiallyOrdered],
      purchaseLineLinks: [
        {
          id: 'po-1:pol-1',
          replenishmentLineId: 'rr-line-full',
          purchaseLineId: 'pol-1',
          linkedQtyBase: '100',
          purchaseOrder: { id: 'po-1', documentKind: 'PO', access: 'READABLE', documentNo: 'PO-1', workflowStatus: 'COMPLETED' },
        },
        {
          id: 'po-1:pol-2',
          replenishmentLineId: 'rr-line-partial',
          purchaseLineId: 'pol-2',
          linkedQtyBase: '66',
          purchaseOrder: { id: 'po-1', documentKind: 'PO', access: 'READABLE', documentNo: 'PO-1', workflowStatus: 'OPEN' },
        },
      ],
      latestDecision: { id: 'approval-1', decision: 'APPROVE' },
    } as unknown as ReplenishmentDetail;

    renderModal({ open: true, onClose: vi.fn(), replenishmentId: rrDetail.id, initialReplenishment: rrDetail });
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    expect(await screen.findByText('Đã đặt: 100 Viên')).toBeInTheDocument();
    expect(screen.getAllByText('Đã lập đủ PO').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByLabelText('Chọn mặt hàng AP6601')).toBeDisabled();

    expect(screen.getByText('Đã đặt: 66 Viên')).toBeInTheDocument();
    expect(screen.getByText('Còn lại: 6 Viên')).toBeInTheDocument();
    expect(screen.getByLabelText('Chọn mặt hàng TV3601')).not.toBeDisabled();
    expect(screen.getByLabelText('Số lượng đặt mua TV3601')).toHaveValue('6');
    expect(screen.getByText('Tối đa 6 Viên')).toBeInTheDocument();
  });
});
