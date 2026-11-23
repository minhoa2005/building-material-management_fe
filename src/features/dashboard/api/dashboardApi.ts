import { baseApi } from '@shared/lib';

interface Envelope<T> { success: boolean; message?: string; data: T }

export interface ApprovalQueue {
  key: string;
  label: string;
  count: number;
  href: string;
  items: { id: string; documentNo: string; updatedAt: string; href: string }[];
}

export interface StockAlertRow {
  product: { id: string; sku: string; name: string; baseUnit: string };
  warehouse: { id: string; code: string; name: string };
  minimumQty: string;
  targetQty: string;
  availableQty: string;
  shortageQty: string;
  status: 'BELOW' | 'OK';
}

export interface OwnerDashboard {
  generatedAt: string;
  kpis: {
    pendingApprovals: number;
    lowStockItems: number;
    thresholdsConfigured: number;
    qualityHoldLines: number;
    agingLots: number;
    activeProducts: number;
    activeWarehouses: number;
  };
  approvals: ApprovalQueue[];
  warnings: {
    lowStock: StockAlertRow[];
    qualityHolds: Record<string, number>;
    agingLots: { count: number; items: { id: string; lot: string; sku: string; productName: string; since: string; href: string }[] };
    agingThresholdDays: number;
  };
  monthlyActivity: { month: string; inbound: number; outbound: number; internal: number }[];
  recentDecisions: { id: string; action: string; actionLabel: string; subjectType: string; subjectLabel: string; subjectId: string; actor: string; occurredAt: string; reason: string | null }[];
}

export interface SalesPolicyValues {
  allowOverStockOrder: boolean;
  suggestedLossRate: number;
  defaultOddLotThreshold: number;
  returnDaysWindow: number;
  agingInventoryThresholdDays: number;
}

export interface SalesPolicyResponse {
  policy: SalesPolicyValues;
  version: number;
  updatedAt: string | null;
  updatedBy: string | null;
  changeLog: { id: string; changedAt: string; changedBy: string; field: string; oldValue: unknown; newValue: unknown }[];
}

export const dashboardApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getOwnerDashboard: builder.query<Envelope<OwnerDashboard>, void>({
      query: () => '/dashboard/owner',
      keepUnusedDataFor: 30,
    }),
    getSalesPolicy: builder.query<Envelope<SalesPolicyResponse>, void>({
      query: () => '/settings/sales-policy',
    }),
    updateSalesPolicy: builder.mutation<Envelope<SalesPolicyResponse>, SalesPolicyValues & { version: number }>({
      query: (body) => ({ url: '/settings/sales-policy', method: 'PUT', body }),
      async onQueryStarted(_body, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(dashboardApi.util.upsertQueryData('getSalesPolicy', undefined, data));
        } catch { /* Shown by the page and the global error middleware. */ }
      },
    }),
    getStockAlerts: builder.query<Envelope<{ items: StockAlertRow[]; summary: { total: number; below: number } }>, { status?: 'BELOW' | 'OK' } | void>({
      query: (args) => ({ url: '/stock-alerts', params: args && args.status ? { status: args.status } : undefined }),
    }),
    scanStockAlerts: builder.mutation<Envelope<{ evaluated: number; below: number; created: number }>, void>({
      query: () => ({ url: '/stock-alerts/scan', method: 'POST' }),
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetOwnerDashboardQuery, useGetSalesPolicyQuery, useUpdateSalesPolicyMutation, useGetStockAlertsQuery, useScanStockAlertsMutation,
} = dashboardApi;
