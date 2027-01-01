import { ReceiptPutawayAction } from './ReceiptPutawayAction';
import { isDocumentKindVisible } from '@config/salesVisibility';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckOutlined,
  CloseOutlined,
  FileTextOutlined,
  DragOutlined,
  PlusOutlined,
  ReloadOutlined,
  RollbackOutlined,
} from '@ant-design/icons';
import {
  ActionDropdown,
  type ActionItem,
  Alert,
  Button,
  DetailPageSkeleton,
  PageContainer,
  PageHeader,
  Tag,
} from '@shared/ui';
import { ExcelDocumentExportButton } from '@shared/components/ExcelExportButton';
import { useHasPermission, useNavigateBack } from '@shared/hooks';
import type { ReceivingDocument } from '@shared/types/receiving/receiving.types';
import { useGetGenericReceiptDetailQuery } from '../api/receiptsApi';
import { OtherReceiptDetail } from './OtherReceiptDetail';
import { SourceReceiptDetail } from './SourceReceiptDetail';
import { useReceiptActions } from './hooks/useReceiptActions';
import { PurchaseReceiptReview } from './PurchaseReceiptReview';
import { getReceiptStatusTag } from './utils';

export function ReceiptDetailPage() {
  const { id = '' } = useParams();
  const goBack = useNavigateBack('/receipts');
  const query = useGetGenericReceiptDetailQuery(id, { skip: !id });
  const doc = query.currentData?.data;
  if (!doc) return <PageContainer>
    <PageHeader title="Phiếu nhập kho" />
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Button variant="outline" leftIcon={<ArrowLeftOutlined />} onClick={goBack}>Quay lại</Button>
    </div>
    {query.isError
      ? <Alert type="error" message="Không tìm thấy hoặc không có quyền xem phiếu nhập" action={<Button icon={<ReloadOutlined />} onClick={() => void query.refetch()}>Thử lại</Button>} />
      : <DetailPageSkeleton compact ariaLabel="Đang tải phiếu nhập kho" tableRows={4} tableColumns={4} />}
  </PageContainer>;
  if (!isDocumentKindVisible(doc.documentKind)) return <PageContainer><Alert type="warning" title="Phiếu nhập liên quan đến bán hàng đang tạm ẩn." /><Button onClick={goBack}>Quay lại</Button></PageContainer>;
  if (doc.documentKind === 'OTHER') return <OtherReceiptDetail key={doc._id} receipt={doc} />;
  if (doc.documentKind === 'PURCHASE' && doc.purchase) {
    return <PurchaseReceiptDetail key={doc._id} receipt={doc.purchase} reload={() => void query.refetch()} />;
  }
  return <SourceReceiptDetail receipt={doc} refresh={() => void query.refetch()} />;
}

