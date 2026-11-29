import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CheckOutlined, CloseOutlined, ExportOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Card, InlineValueSkeleton, Input, Modal, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { formatCurrency, formatDate, formatQuantity, sumDecimalValues, summarizeQuantitiesByUnit } from '@shared/lib';
import { useCurrentRole } from '@shared/hooks';
import {
  ProductSpecificationCell,
  type ProductSpecInfo,
  formatCartons,
  useProductSpecLookup,
} from '@shared/components';
import type { PurchaseOrderLinePreview } from '@features/purchase-orders/api/purchaseOrdersApi';
import type {
  ReceivingDocument,
  ReceivingDocumentLine,
} from '@features/receiving/api/receivingApi';
import { PurchaseReceiptReverseModal } from './PurchaseReceiptReverseModal';
import type { UseReceiptActionsReturn } from './hooks/useReceiptActions';
import { getCommandErrorMessage, getQualityTag } from './utils';

export interface PurchaseReceiptReviewProps {
  receipt: ReceivingDocument;
  actions: UseReceiptActionsReturn;
  onReload: () => void;
}

interface ResolvedReceiptRow {
  line: ReceivingDocumentLine;
  index: number;
  spec: ProductSpecInfo | null;
  baseUnit: string | null;
  enteredUnit: string | null;
  sku: string | null;
  name: string | null;
  unitPrice: string | null;
  poUnit: string | null;
  lineAmount: string | null;
  note: string | null;
}

function renderLotBadge(line: ReceivingDocumentLine) {
  const lotLabel = line.lotLabelSnapshot ?? line.lotId ?? '—';
  const lotDetails = [
    line.lotSpec?.tone ? `Tone: ${line.lotSpec.tone}` : '',
    line.lotSpec?.calibre ? `Cỡ: ${line.lotSpec.calibre}` : '',
  ].filter(Boolean);
  return (
    <div className="space-y-1">
      <span className="inline-block font-mono text-(length:--font-size-sm) bg-bg-app text-text-secondary px-2 py-0.5 rounded-sm border border-border-divider">
        {lotLabel}
      </span>
      {lotDetails.length > 0 && (
        <div className="text-(length:--font-size-sm) text-text-secondary">{lotDetails.join(', ')}</div>
      )}
    </div>
  );
}

function renderLocationCell(line: ReceivingDocumentLine) {
  const locCode = line.destinationLocationCode ?? line.details?.receivingLocationId;
  if (!locCode) return <span className="text-text-secondary">—</span>;
  return (
    <div className="space-y-0.5">
      <span className="font-mono text-(length:--font-size-sm) font-medium text-text-main">{locCode}</span>
      {line.destinationLocationName && (
        <div className="text-(length:--font-size-sm) text-text-secondary">{line.destinationLocationName}</div>
      )}
    </div>
  );
}

