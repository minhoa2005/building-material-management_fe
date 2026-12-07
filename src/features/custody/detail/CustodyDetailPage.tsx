import { cartonLabel, useUnitName } from '@shared/lib/useUnitName';
import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeftOutlined, CheckOutlined, CloseOutlined, ReloadOutlined, RollbackOutlined } from '@ant-design/icons';
import { Alert, Button, Card, DetailPageSkeleton, Input, PageContainer, PageHeader, Select, Steps, Table, Tag, message } from '@shared/ui';
import { useGetCustodyLocationsQuery } from '@shared/api/warehouseLocationsApi';
import { useCommandAttempt } from '@shared/hooks/useCommandAttempt';
import { useIsMobile, useNavigateBack } from '@shared/hooks';
import { commandError } from '@shared/lib/commandReceipt';
import { formatQuantity } from '@shared/lib/format';
import { volumeError } from '@features/return-workflows/quantity';
import { CancelDraftModal } from '@features/inspections/components/CancelDraftModal';
import type { ReceivingDocumentLine } from '@shared/types/receiving/receiving.types';
import { useCancelCustodyReceiptMutation, useGetCustodyReceiptQuery, usePostCustodyReceiptMutation } from '../api/custodyApi';
import { CustodyReverseModal } from './CustodyReverseModal';
import { CustodySupplierReturnAction } from './CustodySupplierReturnAction';
import { CustodyStockSummary } from './CustodyStockSummary';
import {
  ProductSpecificationCell,
  formatCartons,
  useProductSpecLookup,
} from '@shared/components';
import { ExcelDocumentExportButton } from '@shared/components/ExcelExportButton';
import { m3ToMm3 } from '@shared/lib/units';

const qualities: Record<string, string> = { GOOD: 'Đạt', DAMAGED: 'Hư hỏng', PENDING: 'Chờ kiểm', BLOCKED: 'Cách ly' };
const statusLabels: Record<string, string> = {
  DRAFT: 'Chờ cất giữ',
  POSTED: 'Đang tạm giữ',
  CLOSED: 'Đã đóng',
  CANCELLED: 'Đã hủy',
  REVERSED: 'Đã đảo',
};

function statusColor(workflowStatus: string) {
  if (workflowStatus === 'DRAFT') return 'warning';
  if (workflowStatus === 'POSTED') return 'success';
  if (workflowStatus === 'CANCELLED' || workflowStatus === 'REVERSED') return 'error';
  return 'default';
}

