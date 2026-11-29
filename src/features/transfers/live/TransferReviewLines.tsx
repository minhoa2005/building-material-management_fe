import { Alert, Input, Table, Tag } from '@shared/ui';
import { compareDecimal, isNonNegativeDecimal } from '@shared/lib/decimal';
import type { TransferDetail, TransferLine } from './api';
import { formatDayVi } from '@shared/lib/format';

export type ApprovedQuantities = Record<string, string>;

/** Quantity actually approved for a line: the reviewer's edit, else the requested quantity. */
export const approvedFor = (line: TransferLine, edits: ApprovedQuantities) => edits[line.id]?.trim() || line.qtyBase;

/** Returns a message when any edited quantity is unusable, otherwise ''. */
export function reviewLinesError(transfer: TransferDetail, edits: ApprovedQuantities) {
  let any = false;
  for (const line of transfer.lines) {
    const value = approvedFor(line, edits);
    if (!isNonNegativeDecimal(value)) return `Lượng duyệt của ${line.productName} không hợp lệ.`;
    if (compareDecimal(value, line.qtyBase) > 0) return `Lượng duyệt của ${line.productName} vượt lượng yêu cầu.`;
    const check = transfer.stockCheck?.find((row) => row.lineId === line.id);
    if (check && compareDecimal(value, check.sourceFreeQtyBase) > 0) return `${line.productName} chỉ còn ${check.sourceFreeQtyBase} ${line.baseUnit ?? ''} khả dụng tại kho nguồn.`;
    if (compareDecimal(value, '0') > 0) any = true;
  }
  return any ? '' : 'Cần duyệt ít nhất một dòng có số lượng lớn hơn 0, hoặc chọn Từ chối.';
}

export function TransferReviewLines({ transfer, edits, onChange, disabled }: {
  transfer: TransferDetail; edits: ApprovedQuantities; onChange: (value: ApprovedQuantities) => void; disabled?: boolean;
}) {
  const error = reviewLinesError(transfer, edits);
  return (
    <div className="space-y-3">
      {transfer.neededOn && <p className="m-0 text-sm text-text-main">Cần hàng trước: <strong>{formatDayVi(transfer.neededOn)}</strong></p>}
      <Table<TransferLine>
        size="small"
        rowKey="id"
        dataSource={transfer.lines}
        pagination={false}
        scroll={{ x: 'max-content' }}
        columns={[
          { title: 'Sản phẩm', render: (_, row) => <div>{row.productName}{row.lotLabel && <div className="text-xs text-text-muted">Lô {row.lotLabel}</div>}</div> },
          { title: 'Yêu cầu', align: 'right', render: (_, row) => `${row.qtyBase} ${row.baseUnit ?? ''}` },
          { title: 'Tồn khả dụng kho nguồn', render: (_, row) => {
            const check = transfer.stockCheck?.find((item) => item.lineId === row.id);
            if (!check) return '—';
            const short = compareDecimal(check.sourceFreeQtyBase, row.qtyBase) < 0;
            return (
              <div className="text-sm tabular-nums">
                <Tag color={short ? 'red' : 'green'}>{check.sourceFreeQtyBase} {row.baseUnit}</Tag>
                {!row.lotId && check.sourceLots.length > 1 && <ul className="m-0 mt-1 list-none p-0 text-xs text-text-muted">{check.sourceLots.map((lot) => <li key={lot.lotId}>Lô {lot.lotLabel}: {lot.freeQtyBase}</li>)}</ul>}
              </div>
            );
          } },
          { title: 'Tồn kho đích', align: 'right', render: (_, row) => { const check = transfer.stockCheck?.find((item) => item.lineId === row.id); return check ? `${check.destinationQtyBase} ${row.baseUnit ?? ''}` : '—'; } },
          { title: 'Lượng duyệt', render: (_, row) => (
            <Input aria-label={`Lượng duyệt ${row.productName}`} inputMode="decimal" className="w-32" disabled={disabled} value={edits[row.id] ?? row.qtyBase}
              onChange={(event) => onChange({ ...edits, [row.id]: event.target.value })} />
          ) },
        ]}
      />
      {error && <Alert type="warning" title={error} />}
    </div>
  );
}
