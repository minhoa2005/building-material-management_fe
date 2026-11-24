import { BellOutlined } from '@ant-design/icons';
import { Badge, Button } from '@shared/ui';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { useStocktakeListQuery } from './api';

/** Number of stocktake slips waiting for the Owner to approve differences or recount; 0 for users who cannot approve. */
export function usePendingReconciliationCount(): number {
  const canApprove = useHasPermission('stock_adjustment:post');
  // The slip list requires stocktake:read; approving alone would poll into a 403.
  const canRead = useHasPermission('stocktake:read');
  const canReview = canApprove && canRead;
  const q = useStocktakeListQuery({ page: 1, status: 'RECONCILING' }, { skip: !canReview, pollingInterval: 60_000 });
  return canReview ? q.data?.total ?? 0 : 0;
}

/** Header notice for the Owner: links to the slips that are reconciled and wait for a decision. */
export function PendingApprovalsLink() {
  const pending = usePendingReconciliationCount();
  if (!pending) return null;
  return <Button type="link" to="/stocktakes?status=RECONCILING" icon={<Badge count={pending} size="small"><BellOutlined/></Badge>}
    aria-label={`Chờ duyệt chênh lệch kiểm kho: ${pending} phiếu`}>Chờ duyệt chênh lệch kiểm kho</Button>;
}
