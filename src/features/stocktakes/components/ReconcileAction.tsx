import { useState } from 'react';
import { errorText } from '@features/sales-execution';
import { Alert, Button } from '@shared/ui';
import type { Stocktake } from '../api';
import { useStocktakeCommand } from '../commands';
import { coverage } from '../model';

/** Why the counted result cannot be reconciled yet, or `undefined` when every required line has a result. */
export function reconcileBlocker(doc: Stocktake): string | undefined {
  const progress = coverage(doc);
  if (progress.missing > 0) return `Còn ${progress.missing} mục chưa đếm; cần đủ kết quả (kể cả vị trí trống xác nhận bằng 0) mới đối chiếu được.`;
  const waiting = (doc.header.recountLines ?? []).filter(row => (doc.lines.find(line => line.snapshotId === row.snapshotId)?.attemptCount ?? 0) <= row.afterAttemptNo).length;
  return waiting ? `Còn ${waiting} dòng được yêu cầu đếm lại chưa có kết quả mới.` : undefined;
}

/** Counter hands the counted result over to the Owner. Posts no stock and releases no lock. */
export function ReconcileAction({ doc }: { doc: Stocktake }) {
  const command = useStocktakeCommand();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const blocker = reconcileBlocker(doc);
  if (blocker) return <Alert type="warning" showIcon message={blocker}/>;
  return <div className="space-y-4">
    {error && <Alert type="error" showIcon message={error}/>}
    <Alert type="info" showIcon message="Sau khi đối chiếu, phiếu chuyển cho Chủ cửa hàng duyệt chênh lệch hoặc yêu cầu đếm lại. Tồn kho chưa thay đổi và các vị trí vẫn bị khóa."/>
    <Button loading={busy} onClick={async () => {
      setError('');
      setBusy(true);
      try { await command.run(`/stocktakes/${doc.id}/reconcile`, {}, doc.version); } catch (cause) { setError(errorText(cause)); } finally { setBusy(false); }
    }}>Đối chiếu phạm vi</Button>
  </div>;
}
