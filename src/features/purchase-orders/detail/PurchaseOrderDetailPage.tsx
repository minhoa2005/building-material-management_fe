import { ExactDecimal, exactOrZero } from '@shared/lib/exactDecimal';
import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftOutlined, CalendarOutlined, MailOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { useHasPermission, useNavigateBack } from '@shared/hooks';
import {
  Alert,
  Button,
  Card,
  DetailPageSkeleton,
  InlineValueSkeleton,
  PageContainer,
  PageHeader,
  Result,
  Tabs,
  Tag,
} from '@shared/ui';
import {
  useGetPurchaseOrderQuery,
  useGetPurchaseOrderReceivingSummaryQuery,
} from '../api/purchaseOrdersApi';
import { SupplierEmailDialog } from './components/SupplierEmailDialog';
import { PurchaseOrderDraftActions } from './components/PurchaseOrderDraftActions';
import { PurchaseOrderProgressTable } from './components/PurchaseOrderProgressTable';
import { PurchaseOrderDocumentsTable } from './components/PurchaseOrderDocumentsTable';
import { PurchaseOrderReceivingHistoryTab } from './components/PurchaseOrderReceivingHistoryTab';
import { RescheduleExpectedOnModal } from './components/RescheduleExpectedOnModal';
import { ExcelDocumentExportButton } from '@shared/components/ExcelExportButton';
import { formatDayVi } from '@shared/lib/format';

const orderLabels: Record<string, string> = {
  DRAFT: 'Bản nháp', OPEN: 'Chờ nhận hàng', PARTIAL: 'Đã nhận một phần', COMPLETED: 'Đã nhận đủ',
  CLOSED: 'Đã đóng', CANCELLED: 'Đã hủy',
};

