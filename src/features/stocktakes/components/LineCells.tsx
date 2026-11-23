import { Tag } from '@shared/ui';
import { formatQuantity } from '@shared/lib/format';
import type { StocktakeLine } from '../api';
import { isZeroDecimal } from '../decimal';
import { lineStatusLabels, ownerLabels, qualityLabels, unitOf } from '../model';

/** Quantity with its unit, right-aligned digits (tabular figures). */
export function Quantity({ value, unit, signed }: { value?: string | null; unit?: string; signed?: boolean }) {
  return <span className="whitespace-nowrap tabular-nums">{formatQuantity(value, unit, { signed })}</span>;
}

type StockKind = { qualityStatus: string; ownerType: string; ownerName?: string | null };

/** Quality/owner tags, only when the stock is not the ordinary good store stock (nothing for GOOD + STORE). */
export function StockKindTags({ qualityStatus, ownerType, ownerName }: StockKind) {
  const owner = ownerLabels[ownerType] ?? ownerType;
  return <>
    {qualityStatus !== 'GOOD' && <Tag>{qualityLabels[qualityStatus] ?? qualityStatus}</Tag>}
    {ownerType !== 'STORE' && <Tag>{ownerName ? `${owner} · ${ownerName}` : owner}</Tag>}
  </>;
}

/** SKU and name of a line; quality/owner are only spelled out when they are not the ordinary good store stock. */
export function ProductCell({ line }: { line: StocktakeLine }) {
  return <div className="min-w-0 max-w-56 space-y-1">
    <div className="break-words"><strong>{line.sku ?? 'Chưa có mã'}</strong> · {line.productName ?? 'Chưa có tên'}</div>
    <div className="flex flex-wrap gap-1">
      {line.origin === 'DISCOVERED' && <Tag color="warning">Phát hiện ngoài sổ</Tag>}
      <StockKindTags qualityStatus={line.qualityStatus} ownerType={line.ownerType}/>
    </div>
  </div>;
}

/** Difference of a line: signed quantity with unit, or "Khớp" when equal. `diff` is `null` until counted. */
export function DifferenceCell({ diff, unit }: { diff: string | null; unit?: string }) {
  if (diff === null) return <span className="text-text-secondary">—</span>;
  if (isZeroDecimal(diff)) return <Tag color="success">Khớp</Tag>;
  return <span className={diff.startsWith('-') ? 'text-text-danger' : ''}><Quantity value={diff} unit={unit} signed/></span>;
}

const statusColor: Record<StocktakeLine['status'], string | undefined> = {
  NOT_COUNTED: undefined, MATCHED: 'success', DIFFERENCE: 'warning', RECOUNT_REQUESTED: 'processing', SETTLED: 'success',
};

export function LineStatusTag({ line }: { line: StocktakeLine }) {
  const settled = line.settlement;
  const text = settled ? `${lineStatusLabels.SETTLED} · ${settled.outcome === 'POSTED' ? 'đã ghi tồn' : 'khớp sổ'}` : lineStatusLabels[line.status];
  return <Tag color={statusColor[line.status]}>{text}</Tag>;
}

export { unitOf };
