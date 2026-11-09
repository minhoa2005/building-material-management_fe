import React from 'react';
import { useParams } from 'react-router-dom';
import { useHasPermission } from '@shared/hooks';
import { Alert, Button, Card, PageHeader, Result, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useGetPurchaseOrderQuery, type PurchaseOrderLinePreview } from '../api/purchaseOrdersApi';
import { ReceivingWorkspace } from './components/ReceivingWorkspace';
import { PurchaseOrderDraftActions } from './components/PurchaseOrderDraftActions';

const columns: ColumnsType<PurchaseOrderLinePreview> = [
  { title: 'Mặt hàng', key: 'product', render: (_, line) => <span>{line.product.name ?? line.product.sku ?? line.product.id}</span> },
  { title: 'Đơn vị', key: 'uom', render: (_, line) => line.baseUom?.name ?? line.baseUom?.code ?? '—' },
  { title: 'Đã đặt', dataIndex: 'orderedQtyBase' },
  { title: 'NCC xác nhận', dataIndex: 'confirmedQtyBase', render: (value: string | null) => value ?? '—' },
  { title: 'SL đã nhập kho', dataIndex: 'receivedQtyBase', render: (value: string | null) => value ?? '—' },
  { title: 'Còn phải nhận', dataIndex: 'outstandingQtyBase', render: (value: string | null) => value ?? '—' },
  { title: 'Dữ liệu', key: 'quantityState', render: (_, line) => line.quantityState === 'INCOMPLETE' ? <Tag color="orange">Chưa đủ căn cứ</Tag> : <Tag color="green">Đầy đủ</Tag> },
];

export const PurchaseOrderDetailPage: React.FC = () => {
  const { id } = useParams();
  const canRead = useHasPermission('purchase_order:read') || useHasPermission('purchase_order:update');
  const { data, error, isLoading, refetch } = useGetPurchaseOrderQuery(id ?? '', { skip: !id || !canRead });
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
  return <div className="w-full min-w-0 space-y-6 p-6">
    <PageHeader className="[&>div:last-child]:w-full md:[&>div:last-child]:w-auto"
      title={`Đơn mua hàng ${order.documentNo}`} extra={<PurchaseOrderDraftActions key={order.id} order={order} />} />
    <Button to="/purchase-orders">Về danh sách đơn mua hàng</Button>
    <Card className="p-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>Nhà cung cấp: <strong>{order.supplier?.name ?? '—'}</strong></div>
        <div>Kho nhận: <strong>{order.warehouse?.name ?? '—'}</strong></div>
        <div>Trạng thái: <Tag>{order.workflowStatus}</Tag></div>
        <div>Ngày lập: {date(order.createdAt)}</div>
        <div>Ngày dự kiến giao: {date(order.expectedOn)}</div>
        <div>Phiên bản: {order.version}</div>
      </div>
    </Card>
    {order.workflowStatus === 'DRAFT' && <Alert type="info" showIcon message="PO đang ở trạng thái Nháp. Kế toán cần xác nhận PO trước khi nhân viên kho tiếp nhận hàng." />}
    {order.outstandingStatus === 'UNKNOWN' && <Alert type="warning" showIcon message="Chưa đủ căn cứ xác định tiến độ nhận của đơn mua hàng." />}
    <Card className="p-4"><h2 className="mb-4 font-semibold">Dòng hàng ({order.lines.length})</h2>
      <Table columns={columns} dataSource={order.lines} rowKey="lineId" pagination={false} />
    </Card>
    <ReceivingWorkspace poId={order.id} status={order.workflowStatus}/>
  </div>;
};
