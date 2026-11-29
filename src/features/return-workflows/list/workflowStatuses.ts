import type { Resource } from '../workflow-ui';

export const workflowStatuses: Record<Resource, string[]> = {
  defects: ['OPEN', 'PARTIAL', 'CLOSED'],
  'customer-returns': ['DRAFT', 'CANCELLED', 'OPEN', 'INSPECTED', 'ACCEPTED', 'REJECTED', 'PARTIAL', 'RECEIVED', 'COMPLETED'],
  'failed-deliveries': ['OPEN', 'INSPECTED', 'PARTIAL', 'RECEIVED', 'COMPLETED'],
  'supplier-returns': ['DRAFT', 'CANCELLED', 'AGREEMENT_PENDING', 'READY', 'PARTIAL', 'DISPATCHED', 'ACKNOWLEDGED', 'COMPLETED', 'REFUSED'],
};
