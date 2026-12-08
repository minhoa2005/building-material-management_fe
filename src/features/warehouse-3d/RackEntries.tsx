import { formatQuantity } from '@shared/lib/format';
import { useUnitName } from '@shared/lib/useUnitName';
import { ownerLabels, qualityLabels } from '@features/stocktakes/model';
import type { RackContents } from '../warehouse-stock/api';

/**
 * 09/12/2026 (phase 5A): every balance held in a location, not only the first lot. Each row shows SKU,
 * product, lot, quality, owner and quantity; the list folds so a cell with many lots stays readable.
 */
export function RackEntries({ contents, packaging, open = true }: { contents: RackContents; packaging: string; open?: boolean }) {
  const unitName = useUnitName();
  const entries = contents.entries ?? [];
  if (!entries.length) return null;
  return <details className="design-disclosure" open={open}>
    <summary>Hàng trong ô ({entries.length} dòng tồn)</summary>
    <ul className="m-0 list-none space-y-2 p-0">
      {entries.map(row => <li key={row.balanceId} className="border-b border-border-divider pb-2">
        <strong>{row.sku ?? '—'}</strong> · {row.productName ?? 'Không còn trong danh mục'}
        <div className="text-sm text-text-secondary">
          Lô {row.lot ?? '—'} · {qualityLabels[row.qualityStatus ?? ''] ?? row.qualityStatus ?? '—'}
          {row.ownerType && row.ownerType !== 'STORE' && <> · {ownerLabels[row.ownerType] ?? row.ownerType}{row.ownerName ? ` ${row.ownerName}` : ''}</>}
        </div>
        <div className="tabular-nums">{formatQuantity(row.quantityBase, unitName(row.baseUnit))}
          {row.cartons > 0 && <span className="text-sm text-text-secondary"> · {row.cartons} {packaging} nguyên</span>}</div>
      </li>)}
    </ul>
  </details>;
}
