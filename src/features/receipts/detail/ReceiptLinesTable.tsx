import { Table, Tag } from '@shared/ui';
import { formatQuantity } from '@shared/lib/format';
import type { ReceiptLineItem } from '../api/receiptsApi';
import { getQualityTag } from './utils';

export function ReceiptLinesTable({ lines }: { lines: ReceiptLineItem[] }) {
  return <Table<ReceiptLineItem> rowKey={row => row._id ?? row.id ?? String(row.lineNo)} dataSource={lines} pagination={false}
    columns={[
      { title: 'Mặt hàng', render: (_, row) => row.productNameSnapshot ?? row.productSkuSnapshot ?? row.productId },
      { title: 'Số lô', render: (_, row) => row.lotLabelSnapshot ?? row.lotId ?? '—' },
      { title: 'Vị trí nhận', render: (_, row) => row.destinationLocationCode ?? row.destinationLocationId ?? row.details?.receivingLocationId ?? '—' },
      { title: 'Chất lượng', render: (_, row) => {
        const quality = getQualityTag(row.qualityCode ?? row.details?.qualityCode);
        return <Tag color={quality.color} className="text-(length:--font-size-sm) text-text-main!">{quality.label}</Tag>;
      } },
      { title: 'SL cơ bản', align: 'right', render: (_, row) => <span className="tabular-nums">{formatQuantity(row.qtyBase ?? row.enteredQty, row.baseUnitSnapshot)}</span> },
    ]} />;
}
