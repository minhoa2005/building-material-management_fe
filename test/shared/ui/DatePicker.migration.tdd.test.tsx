import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ReactElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import viVN from 'antd/locale/vi_VN';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { appTheme } from '@config/theme';
import { ReplenishmentSidebarInfo } from '@features/replenishments/components/ReplenishmentSidebarInfo';
import { SlipFields } from '@features/stocktakes/components/SlipFields';
import { LiveStocktakeFilterDrawer } from '@features/stocktakes/list/components/LiveStocktakeFilterDrawer';
import { StocktakePlansPage } from '@features/stocktakes/plans/StocktakePlansPage';
import { ConfigProvider, Form } from '@shared/ui';

vi.mock('@features/stocktakes/plans/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@features/stocktakes/plans/api')>();
  return {
    ...actual,
    useStocktakePlanListQuery: () => ({
      data: { items: [], total: 0, lookups: { warehouses: [] } },
      isLoading: false,
      isFetching: false,
      error: undefined,
      refetch: vi.fn(),
    }),
  };
});

vi.mock('@shared/hooks/useCurrentRole', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@shared/hooks/useCurrentRole')>();
  return {
    ...actual,
    useHasPermission: () => true,
  };
});

function renderWithProvider(ui: ReactElement) {
  return render(
    <ConfigProvider locale={viVN} theme={appTheme}>
      {ui}
    </ConfigProvider>,
  );
}

function readSource(relativePath: string): string {
  return readFileSync(resolve(process.cwd(), relativePath), 'utf8');
}

