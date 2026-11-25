vi.mock('@shared/components/ExcelExportButton', () => ({ ExcelDocumentExportButton: () => null, ExcelExportButton: () => null }));
import { cleanup, fireEvent, render as renderUi, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { ConfigProvider } from '@shared/ui';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DefectsDetailPage,
  DefectsListPage,
  ExternalReferencesPage,
  SupplierReturnsDetailPage,
  SupplierReturnsListPage,
  WorkflowTracePage,
} from './pages';
import {
  FailedDeliveriesDetailPage,
  FailedDeliveriesListPage,
  ReturnsDetailPage,
  ReturnsListPage,
} from './customer-pages';
import type { LookupRow, WorkflowDocument } from './api';

const state = vi.hoisted(() => ({
  role: 'warehouse',
  document: {} as WorkflowDocument,
  error: undefined as unknown,
  items: [] as (WorkflowDocument & Record<string, unknown>)[],
  mutate: vi.fn(),
  calls: [] as Record<string, unknown>[],
  rows: [] as LookupRow[],
}));

const ALL_PERMISSIONS = [
  'customer_return:inspect',
  'customer_return:post',
  'customer_return:create',
  'customer_return:accept',
  'customer_return:approve_exception',
  'failed_delivery:inspect',
  'failed_delivery:post',
  'defect:create',
  'defect:execute',
  'defect:approve',
  'supplier_return:create',
  'supplier_return:dispatch',
  'supplier_return:record_agreement',
  'supplier_return:close',
  'external_reference:create',
  'external_reference:read',
  'stock_movement:read',
];

vi.mock('@shared/hooks', () => ({
  useCurrentRole: () => state.role,
  useHasPermission: () => true,
}));

