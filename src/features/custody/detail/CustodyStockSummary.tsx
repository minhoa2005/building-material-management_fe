import { formatQuantity } from '@shared/lib/format';
import { formatCartons } from '@shared/components';
import type { ReceivingDocumentLine } from '@shared/types/receiving/receiving.types';

export function CustodyStockSummary({ line, unit, returnFlow }: { line: ReceivingDocumentLine; unit?: string | null; returnFlow?: boolean }) {
  if (line.custodyBalanceQty == null) return null;
  const baseUnit = unit || line.baseUnitSnapshot || line.productSpec?.baseUnit;
  const cartonSize = line.packagingSnapshot?.baseUnitsPerPackage ?? line.lotSpec?.piecesPerCarton ?? undefined;
  const quantity = (value: string | undefined) => returnFlow
    ? formatCartons(value, cartonSize, baseUnit || 'đơn vị gốc')
    : formatQuantity(value, baseUnit);
  return <dl aria-label="Số lượng tạm giữ" className="space-y-1 text-left text-sm tabular-nums">
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <dt className="text-text-secondary">Đã nhận</dt><dd>{quantity(line.qtyBase)}</dd>
    </div>
    {line.custodyStocktakeDeltaQty && line.custodyStocktakeDeltaQty !== '0' && <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <dt className="text-text-secondary">Điều chỉnh kiểm kê</dt><dd>{formatQuantity(line.custodyStocktakeDeltaQty, baseUnit, { signed: true })}</dd>
    </div>}
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <dt className="text-text-secondary">Tồn tại vị trí</dt><dd>{quantity(line.custodyBalanceQty)}</dd>
    </div>
    {line.returnAvailableQty != null && <div className="flex flex-wrap items-baseline justify-between gap-x-3 font-semibold text-text-main">
      <dt>Còn được trả</dt><dd>{quantity(line.returnAvailableQty)}</dd>
    </div>}
  </dl>;
}
