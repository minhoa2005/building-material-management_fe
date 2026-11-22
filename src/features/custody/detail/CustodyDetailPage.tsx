import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeftOutlined, CheckOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Card, DetailPageSkeleton, Input, PageContainer, PageHeader, Select, Steps, Table, Tag, message } from '@shared/ui';
import { useGetCustodyLocationsQuery } from '@shared/api/warehouseLocationsApi';
import { useCommandAttempt } from '@shared/hooks/useCommandAttempt';
import { useNavigateBack } from '@shared/hooks';
import { commandError } from '@shared/lib/commandReceipt';
import { formatQuantity } from '@shared/lib/format';
import { quantityError } from '@features/return-workflows/quantity';
import type { ReceivingDocumentLine } from '@features/purchase-orders/api/receivingApi';
import { useGetCustodyReceiptQuery, usePostCustodyReceiptMutation } from '../api/custodyApi';
import { CustodySupplierReturnAction } from './CustodySupplierReturnAction';
import { ExcelDocumentExportButton } from '@shared/components/ExcelExportButton';

const qualities: Record<string, string> = { GOOD: 'Đạt', DAMAGED: 'Hư hỏng', PENDING: 'Chờ kiểm', BLOCKED: 'Cách ly' };

export function CustodyDetailPage() {
  const { id = '' } = useParams();
  const goBack = useNavigateBack('/custody-receipts');
  const query = useGetCustodyReceiptQuery(id, { skip: !id });
  const doc = query.currentData?.data;
  const warehouseId = doc?.header.warehouseId ?? '';
  const { currentData: locationData, isFetching: loadingLocations, isError: locationError } = useGetCustodyLocationsQuery(warehouseId, { skip: !warehouseId || doc?.workflowStatus !== 'DRAFT' });
  const locations = locationError ? [] : locationData?.data.items ?? [];
  const [post, { isLoading }] = usePostCustodyReceiptMutation();
  const [destinations, setDestinations] = useState<Record<string, string>>({});
  const [volumes, setVolumes] = useState<Record<string, string>>({});
  const command = useCommandAttempt<Parameters<typeof post>[0]>();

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

  const lines = doc.lines ?? [];
  const editable = doc.workflowStatus === 'DRAFT' && doc.capabilities?.post;
  const locked = isLoading || command.retry;
  const target = (line: ReceivingDocumentLine) => destinations[line._id] ?? locations[0]?._id;
  const measured = (line: ReceivingDocumentLine) => line.details.packagingCondition !== 'SEALED';
  const valid = lines.length > 0
    && lines.every(row => target(row) && (!measured(row) || !volumes[row._id] || !quantityError(volumes[row._id])));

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
              ...(volumes[line._id] ? { measuredVolumeMm3: volumes[line._id] } : {}),
            }],
          })),
        },
      }), input => post(input).unwrap());
      message.success('Đã đưa hàng vào khu tạm giữ');
    } catch (error) {
      message.error(commandError(error, 'Chưa ghi nhận được thao tác đưa hàng vào khu tạm giữ'));
    }
  };
  const status = doc.workflowStatus === 'DRAFT' ? 'Chờ cất giữ' : doc.workflowStatus === 'POSTED' ? 'Đang tạm giữ' : 'Đã đóng';
  return <PageContainer>
    <PageHeader title={`Phiếu tạm giữ ${doc.documentNo}`} extra={<ExcelDocumentExportButton document={doc} title={doc.documentNo} />} />
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Button variant="outline" leftIcon={<ArrowLeftOutlined />} onClick={goBack}>Quay lại</Button>
    </div>
    <Steps current={0} items={[{ title: 'Lưu vào khu tạm giữ', status: doc.workflowStatus === 'DRAFT' ? 'process' : 'finish' }]} />
    <div className="grid gap-6 lg:grid-cols-12">
      <Card title="Thông tin chung" className="lg:col-span-8">
        <dl className="grid gap-4 sm:grid-cols-3">
          <div><dt className="text-slate-500">Phiếu liên quan</dt>
            <dd className="space-y-1">
              {doc.header.purchaseOrderId && <div>
                <span className="text-slate-500">Đơn mua: </span>
                <Link className="text-brand" to={`/purchase-orders/${encodeURIComponent(doc.header.purchaseOrderId)}`}>
                  {doc.header.purchaseOrderNo || doc.header.purchaseOrderId}
                </Link>
              </div>}
              {doc.sourceInspection && <div>
                <span className="text-slate-500">Phiếu kiểm: </span>
                <Link className="text-brand" to={`/inspections/${encodeURIComponent(doc.sourceInspection.id)}`}>{doc.sourceInspection.documentNo}</Link>
              </div>}
              {!doc.header.purchaseOrderId && !doc.sourceInspection && '—'}
            </dd></div>
          <div><dt className="text-slate-500">Nhà cung cấp</dt><dd>{doc.header.supplierName ?? '—'}</dd></div>
          <div><dt className="text-slate-500">Kho</dt><dd>{doc.header.warehouseName ?? '—'}</dd></div>
        </dl>
      </Card>
      <Card title="Tình trạng" className="lg:col-span-4">
        <Tag color={doc.workflowStatus === 'DRAFT' ? 'warning' : 'success'}>{status}</Tag>
      </Card>
    </div>
    {editable && locationError && <Alert type="error" showIcon message="Không tải đủ vị trí tạm giữ. Vui lòng tải lại trang." />}
    {editable && !locationError && !loadingLocations && !locations.length && <Alert type="warning" showIcon message="Hãy thiết lập vị trí tạm giữ hoặc cách ly cho kho này" />}
    <Card title="Hàng tạm giữ">
      <Table<ReceivingDocumentLine> rowKey="_id" dataSource={lines} pagination={false} scroll={{ x: 'max-content' }} columns={[
        { title: 'Mặt hàng', render: (_, row) => row.productNameSnapshot ?? row.productId ?? '—' },
        { title: 'Số lô', render: (_, row) => row.lotLabelSnapshot ?? row.lotId },
        { title: 'Số lượng', align: 'right', className: 'tabular-nums', render: (_, row) => formatQuantity(row.qtyBase, row.baseUnitSnapshot) },
        { title: 'Chất lượng', render: (_, row) => qualities[row.details.qualityCode] ?? '—' },
        ...(doc.capabilities?.createSupplierReturn ? [{ title: 'Thao tác', render: (_: unknown, row: ReceivingDocumentLine) => <CustodySupplierReturnAction document={doc} line={row} /> }] : []),
        { title: 'Vị trí tạm giữ', render: (_, row) => editable ?
          <Select aria-label="Vị trí tạm giữ" className="min-w-40" loading={loadingLocations} disabled={locked}
            value={target(row)} placeholder="Chọn vị trí"
            options={locations.map(loc => ({ value: loc._id, label: loc.name ? `${loc.code} · ${loc.name}` : loc.code }))}
            onChange={value => setDestinations(previous => ({ ...previous, [row._id]: value }))} /> :
          row.holdingLocationCode ?? row.holdingLocationId ?? '—' },
        ...(editable && lines.some(measured) ? [{
          title: 'Thể tích thực đo (mm³, tùy chọn)',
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
    </Card>
    {editable && <div className="sticky bottom-0 flex justify-end border-t border-slate-200 bg-white p-3">
      <Button type="primary" leftIcon={<CheckOutlined />} disabled={!command.retry && (!valid || !locations.length)} loading={isLoading}
        onClick={() => void handlePost()}>{command.retry ? 'Thử lại' : 'Cất giữ'}</Button>
    </div>}
  </PageContainer>;
}