export function PurchaseReceiptReview({
  receipt,
  actions,
  onReload,
}: PurchaseReceiptReviewProps) {
  const role = useCurrentRole().toLowerCase();
  const canSeeFinancials = role === 'owner' || role === 'accountant';
  const lines = useMemo(() => receipt.lines ?? [], [receipt.lines]);
  const productLookup = useProductSpecLookup(lines);

  const poLineMap = useMemo(() => {
    const map = new Map<string, PurchaseOrderLinePreview>();
    for (const poLine of actions.source.data?.data?.lines ?? []) {
      map.set(poLine.lineId, poLine);
    }
    return map;
  }, [actions.source.data?.data?.lines]);

  const resolvedLines: ResolvedReceiptRow[] = useMemo(
    () =>
      lines.map((line, index) => {
        const poLineId = line.details?.poLineId ?? line.purchaseOrderItemId ?? '';
        const poLine = poLineId ? poLineMap.get(poLineId) : undefined;
        const spec =
          line.productSpec ??
          poLine?.productSpec ??
          (line.productId ? productLookup.get(line.productId) : undefined) ??
          null;
        const baseUnit = line.baseUnitSnapshot?.trim() || spec?.baseUnit?.trim() || null;
        const enteredUnit = line.enteredUomCodeSnapshot || line.enteredUnit || line.packagingSnapshot?.packageUnit || baseUnit;
        const sku = line.productSkuSnapshot ?? spec?.sku ?? poLine?.product?.sku ?? null;
        const name = line.productNameSnapshot ?? spec?.name ?? poLine?.product?.name ?? null;
        const note = line.note ?? line.poLineNote ?? poLine?.note ?? line.details?.handlingNote ?? null;
        const unitPrice = canSeeFinancials
          ? (line.unitPurchasePrice ?? poLine?.unitPurchasePrice ?? null)
          : null;
        const poUnit = line.poEnteredUnit ?? poLine?.enteredUnit ?? poLine?.baseUom?.code ?? null;
        const lineAmount = canSeeFinancials
          ? (line.receivedLineAmount ??
            (unitPrice != null &&
            line.qtyBase &&
            poLine?.baseUnitsPerUnit &&
            Number(poLine.baseUnitsPerUnit) > 0
              ? String(
                  Math.round(
                    Number(unitPrice) * (Number(line.qtyBase) / Number(poLine.baseUnitsPerUnit)) * 1_000_000,
                  ) / 1_000_000,
                )
              : null))
          : null;

        return {
          line,
          index,
          spec,
          baseUnit,
          enteredUnit,
          sku,
          name,
          unitPrice,
          poUnit,
          lineAmount,
          note,
        };
      }),
    [lines, poLineMap, productLookup, canSeeFinancials],
  );

  const showFinancials = canSeeFinancials && resolvedLines.some((r) => r.unitPrice != null && r.unitPrice !== '');

  const currency = actions.source.data?.data.currency || 'VND';

  const lineColumns: ColumnsType<ResolvedReceiptRow> = [
    {
      title: 'STT',
      key: 'index',
      width: 56,
      align: 'center',
      render: (_: unknown, row: ResolvedReceiptRow) => (
        <span className="text-(length:--font-size-sm) text-text-secondary tabular-nums font-medium">
          {row.line.lineNo ?? row.index + 1}
        </span>
      ),
    },
    {
      title: 'Tên hàng hoá',
      key: 'productNameSnapshot',
      width: 340,
      render: (_: unknown, row: ResolvedReceiptRow) => (
        <ProductSpecificationCell
          sku={row.sku}
          name={row.name}
          productSpec={row.spec}
          lotSpec={row.line.lotSpec}
          packagingSnapshot={row.line.packagingSnapshot}
          baseUnit={row.baseUnit}
          note={row.note}
          fallbackText={row.line.details?.poLineId ?? row.line._id}
        />
      ),
    },
    ...(showFinancials
      ? [
          {
            title: 'Lô & Vị trí nhận',
            key: 'lotAndLocation',
            width: 170,
            render: (_: unknown, row: ResolvedReceiptRow) => (
              <div className="space-y-2">
                {renderLotBadge(row.line)}
                <div className="text-(length:--font-size-sm) text-text-secondary">
                  Vị trí: {renderLocationCell(row.line)}
                </div>
              </div>
            ),
          },
        ]
      : [
          {
            title: 'Mã lô',
            key: 'lotId',
            width: 150,
            render: (_: unknown, row: ResolvedReceiptRow) => renderLotBadge(row.line),
          },
          {
            title: 'Vị trí nhận',
            key: 'receivingLocation',
            width: 140,
            render: (_: unknown, row: ResolvedReceiptRow) => renderLocationCell(row.line),
          },
        ]),
    {
      title: 'Đơn vị tính',
      key: 'uom',
      width: 120,
      render: (_: unknown, { line, baseUnit, enteredUnit }: ResolvedReceiptRow) => {
        const perPackage = line.packagingSnapshot?.baseUnitsPerPackage ?? line.lotSpec?.piecesPerCarton;
        const pkgUnit = line.packagingSnapshot?.packageUnit || 'Thùng';
        return (
          <div className="space-y-0.5">
            <div className="font-medium text-text-main text-(length:--font-size-md)">{enteredUnit || '(thiếu ĐVT)'}</div>
            {baseUnit && perPackage != null && Number(perPackage) > 0 && (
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
      width: 185,
      render: (_: unknown, { line, baseUnit, enteredUnit }: ResolvedReceiptRow) => {
        const perPackage = line.packagingSnapshot?.baseUnitsPerPackage ?? line.lotSpec?.piecesPerCarton;
        const pkgUnit = line.packagingSnapshot?.packageUnit || 'Thùng';
        return (
          <div className="text-right space-y-0.5">
            <div className="tabular-nums font-semibold text-text-main text-(length:--font-size-md)">
              {formatQuantity(line.qtyBase, baseUnit)}
            </div>
            {baseUnit && perPackage != null && Number(perPackage) > 0 && (
              <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                {formatCartons(line.qtyBase, perPackage, baseUnit, pkgUnit)}
              </div>
            )}
            {line.enteredQty !== undefined && (line.enteredQty !== line.qtyBase || enteredUnit !== baseUnit) && (
              <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                {formatQuantity(line.enteredQty, enteredUnit)} (chứng từ)
              </div>
            )}
          </div>
        );
      },
    },
    ...(showFinancials
      ? [
          {
            title: 'Đơn giá & Thành tiền',
            key: 'financials',
            align: 'right' as const,
            width: 185,
            render: (_: unknown, row: ResolvedReceiptRow) => (
              <div className="text-right space-y-0.5">
                <div className="tabular-nums font-semibold text-text-main text-(length:--font-size-md)">
                  {row.lineAmount != null ? formatCurrency(row.lineAmount, currency) : '—'}
                </div>
                {row.unitPrice != null && (
                  <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                    ĐG: {formatCurrency(row.unitPrice, currency)}
                    {row.poUnit ? ` / ${row.poUnit}` : ''}
                  </div>
                )}
              </div>
            ),
          },
        ]
      : []),
    {
      title: 'Chất lượng',
      key: 'qualityCode',
      align: 'center',
      width: 120,
      render: (_: unknown, { line }: ResolvedReceiptRow) => {
        const q = getQualityTag(line.details?.qualityCode);
        return (
          <Tag color={q.color} className="text-(length:--font-size-sm) text-text-main!">
            {q.label}
          </Tag>
        );
      },
    },
  ];

  const baseUnitTotals = summarizeQuantitiesByUnit(
    resolvedLines.filter(({ baseUnit }) => baseUnit).map(({ line, baseUnit }) => ({
      qty: line.qtyBase,
      unit: baseUnit,
    })),
  );
  const enteredUnitTotals = summarizeQuantitiesByUnit(
    resolvedLines.filter(({ enteredUnit }) => enteredUnit?.trim()).map(({ line, enteredUnit }) => ({
      qty: line.enteredQty,
      unit: enteredUnit,
    })),
  );
  const totalAmount = showFinancials ? sumDecimalValues(resolvedLines.map((r) => r.lineAmount)) : '0';

  const poDisplay =
    actions.canReadPO && receipt.header?.purchaseOrderId ? (
      actions.source.isFetching && !actions.source.data ? (
        <InlineValueSkeleton ariaLabel="Đang tải thông tin đơn mua" className="w-28" />
      ) : (
        <Link
          to={`/purchase-orders/${receipt.header.purchaseOrderId}`}
          className="font-semibold text-brand hover:underline inline-flex items-center gap-1"
        >
          {actions.source.data?.data.documentNo || receipt.header.purchaseOrderNo || receipt.header.purchaseOrderId}
          <ExportOutlined className="text-(length:--font-size-sm)" />
        </Link>
      )
    ) : (
      <span className="font-mono">{receipt.header?.purchaseOrderNo || receipt.header?.purchaseOrderId || '—'}</span>
    );

  const arrivedAtDisplay = receipt.header?.arrivedAt
    ? formatDate(receipt.header.arrivedAt, 'Asia/Ho_Chi_Minh')
    : '—';

  const hasAlerts =
    actions.uncertain ||
    Boolean(actions.error) ||
    Boolean(
      receipt.workflowStatus === 'DRAFT' &&
        (actions.canPost || actions.canCancel) &&
        actions.source.error &&
        !actions.uncertain &&
        !actions.error
    ) ||
    receipt.workflowStatus === 'CANCELLED' ||
    receipt.workflowStatus === 'REVERSED';

  return (
    <div className="space-y-6">
      {/* Thông tin chứng từ: Bố cục 2 khối (Nguồn đơn & Nhà cung cấp / Giao nhận & Ghi sổ) */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card title="Thông tin chứng từ & Nhà cung cấp" className="lg:col-span-7">
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-(length:--font-size-sm) text-text-secondary">Nhà cung cấp</dt>
              <dd className="text-(length:--font-size-md) font-semibold text-text-main mt-0.5">
                {receipt.header?.supplierName || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-(length:--font-size-sm) text-text-secondary">Đơn mua</dt>
              <dd className="text-(length:--font-size-md) text-text-main mt-0.5">{poDisplay}</dd>
            </div>
            <div>
              <dt className="text-(length:--font-size-sm) text-text-secondary">Số phiếu giao</dt>
              <dd className="text-(length:--font-size-md) font-mono font-medium text-text-main mt-0.5">
                {receipt.header?.deliveryReference || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-(length:--font-size-sm) text-text-secondary">Kho lưu trữ</dt>
              <dd className="text-(length:--font-size-md) font-medium text-text-main mt-0.5">
                {receipt.header?.warehouseName || '—'}
              </dd>
            </div>
          </dl>
        </Card>

        <Card title="Thông tin giao nhận & Nhập kho" className="lg:col-span-5">
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-(length:--font-size-sm) text-text-secondary">Người giao</dt>
              <dd className="text-(length:--font-size-md) font-medium text-text-main mt-0.5">
                {receipt.header?.delivererName || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-(length:--font-size-sm) text-text-secondary">SĐT giao</dt>
              <dd className="text-(length:--font-size-md) tabular-nums text-text-main mt-0.5">
                {receipt.header?.delivererContact || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-(length:--font-size-sm) text-text-secondary">Hàng đến</dt>
              <dd className="text-(length:--font-size-md) tabular-nums text-text-main mt-0.5">
                {arrivedAtDisplay}
              </dd>
            </div>
            <div>
              <dt className="text-(length:--font-size-sm) text-text-secondary">Ngày nhập kho</dt>
              <dd className="text-(length:--font-size-md) tabular-nums text-text-main mt-0.5">
                {formatDate(receipt.header?.postedAt, 'Asia/Ho_Chi_Minh') || '—'}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-(length:--font-size-sm) text-text-secondary">Người nhập kho</dt>
              <dd className="text-(length:--font-size-md) font-medium text-text-main mt-0.5">
                {receipt.header?.postedByName || '—'}
              </dd>
            </div>
          </dl>
        </Card>
      </div>

      {/* Vùng thông báo duy nhất */}
      {hasAlerts && (
        <div className="space-y-3">
          {actions.uncertain && (
            <Alert
              type="warning"
              message="Chưa xác định kết quả. Thử lại đúng lệnh đang chờ."
              action={
                <Button
                  icon={<ReloadOutlined />}
                  disabled={actions.isLoading}
                  onClick={() =>
                    actions.pending.current && void actions.run(actions.pending.current.action)
                  }
                >
                  Thử lại
                </Button>
              }
            />
          )}

          {actions.error && !actions.uncertain && (
            <Alert type="error" message={getCommandErrorMessage(actions.error)} />
          )}

          {receipt.workflowStatus === 'DRAFT' &&
            (actions.canPost || actions.canCancel) &&
            actions.source.error &&
            !actions.uncertain &&
            !actions.error && (
              <Alert
                type="error"
                message="Không tải được thông tin đơn mua hàng"
                action={
                  <Button icon={<ReloadOutlined />} onClick={() => void actions.source.refetch()}>
                    Thử lại
                  </Button>
                }
              />
            )}

          {receipt.workflowStatus === 'CANCELLED' && (
            <Alert type="warning" message="Phiếu nhập kho đã hủy." />
          )}

          {receipt.workflowStatus === 'REVERSED' && (
            <Alert type="warning" message="Phiếu đã được hoàn tác." />
          )}
        </div>
      )}

      <Card title={`Chi tiết hàng hóa nhập kho (${resolvedLines.length} mặt hàng)`}>
        <Table<ResolvedReceiptRow>
          dataSource={resolvedLines}
          columns={lineColumns}
          rowKey={(row) => row.line._id}
          pagination={false}
          scroll={{ x: 'max-content' }}
          size="middle"
          summary={
            resolvedLines.length > 0
              ? () => (
                  <Table.Summary fixed>
                    <Table.Summary.Row className="bg-bg-app font-semibold">
                      <Table.Summary.Cell index={0} colSpan={showFinancials ? 4 : 5}>
                        <span className="text-text-main text-(length:--font-size-md)">
                          Tổng cộng ({resolvedLines.length} dòng hàng)
                        </span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={showFinancials ? 4 : 5} align="right">
                        <div className="tabular-nums text-text-main text-(length:--font-size-md)">
                          {baseUnitTotals.map(({ total, unit }) => formatQuantity(total, unit)).join(', ') || '—'}
                        </div>
                        {enteredUnitTotals.length > 0 &&
                          enteredUnitTotals.some(
                            (e, idx) => e.unit !== baseUnitTotals[idx]?.unit || e.total !== baseUnitTotals[idx]?.total,
                          ) && (
                            <div className="text-(length:--font-size-sm) font-normal text-text-secondary tabular-nums">
                              ({enteredUnitTotals.map(({ total, unit }) => formatQuantity(total, unit)).join(', ')})
                            </div>
                          )}
                      </Table.Summary.Cell>
                      {showFinancials && (
                        <Table.Summary.Cell index={5} align="right">
                          <span className="tabular-nums font-bold text-text-main text-(length:--font-size-md)">
                            {formatCurrency(totalAmount, currency)}
                          </span>
                        </Table.Summary.Cell>
                      )}
                      <Table.Summary.Cell index={6} />
                    </Table.Summary.Row>
                  </Table.Summary>
                )
              : undefined
          }
        />
      </Card>

      {/* Reverse Modal */}
      {actions.canReverse && actions.reverseModalOpen && (
        <PurchaseReceiptReverseModal
          open={actions.reverseModalOpen}
          receipt={receipt}
          poVersion={actions.source.data?.data?.version}
          onClose={() => actions.setReverseModalOpen(false)}
          onReversed={() => {
            actions.setReverseModalOpen(false);
            onReload();
          }}
        />
      )}

      {/* Post Confirmation Modal */}
      {actions.canPost && receipt.workflowStatus === 'DRAFT' && (
        <Modal
          open={actions.postModalOpen}
          title="Xác nhận nhập kho"
          closable={!actions.isLoading && !actions.uncertain}
          keyboard={!actions.isLoading && !actions.uncertain}
          maskClosable={false}
          onCancel={() => {
            if (!actions.isLoading && !actions.uncertain) {
              actions.setPostModalOpen(false);
            }
          }}
          footer={
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                leftIcon={<CloseOutlined />}
                disabled={actions.isLoading || actions.uncertain}
                onClick={() => actions.setPostModalOpen(false)}
              >
                Quay lại
              </Button>
              <Button
                type="primary"
                leftIcon={<CheckOutlined />}
                loading={actions.isLoading}
                disabled={
                  actions.isLoading ||
                  !actions.source.data ||
                  actions.source.isFetching ||
                  Boolean(actions.source.error)
                }
                onClick={async () => {
                  const ok = await actions.run('post');
                  if (ok) {
                    actions.setPostModalOpen(false);
                  }
                }}
              >
                {actions.uncertain ? 'Thử lại' : 'Xác nhận nhập kho'}
              </Button>
            </div>
          }
        >
          <div className="space-y-3 py-2">
            <p className="text-(length:--font-size-md) text-text-main">
              Thao tác sẽ ghi sổ phiếu{' '}
              <strong className="font-mono">{receipt.documentNo}</strong> và cộng hàng vào tồn kho ngay.
              Nếu cần điều chỉnh sau khi ghi sổ, phải thực hiện hoàn tác phiếu nhập.
            </p>
            <div className="rounded-md bg-bg-app border border-border-divider p-3 text-(length:--font-size-sm) text-text-secondary space-y-1 tabular-nums">
              <div>
                Kho lưu trữ:{' '}
                <strong className="text-text-main">{receipt.header?.warehouseName || '—'}</strong>
              </div>
              <div>
                Tổng số lượng ({resolvedLines.length} dòng):{' '}
                <strong className="text-text-main">
                  {baseUnitTotals.map(({ total, unit }) => formatQuantity(total, unit)).join(', ') || '—'}
                </strong>
              </div>
            </div>
            {actions.error && !actions.uncertain && (
              <Alert type="error" message={getCommandErrorMessage(actions.error)} />
            )}
            {actions.uncertain && (
              <Alert
                type="warning"
                message="Chưa xác định kết quả nhập kho. Bấm Thử lại để gửi đúng lệnh đang chờ."
              />
            )}
          </div>
        </Modal>
      )}

      {/* Cancel Modal */}
      {actions.canCancel && (
        <Modal
          open={actions.cancelModalOpen}
          title={`Hủy phiếu nháp ${receipt.documentNo}`}
          onCancel={() => actions.setCancelModalOpen(false)}
          footer={
            <div className="flex items-center justify-end gap-2">
              <Button leftIcon={<CloseOutlined />} onClick={() => actions.setCancelModalOpen(false)}>Đóng</Button>
              <Button
                danger
                type="primary"
                leftIcon={<CloseOutlined />}
                loading={actions.isLoading}
                disabled={
                  actions.uncertain ||
                  actions.isLoading ||
                  !actions.source.data ||
                  actions.source.isFetching ||
                  Boolean(actions.source.error)
                }
                onClick={async () => {
                  const ok = await actions.run('cancel');
                  if (ok) {
                    actions.setCancelModalOpen(false);
                  }
                }}
              >
                Hủy phiếu
              </Button>
            </div>
          }
        >
          <div className="space-y-3 py-2">
            <p className="text-sm text-text-secondary">
              Vui lòng nhập lý do hủy phiếu nháp. Thao tác này không thể hoàn tác.
            </p>
            <div>
              <Input
                aria-label="Lý do hủy phiếu nháp"
                maxLength={2000}
                status={actions.reasonError ? 'error' : undefined}
                disabled={actions.uncertain || actions.isLoading}
                value={actions.reason}
                onChange={(e) => {
                  actions.setReason(e.target.value);
                  if (actions.reasonError) actions.setReasonError('');
                }}
                placeholder="Nhập lý do hủy phiếu nháp..."
              />
              {actions.reasonError && (
                <span className="mt-1 block text-(length:--font-size-sm) text-status-danger">{actions.reasonError}</span>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
