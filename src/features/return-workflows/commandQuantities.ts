import type { Line, WorkflowDocument } from './api';
import { quantityUnits } from './quantity';

export function canAcceptCustomerLine(document: WorkflowDocument, lineId: string, exception: boolean) {
  return (document.assessments ?? []).filter(row => row.returnLineId === lineId)
    .every(row => row.eligibilityStatus === 'CASE_REVIEW' && (exception || row.damageCause === 'NONE'));
}

export function commandLimit(action: string, resource: string, line: Line, document: WorkflowDocument, correction = false) {
  if (action === 'execute') return line.remainingQtyBase ?? line.qtyBase;
  if (action === 'proposals') return line.progress?.proposable ?? line.qtyBase;
  if (action === 'dispatch') return line.progress?.remaining ?? line.qtyBase;
  if (action === 'handback') return line.progress?.handbackAvailable ?? line.qtyBase;
  if (['decision', 'exception-decision'].includes(action) && resource === 'customer-returns') {
    return canAcceptCustomerLine(document, line._id, action === 'exception-decision') ? line.progress?.inspected ?? line.qtyBase : '0';
  }
  if (action === 'acknowledgement' && !correction) {
    const used = (document.linkedDocuments ?? []).flatMap(row => row.document?.acknowledgements ?? [])
      .filter(row => row.workflowStatus !== 'SUPERSEDED').flatMap(row => row.items ?? row.lines ?? [])
      .filter(row => row.details?.dispatchLineId === line._id).reduce((n, row) => n + (quantityUnits(row.qtyBase) ?? 0n), 0n);
    const left = (quantityUnits(line.qtyBase) ?? 0n) - used;
    if (left <= 0n) return '0';
    const decimal = (left % 1000000n).toString().padStart(6, '0').replace(/0+$/, '');
    return `${left / 1000000n}${decimal ? `.${decimal}` : ''}`;
  }
  return line.qtyBase;
}
