import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeftOutlined, CheckOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Input, PageContainer, PageHeader, Select, Steps, Table, Tag, message } from '@shared/ui';
import { InboundProcessBar } from '@shared/components';
import { useGetWarehouseLocationsQuery } from '@shared/api/warehouseLocationsApi';
import { useCommandAttempt } from '@shared/hooks/useCommandAttempt';
import { useNavigateBack } from '@shared/hooks';
import { commandError } from '@shared/lib/commandReceipt';
import { quantityError } from '@features/return-workflows/quantity';
import type { ReceivingDocumentLine } from '@features/purchase-orders/api/receivingApi';
import { useGetCustodyReceiptQuery, usePostCustodyReceiptMutation } from '../api/custodyApi';
import { CustodySupplierReturnAction } from './CustodySupplierReturnAction';

const qualities: Record<string, string> = { GOOD: 'Đạt', DAMAGED: 'Hư hỏng', PENDING: 'Chờ kiểm', BLOCKED: 'Cách ly' };

export function CustodyDetailPage() {
  const { id = '' } = useParams();
  const goBack = useNavigateBack('/custody-receipts');
  const query = useGetCustodyReceiptQuery(id, { skip: !id });
  const doc = query.currentData?.data;
  const warehouseId = doc?.header.warehouseId ?? '';
  const { currentData: locationData, isFetching: loadingLocations } = useGetWarehouseLocationsQuery({ warehouseId }, { skip: !warehouseId || doc?.workflowStatus !== 'DRAFT' });
  const locations = (locationData?.data.items ?? []).filter(loc => ['CUSTODY', 'QUARANTINE'].includes(loc.kind));
  const [post, { isLoading }] = usePostCustodyReceiptMutation();
  const [destinations, setDestinations] = useState<Record<string, string>>({});
  const [volumes, setVolumes] = useState<Record<string, string>>({});
  const command = useCommandAttempt<Parameters<typeof post>[0]>();

  if (query.isLoading) return <div className="p-6">Đang tải phiếu tạm giữ…</div>;
  if (!doc) return <Alert type="error" message="Không tải được phiếu tạm giữ" />;

  const lines = doc.lines ?? [];
  const editable = doc.workflowStatus === 'DRAFT' && doc.capabilities?.post;
  const locked = isLoading || command.retry;
  const target = (line: ReceivingDocumentLine) => destinations[line._id] ?? locations[0]?._id;
  const measured = (line: ReceivingDocumentLine) => line.details.packagingCondition !== 'SEALED';
  const valid = lines.length > 0
    && lines.every(row => target(row) && (!measured(row) || !quantityError(volumes[row._id])));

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
              packagingState: line.details.packagingCondition === 'OPENED' ? 'OPEN' : 'LOOSE',
              quantityBase: line.qtyBase, measuredVolumeMm3: volumes[line._id],
            }],
          })),
        },
      }), input => post(input).unwrap());
      message.success('Đã đưa hàng vào khu tạm giữ');
    } catch (error) {
      message.error(commandError(error, 'Chưa ghi nhận được thao tác đưa hàng vào khu tạm giữ'));
    }
  };
  const status = doc.workflowStatus === 'DRAFT' ? 'Chờ đưa vào khu' : doc.workflowStatus === 'POSTED' ? 'Đang tạm giữ' : 'Đã đóng';
  return <PageContainer>
    <InboundProcessBar activeKeyOverride="custody" />
    <PageHeader title={`Phiếu tạm giữ ${doc.documentNo}`} />
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Button variant="outline" leftIcon={<ArrowLeftOutlined />} onClick={goBack}>Quay lại</Button>
    </div>
    <Steps current={0} items={[{ title: 'Đưa vào khu tạm giữ', status: doc.workflowStatus === 'DRAFT' ? 'process' : 'finish' }]} />
    <div className="grid gap-6 lg:grid-cols-12">
      <Card title="Thông tin chung" className="lg:col-span-8">
        <dl className="grid gap-4 sm:grid-cols-3">
          <div><dt className="text-slate-500">Chứng từ nguồn</dt>
            <dd className="space-y-1">
              {doc.header.purchaseOrderId && <div>
                <span className="text-slate-500">Đơn mua: </span>
                <Link className="text-brand" to={`/purchase-orders/${encodeURIComponent(doc.header.purchaseOrderId)}`}>
                  {doc.header.purchaseOrderNo || doc.header.purchaseOrderId}
                </Link>
              </div>}
              {doc.sourceInspection && <div>
                <span className="text-slate-500">Biên bản kiểm: </span>
                <Link className="text-brand" to={`/inspections/${encodeURIComponent(doc.sourceInspection.id)}`}>{doc.sourceInspection.documentNo}</Link>
              </div>}
              {!doc.header.purchaseOrderId && !doc.sourceInspection && '—'}
            </dd></div>
          <div><dt className="text-slate-500">Nhà cung cấp</dt><dd>{doc.header.supplierName ?? '—'}</dd></div>
          <div><dt className="text-slate-500">Kho</dt><dd>{doc.header.warehouseName ?? '—'}</dd></div>
        </dl>
      </Card>
      <Card title="Theo dõi tình trạng" className="lg:col-span-4">
        <Tag color={doc.workflowStatus === 'DRAFT' ? 'warning' : 'success'}>{status}</Tag>
      </Card>
    </div>
    {editable && !loadingLocations && !locations.length && <Alert type="warning" showIcon message="Hãy thiết lập vị trí tạm giữ hoặc cách ly cho kho này" />}
    <Card title="Hàng tạm giữ">
      <Table<ReceivingDocumentLine> rowKey="_id" dataSource={lines} pagination={false} columns={[
        { title: 'Mặt hàng', render: (_, row) => row.productNameSnapshot ?? row.productId ?? '—' },
        { title: 'Số lô', render: (_, row) => row.lotLabelSnapshot ?? row.lotId },
        { title: 'SL theo ĐVT gốc', dataIndex: 'qtyBase', align: 'right' },
        { title: 'Chất lượng', render: (_, row) => qualities[row.details.qualityCode] ?? '—' },
        ...(doc.capabilities?.createSupplierReturn ? [{ title: 'Thao tác', render: (_: unknown, row: ReceivingDocumentLine) => <CustodySupplierReturnAction document={doc} line={row} /> }] : []),
        { title: 'Vị trí tạm giữ', render: (_, row) => editable ?
          <Select aria-label="Vị trí tạm giữ" className="min-w-40" loading={loadingLocations} disabled={locked}
            value={target(row)} placeholder="Chọn vị trí"
            options={locations.map(loc => ({ value: loc._id, label: loc.name ? `${loc.code} · ${loc.name}` : loc.code }))}
            onChange={value => setDestinations(previous => ({ ...previous, [row._id]: value }))} /> :
          row.holdingLocationCode ?? row.holdingLocationId ?? '—' },
        ...(editable && lines.some(measured) ? [{
          title: 'Thể tích đo (mm³)',
          render: (_: unknown, row: ReceivingDocumentLine) => measured(row) ? (
            <Input
              aria-label="Thể tích thực đo"
              type="number"
              size="small"
              min="0"
              step="any"
              disabled={locked}
              className="w-32 text-right tabular-nums"
              value={volumes[row._id] ?? ''}
              onChange={e => setVolumes(previous => ({ ...previous, [row._id]: e.target.value }))}
            />
          ) : '—',
        }] : []),
      ]} />
    </Card>
    {editable && <div className="sticky bottom-0 flex justify-end border-t border-slate-200 bg-white p-3">
      <Button type="primary" leftIcon={<CheckOutlined />} disabled={!command.retry && (!valid || !locations.length)} loading={isLoading}
        onClick={() => void handlePost()}>{command.retry ? 'Thử lại' : 'Đưa vào khu tạm giữ'}</Button>
    </div>}
  </PageContainer>;
}
