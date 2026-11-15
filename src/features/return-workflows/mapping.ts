import type { Entity, Line, WorkflowDocument, WorkflowOptions } from './api';
type Inspection = { returnLineId: string; inspectionNo?: number; inspectedAt?: string; inspectedBy?: string; portions: { quantityBase?: string; eligibilityStatus: string; damageCause: string; reason: string }[] };
type NativeDocument = Omit<WorkflowDocument, 'history'> & { items?: Line[]; resolutionPlans?: NativeDocument[]; reviewDecisions?: { reason: string; decision: string }[]; inspections?: Inspection[]; relatedDocuments?: NativeDocument[]; acknowledgements?: NativeDocument[]; history?: { action: string; occurredAt?: string; createdAt?: string; reason?: string; eventAt: string; details: string }[] };
export function mapDocument(value: NativeDocument): WorkflowDocument {
  const related = value.relatedDocuments || [];
  const latest = new Map<string, Inspection>();
  value.inspections?.forEach((inspection) => { if (inspection.returnLineId && Array.isArray(inspection.portions)) latest.set(inspection.returnLineId, inspection); });
  return { ...value, acknowledgements: value.acknowledgements?.map(mapDocument), lines: value.items || [],
    dispositions: value.resolutionPlans?.slice().reverse().map((plan) => ({ document: mapDocument(plan), lines: (plan.items || []).map(item => ({ ...value.items?.find(source => source._id === item.details?.defectLineId), ...item })), approval: plan.reviewDecisions?.at(-1) })),
    assessments: [...latest.values()].flatMap((inspection) => inspection.portions.map((portion) => ({ returnLineId: inspection.returnLineId, eligibilityStatus: portion.eligibilityStatus, damageCause: portion.damageCause, assessmentReason: portion.reason }))),
    assessmentHistory: value.inspections?.filter(i => i.returnLineId && Array.isArray(i.portions)).flatMap(i => i.portions.map(p => ({ ...p, returnLineId: i.returnLineId, inspectionNo: i.inspectionNo, inspectedAt: i.inspectedAt, inspectedBy: i.inspectedBy }))),
    linkedDocuments: related.map((doc) => ({ document: mapDocument(doc), lines: doc.items || [], relationCode: ['GI_SUPPLIER_RETURN', 'CUSTODY_RELEASE'].includes(doc.documentKind) ? 'SUPPLIER_RETURN_DISPATCH' : doc.documentKind })),
    history: value.history?.map((event) => ({ ...event, eventAt: event.eventAt || event.occurredAt || event.createdAt || '', details: event.details || event.reason || '' })),
  };
}
type NativeOptions = { warehouses: Entity[]; locations: Entity[]; balances: Entity[]; holdingPoints: Entity[]; lots: Entity[]; customers: Entity[]; suppliers: Entity[]; sourceDocuments: NativeDocument[]; sourceLines: Line[]; permissions: string[] };
export function mapOptions(value: NativeOptions): WorkflowOptions {
  return { ...value, accounts: value.holdingPoints, conversions: [], parties: [...value.customers.map((x) => ({ ...x, kind: 'CUSTOMER' })), ...value.suppliers.map((x) => ({ ...x, kind: 'SUPPLIER' }))], locations: value.locations.map((x) => ({ ...x, kind: x.locationType })), balances: value.balances.map((x) => ({ ...x, accountId: x.holdingPointId, lotId: x.batchId, qualityCode: x.qualityStatus, qtyBase: x.quantityBase })), sourceDocuments: value.sourceDocuments.map(mapDocument) };
}
type NativeTrace = { lot: Entity; documents: NativeDocument[]; items: Line[]; history: { action: string; occurredAt?: string; createdAt?: string }[]; movements: { _id: string; quantityBase: string; fromBefore?: string; fromAfter?: string; toBefore?: string; toAfter?: string }[]; reservations: { _id: string; reservedQty: string; consumedQty: string; releasedQty: string }[]; evidence: { _id: string; uploadedAt: string }[] };
export function mapTrace(value: NativeTrace) {
  return { ...value, documents: value.documents.map(mapDocument), lines: value.items, history: value.history.map((x) => ({ ...x, eventAt: x.occurredAt || x.createdAt || '' })), movements: value.movements.map((x) => ({ ...x, qtyBase: x.quantityBase })), reservations: value.reservations.map((x) => ({ ...x, qtyBase: x.reservedQty, status: `Đã dùng ${x.consumedQty} · giải phóng ${x.releasedQty}` })) };
}
