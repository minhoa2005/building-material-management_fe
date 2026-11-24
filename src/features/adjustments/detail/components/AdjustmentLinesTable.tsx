import { useMemo } from 'react';
import { Table, Tag, type ColumnsType } from '@shared/ui';
import { actionLabels, isNegativeDecimal, isZeroDecimal, qualityLabels, reasonLabels } from '@features/stocktakes';
import type { ResolutionLine, ResolutionSnapshot } from '../../resolutionApi';
import { UNAVAILABLE } from '../../format';
import type { DetailLabels } from '../detailLabels';

type Props = { lines: ResolutionLine[]; snapshots: ResolutionSnapshot[]; labels: DetailLabels };

const quantity = (value: string, unit?: string | null) => <span className="tabular-nums">{value}{unit ? ` ${unit}` : ''}</span>;

function differenceCell(value: string, unit?: string | null) {
  const status = isZeroDecimal(value) ? 'Khớp' : isNegativeDecimal(value) ? 'Thiếu so với sổ' : 'Thừa so với sổ';
  return <div className="space-y-1">
    <div className="tabular-nums font-medium">{isZeroDecimal(value) || isNegativeDecimal(value) ? value : `+${value}`}{unit ? ` ${unit}` : ''}</div>
    <Tag>{status}</Tag>
  </div>;
}

export function AdjustmentLinesTable({ lines, snapshots, labels }: Props) {
  const columns = useMemo<ColumnsType<ResolutionLine>>(() => {
    const snapshotById = new Map(snapshots.map(s => [s.id, s]));
    const handling = (line: ResolutionLine) => {
      const { actionKind, deltaQty } = line.details;
      const from = line.fromSnapshotId ? snapshotById.get(line.fromSnapshotId) : undefined;
      const to = line.toSnapshotId ? snapshotById.get(line.toSnapshotId) : undefined;
      let detail: string;
      if (actionKind === 'DELTA') detail = deltaQty ? `${deltaQty.startsWith('-') ? 'Giảm' : 'Tăng'} ${deltaQty.replace('-', '')}` : UNAVAILABLE;
      // Broken tiles moved to a damaged group the plan created: that group has no snapshot.
      else if (actionKind === 'RECLASS' && from && !to && line.details.reasonCode === 'DAMAGED') detail = `${qualityLabels[from.qualityStatus ?? ''] ?? from.qualityStatus} → ${qualityLabels.DAMAGED} (cùng vị trí)`;
      else if (actionKind === 'RECLASS') detail = from && to ? `${qualityLabels[from.qualityStatus ?? ''] ?? from.qualityStatus} → ${qualityLabels[to.qualityStatus ?? ''] ?? to.qualityStatus}` : UNAVAILABLE;
      else detail = from && to ? `${labels.location(from.locationId)} → ${labels.location(to.locationId)}` : UNAVAILABLE;
      return <div className="space-y-1"><div>{actionLabels[actionKind] ?? actionKind}</div><div className="text-sm text-text-secondary">{detail}</div></div>;
    };
    return [
      { title: 'Sản phẩm / lô', key: 'product', render: (_: unknown, l) => <div className="space-y-1">
        <div className="font-medium">{l.productNameSnapshot}</div>
        <div className="text-sm text-text-secondary">{l.lotId ? labels.lot(l.lotId) : 'Không gắn lô'}</div>
      </div> },
      { title: 'Vị trí · chất lượng', key: 'location', render: (_: unknown, l) => l.variance
        ? <div className="space-y-1"><div>{labels.location(l.variance.locationId)}</div><div className="text-sm text-text-secondary">{qualityLabels[l.variance.qualityStatus] ?? l.variance.qualityStatus}</div></div>
        : UNAVAILABLE },
      { title: 'Lý do', key: 'reason', render: (_: unknown, l) => <div className="space-y-1">
        <div className="font-medium">{l.details.reasonCode ? reasonLabels[l.details.reasonCode] ?? l.details.reasonCode : 'Chưa ghi lý do'}</div>
        {l.details.reasonNote && <div className="text-sm text-text-secondary">{l.details.reasonNote}</div>}
      </div> },
      { title: 'Cách xử lý', key: 'action', render: (_: unknown, l) => handling(l) },
      { title: 'Số sổ (đã chốt)', key: 'book', align: 'right', render: (_: unknown, l) => l.variance ? quantity(l.variance.bookQtyBase, l.variance.baseUnit ?? l.baseUnitSnapshot) : UNAVAILABLE },
      { title: 'Số đếm (được chọn)', key: 'counted', align: 'right', render: (_: unknown, l) => l.variance ? quantity(l.variance.countedQtyBase, l.variance.baseUnit ?? l.baseUnitSnapshot) : UNAVAILABLE },
      { title: 'Chênh lệch', key: 'difference', align: 'right', render: (_: unknown, l) => l.variance ? differenceCell(l.variance.differenceBase, l.variance.baseUnit ?? l.baseUnitSnapshot) : UNAVAILABLE },
      { title: 'Xử lý / đã ghi nhận', key: 'qty', align: 'right', render: (_: unknown, l) => <div className="space-y-1"><div>{quantity(l.qtyBase, l.baseUnitSnapshot)}</div><div className="text-sm text-text-secondary">Đã ghi nhận {quantity(l.executedQtyBase, l.baseUnitSnapshot)}</div></div> },
    ];
  }, [snapshots, labels]);
  return <Table<ResolutionLine> rowKey="id" dataSource={lines} columns={columns} pagination={false} locale={{ emptyText: 'Phương án chưa có dòng xử lý' }}/>;
}
