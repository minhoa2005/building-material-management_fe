import { Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { formatViNumber, summarizeQuantitiesByUnit } from '@shared/lib';
import { ProductSpecificationCell, formatCartons, useProductSpecLookup } from '@shared/components';
import type { ReceiptLineItem } from '../api/receiptsApi';
import { getQualityTag } from './utils';

export function ReceiptLinesTable({ lines }: { lines: ReceiptLineItem[] }) {
  const productLookup = useProductSpecLookup(lines);

  const columns: ColumnsType<ReceiptLineItem> = [
    {
      title: 'STT',
      key: 'lineNo',
      width: 52,
      align: 'center',
      render: (_, row, idx) => (
        <span className="text-(length:--font-size-sm) text-text-secondary tabular-nums font-medium">
          {row.lineNo ?? idx + 1}
        </span>
      ),
    },
    {
      title: 'Tên hàng hoá',
      key: 'product',
      width: 320,
      render: (_, row) => {
        const spec = row.productSpec ?? (row.productId ? productLookup.get(row.productId) : undefined) ?? null;
        return (
          <ProductSpecificationCell
            sku={row.productSkuSnapshot ?? spec?.sku}
            name={row.productNameSnapshot ?? spec?.name}
            productSpec={spec}
            lotSpec={row.lotSpec}
            packagingSnapshot={row.packagingSnapshot}
            baseUnit={row.baseUnitSnapshot || spec?.baseUnit || 'Viên'}
            note={row.note}
            fallbackText={row.productId}
          />
        );
      },
    },
    {
      title: 'Số lô',
      key: 'lot',
      width: 145,
      render: (_, row) => {
        const lotDetails = [
          row.lotSpec?.tone ? `Tone: ${row.lotSpec.tone}` : '',
          row.lotSpec?.calibre ? `Cỡ: ${row.lotSpec.calibre}` : '',
        ].filter(Boolean);
        return (
          <div className="space-y-1">
            <span className="inline-block font-mono text-(length:--font-size-sm) bg-bg-app text-text-secondary px-2 py-0.5 rounded border border-border-divider">
              {row.lotLabelSnapshot ?? row.lotId ?? '—'}
            </span>
            {lotDetails.length > 0 && (
              <div className="text-(length:--font-size-sm) text-text-secondary">{lotDetails.join(' · ')}</div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Vị trí nhận',
      key: 'location',
      width: 135,
      render: (_, row) => {
        const code = row.destinationLocationCode ?? row.destinationLocationId ?? row.details?.receivingLocationId;
        if (!code) return <span className="text-text-secondary">—</span>;
        return (
          <div className="space-y-0.5">
            <span className="font-mono text-(length:--font-size-sm) font-medium text-text-main">{code}</span>
            {row.destinationLocationName && (
              <div className="text-(length:--font-size-sm) text-text-secondary">{row.destinationLocationName}</div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Đơn vị tính',
      key: 'uom',
      width: 115,
      render: (_, row) => {
        const baseUnit = row.baseUnitSnapshot || 'Viên';
        const enteredUnit = row.enteredUnit || row.enteredUomCodeSnapshot || row.packagingSnapshot?.packageUnit || baseUnit;
        const perPackage = row.packagingSnapshot?.baseUnitsPerPackage ?? row.lotSpec?.piecesPerCarton;
        const pkgUnit = row.packagingSnapshot?.packageUnit || 'Thùng';
        return (
          <div className="space-y-0.5">
            <div className="font-medium text-text-main text-(length:--font-size-md)">{enteredUnit}</div>
            {perPackage != null && Number(perPackage) > 0 && (
              <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                ({formatViNumber(perPackage)} {baseUnit}/{pkgUnit})
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Số lượng',
      key: 'qty',
      align: 'right',
      width: 180,
      render: (_, row) => {
        const baseQty = row.qtyBase ?? row.enteredQty;
        const baseUnit = row.baseUnitSnapshot || 'Viên';
        const enteredUnit = row.enteredUnit || row.enteredUomCodeSnapshot || row.packagingSnapshot?.packageUnit || baseUnit;
        const perPackage = row.packagingSnapshot?.baseUnitsPerPackage ?? row.lotSpec?.piecesPerCarton;
        const pkgUnit = row.packagingSnapshot?.packageUnit || 'Thùng';
        return (
          <div className="text-right space-y-0.5">
            <div className="tabular-nums font-semibold text-text-main text-(length:--font-size-md)">
              {formatViNumber(baseQty)} {baseUnit}
            </div>
            {perPackage != null && Number(perPackage) > 0 && row.qtyBase != null && (
              <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                {formatCartons(row.qtyBase, perPackage, baseUnit, pkgUnit)}
              </div>
            )}
            {row.enteredQty !== undefined && (row.enteredQty !== baseQty || enteredUnit !== baseUnit) && (
              <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                {formatViNumber(row.enteredQty)} {enteredUnit} (chứng từ)
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Chất lượng',
      key: 'quality',
      align: 'center',
      width: 115,
      render: (_, row) => {
        const quality = getQualityTag(row.qualityCode ?? row.details?.qualityCode);
        return (
          <Tag color={quality.color} className="text-(length:--font-size-sm) text-text-main!">
            {quality.label}
          </Tag>
        );
      },
    },
  ];

  const baseUnitTotals = summarizeQuantitiesByUnit(
    lines.map((row) => ({
      qty: row.qtyBase ?? row.enteredQty,
      unit: row.baseUnitSnapshot || 'Viên',
    })),
  );

  return (
    <Table<ReceiptLineItem>
      rowKey={(row) => row._id ?? row.id ?? String(row.lineNo)}
      dataSource={lines}
      pagination={false}
      scroll={{ x: 'max-content' }}
      size="middle"
      columns={columns}
      summary={
        lines.length > 0
          ? () => (
              <Table.Summary fixed>
                <Table.Summary.Row className="bg-bg-app font-semibold">
                  <Table.Summary.Cell index={0} colSpan={5}>
                    <span className="text-text-main text-(length:--font-size-md)">
                      Tổng cộng ({lines.length} dòng hàng)
                    </span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={5} align="right">
                    <span className="tabular-nums text-text-main text-(length:--font-size-md)">
                      {baseUnitTotals.map((t) => `${formatViNumber(t.total)} ${t.unit}`).join(' · ')}
                    </span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={6} />
                </Table.Summary.Row>
              </Table.Summary>
            )
          : undefined
      }
    />
  );
}
