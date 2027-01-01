import { ReceiptPutawayAction } from './ReceiptPutawayAction';
import { warehouseTransfersVisible } from '@config/salesVisibility';
import { Link } from 'react-router-dom';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { Button, Card, PageContainer, PageHeader, Tag } from '@shared/ui';
import { useHasPermission, useNavigateBack } from '@shared/hooks';
import { ExcelDocumentExportButton } from '@shared/components/ExcelExportButton';
import { formatDate } from '@shared/lib';
import { GOODS_RECEIPT_KINDS } from '../api/receiptsApi';
import type { GenericReceiptDocument } from '@shared/types/receipts/receipt.types';
import { SourceReceiptForm } from '../create/SourceReceiptForm';
import { ReceiptLinesTable } from './ReceiptLinesTable';
import { getReceiptStatusTag } from './utils';
import { ReturnStockActions } from '@features/return-workflows/detail/components/ReturnStockActions';

export function SourceReceiptDetail({ receipt, refresh }: { receipt: GenericReceiptDocument; refresh: () => void }) {
  const goBack = useNavigateBack('/receipts');
  const canInspectReturn = useHasPermission('customer_return:inspect');
  const canPostReturn = useHasPermission('customer_return:post');
  const canReceiveTransfer = useHasPermission('stock_transfer:receive');
  const { header, documentKind } = receipt;
  const kind = GOODS_RECEIPT_KINDS.find(kind => kind.value === documentKind)?.label;
  const status = getReceiptStatusTag(receipt.workflowStatus);
  const reference = documentKind === 'CUSTOMER_RETURN' ? { id: header.returnId, route: '/returns' }
    : documentKind === 'FAILED_DELIVERY' ? header.goodsIssueId ? { id: header.goodsIssueId, route: '/goods-issues' } : { id: header.failedDeliveryId, route: '/failed-deliveries' }
    : { id: header.transferRequestId, route: '/transfers' };
  const inspectTransferDraft = documentKind === 'TRANSFER' && receipt.workflowStatus === 'DRAFT' && Boolean(header.dispatchId) && canReceiveTransfer;
  const editCustomerDraft = documentKind === 'CUSTOMER_RETURN' && receipt.workflowStatus === 'DRAFT' && Boolean(header.returnId) && canPostReturn;
  const inspectionId = documentKind === 'CUSTOMER_RETURN' ? receipt.lines?.find(line => line.inspectionId)?.inspectionId : undefined;
  const inspectionLink = canInspectReturn && header.returnId && inspectionId &&
    <Button variant="outline" to={`/returns/${encodeURIComponent(header.returnId)}?inspectionRecord=${encodeURIComponent(inspectionId)}`}>Phiếu kiểm</Button>;
  const returnActions = documentKind === 'CUSTOMER_RETURN' && header.returnId && canPostReturn &&
    ['DRAFT', 'POSTED'].includes(receipt.workflowStatus)
    ? <ReturnStockActions sourceId={header.returnId} documentId={receipt._id} supplier={false}
        draft={receipt.workflowStatus === 'DRAFT'} refresh={refresh} /> : null;
  return <PageContainer>
    <PageHeader title={documentKind === 'CUSTOMER_RETURN' ? <span className="flex flex-wrap items-center gap-3">
      <span>{receipt.documentNo}</span><Tag color={status.color}>{status.label}</Tag>
    </span> : receipt.documentNo} />
    {!editCustomerDraft && <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
      <Button variant="outline" leftIcon={<ArrowLeftOutlined />} className="w-fit" onClick={goBack}>Quay lại</Button>
      <div className="flex w-full flex-wrap items-center gap-2 md:w-auto">
        <ExcelDocumentExportButton document={receipt} title={receipt.documentNo} />
        {inspectionLink}
        <ReceiptPutawayAction id={receipt._id} taskId={receipt.putawayTaskId} />
        {returnActions}
      </div>
    </div>}
    {editCustomerDraft ? <SourceReceiptForm key={receipt._id} kind="CUSTOMER_RETURN" id={header.returnId!} onCancel={goBack}
      headerActions={<><ExcelDocumentExportButton document={receipt} title={receipt.documentNo} />{inspectionLink}{returnActions}</>} /> : inspectTransferDraft ? <SourceReceiptForm kind="TRANSFER" id={header.dispatchId!} /> : <>
      <div className="grid gap-6 lg:grid-cols-12">
        <Card title="Thông tin chung" className="lg:col-span-8">
          <dl className="grid gap-4 sm:grid-cols-3">
            <div><dt className="text-text-secondary">Loại phiếu</dt><dd>{kind}</dd></div>
            <div><dt className="text-text-secondary">Kho nhập</dt><dd>{header.warehouseName ?? header.warehouseId ?? '—'}</dd></div>
            <div><dt className="text-text-secondary">Ngày nhập</dt><dd>{formatDate(header.receivedAt ?? receipt.occurredAt ?? receipt.createdAt, 'Asia/Ho_Chi_Minh') || '—'}</dd></div>
          </dl>
        </Card>
        <Card title="Theo dõi tình trạng" className="lg:col-span-4">
          <Tag color={status.color}>{status.label}</Tag>
          <div className="mt-2"><span className="block text-text-secondary">Tham chiếu</span>
            {reference.id && (reference.route !== '/transfers' || warehouseTransfersVisible) ? <Link className="text-brand" to={`${reference.route}/${encodeURIComponent(reference.id)}`}>{header.dispatchId ?? reference.id}</Link> : header.dispatchId ?? reference.id ?? '—'}</div>
        </Card>
      </div>
      <Card title="Hàng hóa"><ReceiptLinesTable lines={receipt.lines ?? []} customerReturn={documentKind === 'CUSTOMER_RETURN'} /></Card>
    </>}
  </PageContainer>;
}
