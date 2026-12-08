import { exactOrZero } from '@shared/lib/exactDecimal';
import { cartonLabel, useUnitName } from '@shared/lib/useUnitName';
import { formatCartons } from '@shared/components/CartonQtyInput';
import React from 'react';
import { Card, EmptyState, Table, TableSkeleton, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { formatCurrency, sumDecimalValues } from '@shared/lib';
import { useHasPermission, useIsMobile } from '@shared/hooks';
import { ProductSpecificationCell, type ProductSpecInfo } from '@shared/components';
import type { PurchaseOrderDetail, ReceivingSummaryQuantity } from '@shared/types/purchase-orders/purchase-order.types';

export interface PurchaseOrderProgressTableProps {
  order: PurchaseOrderDetail;
  quantities?: ReceivingSummaryQuantity[];
  isLoading?: boolean;
}

interface DisplayLine {
  lineId: string;
  lineNo: number;
  productName: string;
  sku: string | null;
  productSpec: ProductSpecInfo | null;
  packagingSnapshot: { packageUnit?: string | null; baseUnitsPerPackage?: string | null } | null;
  /** Carton unit code of the newest lot in use, when the line has no snapshot. */
  fallbackPackageUnit?: string | null;
  /** Base unit code; shown by its catalogue name. */
  uom: string;
  enteredUnit: string | null;
  note: string | null;
  priceUnit: string | null;
  unitPurchasePrice: string | null;
  lineAmount: string | null;
  /** QĐ-02: pieces per carton from the line snapshot, else the newest lot in use. */
  perCarton: string | number | undefined;
  orderedQty: string;
  receivedQty: string;
  draftCommitmentQty: string;
  outstandingQty: string;
  cancelledQty: string;
  isCompleted: boolean;
  quantityState?: 'KNOWN' | 'INCOMPLETE';
}

export const PurchaseOrderProgressTable: React.FC<PurchaseOrderProgressTableProps> = ({
  order,
  quantities,
  isLoading,
}) => {
  const isMobile = useIsMobile();
  const unitName = useUnitName();
  const canUpdatePo = useHasPermission('purchase_order:update');
  const canDirectPo = useHasPermission('purchase_order:direct');
  const currency = order.currency || 'VND';
  const canSeeFinancials = canUpdatePo || canDirectPo;

  // Merge quantities with order.lines to provide comprehensive progress tracking
  const lines: DisplayLine[] = React.useMemo(() => {
    if (quantities && quantities.length > 0) {
      const lineMap = new Map(order.lines.map((l) => [l.lineId, l]));
      return quantities.map((q, idx) => {
        const line = lineMap.get(q.lineId);
        const snapshot = q.snapshot;
        const spec = snapshot?.productSpec ?? line?.productSpec ?? null;
        const sku =
          (snapshot?.productSkuSnapshot as string | undefined) ||
          spec?.sku ||
          line?.product.sku ||
          null;
        const productName =
          snapshot?.productNameSnapshot ||
          line?.product.name ||
          spec?.name ||
          sku ||
          `Dòng ${idx + 1}`;
        const uom =
          (snapshot?.baseUnitSnapshot as string) ||
          line?.baseUom?.code ||
          line?.baseUom?.name ||
          '—';
        const enteredUnit =
          (snapshot?.enteredUnit as string | undefined) ?? line?.enteredUnit ?? null;
        const orderedQty = q.orderedQtyBase ?? line?.orderedQtyBase ?? '0';
        const receivedQty = q.receivedQtyBase ?? line?.receivedQtyBase ?? '0';
        const draftCommitmentQty = q.openDraftCommitmentQtyBase ?? '0';
        const outstandingQty = q.outstandingQtyBase ?? line?.outstandingQtyBase ?? '0';
        const cancelledQty = q.cancelledQtyBase ?? '0';

        const isCompleted =
          exactOrZero(outstandingQty).lte(0) &&
          exactOrZero(receivedQty).gt(0) &&
          exactOrZero(draftCommitmentQty).lte(0);

        const unitPurchasePrice = canSeeFinancials
          ? ((snapshot?.unitPurchasePrice as string | undefined) ?? line?.unitPurchasePrice ?? null)
          : null;
        const lineAmount = canSeeFinancials
          ? ((snapshot?.lineAmount as string | undefined) ?? line?.lineAmount ?? null)
          : null;

        return {
          lineId: q.lineId,
          lineNo: (snapshot?.lineNo as number) ?? line?.lineNo ?? idx + 1,
          productName,
          sku,
          productSpec: spec,
          packagingSnapshot: snapshot?.packagingSnapshot ?? line?.packagingSnapshot ?? null,
          fallbackPackageUnit: line?.fallbackPackageUnit ?? null,
          uom,
          enteredUnit,
          note: (snapshot?.note as string | null | undefined) ?? line?.note ?? null,
          priceUnit: snapshot?.priceUnit ?? line?.priceUnit ?? null,
          unitPurchasePrice,
          lineAmount,
          perCarton: (snapshot?.packagingSnapshot ?? line?.packagingSnapshot)?.baseUnitsPerPackage
            ?? line?.fallbackPiecesPerCarton ?? undefined,
          orderedQty,
          receivedQty,
          draftCommitmentQty,
          outstandingQty,
          cancelledQty,
          isCompleted,
          quantityState: line?.quantityState,
        };
      });
    }

    // Fallback to order.lines
    return order.lines.map((line, idx) => {
      const orderedQty = line.orderedQtyBase ?? '0';
      const receivedQty = line.receivedQtyBase ?? '0';
      const outstandingQty = line.outstandingQtyBase ?? '0';
      const sku = line.product.sku ?? line.productSpec?.sku ?? null;
      return {
        lineId: line.lineId,
        lineNo: line.lineNo ?? idx + 1,
        productName: line.product.name ?? line.productSpec?.name ?? sku ?? `Dòng ${idx + 1}`,
        sku,
        productSpec: line.productSpec ?? null,
        packagingSnapshot: line.packagingSnapshot ?? null,
        fallbackPackageUnit: line.fallbackPackageUnit ?? null,
        uom: line.baseUom?.code ?? line.baseUom?.name ?? '—',
        enteredUnit: line.enteredUnit ?? null,
        note: line.note ?? null,
        priceUnit: line.priceUnit ?? null,
        unitPurchasePrice: canSeeFinancials ? (line.unitPurchasePrice ?? null) : null,
        lineAmount: canSeeFinancials ? (line.lineAmount ?? null) : null,
        perCarton: line.packagingSnapshot?.baseUnitsPerPackage ?? line.fallbackPiecesPerCarton ?? undefined,
        orderedQty,
        receivedQty,
        draftCommitmentQty: '0',
        outstandingQty,
        cancelledQty: '0',
        isCompleted: exactOrZero(outstandingQty).lte(0) && exactOrZero(receivedQty).gt(0),
        quantityState: line.quantityState,
      };
    });
  }, [order.lines, quantities, canSeeFinancials]);

  const showFinancials =
    canSeeFinancials &&
    lines.some((r) => (r.unitPurchasePrice != null && r.unitPurchasePrice !== '') || (r.lineAmount != null && r.lineAmount !== ''));

  const totalOrderAmount = showFinancials ? sumDecimalValues(lines.map((r) => r.lineAmount)) : '0';

  // QĐ-02: every quantity reads "X Hộp + Y Viên" by catalogue names; without a carton size or name it stays in the base unit.
  const qty = (val: string, r: DisplayLine) =>
    formatCartons(val, r.perCarton, r.uom !== '—' ? unitName(r.uom) : '', cartonLabel(r, unitName) ?? '');

  const renderStatusTag = (r: DisplayLine) => {
    if (r.quantityState === 'INCOMPLETE') {
      return <Tag color="orange" className="m-0 text-(length:--font-size-sm) text-text-main!">Chưa đủ căn cứ</Tag>;
    }
    if (exactOrZero(r.cancelledQty).gt(0) && exactOrZero(r.outstandingQty).lte(0) && exactOrZero(r.draftCommitmentQty).lte(0)) {
      return <Tag color="default" className="m-0 text-(length:--font-size-sm) text-text-main!">Đã chốt thiếu</Tag>;
    }
    if (r.isCompleted) {
      return <Tag color="green" className="m-0 text-(length:--font-size-sm) text-text-main!">Nhập đủ</Tag>;
    }
    if (exactOrZero(r.receivedQty).gt(0)) {
      return <Tag color="gold" className="m-0 text-(length:--font-size-sm) text-text-main!">Nhập 1 phần</Tag>;
    }
    if (exactOrZero(r.draftCommitmentQty).gt(0)) {
      return <Tag color="blue" className="m-0 text-(length:--font-size-sm) text-text-main!">Đang kiểm</Tag>;
    }
    return <Tag color="default" className="m-0 text-(length:--font-size-sm) text-text-main!">Chưa nhận</Tag>;
  };

  const columns: ColumnsType<DisplayLine> = [
    {
      title: 'Tên hàng hoá',
      key: 'product',
      width: 280,
      render: (_, r) => (
        <ProductSpecificationCell
          sku={r.sku}
          name={r.productName}
          productSpec={r.productSpec}
          packagingSnapshot={r.packagingSnapshot}
          baseUnit={unitName(r.uom !== '—' ? r.uom : r.productSpec?.baseUnit)}
          note={r.note}
        />
      ),
    },
    {
      title: 'Đơn vị',
      dataIndex: 'uom',
      key: 'uom',
      width: 90,
      render: (uom: string) => <span className="text-text-secondary text-(length:--font-size-sm)">{uom === '—' ? uom : unitName(uom)}</span>,
    },
    {
      title: 'Đã đặt',
      dataIndex: 'orderedQty',
      key: 'orderedQty',
      align: 'right',
      render: (val, r) => <span className="font-semibold tabular-nums text-text-main">{qty(val, r)}</span>,
    },
    {
      title: 'Đã nhập',
      dataIndex: 'receivedQty',
      key: 'receivedQty',
      align: 'right',
      render: (val, r) => (
        <span
          className={`tabular-nums font-semibold ${
            exactOrZero(val).gt(0) ? 'text-text-main' : 'text-text-secondary'
          }`}
        >
          {qty(val, r)}
        </span>
      ),
    },
    {
      title: 'Nháp',
      dataIndex: 'draftCommitmentQty',
      key: 'draftCommitmentQty',
      align: 'right',
      render: (val, r) => (
        <span
          className={`tabular-nums ${
            exactOrZero(val).gt(0) ? 'font-medium text-text-main' : 'text-text-secondary'
          }`}
        >
          {qty(val, r)}
        </span>
      ),
    },
    {
      title: 'Còn thiếu',
      dataIndex: 'outstandingQty',
      key: 'outstandingQty',
      align: 'right',
      render: (val, r) => (
        <span
          className={`tabular-nums font-semibold ${
            exactOrZero(val).gt(0) ? 'text-brand' : 'text-text-secondary'
          }`}
        >
          {qty(val, r)}
        </span>
      ),
    },
    {
      title: 'Đã hủy',
      dataIndex: 'cancelledQty',
      key: 'cancelledQty',
      align: 'right',
      render: (val, r) => (
        <span
          className={`tabular-nums ${
            exactOrZero(val).gt(0) ? 'text-status-danger font-medium' : 'text-text-secondary'
          }`}
        >
          {qty(val, r)}
        </span>
      ),
    },
    ...(showFinancials
      ? [
          {
            title: 'Đơn giá & Thành tiền',
            key: 'financials',
            align: 'right' as const,
            width: 170,
            render: (_: unknown, r: DisplayLine) => (
              <div className="text-right space-y-0.5">
                <div className="tabular-nums font-semibold text-text-main text-(length:--font-size-md)">
                  {r.lineAmount != null ? formatCurrency(r.lineAmount, currency) : '—'}
                </div>
                {r.unitPurchasePrice != null && (
                  <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                    ĐG: {formatCurrency(r.unitPurchasePrice, currency)}
                    {r.priceUnit ? ` / ${unitName(r.priceUnit)}` : ''}
                  </div>
                )}
              </div>
            ),
          },
        ]
      : []),
    {
      title: 'Trạng thái',
      key: 'status',
      align: 'center',
      width: 120,
      render: (_, r) => renderStatusTag(r),
    },
  ];

  return (
    <Card className="rounded-md border border-border-divider bg-bg-card shadow-2xs">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-text-main text-(length:--font-size-lg)">
              Tiến độ nhận hàng theo dòng ({lines.length})
            </h2>
            <p className="text-(length:--font-size-sm) text-text-secondary mt-0.5">
              Theo dõi chi tiết số lượng đã đặt, số lượng thực nhận và số lượng còn thiếu trên từng dòng sản phẩm.
            </p>
          </div>
        </div>
        {isMobile ? (
          isLoading ? (
            <TableSkeleton rows={3} columns={2} ariaLabel="Đang tải tiến độ nhận hàng" />
          ) : lines.length === 0 ? (
            <EmptyState description="Chưa có dòng hàng nào." />
          ) : (
            <div className="space-y-3">
              {lines.map((r) => (
                <article
                  key={r.lineId}
                  className="rounded-lg border border-border-divider bg-bg-card p-3.5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <ProductSpecificationCell
                        sku={r.sku}
                        name={r.productName}
                        productSpec={r.productSpec}
                        packagingSnapshot={r.packagingSnapshot}
                        baseUnit={unitName(r.uom !== '—' ? r.uom : r.productSpec?.baseUnit)}
                        note={r.note}
                      />
                    </div>
                    <div className="shrink-0">{renderStatusTag(r)}</div>
                  </div>

                  <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-2 rounded-md bg-bg-app p-2.5 text-(length:--font-size-sm) tabular-nums">
                    <div>
                      <dt className="text-text-secondary">Đã đặt</dt>
                      <dd className="m-0 font-semibold text-text-main">{qty(r.orderedQty, r)}</dd>
                    </div>
                    <div>
                      <dt className="text-text-secondary">Đã nhập</dt>
                      <dd className={`m-0 font-semibold ${exactOrZero(r.receivedQty).gt(0) ? 'text-text-main' : 'text-text-secondary'}`}>
                        {qty(r.receivedQty, r)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-text-secondary">Còn thiếu</dt>
                      <dd className={`m-0 font-semibold ${exactOrZero(r.outstandingQty).gt(0) ? 'text-brand' : 'text-text-secondary'}`}>
                        {qty(r.outstandingQty, r)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-text-secondary">Nháp / Hủy</dt>
                      <dd className="m-0 text-text-main">
                        <span className={exactOrZero(r.draftCommitmentQty).gt(0) ? 'font-medium' : 'text-text-secondary'}>
                          {qty(r.draftCommitmentQty, r)}
                        </span>
                        {exactOrZero(r.cancelledQty).gt(0) && (
                          <span className="text-status-danger font-medium ml-1">
                            · Hủy {qty(r.cancelledQty, r)}
                          </span>
                        )}
                      </dd>
                    </div>
                  </dl>

                  {showFinancials && (
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-border-divider pt-2 text-(length:--font-size-sm) tabular-nums">
                      <span className="text-text-secondary">
                        {r.unitPurchasePrice != null
                          ? `ĐG: ${formatCurrency(r.unitPurchasePrice, currency)}${r.priceUnit ? ` / ${unitName(r.priceUnit)}` : ''}`
                          : 'Thành tiền'}
                      </span>
                      <span className="font-semibold text-text-main text-(length:--font-size-md)">
                        {r.lineAmount != null ? formatCurrency(r.lineAmount, currency) : '—'}
                      </span>
                    </div>
                  )}
                </article>
              ))}
              {showFinancials && (
                <div className="rounded-lg border border-border-divider bg-bg-app p-3.5 flex flex-wrap items-center justify-between gap-2 tabular-nums">
                  <span className="font-semibold text-text-main text-(length:--font-size-md)">
                    Tổng cộng giá trị ({lines.length} dòng)
                  </span>
                  <span className="font-bold text-text-main text-(length:--font-size-md)">
                    {formatCurrency(order.totalAmount ?? totalOrderAmount, currency)}
                  </span>
                </div>
              )}
            </div>
          )
        ) : (
          <Table
            columns={columns}
            dataSource={lines}
            rowKey="lineId"
            pagination={false}
            scroll={{ x: 'max-content' }}
            loading={isLoading}
            summary={
              showFinancials && lines.length > 0
                ? () => (
                    <Table.Summary fixed>
                      <Table.Summary.Row className="bg-bg-app font-semibold">
                        <Table.Summary.Cell index={0} colSpan={7}>
                          <span className="text-text-main text-(length:--font-size-md)">
                            Tổng cộng giá trị đơn mua ({lines.length} dòng)
                          </span>
                        </Table.Summary.Cell>
                        <Table.Summary.Cell index={7} align="right">
                          <span className="tabular-nums font-bold text-text-main text-(length:--font-size-md)">
                            {formatCurrency(order.totalAmount ?? totalOrderAmount, currency)}
                          </span>
                        </Table.Summary.Cell>
                        <Table.Summary.Cell index={8} />
                      </Table.Summary.Row>
                    </Table.Summary>
                  )
                : undefined
            }
          />
        )}
      </div>
    </Card>
  );
};
