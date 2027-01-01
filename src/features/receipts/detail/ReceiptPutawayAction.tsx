import { useAccessibleHref } from '@app/useAccessibleHref';
import { Button } from '@shared/ui';

export function ReceiptPutawayAction({ id, taskId, mayOpen }: { id: string; taskId?: string; mayOpen?: boolean }) {
  const accessibleHref = useAccessibleHref();
  const path = taskId ? '/transfer-tasks/' + encodeURIComponent(taskId) : '/receipts/' + encodeURIComponent(id) + '/putaway';
  const href = accessibleHref(path);
  if (!href || (!taskId && !mayOpen)) return null;
  return <Button variant="outline" to={href}>{taskId ? 'Cất hàng' : 'Mở lệnh cất hàng'}</Button>;
}
