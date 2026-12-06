import type { TransferLine } from './api';
import { packagingLabel } from '@shared/lib/packagingLabel';
import { lineBaseUnit, linePackSize } from './TransferReviewLines';

/** Pieces per pack for a line: the request's own pack size, else a known size (e.g. the only batch carton size). */
export const packSizeOf = (line: TransferLine, fallback?: string | number) => {
  const size = linePackSize(line) ?? (fallback == null ? undefined : String(fallback));
  return size && Number(size) > 1 ? size : undefined;
};

/** Pack label used in transfer screens: "20 Hộp", or "20 Hộp 3 Viên" when it does not divide evenly (30/11/2026). */
export function packText(value: string | null | undefined, line: TransferLine, fallback?: string | number, packagingName = 'Hộp') {
  if (value == null) return '—';
  const per = Number(packSizeOf(line, fallback));
  const qty = Number(value);
  if (!per || !Number.isFinite(qty)) return `${value} ${lineBaseUnit(line)}`;
  const packs = Math.floor(qty / per), rest = Number((qty - packs * per).toFixed(6));
  const unit = packagingLabel(line.enteredUnit && line.enteredUnit !== line.baseUnit ? line.enteredUnit : packagingName);
  if (!rest) return `${packs} ${unit}`;
  return packs ? `${packs} ${unit} ${rest} ${lineBaseUnit(line)}` : `${rest} ${lineBaseUnit(line)}`;
}

/** Table cell for a quantity: packs (e.g. 30 Hộp) on top, base pieces (180 Viên) in small text below (30/11/2026). */
export function stackedQuantity(value: string | null | undefined, line: TransferLine, className: string, fallback?: string | number, packagingName = 'Hộp') {
  if (value == null) return <span className={className}>—</span>;
  if (!packSizeOf(line, fallback)) return <span className={className}>{`${value} ${lineBaseUnit(line)}`}</span>;
  return (
    <div className={className}>
      <div>{packText(value, line, fallback, packagingName)}</div>
      <div className="text-xs font-normal text-text-secondary">{`${value} ${lineBaseUnit(line)}`}</div>
    </div>
  );
}