export function CustodyDetailPage() {
  const isMobile = useIsMobile();
  const { name: packagingName } = usePackagingUnit();
  const unitName = useUnitName();

  const { id = '' } = useParams();
  const goBack = useNavigateBack('/custody-receipts');
  const query = useGetCustodyReceiptQuery(id, { skip: !id });
  const doc = query.currentData?.data;
  const warehouseId = doc?.header.warehouseId ?? '';
  const { currentData: locationData, isFetching: loadingLocations, isError: locationError } = useGetCustodyLocationsQuery(warehouseId, { skip: !warehouseId || doc?.workflowStatus !== 'DRAFT' });
  const locations = locationError ? [] : locationData?.data.items ?? [];
  const [post, { isLoading }] = usePostCustodyReceiptMutation();
  const [cancelCustody] = useCancelCustodyReceiptMutation();
  const [destinations, setDestinations] = useState<Record<string, string>>({});
  const [volumes, setVolumes] = useState<Record<string, string>>({});
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reverseOpen, setReverseOpen] = useState(false);
  const command = useCommandAttempt<Parameters<typeof post>[0]>();
  const lines = doc?.lines ?? [];
  const productLookup = useProductSpecLookup(lines);

  if (query.isLoading) {
    return (
      <DetailPageSkeleton
        title="Phiếu tạm giữ"
        ariaLabel="Đang tải phiếu tạm giữ"
        tableRows={4}
        tableColumns={6}
      />
    );
  }
  if (!doc) {
    return (
      <PageContainer>
        <PageHeader title="Phiếu tạm giữ" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="outline" leftIcon={<ArrowLeftOutlined />} onClick={goBack}>Quay lại</Button>
        </div>
        <Alert
          type="error"
          message="Không tải được phiếu tạm giữ"
          action={<Button icon={<ReloadOutlined />} onClick={() => void query.refetch()}>Thử lại</Button>}
        />
      </PageContainer>
    );
  }

  const editable = doc.workflowStatus === 'DRAFT' && doc.capabilities?.post;
  const locked = isLoading || command.retry;
  const target = (line: ReceivingDocumentLine) => destinations[line._id] ?? locations[0]?._id;
  const measured = (line: ReceivingDocumentLine) => line.details.packagingCondition !== 'SEALED';
  const valid = lines.length > 0
    && lines.every(row => target(row) && (!measured(row) || !volumes[row._id] || !volumeError(volumes[row._id])));

  const handlePost = async () => {
    if (!editable || (!command.retry && !valid)) return;
    try {
      await command.run(() => ({
        id: doc._id,
        body: {
          expectedVersion: doc.version, operationKey: crypto.randomUUID(),
          destinations: lines.map(line => ({ lineId: line._id, locationId: target(line)! })),
          packaging: lines.filter(measured).map(line => ({
            lineId: line._id, portions: [{
              packagingState: line.details.packagingCondition === 'LOOSE' ? 'LOOSE' : 'OPEN',
              quantityBase: line.qtyBase,
              ...(volumes[line._id] ? { measuredVolumeMm3: m3ToMm3(volumes[line._id])! } : {}),
            }],
          })),
        },
      }), input => post(input).unwrap());
      message.success('Đã đưa hàng vào khu tạm giữ');
    } catch (error) {
      message.error(commandError(error, 'Chưa ghi nhận được thao tác đưa hàng vào khu tạm giữ'));
    }
  };
  const status = statusLabels[doc.workflowStatus] ?? '—';
  const stepStatus = doc.workflowStatus === 'DRAFT' ? 'process'
    : doc.workflowStatus === 'CANCELLED' || doc.workflowStatus === 'REVERSED' ? 'error' : 'finish';
  const hasFooterActions = editable || Boolean(doc.capabilities?.cancel) || Boolean(doc.capabilities?.reversePreflight);
  return <PageContainer>
    <PageHeader title={`Phiếu tạm giữ ${doc.documentNo}`} extra={<ExcelDocumentExportButton document={doc} title={doc.documentNo} />} />
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Button variant="outline" leftIcon={<ArrowLeftOutlined />} onClick={goBack}>Quay lại</Button>
    </div>
    <Steps current={0} items={[{ title: 'Lưu vào khu tạm giữ', status: stepStatus }]} />
    {doc.workflowStatus === 'CANCELLED' && (
      <Alert type="warning" showIcon message="Phiếu tạm giữ đã hủy." />
    )}
    {doc.workflowStatus === 'REVERSED' && (
      <Alert
        type="warning"
        showIcon
        message="Hàng đã gỡ khỏi sổ; sửa kết quả kiểm để nhận lại"
        action={
          doc.sourceInspection?.id ? (
            <Button size="small" variant="outline" to={`/inspections/${encodeURIComponent(doc.sourceInspection.id)}`}>
              Mở phiếu kiểm
            </Button>
          ) : undefined
        }
      />
    )}
    <div className="grid gap-4 md:gap-6 lg:grid-cols-12">
      <Card title="Thông tin chung" className="lg:col-span-8">
        <dl className="grid gap-4 sm:grid-cols-3">
          <div><dt className="text-text-secondary">Phiếu liên quan</dt>
            <dd className="space-y-1">
              {doc.header.purchaseOrderId && <div>
                <span className="text-text-secondary">Đơn mua: </span>
                <Link className="text-brand" to={`/purchase-orders/${encodeURIComponent(doc.header.purchaseOrderId)}`}>
                  {doc.header.purchaseOrderNo || doc.header.purchaseOrderId}
                </Link>
              </div>}
              {doc.sourceInspection && <div>
                <span className="text-text-secondary">Phiếu kiểm: </span>
                <Link className="text-brand" to={`/inspections/${encodeURIComponent(doc.sourceInspection.id)}`}>{doc.sourceInspection.documentNo}</Link>
              </div>}
              {!doc.header.purchaseOrderId && !doc.sourceInspection && '—'}
            </dd></div>
          <div><dt className="text-text-secondary">Nhà cung cấp</dt><dd>{doc.header.supplierName ?? '—'}</dd></div>
          <div><dt className="text-text-secondary">Kho</dt><dd>{doc.header.warehouseName ?? '—'}</dd></div>
        </dl>
      </Card>
      <Card title="Tình trạng" className="lg:col-span-4">
        <Tag color={statusColor(doc.workflowStatus)}>{status}</Tag>
      </Card>
    </div>
    {editable && locationError && <Alert type="error" showIcon message="Không tải đủ vị trí tạm giữ. Vui lòng tải lại trang." />}
    {editable && !locationError && !loadingLocations && !locations.length && <Alert type="warning" showIcon message="Hãy thiết lập vị trí tạm giữ hoặc cách ly cho kho này" />}
    <Card title="Hàng tạm giữ">
      {isMobile ? (
        <div className="space-y-3">
          {lines.map((row) => {
            const spec = row.productSpec ?? (row.productId ? productLookup.get(row.productId) : undefined) ?? null;
            const baseUnit = unitName(row.baseUnitSnapshot || spec?.baseUnit);
            const perPackage = row.packagingSnapshot?.baseUnitsPerPackage ?? row.lotSpec?.piecesPerCarton;
            const pkgUnit = cartonLabel(row, unitName) ?? packagingName;
            return (
              <article key={row._id} className="rounded-lg border border-border-divider bg-bg-card p-3.5 space-y-3">
                <ProductSpecificationCell
                  sku={row.productSkuSnapshot ?? spec?.sku}
                  name={row.productNameSnapshot ?? spec?.name}
                  productSpec={spec}
                  lotSpec={row.lotSpec}
                  packagingSnapshot={row.packagingSnapshot}
                  baseUnit={baseUnit}
                  note={row.details?.handlingNote ?? row.note ?? null}
                  fallbackText={row.productId ?? '—'}
                  compact
                  showThumbnail
                />

                <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-2 rounded-md bg-bg-app p-2.5 text-(length:--font-size-sm)">
                  <div className="min-w-0">
                    <dt className="text-text-secondary">Số lô</dt>
                    <dd className="m-0">
                      <span className="inline-block font-mono text-(length:--font-size-sm) bg-bg-card text-text-secondary px-1.5 py-0.5 rounded-sm border border-border-divider break-all">
                        {row.lotLabelSnapshot ?? row.lotId ?? '—'}
                      </span>
                      {(row.lotSpec?.tone || row.lotSpec?.calibre) && (
                        <div className="text-(length:--font-size-xs) text-text-secondary mt-0.5">
                          {[row.lotSpec.tone ? `Tone: ${row.lotSpec.tone}` : '', row.lotSpec.calibre ? `Cỡ: ${row.lotSpec.calibre}` : '']
                            .filter(Boolean)
                            .join(', ')}
                        </div>
                      )}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-text-secondary">Chất lượng</dt>
                    <dd className="m-0 font-medium text-text-main">{qualities[row.details.qualityCode] ?? '—'}</dd>
                  </div>
                  <div className="min-w-0 col-span-2">
                    <dt className="text-text-secondary">Số lượng</dt>
                    <dd className="m-0">
                      {doc.workflowStatus === 'POSTED' && row.custodyBalanceQty != null ? (
                        <CustodyStockSummary line={row} unit={baseUnit} />
                      ) : (
                        <div className="space-y-0.5 tabular-nums">
                          <div className="font-semibold text-text-main">
                            {formatQuantity(row.qtyBase, baseUnit)}
                          </div>
                          {baseUnit && perPackage != null && Number(perPackage) > 0 && (
                            <div className="text-(length:--font-size-sm) text-text-secondary">
                              {formatCartons(row.qtyBase, perPackage, baseUnit, pkgUnit)}
                            </div>
                          )}
                        </div>
                      )}
                    </dd>
                  </div>
                </dl>

                <div className="space-y-1">
                  <span className="block text-(length:--font-size-sm) font-medium text-text-secondary">
                    Vị trí tạm giữ
                  </span>
                  {editable ? (
                    <Select
                      aria-label="Vị trí tạm giữ"
                      className="w-full"
                      loading={loadingLocations}
                      disabled={locked}
                      value={target(row)}
                      placeholder="Chọn vị trí"
                      options={locations.map(loc => ({ value: loc._id, label: loc.name ? `${loc.code}, ${loc.name}` : loc.code }))}
                      onChange={value => setDestinations(previous => ({ ...previous, [row._id]: value }))}
                    />
                  ) : (
                    <div className="text-(length:--font-size-sm) font-medium text-text-main">
                      {row.holdingLocationCode ?? row.holdingLocationId ?? '—'}
                    </div>
                  )}
                </div>

                {editable && measured(row) && (
                  <div className="space-y-1">
                    <span className="block text-(length:--font-size-sm) font-medium text-text-secondary">
                      Thể tích thực đo (m³, tùy chọn)
                    </span>
                    <Input
                      aria-label="Thể tích thực đo"
                      placeholder="Để trống = tự ước tính theo lô"
                      inputMode="decimal"
                      disabled={locked}
                      className="w-full text-right tabular-nums"
                      value={volumes[row._id] ?? ''}
                      onChange={e => setVolumes(previous => ({ ...previous, [row._id]: e.target.value }))}
                    />
                  </div>
                )}

                {doc.capabilities?.createSupplierReturn && (
                  <div className="flex justify-end border-t border-border-divider pt-2.5">
                    <CustodySupplierReturnAction document={doc} line={row} />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <Table<ReceivingDocumentLine> rowKey="_id" dataSource={lines} pagination={false} scroll={{ x: 'max-content' }} columns={[
          {
            title: 'Tên hàng hoá',
            render: (_, row) => {
              const spec = row.productSpec ?? (row.productId ? productLookup.get(row.productId) : undefined) ?? null;
              return (
                <ProductSpecificationCell
                  sku={row.productSkuSnapshot ?? spec?.sku}
                  name={row.productNameSnapshot ?? spec?.name}
                  productSpec={spec}
                  lotSpec={row.lotSpec}
                  packagingSnapshot={row.packagingSnapshot}
                  baseUnit={unitName(row.baseUnitSnapshot || spec?.baseUnit)}
                  note={row.details?.handlingNote ?? row.note ?? null}
                  fallbackText={row.productId ?? '—'}
                  compact
                  showThumbnail
                />
              );
            },
          },
          {
            title: 'Số lô',
            render: (_, row) => (
              <div className="space-y-0.5">
                <span className="inline-block font-mono text-(length:--font-size-sm) bg-bg-app text-text-secondary px-2 py-0.5 rounded-sm border border-border-divider">
                  {row.lotLabelSnapshot ?? row.lotId ?? '—'}
                </span>
                {(row.lotSpec?.tone || row.lotSpec?.calibre) && (
                  <div className="text-(length:--font-size-sm) text-text-secondary">
                    {[row.lotSpec.tone ? `Tone: ${row.lotSpec.tone}` : '', row.lotSpec.calibre ? `Cỡ: ${row.lotSpec.calibre}` : '']
                      .filter(Boolean)
                      .join(', ')}
                  </div>
                )}
              </div>
            ),
          },
          {
            title: 'Số lượng',
            key: 'qty',
            align: 'right',
            render: (_, row) => {
              const spec = row.productSpec ?? (row.productId ? productLookup.get(row.productId) : undefined);
              const baseUnit = unitName(row.baseUnitSnapshot || spec?.baseUnit);
              if (doc.workflowStatus === 'POSTED' && row.custodyBalanceQty != null) return <CustodyStockSummary line={row} unit={baseUnit} />;
              const perPackage = row.packagingSnapshot?.baseUnitsPerPackage ?? row.lotSpec?.piecesPerCarton;
              const pkgUnit = cartonLabel(row, unitName) ?? packagingName;
              return (
                <div className="text-right space-y-0.5">
                  <div className="tabular-nums font-semibold text-text-main">
                    {formatQuantity(row.qtyBase, baseUnit)}
                  </div>
                  {baseUnit && perPackage != null && Number(perPackage) > 0 && (
                    <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                      {formatCartons(row.qtyBase, perPackage, baseUnit, pkgUnit)}
                    </div>
                  )}
                </div>
              );
            },
          },
          { title: 'Chất lượng', render: (_, row) => qualities[row.details.qualityCode] ?? '—' },
          ...(doc.capabilities?.createSupplierReturn ? [{ title: 'Thao tác', render: (_: unknown, row: ReceivingDocumentLine) => <CustodySupplierReturnAction document={doc} line={row} /> }] : []),
          { title: 'Vị trí tạm giữ', render: (_, row) => editable ?
            <Select aria-label="Vị trí tạm giữ" className="min-w-40" loading={loadingLocations} disabled={locked}
              value={target(row)} placeholder="Chọn vị trí"
              options={locations.map(loc => ({ value: loc._id, label: loc.name ? `${loc.code}, ${loc.name}` : loc.code }))}
              onChange={value => setDestinations(previous => ({ ...previous, [row._id]: value }))} /> :
            row.holdingLocationCode ?? row.holdingLocationId ?? '—' },
          ...(editable && lines.some(measured) ? [{
            title: 'Thể tích thực đo (m³, tùy chọn)',
            render: (_: unknown, row: ReceivingDocumentLine) => measured(row) ? (
              <Input
                aria-label="Thể tích thực đo"
                placeholder="Để trống = tự ước tính theo lô"
                inputMode="decimal"
                size="small"
                disabled={locked}
                className="min-w-56 text-right tabular-nums"
                value={volumes[row._id] ?? ''}
                onChange={e => setVolumes(previous => ({ ...previous, [row._id]: e.target.value }))}
              />
            ) : '—',
          }] : []),
        ]} />
      )}
    </Card>
    {hasFooterActions && <div className="mobile-sticky-bar flex flex-col-reverse sm:flex-row sm:flex-wrap sm:items-center sm:justify-end gap-2 py-3 md:static md:border-0 md:bg-transparent md:px-0">
      {doc.capabilities?.cancel && (
        <Button
          variant="outline"
          danger
          leftIcon={<CloseOutlined />}
          disabled={locked}
          onClick={() => setCancelOpen(true)}
          className="w-full sm:w-auto"
        >
          Hủy phiếu
        </Button>
      )}
      {editable && (
        <Button
          type="primary"
          leftIcon={<CheckOutlined />}
          disabled={!command.retry && (!valid || !locations.length)}
          loading={isLoading}
          onClick={() => void handlePost()}
          className="w-full sm:w-auto"
        >
          {command.retry ? 'Thử lại' : 'Cất giữ'}
        </Button>
      )}
      {doc.capabilities?.reversePreflight && (
        <Button
          variant="outline"
          danger
          leftIcon={<RollbackOutlined />}
          onClick={() => setReverseOpen(true)}
          className="w-full sm:w-auto"
        >
          Đảo phiếu
        </Button>
      )}
    </div>}
    {cancelOpen && doc.capabilities?.cancel && (
      <CancelDraftModal
        title={`Hủy phiếu tạm giữ ${doc.documentNo}`}
        onClose={() => setCancelOpen(false)}
        submit={async (reason, operationKey) => {
          await cancelCustody({ id: doc._id, body: { expectedVersion: doc.version, operationKey, reason } }).unwrap();
          message.success('Đã hủy phiếu tạm giữ');
        }}
      />
    )}
    {reverseOpen && doc.capabilities?.reversePreflight && (
      <CustodyReverseModal
        open={reverseOpen}
        custody={doc}
        onClose={() => setReverseOpen(false)}
        onReversed={() => {
          message.success('Đã đảo phiếu tạm giữ');
        }}
      />
    )}
  </PageContainer>;
}
