import { baseApi } from '@shared/lib';
export type Entity = { _id: string; code?: string; name?: string; kind?: string; warehouseId?: string; accountId?: string; locationId?: string; lotId?: string; ownerPartyId?: string; qtyBase?: string; qualityCode?: string; documentNo?: string; documentId?: string; productNameSnapshot?: string; productId?: string; basePerUnit?: string; version?: number; manufacturerLot?: string };
export type Line = Entity & { qtyBase: string; productId: string; lotId?: string; details?: Record<string, string> };
export type Evidence = { _id?: string; id?: string; mediaType: string; uploadedAt?: string };
export type WorkflowDocument = { _id: string; documentNo: string; documentKind: string; workflowStatus: string; version: number; createdAt?: string; note?: string; header?: Record<string, string>; lines?: Line[]; evidence?: Evidence[]; unresolvedQty?: string; dispositions?: { document: WorkflowDocument; lines: Line[]; approval?: { reason: string; decision: string } }[]; linkedDocuments?: { relationCode: string; document?: WorkflowDocument; lines?: Line[] }[]; assessments?: { returnLineId: string; eligibilityStatus: string; damageCause: string; assessmentReason: string }[]; history?: { action: string; eventAt: string; details: string }[]; agreements?: { decision: string; reason: string }[] };
export type WorkflowOptions = { warehouses: Entity[]; locations: Entity[]; balances: Entity[]; accounts: Entity[]; lots: Entity[]; conversions: Entity[]; parties: Entity[]; sourceDocuments: WorkflowDocument[]; sourceLines: Line[] };
type Envelope<T> = { data: T; message: string; meta?: { total: number; page: number; limit: number } };
type TraceResult = { lot: Entity; documents: WorkflowDocument[]; lines: Line[]; history: { action: string; eventAt: string }[]; movements: { _id: string; qtyBase: string; fromBefore?: string; fromAfter?: string; toBefore?: string; toAfter?: string }[]; reservations: { _id: string; qtyBase: string; status: string }[]; evidence: { _id: string; uploadedAt: string }[] };
export const workflowApi = baseApi.injectEndpoints({ endpoints: (build) => ({
  workflowList: build.query<{ items: WorkflowDocument[]; total: number }, { resource: string; search?: string; page: number; filters?: Record<string, string> }>({
    query: ({ resource, filters, ...params }) => ({ url: `/${resource}`, params: { ...params, ...filters, limit: 25 } }),
    transformResponse: (r: Envelope<WorkflowDocument[]>) => ({ items: r.data, total: r.meta?.total ?? r.data.length }),
    providesTags: ['ReturnWorkflows'],
  }),
  workflowDetail: build.query<WorkflowDocument, { resource: string; id: string }>({ query: ({ resource, id }) => `/${resource}/${id}`, transformResponse: (r: Envelope<WorkflowDocument>) => r.data, providesTags: ['ReturnWorkflows'] }),
  workflowOptions: build.query<WorkflowOptions, void>({ query: () => '/return-workflows/options', transformResponse: (r: Envelope<WorkflowOptions>) => r.data, providesTags: ['ReturnWorkflows'] }),
  workflowCommand: build.mutation<Envelope<{ documentId?: string; _id?: string }>, { path: string; body: unknown }>({ query: ({ path, body }) => ({ url: `/${path}`, method: 'POST', body }), invalidatesTags: ['ReturnWorkflows'] }),
  workflowTrace: build.query<TraceResult, string>({ query: (id) => `/lots/${id}/trace`, transformResponse: (r: Envelope<TraceResult>) => r.data }),
  workflowTraceEvidence: build.query<{ url: string }, { id: string; evidenceId: string }>({ query: ({ id, evidenceId }) => `/lots/${id}/trace/evidence/${evidenceId}`, transformResponse: (r: Envelope<{ url: string }>) => r.data }),
  workflowEvidence: build.query<{ url: string }, { id: string; evidenceId: string }>({ query: ({ id, evidenceId }) => `/return-workflows/${id}/evidence/${evidenceId}`, transformResponse: (r: Envelope<{ url: string }>) => r.data }),
}) });
export const { useWorkflowListQuery, useWorkflowDetailQuery, useWorkflowOptionsQuery, useWorkflowCommandMutation, useWorkflowTraceQuery, useLazyWorkflowEvidenceQuery, useLazyWorkflowTraceEvidenceQuery } = workflowApi;
