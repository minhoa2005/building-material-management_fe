import { baseApi } from '@shared/lib';

interface Envelope<T> { success: boolean; message?: string; data: T }
interface Page<T> { items: T[]; total: number; page: number; limit: number }
type Option = { value: string; label: string };

export interface AuditLogRow {
  id: string;
  occurredAt: string;
  action: string;
  actionLabel: string;
  result: 'SUCCESS' | 'REJECTED' | 'FAILED';
  actorType: 'USER' | 'SYSTEM';
  actor: { id: string; username: string; fullName: string } | null;
  actorSnapshot?: { username: string; roleCode: string } | null;
  subjectType: string;
  subjectLabel: string;
  subjectId: string;
  reason: string | null;
  changeCount: number;
  versionBefore: number | null;
  versionAfter: number | null;
}
export interface AuditLogDetail extends AuditLogRow { changes: { field: string; before: unknown; after: unknown }[] }
export interface AuditLogQuery { page: number; limit: number; search?: string; action?: string; subjectType?: string; actorId?: string; result?: string; from?: string; to?: string }

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'ANY';
export interface ApiEndpointRow {
  id: string;
  method: HttpMethod;
  url: string;
  name: string;
  description: string;
  module: string;
  source: 'SYSTEM' | 'MANUAL';
  isPresent: boolean;
  isActive: boolean;
  discoveredAt: string | null;
  updatedAt: string;
}
export interface ApiEndpointQuery { page: number; limit: number; search?: string; module?: string; method?: string; source?: string; status?: string }
export interface ApiEndpointInput { method?: HttpMethod; url?: string; name?: string; description?: string; module?: string; isActive?: boolean }

export interface MonitorOverview {
  checkedAt: string;
  server: { status: 'OK' | 'DEGRADED'; startedAt: string; uptimeSeconds: number; node: string; platform: string; hostname: string | null; memory: { rssMb: number; heapUsedMb: number; heapTotalMb: number } | null; loadAverage: number[] | null; environment: string };
  requests: { total: number; errors5xx: number; errors4xx: number; last5Minutes: number; last5MinutesErrors: number; p50Ms: number; p95Ms: number; sample: number };
  database: { state: number; stateLabel: string; pingMs: number | null; name?: string; collections?: number | null; dataSizeMb?: number | null; storageSizeMb?: number | null };
  errors: { open: number; last24h: number };
  background: { emailEnabled: boolean; emails: Record<string, number>; events: Record<string, number>; lowStockLastScan: string | null };
}
export interface ErrorLogRow {
  id: string;
  level: 'ERROR' | 'WARN';
  source: 'HTTP' | 'WORKER' | 'PROCESS';
  statusCode: number | null;
  method: string | null;
  path: string | null;
  message: string;
  errorName: string | null;
  stack: string | null;
  count: number;
  firstSeenAt: string;
  lastSeenAt: string;
  lastUser: string | null;
  resolvedAt: string | null;
  resolvedBy: string | null;
}
export interface ErrorLogQuery { page: number; limit: number; status: 'open' | 'resolved' | 'all'; source?: string; search?: string }

const clean = <T extends object>(params: T) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ''));

export const systemApi = baseApi.enhanceEndpoints({ addTagTypes: ['AuditLogs', 'ApiEndpoints', 'ErrorLogs'] }).injectEndpoints({
  endpoints: (builder) => ({
    getAuditLogs: builder.query<Envelope<Page<AuditLogRow>>, AuditLogQuery>({
      query: (params) => ({ url: '/system/audit-logs', params: clean(params) }),
      providesTags: ['AuditLogs'],
    }),
    getAuditLogOptions: builder.query<Envelope<{ actions: Option[]; subjectTypes: Option[]; actors: Option[] }>, void>({
      query: () => '/system/audit-logs/options',
    }),
    getAuditLog: builder.query<Envelope<AuditLogDetail>, string>({
      query: (id) => `/system/audit-logs/${id}`,
    }),
    getApiEndpoints: builder.query<Envelope<Page<ApiEndpointRow> & { modules: string[]; summary: Record<string, number>; moduleCounts?: { module: string; count: number; missing: number }[] }>, ApiEndpointQuery>({
      query: (params) => ({ url: '/system/api-endpoints', params: clean(params) }),
      providesTags: ['ApiEndpoints'],
    }),
    syncApiEndpoints: builder.mutation<Envelope<{ discovered: number; inserted: number; missing: number }>, void>({
      query: () => ({ url: '/system/api-endpoints/sync', method: 'POST' }),
      invalidatesTags: ['ApiEndpoints', 'AuditLogs'],
    }),
    createApiEndpoint: builder.mutation<Envelope<ApiEndpointRow>, ApiEndpointInput>({
      query: (body) => ({ url: '/system/api-endpoints', method: 'POST', body }),
      invalidatesTags: ['ApiEndpoints', 'AuditLogs'],
    }),
    updateApiEndpoint: builder.mutation<Envelope<ApiEndpointRow>, { id: string; body: ApiEndpointInput }>({
      query: ({ id, body }) => ({ url: `/system/api-endpoints/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['ApiEndpoints', 'AuditLogs'],
    }),
    deleteApiEndpoint: builder.mutation<Envelope<{ id: string }>, string>({
      query: (id) => ({ url: `/system/api-endpoints/${id}`, method: 'DELETE' }),
      invalidatesTags: ['ApiEndpoints', 'AuditLogs'],
    }),
    getMonitor: builder.query<Envelope<MonitorOverview>, void>({
      query: () => '/system/monitor',
    }),
    getErrorLogs: builder.query<Envelope<Page<ErrorLogRow>>, ErrorLogQuery>({
      query: (params) => ({ url: '/system/error-logs', params: clean(params) }),
      providesTags: ['ErrorLogs'],
    }),
    resolveErrorLog: builder.mutation<Envelope<{ id: string }>, string>({
      query: (id) => ({ url: `/system/error-logs/${id}/resolve`, method: 'POST' }),
      invalidatesTags: ['ErrorLogs', 'AuditLogs'],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetAuditLogsQuery, useLazyGetAuditLogsQuery, useGetAuditLogOptionsQuery, useGetAuditLogQuery,
  useGetApiEndpointsQuery, useSyncApiEndpointsMutation, useCreateApiEndpointMutation, useUpdateApiEndpointMutation, useDeleteApiEndpointMutation,
  useGetMonitorQuery, useGetErrorLogsQuery, useResolveErrorLogMutation,
} = systemApi;