function PurchaseReceiptDetail({ receipt, reload }: { receipt: ReceivingDocument; reload: () => void }) {
  const navigate = useNavigate();
  const goBack = useNavigateBack('/receipts');
  const canCreateInspection = useHasPermission('goods_receipt_inspection:create');
  const canCreateRelocation = useHasPermission('stock_relocation:create');
  const actions = useReceiptActions(receipt, reload);
  const canRecreateFromPo =
    receipt.workflowStatus === 'REVERSED' &&
    canCreateInspection &&
    Boolean(receipt.header?.purchaseOrderId) &&
    ['OPEN', 'PARTIAL'].includes(actions.source.data?.data?.workflowStatus ?? '');
  const receivingLines = receipt.lines?.filter(line => line.details.qualityCode === 'GOOD' && line.receivingBalanceId) ?? [];
  // shortcut: one source per move, offer separate links if receipts need multiple moves from this page.
  const fromLocationId = receivingLines.find(line => line.details.receivingLocationId)?.details.receivingLocationId;
  const warehouseId = receipt.header.warehouseId;
  const relocationSearch = warehouseId && fromLocationId && new URLSearchParams({
    warehouseId,
    fromLocationId,
    balanceIds: [...new Set(receivingLines
      .filter(line => line.details.receivingLocationId === fromLocationId)
      .map(line => line.receivingBalanceId))].join(','),
    reason: `Cất hàng phiếu ${receipt.documentNo}`,
  });
  const handleReload = () => {
    reload();
    if (actions.canReadPO && receipt.header.purchaseOrderId) void actions.source.refetch();
  };

  const statusTag = receipt ? getReceiptStatusTag(receipt.workflowStatus) : null;

  const menuActions: ActionItem[] = [
    {
      key: 'reload',
      label: 'Làm mới',
      icon: <ReloadOutlined />,
      onClick: handleReload,
    },
    ...(receipt?.workflowStatus === 'DRAFT' && actions.canCancel
      ? [
          {
            key: 'cancel',
            label: 'Hủy phiếu',
            icon: <CloseOutlined />,
            danger: true,
            onClick: () => actions.setCancelModalOpen(true),
          },
        ]
      : []),
    ...(receipt?.workflowStatus === 'POSTED' && actions.canReverse
      ? [
          {
            key: 'reverse',
            label: 'Hoàn tác',
            icon: <RollbackOutlined />,
            danger: true,
            onClick: () => actions.setReverseModalOpen(true),
          },
        ]
      : []),
  ];


  const headerExtra = receipt ? (
    <div className="flex w-full flex-wrap items-center gap-2 md:w-auto">
      {receipt.workflowStatus === 'DRAFT' && actions.canPost && (
        <Button
          type="primary"
          leftIcon={<CheckOutlined />}
          aria-label="Xác nhận nhập kho"
          loading={actions.isLoading}
          className="w-full md:order-2 md:w-auto"
          disabled={
            !actions.source.data ||
            actions.source.isFetching ||
            Boolean(actions.source.error) ||
            actions.uncertain ||
            actions.isLoading
          }
          onClick={() => actions.setPostModalOpen(true)}
        >
          Nhập kho
        </Button>
      )}

      <ReceiptPutawayAction id={receipt._id} taskId={receipt.putawayTaskId}
        mayOpen={receipt.workflowStatus === 'POSTED' && receipt.version > 0 && receipt.capabilities?.putaway} />
      {canCreateRelocation && receipt.capabilities?.relocate && relocationSearch && (
        <Button
          type="primary"
          leftIcon={<DragOutlined />}
          aria-label="Chuyển vị trí"
          className="w-full md:order-2 md:w-auto"
          to={`/location-moves/create?${relocationSearch}`}
        >
          Chuyển vị trí
        </Button>
      )}

      {canRecreateFromPo && (
        <Button
          type="primary"
          leftIcon={<PlusOutlined />}
          className="w-full md:order-2 md:w-auto"
          onClick={() => navigate(`/inspections/create?poId=${encodeURIComponent(receipt.header.purchaseOrderId)}`)}
        >
          Tạo phiếu nhập kho mới từ PO
        </Button>
      )}

      {actions.canReadPO && receipt.header?.purchaseOrderId && (
        <Button
          variant="outline"
          leftIcon={<FileTextOutlined />}
          className="flex-1 md:order-1 md:flex-none"
          to={`/purchase-orders/${receipt.header.purchaseOrderId}`}
        >
          Đơn mua
        </Button>
      )}

      <div className="flex items-center gap-2 md:order-3">
        <ExcelDocumentExportButton document={receipt} title={receipt.documentNo} />
        <ActionDropdown label="⋯" aria-label="⋯" actions={menuActions} />
      </div>
    </div>
  ) : null;

  return (
    <PageContainer>
      <PageHeader
        breadcrumbItems={[
          { title: 'Phiếu nhập kho', path: '/receipts' },
          ...(receipt?.documentNo ? [receipt.documentNo] : []),
        ]}
        title={
          receipt && statusTag ? (
            <span className="flex flex-wrap items-center gap-2 sm:gap-3">
              <span className="break-all">{receipt.documentNo}</span>
              <Tag color={statusTag.color} className="m-0">{statusTag.label}</Tag>
            </span>
          ) : (
            'Phiếu nhập kho'
          )
        }
      />

      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
        <Button variant="outline" leftIcon={<ArrowLeftOutlined />} className="w-fit" onClick={goBack}>
          Quay lại
        </Button>
        <div className="flex w-full flex-wrap items-center gap-2 md:w-auto">{headerExtra}</div>
      </div>

      <PurchaseReceiptReview receipt={receipt} actions={actions} onReload={handleReload} />
    </PageContainer>
  );
}