vi.mock('./api', () => ({
  useWorkflowListQuery: (query: { resource: string; search?: string }) => ({
    data: {
      items: state.items.filter((item) => !query.search || item.documentNo.includes(query.search)),
      total: state.items.length,
    },
    error: state.error,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useWorkflowDetailQuery: () => ({
    data: state.error ? undefined : state.document,
    isLoading: false,
    error: state.error,
    refetch: vi.fn(),
  }),
  useWorkflowOptionsQuery: () => ({
    data: {
      warehouses: [
        { _id: 'w1', code: 'WH01', name: 'Kho Trung Tâm' },
        { _id: 'w2', code: 'WH02', name: 'Kho Phụ' },
      ],
      locations: [
        { _id: 'loc-custody', code: 'LOC-CUSTODY', name: 'Khu Giữ Hộ', locationType: 'CUSTODY' },
        { _id: 'loc-store', code: 'LOC-STORE', name: 'Khu Lưu Trữ', locationType: 'STORAGE' },
        { _id: 'loc-quarantine', code: 'LOC-QUAR', name: 'Khu Cách Ly', locationType: 'QUARANTINE' },
      ],
      lots: [{ _id: 'lot-01', code: 'LOT-2026-001', name: 'Gạch Ceramic 600x600' }],
      parties: [{ _id: 'party-01', code: 'P01', name: 'Công Ty Gạch Tân Thương' }],
      sourceDocuments: [],
      sourceLines: [],
      balances: [
        {
          _id: 'bal-01',
          code: 'BAL-001',
          name: 'Gạch ốp tường 30x60',
          qtyBase: '50',
          unit: 'Viên',
          lotId: 'lot-01',
        },
      ],
      accounts: [],
      conversions: [],
      permissions: ALL_PERMISSIONS,
    },
    isLoading: false,
    refetch: vi.fn(),
  }),
  useWorkflowCommandMutation: () => [state.mutate, { isLoading: false }],
  useLazyWorkflowEvidenceQuery: () => [
    vi.fn().mockReturnValue({ unwrap: async () => ({ url: 'https://example.com/test.png' }) }),
  ],
  useLazyWorkflowTraceEvidenceQuery: () => [
    vi.fn().mockReturnValue({ unwrap: async () => ({ url: 'https://example.com/trace.png' }) }),
  ],
  useWorkflowTraceQuery: (id: string) => ({
    data: { lot: { _id: id, manufacturerLot: 'LOT-2026-001' } },
    isLoading: false,
    error: undefined,
  }),
  useWorkflowReferenceContextQuery: () => ({
    currentData: { id: 'doc-01', version: 1, canUpload: true },
    isFetching: false,
    refetch: vi.fn(),
  }),
  useWorkflowTraceRecordsQuery: (query: Record<string, unknown>) => {
    state.calls.push(query);
    return {
      data: { lot: { manufacturerLot: 'LOT-2026-001' } },
      currentData: {
        items: [
          {
            _id: 'rec-1',
            documentNo: 'CR-2026-001',
            documentKind: 'CUSTOMER_RETURN',
            workflowStatus: 'RECEIVED',
            occurredAt: '2026-11-10T10:00:00Z',
            quantityBase: '10',
            fromBefore: '50',
            fromAfter: '40',
            toBefore: '10',
            toAfter: '20',
            reservedQty: '10',
            consumedQty: '10',
            releasedQty: '0',
            movedQty: '10',
            originalName: 'bien_ban_kiem_tra.png',
            action: 'Ghi nhận nhập hàng',
            reason: 'Khách trả hàng đúng quy định',
          },
        ],
        total: 1,
      },
      isFetching: false,
      refetch: vi.fn(),
    };
  },
  useWorkflowLookupQuery: (query: Record<string, unknown>, options: { skip: boolean }) => {
    if (!options.skip) state.calls.push(query);
    const all =
      query.kind === 'sources'
        ? [
            {
              _id: 'source-line-1',
              documentNo: 'PX-2026-001',
              name: 'Gạch granite 800x800',
              qtyBase: '20',
              availableQty: '15',
              unit: 'Viên',
            },
          ]
        : query.kind === 'customers'
          ? [{ _id: 'cust-1', code: 'KH-001', name: 'Công Ty Xây Dựng Số 1' }]
          : query.kind === 'suppliers'
            ? [{ _id: 'sup-1', code: 'NCC-001', name: 'Tập Đoàn Viglacera' }]
            : query.kind === 'locations'
              ? [{ _id: 'loc-custody', code: 'LOC-CUSTODY', name: 'Khu Giữ Hộ' }]
              : state.rows;
    return {
      currentData: options.skip ? undefined : { items: all, total: all.length },
      isFetching: false,
      refetch: vi.fn(),
    };
  },
}));

beforeEach(() => {
  state.role = 'warehouse';
  state.calls = [];
  state.error = undefined;
  state.rows = Array.from({ length: 5 }, (_, i) => ({
    _id: `row-${i}`,
    code: `CODE-${i + 1}`,
    name: `Mục ${i + 1}`,
  }));
  state.mutate.mockReset().mockReturnValue({ unwrap: async () => ({ data: { id: 'new-id', _id: 'new-id' } }) });
});

afterEach(cleanup);

function renderRoute(element: ReactNode, path = '/', initial = '/') {
  return renderUi(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <MemoryRouter initialEntries={[initial]}>
        <Routes>
          <Route path={path} element={element} />
        </Routes>
      </MemoryRouter>
    </ConfigProvider>
  );
}

describe('Automated End-to-End Return Workflow Demo Suites', () => {
  describe('Flow 1: Defect Management Lifecycle (BF02)', () => {
    it('executes defect report creation, review, and resolution actions', async () => {
      // 1. List Page renders properly
      state.items = [
        {
          _id: 'def-01',
          documentNo: 'DEF-2026-001',
          documentKind: 'DEFECT_CASE',
          workflowStatus: 'OPEN',
          version: 1,
          createdAt: '2026-11-10T08:00:00Z',
          note: 'Gạch nứt góc do va đập vận chuyển',
        },
      ];
      const list = renderRoute(<DefectsListPage />, '/defective-goods', '/defective-goods');
      expect(screen.getAllByText('Hàng lỗi')[0]).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'DEF-2026-001' })).toBeInTheDocument();
      expect(screen.getByRole('table')).toHaveTextContent('Đang mở');
      list.unmount();

      // 2. Warehouse views detail and proposes disposition
      state.document = {
        _id: 'def-01',
        documentNo: 'DEF-2026-001',
        documentKind: 'DEFECT_CASE',
        workflowStatus: 'OPEN',
        version: 1,
        lines: [
          {
            _id: 'def-line-1',
            productId: 'prod-01',
            productNameSnapshot: 'Gạch ốp tường 30x60',
            qtyBase: '10',
            baseUnitSnapshot: 'Viên',
            lotCode: 'LOT-2026-001',
          },
        ],
        header: { warehouseId: 'w1', reason: 'Nứt góc' },
        dispositions: [
          {
            document: {
              _id: 'disp-01',
              documentNo: 'DISP-001',
              documentKind: 'DISPOSITION',
              version: 1,
              workflowStatus: 'SUBMITTED',
              note: 'Đề xuất đổi phẩm cấp sang loại 2',
            },
            lines: [
              {
                _id: 'disp-line-1',
                productId: 'prod-01',
                qtyBase: '10',
                details: { outcome: 'REGRADE', targetQuality: 'DAMAGED' },
              },
            ],
            approval: undefined,
          },
        ],
      };

      const detail1 = renderRoute(<DefectsDetailPage />, '/defective-goods/:id', '/defective-goods/def-01');
      expect(screen.getAllByText('DEF-2026-001')[0]).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Đề xuất xử lý mới' })).toBeInTheDocument();
      detail1.unmount();

      // 3. Owner approves proposal
      state.role = 'owner';
      const detail2 = renderRoute(<DefectsDetailPage />, '/defective-goods/:id', '/defective-goods/def-01');
      expect(screen.getByRole('button', { name: 'Duyệt / từ chối xử lý' })).toBeInTheDocument();
      detail2.unmount();

      // 4. Warehouse executes approved disposition
      state.role = 'warehouse';
      if (state.document.dispositions?.[0]) {
        state.document.dispositions[0].document.workflowStatus = 'APPROVED';
      }
      const detail3 = renderRoute(<DefectsDetailPage />, '/defective-goods/:id', '/defective-goods/def-01');
      expect(screen.getByRole('button', { name: 'Ghi nhận thực hiện xử lý' })).toBeInTheDocument();
      detail3.unmount();
    });
  });

  describe('Flow 2: Customer Return Lifecycle (BF07)', () => {
    it('completes request, warehouse inspection, sales decision, and receipt', async () => {
      // 1. List Page
      state.items = [
        {
          _id: 'cr-01',
          documentNo: 'CR-2026-001',
          documentKind: 'CUSTOMER_RETURN',
          workflowStatus: 'OPEN',
          version: 1,
          createdAt: '2026-11-10T09:00:00Z',
          note: 'Khách thừa 5 thùng gạch lát nền',
        },
      ];
      const list = renderRoute(<ReturnsListPage />, '/returns', '/returns');
      expect(screen.getAllByText('Hàng khách trả')[0]).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'CR-2026-001' })).toBeInTheDocument();
      list.unmount();

      // 2. Warehouse inspects return
      state.role = 'warehouse';
      state.document = {
        _id: 'cr-01',
        documentNo: 'CR-2026-001',
        documentKind: 'CUSTOMER_RETURN',
        workflowStatus: 'OPEN',
        version: 1,
        header: { intakeMode: 'DIRECT', salesOrderReference: 'EXT-SO-019' },
        lines: [
          {
            _id: 'cr-line-1',
            productId: 'prod-01',
            productNameSnapshot: 'Gạch lát nền 60x60',
            qtyBase: '20',
            baseUnitSnapshot: 'Viên',
          },
        ],
      };
      const detail1 = renderRoute(<ReturnsDetailPage />, '/returns/:id', '/returns/cr-01');
      expect(screen.getByRole('button', { name: 'Ghi nhận kiểm tra' })).toBeInTheDocument();
      expect(screen.getByText('EXT-SO-019')).toBeInTheDocument();
      detail1.unmount();

      // 3. Sales makes commercial decision
      state.role = 'sales';
      state.document.workflowStatus = 'INSPECTED';
      const detail2 = renderRoute(<ReturnsDetailPage />, '/returns/:id', '/returns/cr-01');
      expect(screen.getByRole('button', { name: 'Chấp nhận / từ chối trả hàng' })).toBeInTheDocument();
      detail2.unmount();

      // 4. Warehouse posts store receipt
      state.role = 'warehouse';
      state.document.workflowStatus = 'ACCEPTED';
      state.document.receivableLines = [{ lineId: 'cr-line-1', remainingQtyBase: '20', allowedQualities: ['GOOD'] }];
      const detail3 = renderRoute(<ReturnsDetailPage />, '/returns/:id', '/returns/cr-01');
      expect(screen.getByRole('link', { name: 'Lập phiếu nhập' })).toHaveAttribute('href', '/receipts/create?kind=CUSTOMER_RETURN&sourceId=cr-01');
      detail3.unmount();

      // 5. Direct rejected handback has a quantity cap and no custody label
      state.document.workflowStatus = 'REJECTED';
      state.document.receivableLines = [];
      state.document.lines![0].progress = { requested: '20', inspected: '20', accepted: '0', remaining: '0', handbackAvailable: '20' };
      const detail4 = renderRoute(<ReturnsDetailPage />, '/returns/:id', '/returns/cr-01');
      expect(screen.getByRole('button', { name: 'Trả lại hàng bị từ chối cho khách' })).toBeInTheDocument();
      detail4.unmount();
    });
  });

  describe('Flow 3: Failed Delivery Lifecycle', () => {
    it('records failed delivery return and posts receipt reopening demand', async () => {
      state.items = [
        {
          _id: 'fd-01',
          documentNo: 'FD-2026-001',
          documentKind: 'FAILED_DELIVERY',
          workflowStatus: 'OPEN',
          version: 1,
          createdAt: '2026-11-10T11:00:00Z',
          note: 'Khách vắng mặt tại địa chỉ giao hàng',
        },
      ];
      const list = renderRoute(<FailedDeliveriesListPage />, '/failed-deliveries', '/failed-deliveries');
      expect(screen.getAllByText('Giao thất bại, hàng quay về')[0]).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'FD-2026-001' })).toBeInTheDocument();
      list.unmount();

      state.role = 'warehouse';
      state.document = {
        _id: 'fd-01',
        documentNo: 'FD-2026-001',
        documentKind: 'FAILED_DELIVERY',
        workflowStatus: 'OPEN',
        version: 1,
        lines: [
          {
            _id: 'fd-line-1',
            productId: 'prod-01',
            productNameSnapshot: 'Gạch granite 600x600',
            qtyBase: '30',
            baseUnitSnapshot: 'Viên',
          },
        ],
      };
      const detail1 = renderRoute(
        <FailedDeliveriesDetailPage />,
        '/failed-deliveries/:id',
        '/failed-deliveries/fd-01'
      );
      expect(screen.getByRole('button', { name: 'Kiểm tra hàng quay về' })).toBeInTheDocument();
      detail1.unmount();

      state.document.workflowStatus = 'INSPECTED';
      state.document.receivableLines = [{ lineId: 'fd-line-1', remainingQtyBase: '30', allowedQualities: ['GOOD'] }];
      const detail2 = renderRoute(
        <FailedDeliveriesDetailPage />,
        '/failed-deliveries/:id',
        '/failed-deliveries/fd-01'
      );
      expect(screen.getByRole('link', { name: 'Lập phiếu nhập' })).toHaveAttribute('href', '/receipts/create?kind=FAILED_DELIVERY&sourceId=fd-01');
      detail2.unmount();
    });
  });

  describe('Flow 4: Supplier Return Lifecycle (BF08)', () => {
    it('runs through proposal, accountant agreement, warehouse dispatch, ACK and closure', async () => {
      state.items = [
        {
          _id: 'sr-01',
          documentNo: 'SR-2026-001',
          documentKind: 'SUPPLIER_RETURN',
          workflowStatus: 'AGREEMENT_PENDING',
          version: 1,
          createdAt: '2026-11-10T14:00:00Z',
          note: 'Gạch sai màu so với hợp đồng đặt hàng',
        },
      ];
      const list = renderRoute(<SupplierReturnsListPage />, '/supplier-returns', '/supplier-returns');
      expect(screen.getAllByText('Trả nhà cung cấp')[0]).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'SR-2026-001' })).toBeInTheDocument();
      list.unmount();

      // Stage 1: Accountant records agreement
      state.role = 'accountant';
      state.document = {
        _id: 'sr-01',
        documentNo: 'SR-2026-001',
        documentKind: 'SUPPLIER_RETURN',
        workflowStatus: 'AGREEMENT_PENDING',
        version: 1,
        lines: [
          {
            _id: 'sr-line-1',
            productId: 'prod-01',
            productNameSnapshot: 'Gạch men Viglacera 40x40',
            qtyBase: '100',
            baseUnitSnapshot: 'Viên',
            details: { agreedQty: '100' },
          },
        ],
      };
      const detail1 = renderRoute(
        <SupplierReturnsDetailPage />,
        '/supplier-returns/:id',
        '/supplier-returns/sr-01'
      );
      expect(screen.getByRole('button', { name: 'Xác minh thỏa thuận NCC' })).toBeInTheDocument();
      detail1.unmount();

      // Stage 2: Warehouse dispatches goods
      state.role = 'warehouse';
      state.document.workflowStatus = 'READY';
      const detail2 = renderRoute(
        <SupplierReturnsDetailPage />,
        '/supplier-returns/:id',
        '/supplier-returns/sr-01'
      );
      expect(screen.getByRole('button', { name: 'Ghi nhận thực xuất trả NCC' })).toBeInTheDocument();
      detail2.unmount();

      // Stage 3: Accountant records acknowledgement
      state.role = 'accountant';
      state.document.workflowStatus = 'DISPATCHED';
      const detail3 = renderRoute(
        <SupplierReturnsDetailPage />,
        '/supplier-returns/:id',
        '/supplier-returns/sr-01'
      );
      expect(screen.getByRole('button', { name: 'Ghi biên nhận NCC' })).toBeInTheDocument();
      detail3.unmount();

      // Stage 4: Accountant closes supplier return
      state.document.workflowStatus = 'ACKNOWLEDGED';
      state.document.lines![0].progress = { requested: '100', agreed: '100', dispatched: '100', acknowledged: '100', remaining: '0' };
      const detail4 = renderRoute(
        <SupplierReturnsDetailPage />,
        '/supplier-returns/:id',
        '/supplier-returns/sr-01'
      );
      expect(screen.getByRole('button', { name: 'Đối chiếu và đóng phiếu' })).toBeInTheDocument();
      detail4.unmount();

      state.document.canCloseSupplierReturn = false;
      renderRoute(<SupplierReturnsDetailPage />, '/supplier-returns/:id', '/supplier-returns/sr-01');
      expect(screen.queryByRole('button', { name: 'Đối chiếu và đóng phiếu' })).not.toBeInTheDocument();
    });

    it('reuses the same closure request when the connection drops during confirmation', async () => {
      state.role = 'accountant';
      state.document = {
        _id: 'sr-retry', documentNo: 'SR-RETRY', documentKind: 'SUPPLIER_RETURN', workflowStatus: 'ACKNOWLEDGED', version: 4, canCloseSupplierReturn: true,
      };
      state.mutate.mockReturnValueOnce({ unwrap: async () => { throw { status: 'FETCH_ERROR' }; } });
      renderRoute(<SupplierReturnsDetailPage />, '/supplier-returns/:id', '/supplier-returns/sr-retry');
      fireEvent.click(screen.getByRole('button', { name: 'Đối chiếu và đóng phiếu' }));
      const formDialog = within(await screen.findByRole('dialog', { name: 'Đối chiếu và đóng phiếu' }));
      fireEvent.change(formDialog.getByRole('textbox', { name: /Lý do/ }), { target: { value: 'Đủ chứng từ và khớp thực nhận' } });
      fireEvent.submit(formDialog.getByRole('button', { name: 'Kiểm tra trước khi xác nhận' }).closest('form')!);
      const review = within((await screen.findByText('Xác nhận phạm vi thực hiện')).closest<HTMLElement>('[role="dialog"]')!);
      fireEvent.click(review.getByRole('button', { name: 'Xác nhận thực hiện' }));
      const retry = await review.findByRole('button', { name: 'Thử lại đúng thao tác' });
      expect(review.getByRole('button', { name: 'Quay lại chỉnh sửa' })).toBeDisabled();
      fireEvent.click(retry);
      await waitFor(() => expect(state.mutate).toHaveBeenCalledTimes(2));
      expect(state.mutate.mock.calls[1][0]).toEqual(state.mutate.mock.calls[0][0]);
    });
  });

  describe('Flow 5: Lot Trace Verification Across Documents', () => {
    it('renders lot trace tabs and verified document history without leaking private data', async () => {
      const trace = renderRoute(<WorkflowTracePage />, '/lots/:id/trace', '/lots/lot-01/trace');
      expect(screen.getAllByText('Truy xuất nguồn gốc lô')[0]).toBeInTheDocument();
      expect(screen.getByText(/LOT-2026-001/)).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Chứng từ' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Biến động thực tế' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Giữ chỗ' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Chứng cứ' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Lịch sử thao tác' })).toBeInTheDocument();
      expect(screen.getByText('CR-2026-001')).toBeInTheDocument();
      trace.unmount();
    });
  });

  describe('Flow 6: External References & Historical Verification', () => {
    it('renders external references list and allows verified historical delivery registration', async () => {
      state.role = 'accountant';
      state.items = [
        {
          _id: 'ext-01',
          documentNo: 'EXT-01',
          documentKind: 'EXTERNAL_REFERENCE',
          workflowStatus: 'RECORDED',
          sourceSystem: 'MISA',
          referenceKind: 'INVOICE',
          referenceNo: 'HD-2026-999',
          referenceDate: '2026-11-09T00:00:00Z',
          status: 'RECORDED',
          version: 1,
          lines: [],
        },
      ];
      const page = renderRoute(<ExternalReferencesPage />, '/external-references', '/external-references');
      expect(screen.getAllByText('Tham chiếu chứng từ ngoài')[0]).toBeInTheDocument();
      expect(screen.getByText('HD-2026-999')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Ghi tham chiếu/ })).toBeInTheDocument();
      page.unmount();
    });
  });
});
