import { packagingLabel } from '@shared/lib/packagingLabel';
import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { exactOrZero } from '@shared/lib/exactDecimal';
import { Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { formatQuantity, summarizeQuantitiesByUnit } from '@shared/lib';
import { ProductSpecificationCell, formatCartons, useProductSpecLookup } from '@shared/components';
import type { ReceiptLineItem } from '@shared/types/receipts/receipt.types';
import { getQualityTag } from './utils';

export function ReceiptLinesTable({ lines, customerReturn }: { lines: ReceiptLineItem[]; customerReturn?: boolean }) {
  const {name: packagingName} = usePackagingUnit();
  const productLookup = useProductSpecLookup(lines);
  const getProductSpec = (row: ReceiptLineItem) => row.productSpec ?? productLookup.get(row.productId);
  const getBaseUnit = (row: ReceiptLineItem) => row.baseUnitSnapshot?.trim() || getProductSpec(row)?.baseUnit?.trim();
  const getEnteredUnit = (row: ReceiptLineItem) => (
    row.enteredUnit?.trim() || row.enteredUomCodeSnapshot?.trim() || row.packagingSnapshot?.packageUnit?.trim() || getBaseUnit(row)
  );
  const getQuantity = (row: ReceiptLineItem) => row.qtyBase != null
    ? { qty: row.qtyBase, unit: getBaseUnit(row) }
    : { qty: row.enteredQty, unit: getEnteredUnit(row) };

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
        const spec = getProductSpec(row);
        return (
          <ProductSpecificationCell
            sku={row.productSkuSnapshot ?? spec?.sku}
            name={row.productNameSnapshot ?? spec?.name}
            productSpec={spec}
            lotSpec={row.lotSpec}
            packagingSnapshot={row.packagingSnapshot}
            baseUnit={getBaseUnit(row)}
            note={row.note}
            fallbackText={row.productId}
            showThumbnail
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
            <span className="inline-block font-mono text-(length:--font-size-sm) bg-bg-app text-text-secondary px-2 py-0.5 rounded-sm border border-border-divider">
              {row.lotLabelSnapshot ?? row.lotId ?? '—'}
            </span>
            {lotDetails.length > 0 && (
              <div className="text-(length:--font-size-sm) text-text-secondary">{lotDetails.join(', ')}</div>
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
        const baseUnit = getBaseUnit(row);
        const enteredUnit = customerReturn ? baseUnit : getEnteredUnit(row);
        const perPackage = row.packagingSnapshot?.baseUnitsPerPackage ?? row.lotSpec?.piecesPerCarton;
        const pkgUnit = packagingLabel(customerReturn ? packagingName : row.packagingSnapshot?.packageUnit || packagingName);
        return (
          <div className="space-y-0.5">
            <div className="font-medium text-text-main text-(length:--font-size-md)">{enteredUnit || '(thiếu ĐVT)'}</div>
            {baseUnit && perPackage != null && exactOrZero(perPackage).gt(0) && (
              <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                ({formatQuantity(perPackage, baseUnit)}/{pkgUnit})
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
        const { qty, unit } = getQuantity(row);
        const baseUnit = getBaseUnit(row);
        const enteredUnit = getEnteredUnit(row);
        const perPackage = row.packagingSnapshot?.baseUnitsPerPackage ?? row.lotSpec?.piecesPerCarton;
        const pkgUnit = packagingLabel(row.packagingSnapshot?.packageUnit || packagingName);
        if (customerReturn) {
          return <span className="tabular-nums font-semibold text-text-main">
            {formatCartons(row.qtyBase ?? undefined, perPackage ?? undefined, baseUnit || 'đơn vị gốc', packagingName)}
          </span>;
        }
        return (
          <div className="text-right space-y-0.5">
            <div className="tabular-nums font-semibold text-text-main text-(length:--font-size-md)">
              {formatQuantity(qty, unit)}
            </div>
            {baseUnit && perPackage != null && exactOrZero(perPackage).gt(0) && row.qtyBase != null && (
              <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                {formatCartons(row.qtyBase, perPackage, baseUnit, pkgUnit)}
              </div>
            )}
            {row.enteredQty !== undefined && (row.enteredQty !== qty || enteredUnit !== unit) && (
              <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                {formatQuantity(row.enteredQty, enteredUnit)} (chứng từ)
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

  const quantityTotals = summarizeQuantitiesByUnit(lines.map(getQuantity).filter(({ unit }) => unit));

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
                      {quantityTotals.map(({ total, unit }) => formatQuantity(total, unit)).join(', ') || '—'}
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
