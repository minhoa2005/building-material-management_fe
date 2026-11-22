import { baseApi } from '@shared/lib';

// Contract: building-material-management git_doc/docs/08_api/STOCKTAKE_PLANS.md (22 Nov 2026).
// A plan only remembers what to count and how often; it posts no stock and locks nothing.
type Envelope<T> = { data: T };

export type PlanStatus = 'ACTIVE' | 'PAUSED' | 'ENDED';
export type PlanFrequency = 'MONTHLY' | 'QUARTERLY' | 'YEARLY';
export type DueState = 'OVERDUE' | 'DUE_SOON' | 'NOT_DUE';

export type PlanScope = { locationIds?: string[]; areaCodes?: string[]; batchIds?: string[]; productIds?: string[] };

export type StocktakePlan = {
  id: string;
  documentNo: string;
  workflowStatus: PlanStatus;
  version: number;
  note?: string;
  createdAt?: string;
  updatedAt?: string;
  header: {
    warehouseId: string;
    title: string;
    reason?: string;
    scope: PlanScope;
    assignedCounterIds: string[];
    frequency: PlanFrequency;
    startDate: string;
    endDate?: string | null;
    nextPeriodNo: number;
    nextDueAt?: string | null;
    reminderDays: number;
    lastGeneratedAt?: string | null;
    lastStocktakeId?: string | null;
    generatedCount: number;
    pausedAt?: string | null;
    resumedAt?: string | null;
    endedAt?: string | null;
    endReason?: string | null;
  };
  isDue: boolean;
  dueSoon: boolean;
  dueState: DueState;
  canGenerate: boolean;
  /** Negative when the next period is already overdue. */
  daysUntilDue?: number | null;
};

export type PlanSlip = {
  id: string;
  documentNo: string;
  workflowStatus: string;
  version: number;
  periodNo: number;
  dueAt?: string | null;
  plannedAt?: string | null;
  completedAt?: string | null;
};

type Warehouse = { id: string; code: string; name: string };

export type PlanDetail = StocktakePlan & {
  slips: PlanSlip[];
  /** Earlier periods whose slips were all cancelled; each can be generated again without moving the next period. */
  regenerablePeriodNos?: number[];
  lookups: {
    warehouses: Warehouse[];
    locations: { id: string; warehouseId?: string; code: string; name: string; areaCode?: string }[];
    counters: { id: string; username?: string; fullName?: string }[];
  };
};

export type PlanListParams = { page: number; q?: string; warehouseId?: string; status?: string; dueState?: string; limit?: number };

export type PlanList = { items: StocktakePlan[]; total: number; page: number; limit: number; lookups: { warehouses: Warehouse[] } };

const data = <T,>(r: Envelope<T>) => r.data;

// Plans share the stocktake cache tag: generating a slip refreshes the plan, its slips and the slip list together.
export const stocktakePlanApi = baseApi.injectEndpoints({
  endpoints: b => ({
    stocktakePlanList: b.query<PlanList, PlanListParams>({
      query: params => ({ url: '/stocktake-plans', params: { limit: 20, ...params } }),
      transformResponse: data,
      providesTags: ['Orders'],
    }),
    stocktakePlanDetail: b.query<PlanDetail, string>({
      query: id => `/stocktake-plans/${id}`,
      transformResponse: data,
      providesTags: ['Orders'],
    }),
  }),
});

export const { useStocktakePlanListQuery, useStocktakePlanDetailQuery } = stocktakePlanApi;
