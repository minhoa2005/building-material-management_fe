import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { CalendarOutlined } from '@ant-design/icons';
import { useHasPermission } from '@shared/hooks';
import { Alert, Button, Card, PageHeader, Result, Tag } from '@shared/ui';
import {
  useGetPurchaseOrderQuery,
  useGetPurchaseOrderReceivingSummaryQuery,
} from '../api/purchaseOrdersApi';
import { ReceivingWorkspace } from './components/ReceivingWorkspace';
import { PurchaseOrderDraftActions } from './components/PurchaseOrderDraftActions';
import { PurchaseOrderProgressTable } from './components/PurchaseOrderProgressTable';
import { RescheduleExpectedOnModal } from './components/RescheduleExpectedOnModal';

export const PurchaseOrderDetailPage: React.FC = () => {
  const { id } = useParams();
  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
  const canReadOrder = useHasPermission('purchase_order:read');
  const hasUpdate = useHasPermission('purchase_order:update');
  const canRead = canReadOrder || hasUpdate;

  const { data, error, isLoading, refetch } = useGetPurchaseOrderQuery(id ?? '', { skip: !id || !canRead });
  const summaryQuery = useGetPurchaseOrderReceivingSummaryQuery(id ?? '', {
    skip: !id || !canRead,
  });

  if (!canRead) return <Result status="403" title="Bạn không có quyền xem đơn mua hàng này" />;
  if (isLoading) return <div className="p-6">Đang tải đơn mua hàng...</div>;
  if (error || !data?.data) {
    const status = error && 'status' in error ? error.status : undefined;
    return <Result status={status === 404 ? '404' : status === 403 ? '403' : 'error'}
      title={status === 404 ? 'Không tìm thấy đơn mua hàng' : status === 403 ? 'Bạn không có quyền xem đơn mua hàng này' : 'Không thể tải đơn mua hàng'}
      extra={<div className="flex gap-2 justify-center"><Button to="/purchase-orders">Về danh sách đơn mua hàng</Button>{status !== 404 && status !== 403 && <Button onClick={() => refetch()}>Thử lại</Button>}</div>} />;
  }

  const order = data.data;
  const date = (value: string | null) => value ? new Date(value).toLocaleDateString('vi-VN') : '—';
  const canReschedule = hasUpdate && ['OPEN', 'PARTIAL'].includes(order.workflowStatus);

  return <div className="w-full min-w-0 space-y-6 p-6">
    <PageHeader className="[&>div:last-child]:w-full md:[&>div:last-child]:w-auto"
      title={`Đơn mua hàng ${order.documentNo}`} extra={<PurchaseOrderDraftActions key={order.id} order={order} />} />
    <Button to="/purchase-orders">Về danh sách đơn mua hàng</Button>
    <Card className="p-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>Nhà cung cấp: <strong>{order.supplier?.name || order.supplier?.code || '—'}</strong></div>
        <div>Kho nhận: <strong>{order.warehouse?.name || order.warehouse?.code || '—'}</strong></div>
        <div>Trạng thái: <Tag>{order.workflowStatus}</Tag></div>
        <div>Ngày lập: {date(order.createdAt)}</div>
        <div className="flex items-center gap-2">
          <span>Ngày dự kiến giao: <strong>{date(order.expectedOn)}</strong></span>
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
        <div>Phiên bản: {order.version}</div>
      </div>
    </Card>
    {order.workflowStatus === 'DRAFT' && <Alert type="info" showIcon message="PO đang ở trạng thái Nháp. Kế toán cần xác nhận PO trước khi nhân viên kho tiếp nhận hàng." />}
    {order.outstandingStatus === 'UNKNOWN' && <Alert type="warning" showIcon message="Chưa đủ căn cứ xác định tiến độ nhận của đơn mua hàng." />}
    
    <PurchaseOrderProgressTable
      order={order}
      quantities={summaryQuery.data?.data.quantities}
      isLoading={summaryQuery.isLoading}
    />

    <ReceivingWorkspace
      poId={order.id}
      status={order.workflowStatus}
      documents={summaryQuery.data?.data.documents}
      quantities={summaryQuery.data?.data.quantities}
      isSummaryLoading={summaryQuery.isLoading}
    />

    {hasUpdate && isRescheduleOpen && (
      <RescheduleExpectedOnModal
        order={order}
        onClose={() => setIsRescheduleOpen(false)}
      />
    )}
  </div>;
};
