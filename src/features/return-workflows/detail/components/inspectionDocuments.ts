import type { CustomerInspection, SupplierInspection, WorkflowDocument } from '../../api';

export function customerInspectionBatches(doc: WorkflowDocument) {
  const groups = new Map<number | string, CustomerInspection[]>();
  for (const record of doc.documentKind === 'CUSTOMER_RETURN' ? doc.inspections ?? [] : []) {
    const key = record.returnVersion ?? record._id;
    const batch = groups.get(key) ?? [];
    batch.push(record);
    groups.set(key, batch);
  }
  const sequences = new Map<number, number>();
  let next = 0;
  return [...groups.values()].map(batch => {
    const first = batch[0];
    const sequence = sequences.get(first.replacesReturnVersion ?? -1) ?? ++next;
    if (first.returnVersion != null) sequences.set(first.returnVersion, sequence);
    return { batch, sequence };
  });
}

export function customerInspectionReceipts(doc: WorkflowDocument, batch: CustomerInspection[]) {
  const inspectionIds = new Set(batch.map(record => record._id));
  const batchLineIds = new Set(batch.filter(record =>
    doc.inspections?.filter(other => other.returnLineId === record.returnLineId).length === 1
  ).map(record => record.returnLineId));
  return (doc.linkedDocuments ?? []).flatMap(({ document, lines }) => {
    if (document?.documentKind !== 'CUSTOMER_RETURN') return [];
    const matches = lines?.some(line => line.inspectionId
      ? inspectionIds.has(line.inspectionId)
      : line.sources?.some(source => source.documentId === doc._id && source.itemId && batchLineIds.has(source.itemId)));
    return matches ? [document] : [];
  });
}

export function supplierInspectionIssues(doc: WorkflowDocument, inspection: SupplierInspection) {
  const ids = new Set([...(inspection.draftDispatchIds ?? []), ...(inspection.dispatchIds ?? [])]);
  return (doc.linkedDocuments ?? []).flatMap(({ document, relationCode }) =>
    relationCode === 'SUPPLIER_RETURN_DISPATCH' && document &&
    (ids.has(document._id) || (!ids.size && inspection.status === 'CONFIRMED' && document.workflowStatus === 'DRAFT'))
      ? [document] : []);
}
