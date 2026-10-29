import React from 'react';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  EditOutlined,
  FileTextOutlined,
  LinkOutlined,
  MailOutlined,
  PlusOutlined,
  SendOutlined,
} from '@ant-design/icons';
import { Button, PageHeader, Tag } from '@shared/ui';
import { PURCHASE_ORDER_STATUS_LABELS, type PurchaseOrder } from '@features/purchase-orders/purchaseOrderTypes';

export interface PurchaseOrderHeaderProps {
  order: PurchaseOrder;
  role: string;
  sourceWarehouseName?: string;
  canCreateReceipt: boolean;
  onOpenEdit: () => void;
  onOpenSend: () => void;
  onOpenConfirm: () => void;
  onOpenCancel: () => void;
  onOpenCreateReceipt: () => void;
}

export const PurchaseOrderHeader: React.FC<PurchaseOrderHeaderProps> = ({
  order,
  role,
  canCreateReceipt,
  onOpenEdit,
  onOpenSend,
  onOpenConfirm,
  onOpenCancel,
  onOpenCreateReceipt,
}) => {
  const isAccountant = role === 'accountant';
  const totalReceivedBoxes = order.items.reduce((acc, item) => acc + (item.receivedBoxes || 0), 0);
  const canCancel =
    isAccountant &&
    ['draft', 'sent', 'confirmed'].includes(order.status) &&
    totalReceivedBoxes === 0;

  const statusColorMap: Record<PurchaseOrder['status'], string> = {
    draft: 'default',
    sent: 'processing',
    confirmed: 'success',
    partially_received: 'warning',
    completed: 'success',
    cancelled: 'error',
  };

  const actionButtons = (
    <div className="flex flex-wrap items-center gap-2">
      {/* Accountant: Draft actions */}
      {isAccountant && order.status === 'draft' && (
        <>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<EditOutlined />}
            onClick={onOpenEdit}
          >
            Sửa
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<SendOutlined />}
            onClick={onOpenSend}
          >
            Gửi cho NCC
          </Button>
        </>
      )}

      {/* Accountant: Sent actions */}
      {isAccountant && order.status === 'sent' && (
        <Button
          variant="primary"
          size="sm"
          leftIcon={<CheckCircleOutlined />}
          onClick={onOpenConfirm}
        >
          Ghi nhận xác nhận NCC
        </Button>
      )}

      {/* Accountant: Cancel order */}
      {canCancel && (
        <Button
          variant="danger-outline"
          size="sm"
          leftIcon={<CloseCircleOutlined />}
          onClick={onOpenCancel}
        >
          Huỷ đơn
        </Button>
      )}

      {/* Warehouse: Create receipt from PO */}
      {canCreateReceipt && (
        <Button
          variant="primary"
          size="sm"
          leftIcon={<PlusOutlined />}
          onClick={onOpenCreateReceipt}
        >
          Tạo phiếu nhập từ PO
        </Button>
      )}
    </div>
  );

  return (
    <div className="space-y-2">
      <PageHeader
        title={
          <div className="flex flex-wrap items-center gap-3">
            <span>{order.code}</span>
            <Tag color={statusColorMap[order.status]}>
              {PURCHASE_ORDER_STATUS_LABELS[order.status]}
            </Tag>
          </div>
        }
        icon={<FileTextOutlined />}
        subtitle={
          <div className="flex flex-wrap items-center gap-4 text-xs text-text-muted mt-1">
            <span>
              Nhà cung cấp: <strong className="text-text-main font-semibold">{order.supplierName}</strong>
            </span>
            <span>·</span>
            <span className="flex items-center gap-1">
              <ClockCircleOutlined /> Ngày đặt: {order.orderedAt.split('-').reverse().join('/')}
            </span>
            <span>·</span>
            <span>Hạn giao: {order.expectedDeliveryDate.split('-').reverse().join('/')}</span>
            {order.sourceRequestCode && (
              <>
                <span>·</span>
                <span className="flex items-center gap-1">
                  <LinkOutlined />
                  Nguồn:{' '}
                  <Button
                    variant="link"
                    size="sm"
                    to={`/replenishments/${order.sourceRequestId}`}
                    className="px-0! text-brand font-medium hover:underline text-xs"
                  >
                    {order.sourceRequestCode}
                  </Button>
                </span>
              </>
            )}
            {order.smtpStatus === 'sent' && (
              <>
                <span>·</span>
                <Tag color="processing" className="text-[10px]">
                  <MailOutlined className="mr-1" /> Đã gửi email NCC
                </Tag>
              </>
            )}
          </div>
        }
        breadcrumbItems={[
          { title: 'Đơn mua hàng', path: '/purchase-orders' },
          order.code,
        ]}
        extra={actionButtons}
      />
    </div>
  );
};

