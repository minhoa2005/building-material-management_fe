import { useState } from 'react';
import { errorText } from '@shared/lib/documentError';
import { Alert, Button } from '@shared/ui';
import type { Stocktake } from '../api';
import { useStocktakeCommand } from '../commands';
import { coverage, missingReason } from '../model';

/** Why the counted result cannot be reconciled yet, or `undefined` when every required line has a result. */
export function reconcileBlocker(doc: Stocktake): string | undefined {
  const progress = coverage(doc);
  if (progress.missing > 0) return `Còn ${progress.missing} mục chưa đếm; cần đủ kết quả (kể cả vị trí trống xác nhận bằng 0) mới đối chiếu được.`;
  const waiting = (doc.header.recountLines ?? []).filter(row => (doc.lines.find(line => line.snapshotId === row.snapshotId)?.attemptCount ?? 0) <= row.afterAttemptNo).length;
  if (waiting) return `Còn ${waiting} dòng được yêu cầu đếm lại chưa có kết quả mới.`;
  const unexplained = doc.lines.filter(missingReason).length;
  return unexplained ? `Còn ${unexplained} dòng chênh lệch chưa chọn lý do; chọn lý do ở cột Chênh lệch trước khi gửi kết quả.` : undefined;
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
    <Alert type="info" showIcon message="Gửi kết quả đếm cho Chủ cửa hàng. Tồn kho chưa thay đổi và các vị trí vẫn bị khóa cho tới khi Chủ cửa hàng chốt phiếu."/>
    <Button loading={busy} onClick={async () => {
      setError('');
      setBusy(true);
      try { await command.run(`/stocktakes/${doc.id}/reconcile`, {}, doc.version); } catch (cause) { setError(errorText(cause)); } finally { setBusy(false); }
    }}>Gửi kết quả cho chủ cửa hàng</Button>
  </div>;
}
