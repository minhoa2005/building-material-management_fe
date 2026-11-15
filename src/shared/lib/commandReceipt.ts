export interface CommandReceipt {
  id: string;
  version: number;
  workflowStatus: string;
  resultRefs: Array<{ documentType: string; documentId: string }>;
  decisionId?: string;
}

export function refOf(result: CommandReceipt, documentType: 'goods_receipts' | 'custody_receipts') {
  return result.resultRefs?.find(ref => ref.documentType === documentType)?.documentId;
}

export function uncertainCommand(error: unknown) {
  if (!error || typeof error !== 'object' || !('status' in error)) return true;
  if (typeof error.status === 'number') return error.status >= 500;
  return !('originalStatus' in error) || typeof error.originalStatus !== 'number' || error.originalStatus >= 500;
}

export function commandError(error: unknown, fallback: string) {
  if (error && typeof error === 'object' && 'data' in error && error.data && typeof error.data === 'object'
    && 'message' in error.data && typeof error.data.message === 'string') return error.data.message;
  return fallback;
}