const LEGACY_DATE_INPUT_REGEX = /<(?:input|Input)\b[^>]*\btype\s*=\s*['"](?:date|datetime-local|month)['"]/;
const DIRECT_ANTD_DATEPICKER_REGEX = /import\s*\{[^}]*\bDatePicker\b[^}]*\}\s*from\s*['"]antd['"]/;

const GROUP_1_SINGLE_DATE_FILES = [
  'src/features/purchase-orders/components/CreatePurchaseOrderModal.tsx',
  'src/features/purchase-orders/detail/components/EditPurchaseOrderDraftModal.tsx',
  'src/features/purchase-orders/detail/components/RescheduleExpectedOnModal.tsx',
  'src/features/replenishments/components/ReplenishmentSidebarInfo.tsx',
  'src/features/replenishments/detail/components/CreatePurchaseOrdersDialog.tsx',
  'src/features/issue-requests/step/components/IssueRequestHeaderSection.tsx',
  'src/features/lots/detail/LotDetailPage.tsx',
  'src/features/lots/step/LotCreatePage.tsx',
  'src/features/lots/step/components/LotSpecsCard.tsx',
  'src/features/return-workflows/external.tsx',
  'src/features/return-workflows/workflow-ui.tsx',
  'src/features/sales-delivery/SalesDeliveryCreatePage.tsx',
  'src/features/sales-delivery/SalesDeliveryDetailPage.tsx',
  'src/features/sales-execution/DeliveryPlanFields.tsx',
  'src/features/sales-execution/pages.tsx',
  'src/features/stocktakes/plans/components/PlanFormFields.tsx',
] as const;

const GROUP_2_RANGE_PICKER_FILES = [
  'src/features/goods-issues/GoodsIssueListPage.tsx',
  'src/features/issue-requests/list/components/IssueRequestsAdvancedDrawer.tsx',
  'src/features/replenishments/list/ReplenishmentsListPage.tsx',
  'src/features/sales-delivery/DeliverySchedulesPage.tsx',
  'src/features/stocktakes/list/components/LiveStocktakeFilterDrawer.tsx',
  'src/features/system-admin/AuditLogPage.tsx',
  'src/features/warehouse-stock/pages.tsx',
  'src/shared/components/MovementList.tsx',
] as const;

const GROUP_3_DATETIME_FILES = [
  'src/features/goods-issues/DirectSales.tsx',
  'src/features/inspections/detail/InspectionFormPage.tsx',
  'src/features/opening-stock/OpeningStockPage.tsx',
  'src/features/operational-reports/live.tsx',
  'src/features/products/detail/components/ProductConversionModal.tsx',
  'src/features/stocktakes/components/SlipFields.tsx',
] as const;

const GROUP_4_MONTH_FILES = [
  'src/features/stocktakes/plans/StocktakePlansPage.tsx',
] as const;

describe('DatePicker Standardization Plan — Full Migration TDD Guards (Đợt 2 & Đợt 3)', () => {
  describe('Static migration contract across all 31 planned files', () => {
    it.each(GROUP_1_SINGLE_DATE_FILES)(
      '[Nhóm 1 — Đơn ngày] %s replaces legacy date inputs with @shared/ui DatePicker',
      (filePath) => {
        const src = readSource(filePath);
        expect(src, `${filePath} still contains legacy date input`).not.toMatch(LEGACY_DATE_INPUT_REGEX);
        expect(src, `${filePath} must not import DatePicker directly from antd`).not.toMatch(
          DIRECT_ANTD_DATEPICKER_REGEX,
        );
        expect(src, `${filePath} should use DatePicker`).toMatch(/\bDatePicker\b/);
      },
    );

    it.each(GROUP_2_RANGE_PICKER_FILES)(
      '[Nhóm 2 — Khoảng ngày] %s replaces legacy date inputs with @shared/ui DatePicker.RangePicker',
      (filePath) => {
        const src = readSource(filePath);
        expect(src, `${filePath} still contains legacy date input`).not.toMatch(LEGACY_DATE_INPUT_REGEX);
        expect(src, `${filePath} must not import DatePicker directly from antd`).not.toMatch(
          DIRECT_ANTD_DATEPICKER_REGEX,
        );
        expect(src, `${filePath} should use DatePicker.RangePicker`).toMatch(/DatePicker\.RangePicker|RangePicker/);
      },
    );

    it.each(GROUP_3_DATETIME_FILES)(
      '[Nhóm 3 — Ngày + Giờ] %s replaces datetime-local with @shared/ui DatePicker showTime',
      (filePath) => {
        const src = readSource(filePath);
        expect(src, `${filePath} still contains legacy datetime-local input`).not.toMatch(LEGACY_DATE_INPUT_REGEX);
        expect(src, `${filePath} must not import DatePicker directly from antd`).not.toMatch(
          DIRECT_ANTD_DATEPICKER_REGEX,
        );
        expect(src, `${filePath} should use DatePicker with showTime`).toMatch(/\bshowTime\b/);
      },
    );

    it.each(GROUP_4_MONTH_FILES)(
      '[Nhóm 4 — Chọn tháng] %s replaces type="month" with @shared/ui DatePicker picker="month"',
      (filePath) => {
        const src = readSource(filePath);
        expect(src, `${filePath} still contains legacy month input`).not.toMatch(LEGACY_DATE_INPUT_REGEX);
        expect(src, `${filePath} must not import DatePicker directly from antd`).not.toMatch(
          DIRECT_ANTD_DATEPICKER_REGEX,
        );
        expect(src, `${filePath} should use picker="month"`).toMatch(/picker\s*=\s*['"]month['"]/);
      },
    );
  });

  describe('Runtime component TDD contracts (1 representative screen per group)', () => {
    it('[Nhóm 1] ReplenishmentSidebarInfo renders DatePicker (DD/MM/YYYY) with FieldError a11y', () => {
      const { container } = renderWithProvider(
        <ReplenishmentSidebarInfo
          warehouses={[{ id: 'wh-1', code: 'KHO-01', name: 'Kho 01', isActive: true }]}
          evaluating={false}
          saving={false}
          uncertain={false}
          isInitialData={false}
          values={{
            warehouseId: 'wh-1',
            neededOn: '2026-12-15',
            triggerReason: 'Bổ sung hàng',
            note: '',
          }}
          errors={{ neededOn: 'Chọn ngày cần hàng.' }}
          disabled={false}
          onChange={vi.fn()}
          onSave={vi.fn()}
          onCancel={vi.fn()}
        />,
      );

      expect(container.querySelector('input[type="date"]')).toBeNull();
      expect(container.querySelector('.ant-picker')).not.toBeNull();

      const input = screen.getByLabelText('Ngày cần hàng');
      expect(input).toHaveValue('15/12/2026');
      expect(input).toHaveAttribute('aria-required', 'true');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(input).toHaveAccessibleDescription('Chọn ngày cần hàng.');
    });

    it('[Nhóm 2] LiveStocktakeFilterDrawer renders DatePicker.RangePicker formatted as DD/MM/YYYY', () => {
      renderWithProvider(
        <LiveStocktakeFilterDrawer
          open
          draft={{
            warehouseId: '',
            locationId: '',
            status: '',
            cutoffFrom: '2026-11-01',
            cutoffTo: '2026-11-05',
          }}
          warehouses={[]}
          locations={[]}
          onChange={vi.fn()}
          onApply={vi.fn()}
          onReset={vi.fn()}
          onClose={vi.fn()}
        />,
      );

      expect(document.querySelector('input[type="date"]')).toBeNull();
      const rangePicker = document.querySelector('.ant-picker-range');
      expect(rangePicker).not.toBeNull();

      const inputs = rangePicker!.querySelectorAll<HTMLInputElement>('input');
      expect(inputs).toHaveLength(2);
      expect(inputs[0]).toHaveValue('01/11/2026');
      expect(inputs[1]).toHaveValue('05/11/2026');
    });

    it('[Nhóm 3] SlipFields renders DatePicker showTime (DD/MM/YYYY HH:mm) instead of datetime-local', () => {
      const { container } = renderWithProvider(
        <Form initialValues={{ plannedAt: '2026-12-10T09:30' }}>
          <SlipFields
            options={{ warehouses: [], locations: [], products: [], counters: [] }}
            lockedWarehouseId="wh-1"
          />
        </Form>,
      );

      expect(container.querySelector('input[type="datetime-local"]')).toBeNull();
      expect(container.querySelector('.ant-picker')).not.toBeNull();
      expect(screen.getByLabelText('Thời điểm kiểm kho dự kiến')).toHaveValue('10/12/2026 09:30');
    });

    it('[Nhóm 4] StocktakePlansPage renders DatePicker picker="month" instead of input[type="month"]', async () => {
      renderWithProvider(
        <MemoryRouter>
          <StocktakePlansPage />
        </MemoryRouter>,
      );

      // Open AdvancedSearchDrawer via SearchFilterInput filter trigger
      const filterBtn =
        screen.queryByRole('button', { name: /bộ lọc|lọc nâng cao|filter/i }) ??
        document.querySelector<HTMLButtonElement>('[aria-label*="lọc" i], [aria-label*="filter" i]');
      expect(filterBtn, 'Filter button should exist to open AdvancedSearchDrawer').not.toBeNull();
      fireEvent.click(filterBtn!);

      expect(document.querySelector('input[type="month"]')).toBeNull();
      const monthInput = await screen.findByLabelText('Kỳ kiểm kê');
      expect(monthInput.closest('.ant-picker')).not.toBeNull();
    });
  });
});
