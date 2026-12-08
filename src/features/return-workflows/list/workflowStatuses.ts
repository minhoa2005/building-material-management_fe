import type { Resource } from '../workflow-ui';

export const workflowStatuses: Record<Resource, string[]> = {
  defects: ['OPEN', 'PARTIAL', 'CLOSED'],
  'customer-returns': ['DRAFT', 'PENDING_APPROVAL', 'REVISION_REQUIRED', 'CANCELLED', 'OPEN', 'ACCEPTED', 'REJECTED', 'PARTIAL', 'COMPLETED'],
  'failed-deliveries': ['OPEN', 'INSPECTED', 'PARTIAL', 'RECEIVED', 'COMPLETED'],
  'supplier-returns': ['DRAFT', 'PENDING_APPROVAL', 'REVISION_REQUIRED', 'CANCELLED', 'AGREEMENT_PENDING', 'READY', 'PARTIAL', 'DISPATCHED', 'ACKNOWLEDGED', 'COMPLETED', 'REFUSED'],
};
