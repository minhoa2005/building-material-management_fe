import { Quantity } from './LineCells';
import { stocktakeTime } from './StocktakeOverview';
import type { StocktakeLine } from '../api';
import { reasonLabels, unitOf } from '../model';

/** Compact history of one line: every count attempt, the Owner's recount request and the settlement. */
export function LineHistory({ line }: { line: StocktakeLine }) {
  const unit = unitOf(line);
  return <ul className="min-w-0 space-y-1 text-sm leading-normal" aria-label="Lịch sử đếm của dòng">
    {line.attempts.map(attempt => <li key={attempt.countId} className="break-words">
      Lần {attempt.attemptNo}: <Quantity value={attempt.countedQtyBase} unit={unitOf(attempt) ?? unit}/> · {stocktakeTime(attempt.countedAt)}
      {attempt.recountReason ? ` · ${attempt.recountReason}` : ''}
    </li>)}
    {line.recount && <li className="break-words">Yêu cầu đếm lại sau lần {line.recount.afterAttemptNo}{line.recount.note ? `: ${line.recount.note}` : ''}</li>}
    {line.settlement && <li className="break-words">
      Đã duyệt {stocktakeTime(line.settlement.settledAt)} · {line.settlement.outcome === 'POSTED' ? <>ghi tồn <Quantity value={line.settlement.deltaQtyBase} unit={unitOf(line.settlement) ?? unit} signed/></> : 'khớp sổ, không ghi tồn'}
      {line.settlement.reasonCode ? ` · ${reasonLabels[line.settlement.reasonCode] ?? line.settlement.reasonCode}` : ''}{line.settlement.reasonNote ? `: ${line.settlement.reasonNote}` : ''}
    </li>}
  </ul>;
}