export const PurchaseOrderDetailPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const goBack = useNavigateBack('/purchase-orders');
  const [activeTab, setActiveTab] = useState<string>('progress');
  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const canReadOrder = useHasPermission('purchase_order:read');
  const canCreateInspection = useHasPermission('goods_receipt_inspection:create');
  const canRead = canReadOrder;

  const { data, error, isLoading, refetch } = useGetPurchaseOrderQuery(id ?? '', {
    skip: !id || !canRead,
  });
  const summaryQuery = useGetPurchaseOrderReceivingSummaryQuery(id ?? '', {
    skip: !id || !canRead,
  });

  if (!canRead) return <Result status="403" title="Bạn không có quyền xem đơn mua hàng này" />;
  if (isLoading) {
    return (
      <DetailPageSkeleton
        title="Đơn mua hàng"
        ariaLabel="Đang tải đơn mua hàng"
        tableRows={5}
        tableColumns={7}
      />
    );
  }
  if (error || !data?.data) {
    const status = error && 'status' in error ? error.status : undefined;
    return (
      <Result
        status={status === 404 ? '404' : status === 403 ? '403' : 'error'}
        title={
          status === 404
            ? 'Không tìm thấy đơn mua hàng'
            : status === 403
            ? 'Bạn không có quyền xem đơn mua hàng này'
            : 'Không thể tải đơn mua hàng'
        }
        extra={
          <div className="flex gap-2 justify-center">
            <Button variant="outline" leftIcon={<ArrowLeftOutlined />} onClick={goBack}>
              Quay lại
            </Button>
            {status !== 404 && status !== 403 && (
              <Button icon={<ReloadOutlined />} onClick={() => refetch()}>Thử lại</Button>
            )}
          </div>
        }
      />
    );
  }

  const order = data.data;
  const date = (value: string | null) =>
    value ? formatDayVi(value) : '—';
  const canReschedule = order.canManage === true && ['OPEN', 'PARTIAL'].includes(order.workflowStatus);
  const canReceive = canCreateInspection && ['OPEN', 'PARTIAL'].includes(order.workflowStatus);
  const summary = summaryQuery.data?.data;
  const totals = (summary?.quantities ?? []).reduce((sum, line) => ({
    ordered: sum.ordered.plus(exactOrZero(line.orderedQtyBase)),
    received: sum.received.plus(exactOrZero(line.receivedQtyBase)),
  }), { ordered: new ExactDecimal(0), received: new ExactDecimal(0) });
  const progress = totals.ordered.gt(0) ? ExactDecimal.min(100, totals.received.div(totals.ordered).mul(100).toDecimalPlaces(0)).toFixed() : undefined;

  const tabItems = [
    {
      key: 'progress',
      label: 'Tiến độ mặt hàng',
      children: (
        <PurchaseOrderProgressTable
          order={order}
          quantities={summaryQuery.data?.data.quantities}
          isLoading={summaryQuery.isLoading}
        />
      ),
    },
    {
      key: 'documents',
      label: `Phiếu liên quan (${summaryQuery.data?.data.documents?.length ?? 0})`,
      children: (
        <PurchaseOrderDocumentsTable
          documents={summaryQuery.data?.data.documents ?? []}
          quantities={summaryQuery.data?.data.quantities ?? []}
          isLoading={summaryQuery.isLoading}
        />
      ),
    },
    {
      key: 'trips',
      label: 'Lịch sử nhập kho',
      children: <PurchaseOrderReceivingHistoryTab poId={order.id} />,
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        className="[&>div:last-child]:w-full md:[&>div:last-child]:w-auto"
        title={`Đơn mua hàng ${order.documentNo}`}
      />

      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
        <Button variant="outline" leftIcon={<ArrowLeftOutlined />} onClick={goBack} className="self-start">
          Quay lại
        </Button>
        <div className="flex flex-wrap items-center gap-2 max-[768px]:w-full">
          <PurchaseOrderDraftActions key={order.id} order={order} />
          {order.canManage && ['DRAFT', 'OPEN', 'PARTIAL'].includes(order.workflowStatus) && (
            <Button variant="outline" leftIcon={<MailOutlined />} onClick={() => setEmailOpen(true)}>Gửi email cho NCC</Button>
          )}
          {emailOpen && <SupplierEmailDialog key={'email-' + order.id} id={order.id} onClose={() => setEmailOpen(false)} />}
          {canReceive && (
            <Button
              type="primary"
              leftIcon={<PlusOutlined />}
              className="w-full md:w-auto"
              onClick={() => navigate(`/inspections/create?poId=${encodeURIComponent(order.id)}`)}
            >
              Tạo phiếu nhập kho
            </Button>
          )}
          <div className="w-full md:w-auto [&_button]:w-full md:[&_button]:w-auto">
            <ExcelDocumentExportButton document={order} title={order.documentNo} />
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:gap-6 lg:grid-cols-12">
      <Card title="Thông tin chung" className="lg:col-span-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
          <div>
            Nhà cung cấp: <strong>{order.supplier?.name || order.supplier?.code || '—'}</strong>
          </div>
          <div>
            Kho nhận: <strong>{order.warehouse?.name || order.warehouse?.code || '—'}</strong>
          </div>
          <div>
            Trạng thái: <Tag>{orderLabels[order.workflowStatus] ?? '—'}</Tag>
          </div>
          {order.sourceMode === 'DIRECT' && (
            <div>
              Loại đơn: <Tag className="text-(length:--font-size-sm) text-text-main!">Không tham chiếu</Tag>
            </div>
          )}
          <div>Ngày lập: {date(order.createdAt)}</div>
          <div className="flex flex-wrap items-center gap-2">
            <span>
              Ngày dự kiến giao: <strong>{date(order.expectedOn)}</strong>
            </span>
            {canReschedule && (
              <Button
                size="small"
                variant="outline"
                leftIcon={<CalendarOutlined />}
                onClick={() => setIsRescheduleOpen(true)}
              >
                Đổi ngày
              </Button>
            )}
          </div>
        </div>
      </Card>
      <Card title="Theo dõi tình trạng" className="lg:col-span-4">
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between">
            <dt>Tiến độ nhận</dt>
            <dd className="tabular-nums">
              {summaryQuery.isLoading ? (
                <InlineValueSkeleton ariaLabel="Đang tải tiến độ nhận" />
              ) : progress === undefined ? '—' : `${progress}%`}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt>Số chuyến nhận</dt>
            <dd className="tabular-nums">
              {summaryQuery.isLoading ? (
                <InlineValueSkeleton ariaLabel="Đang tải số chuyến nhận" />
              ) : (summary?.tripCount ?? '—')}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt>Số phiếu nhập</dt>
            <dd className="tabular-nums">
              {summaryQuery.isLoading ? (
                <InlineValueSkeleton ariaLabel="Đang tải số phiếu nhập" />
              ) : (summary?.documents?.filter(doc => doc.kind === 'GR_PURCHASE').length ?? '—')}
            </dd>
          </div>
        </dl>
      </Card>
      </div>

      {order.workflowStatus === 'DRAFT' && (
        <Alert
          type="info"
          showIcon
          message="Đơn đang ở trạng thái Nháp. Cần mở đơn trước khi nhân viên kho tiếp nhận hàng."
        />
      )}
      {order.outstandingStatus === 'UNKNOWN' && (
        <Alert
          type="warning"
          showIcon
          message="Chưa đủ căn cứ xác định tiến độ nhận của đơn mua hàng."
        />
      )}

      {/* 3 Tabs: Tiến độ dòng hàng, Chứng từ liên kết, Lịch sử nhập kho */}
      <Tabs
        activeKey={activeTab}
        className="status-tabs-wrap"
        onChange={setActiveTab}
        items={tabItems}
      />

      {canReschedule && isRescheduleOpen && (
        <RescheduleExpectedOnModal
          order={order}
          onClose={() => setIsRescheduleOpen(false)}
        />
      )}
    </PageContainer>
  );
};
