import { CartonQtyInput, formatCartons } from '@shared/components';
import { compareDecimal, isNonNegativeDecimal } from '@shared/lib/decimal';
import type { TransferDetail, TransferLine } from './api';

export type ApprovedQuantities = Record<string, string>;

/** Quantity the reviewer typed for a line ('' while not filled in). */
export const approvedFor = (line: TransferLine, edits: ApprovedQuantities) => edits[line.id]?.trim() ?? '';

/** Base unit label of a line, matching the rest of the transfer page. */
export const lineBaseUnit = (line: TransferLine) =>
  line.baseUnit || (line.baseUnitsPerUnit === '1' && line.enteredUnit) || 'đơn vị gốc';

/** Pieces per pack when the line was requested in packs (e.g. Thùng), otherwise undefined. */
export const linePackSize = (line: TransferLine) =>
  line.enteredUnit && line.enteredUnit !== line.baseUnit && Number(line.baseUnitsPerUnit) > 1 ? line.baseUnitsPerUnit : undefined;

/** Source free stock in packs (e.g. 31 Thùng), since the approved quantity is entered in packs (01/12/2026). */
export const sourceFreeLabel = (line: TransferLine, freeQtyBase: string) =>
  formatCartons(freeQtyBase, linePackSize(line), lineBaseUnit(line), line.enteredUnit || undefined);

/**
 * Returns a message when the approval cannot be sent, otherwise ''. Every line needs a typed quantity
 * (0 declines that line) since 30/11/2026: the owner must enter the approved amount before pressing Duyệt.
 */
export function reviewLinesError(transfer: TransferDetail, edits: ApprovedQuantities) {
  let any = false;
  for (const line of transfer.lines) {
    const value = approvedFor(line, edits);
    if (!value) return `Nhập số lượng duyệt cho ${line.productName} trước khi duyệt.`;
    if (!isNonNegativeDecimal(value)) return `Lượng duyệt của ${line.productName} không hợp lệ.`;
    if (compareDecimal(value, line.qtyBase) > 0) return `Lượng duyệt của ${line.productName} vượt lượng yêu cầu.`;
    const check = transfer.stockCheck?.find((row) => row.lineId === line.id);
    if (check && compareDecimal(value, check.sourceFreeQtyBase) > 0) return `${line.productName} chỉ còn ${sourceFreeLabel(line, check.sourceFreeQtyBase)} khả dụng tại kho nguồn.`;
    if (compareDecimal(value, '0') > 0) any = true;
  }
  return any ? '' : 'Cần duyệt ít nhất một dòng có số lượng lớn hơn 0, hoặc chọn Từ chối.';
}

/** Approved-quantity entry shown in the "SL duyệt" column while the owner reviews the request; packs only (30/11/2026). */
export function ApprovalQtyCell({ transfer, line, edits, onChange, disabled, invalid }: {
  transfer: TransferDetail; line: TransferLine; edits: ApprovedQuantities; onChange: (value: ApprovedQuantities) => void;
  disabled?: boolean; invalid?: boolean;
}) {
  const check = transfer.stockCheck?.find((row) => row.lineId === line.id);
  const short = check && compareDecimal(check.sourceFreeQtyBase, line.qtyBase) < 0;
  return (
    <div className="flex flex-col items-end gap-1">
      <CartonQtyInput
        value={edits[line.id] ?? ''}
        perCarton={linePackSize(line)}
        cartonOnly
        cartonUnit={line.enteredUnit || undefined}
        baseUnit={lineBaseUnit(line)}
        label={`Lượng duyệt ${line.productName}`}
        disabled={disabled}
        invalid={invalid}
        onChange={(value) => onChange({ ...edits, [line.id]: value })}
      />
      {check && (
        <span className={`text-xs tabular-nums ${short ? 'text-text-danger' : 'text-text-secondary'}`}>
          Khả dụng kho nguồn: {sourceFreeLabel(line, check.sourceFreeQtyBase)}
        </span>
      )}
    </div>
  );
}
