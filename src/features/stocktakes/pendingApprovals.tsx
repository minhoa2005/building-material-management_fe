import { BellOutlined } from '@ant-design/icons';
import { Badge, Button } from '@shared/ui';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { useResolutionPlanListQuery } from './resolutionApi';

/** Number of stocktake resolution plans waiting for approval; 0 for users who cannot approve. */
export function usePendingResolutionCount(): number {
  // The list endpoint requires stock_adjustment:read; approving alone would poll into a 403.
  const canApprove = useHasPermission('stock_adjustment:approve');
  const canReadPlans = useHasPermission('stock_adjustment:read');
  const canReview = canApprove && canReadPlans;
  const q = useResolutionPlanListQuery({ page: 1, status: 'PENDING_APPROVAL', limit: 1 }, { skip: !canReview, pollingInterval: 60_000 });
  return canReview ? q.data?.total ?? 0 : 0;
}

/** Header notice for approvers: links to the adjustment requests while any plan waits for a decision. */
export function PendingApprovalsLink() {
  const pending = usePendingResolutionCount();
  if (!pending) return null;
  return <Button type="link" to="/adjustments" icon={<Badge count={pending} size="small"><BellOutlined/></Badge>}
    aria-label={`Chờ duyệt kiểm kê: ${pending} phương án`}>Chờ duyệt kiểm kê</Button>;
}
