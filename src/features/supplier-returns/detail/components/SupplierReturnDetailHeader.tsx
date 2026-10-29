import React from 'react';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  EditOutlined,
  ExportOutlined,
  PrinterOutlined,
  RollbackOutlined,
  SendOutlined,
} from '@ant-design/icons';
import { Button, Tag } from '@shared/ui';
import type { SupplierReturnOrder } from '@features/supplier-returns/types';

export interface SupplierReturnDetailHeaderProps {
  order: SupplierReturnOrder;
  role: string;
  onBack: () => void;
  onEdit?: () => void;
  onSubmitDraft?: () => void;
  onOpenApprove?: () => void;
  onOpenReject?: () => void;
  onOpenShipment?: () => void;
  onPrint?: () => void;
}

export const SupplierReturnDetailHeader: React.FC<SupplierReturnDetailHeaderProps> = ({
  order,
  role,
  onBack,
  onEdit,
  onSubmitDraft,
  onOpenApprove,
  onOpenReject,
  onOpenShipment,
  onPrint,
}) => {
  const isAccountant = role === 'accountant';
  const isOwner = role === 'owner';
  const isWarehouse = role === 'warehouse';

  const getStatusTag = () => {
    switch (order.status) {
      case 'draft':
        return (
          <Tag className="rounded-full px-2.5 py-0.5 text-xs font-semibold bg-bg-neutral text-text-secondary border-border-divider">
            Nháp
          </Tag>
        );
      case 'pending':
        return (
          <Tag className="rounded-full px-2.5 py-0.5 text-xs font-semibold bg-status-warning/10 text-status-warning border-status-warning/30">
            Chờ duyệt
          </Tag>
        );
      case 'approved':
        return (
          <Tag className="rounded-full px-2.5 py-0.5 text-xs font-semibold bg-brand-light text-brand border-border-brand/30">
            Đã duyệt
          </Tag>
        );
      case 'rejected':
        return (
          <Tag className="rounded-full px-2.5 py-0.5 text-xs font-semibold bg-status-error/10 text-status-error border-status-error/30">
            Từ chối
          </Tag>
        );
      case 'completed':
        return (
          <Tag className="rounded-full px-2.5 py-0.5 text-xs font-semibold bg-status-success/10 text-status-success border-status-success/30">
            Đã trả hàng
          </Tag>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border-divider/60 pb-5">
      <div>
        <div className="flex flex-wrap items-center gap-2 mb-1.5">
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<ArrowLeftOutlined />}
            onClick={onBack}
            className="text-xs text-text-muted hover:text-text-main p-0 h-auto"
          >
            Trả Hàng NCC
          </Button>
          <span className="text-text-muted text-xs">/</span>
          <span className="font-mono text-xs font-bold text-brand bg-brand-light px-2 py-0.5 rounded">
            {order.code}
          </span>
          {getStatusTag()}
        </div>

        <h1 className="text-2xl font-black tracking-tight text-text-main flex items-center gap-2">
          <RollbackOutlined className="text-brand text-xl" />
          {order.code} · {order.supplierName}
        </h1>
        <p className="text-xs text-text-secondary mt-1">
          Ngày lập: {order.createdAt} • Kho: {order.warehouseName || 'Kho Hà Nội'}
          {order.sourceReceiptCode ? ` • Nguồn: ${order.sourceReceiptCode}` : ''}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={onBack} className="text-xs font-semibold">
          Quay lại
        </Button>

        {/* Accountant: Edit / Submit draft */}
        {isAccountant && order.status === 'draft' && (
          <>
            <Button
              variant="outline"
              leftIcon={<EditOutlined />}
              onClick={onEdit}
              className="text-xs font-semibold text-brand border-brand/40 hover:border-brand"
            >
              Sửa yêu cầu
            </Button>
            <Button
              variant="primary"
              leftIcon={<SendOutlined />}
              onClick={onSubmitDraft}
              className="text-xs font-semibold"
            >
              Gửi duyệt
            </Button>
          </>
        )}

        {/* Owner: UC-100 Approve / Reject on pending */}
        {isOwner && order.status === 'pending' && (
          <>
            <Button
              variant="danger-outline"
              leftIcon={<CloseCircleOutlined />}
              onClick={onOpenReject}
              className="text-xs font-semibold"
            >
              Từ chối
            </Button>
            <Button
              variant="primary"
              leftIcon={<CheckCircleOutlined />}
              onClick={onOpenApprove}
              className="text-xs font-semibold"
            >
              Phê duyệt (UC-100)
            </Button>
          </>
        )}

        {/* Warehouse: Ship goods on approved */}
        {(isWarehouse || isOwner) && order.status === 'approved' && (
          <Button
            variant="primary"
            leftIcon={<ExportOutlined />}
            onClick={onOpenShipment}
            className="text-xs font-semibold"
          >
            Xuất hàng trả NCC
          </Button>
        )}

        {/* Print button on approved or completed */}
        {(order.status === 'approved' || order.status === 'completed') && (
          <Button
            variant="outline"
            leftIcon={<PrinterOutlined />}
            onClick={onPrint}
            className="text-xs font-semibold"
          >
            In phiếu
          </Button>
        )}
      </div>
    </div>
  );
};

