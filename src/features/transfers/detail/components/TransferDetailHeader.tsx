import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  ExportOutlined,
  ImportOutlined,
  PrinterOutlined,
  SwapOutlined,
  TruckOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Button, Tag } from '@shared/ui';
import type { StockTransfer } from '@features/transfers/types';
import type { TransferDetailPermissions } from './types';

interface TransferDetailHeaderProps {
  transfer: StockTransfer;
  permissions: TransferDetailPermissions;
  onOpenExportModal: () => void;
  onOpenReceiveModal: () => void;
  onOpenApproveModal: () => void;
  onOpenRejectModal: () => void;
}

export const TransferDetailHeader: React.FC<TransferDetailHeaderProps> = React.memo(({
  transfer,
  permissions,
  onOpenExportModal,
  onOpenReceiveModal,
  onOpenApproveModal,
  onOpenRejectModal,
}) => {
  const navigate = useNavigate();

  const renderStatusTag = (status: StockTransfer['status']) => {
    switch (status) {
      case 'draft':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-bg-neutral text-text-secondary border border-border-divider">
            Nháp (Chờ xuất)
          </span>
        );
      case 'in_transit':
      case 'shipped':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-light text-brand border border-border-brand/40">
            Đang vận chuyển
          </span>
        );
      case 'discrepancy_pending':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-status-error/10 text-status-error border border-status-error/30">
            Chênh lệch chờ duyệt
          </span>
        );
      case 'completed':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-light text-brand border border-border-brand/40">
            Đã hoàn tất
          </span>
        );
      case 'rejected':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-status-error/10 text-status-error border border-status-error/30">
            Yêu cầu đếm lại
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-bg-neutral text-text-muted border border-border-divider">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Top row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/transfers')}
            leftIcon={<ArrowLeftOutlined />}
            aria-label="Quay lại danh sách"
          >
            Quay lại
          </Button>

          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="font-mono font-black text-brand text-xl sm:text-2xl">
                {transfer.code}
              </span>
              {renderStatusTag(transfer.status)}
              {transfer.createdAdjustmentCode && (
                <Tag className="font-mono text-xs font-bold bg-brand-light text-brand border-border-brand">
                  {transfer.createdAdjustmentCode}
                </Tag>
              )}
            </div>
            <div className="text-xs text-text-muted mt-0.5 flex items-center gap-2">
              <ClockCircleOutlined />
              <span>Thời gian tạo: {transfer.transferDate}</span>
            </div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="md"
            leftIcon={<PrinterOutlined />}
            onClick={() => window.print()}
          >
            In phiếu
          </Button>

          {permissions.canExport && (
            <Button
              variant="primary"
              size="md"
              leftIcon={<ExportOutlined />}
              onClick={onOpenExportModal}
              className="font-bold shadow-sm"
            >
              Xác nhận xuất kho
            </Button>
          )}

          {permissions.canReceive && (
            <Button
              variant="primary"
              size="md"
              leftIcon={<ImportOutlined />}
              onClick={onOpenReceiveModal}
              className="font-bold shadow-sm"
            >
              Ghi nhận nhận hàng
            </Button>
          )}

          {permissions.canReject && (
            <Button
              variant="danger-outline"
              size="md"
              leftIcon={<CloseCircleOutlined />}
              onClick={onOpenRejectModal}
            >
              Yêu cầu đếm lại
            </Button>
          )}

          {permissions.canApprove && (
            <Button
              variant="primary"
              size="md"
              leftIcon={<CheckCircleOutlined />}
              onClick={onOpenApproveModal}
              className="font-bold shadow-sm"
            >
              Duyệt xử lý (UC-69)
            </Button>
          )}
        </div>
      </div>

      {/* Logistics metadata cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 bg-white p-4 rounded-xl border border-border-divider shadow-xs">
        {/* Route */}
        <div className="space-y-1">
          <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
            Tuyến điều chuyển
          </span>
          <div className="flex items-center gap-1.5 text-xs font-bold text-text-main">
            <span>{transfer.fromWarehouse}</span>
            <SwapOutlined className="text-brand shrink-0" />
            <span>{transfer.toWarehouse}</span>
          </div>
          {transfer.distanceKm && (
            <div className="text-[11px] text-text-muted">
              Cự ly hành trình: <strong>{transfer.distanceKm} km</strong>
            </div>
          )}
        </div>

        {/* Transport */}
        <div className="space-y-1">
          <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
            Phương tiện & Lái xe
          </span>
          <div className="flex items-center gap-1 text-xs font-bold text-text-main">
            <TruckOutlined className="text-brand" />
            <span className="font-mono">{transfer.vehiclePlate || 'Chưa điều xe'}</span>
            <span className="font-normal text-text-muted">({transfer.vehicleType || 'Xe tải'})</span>
          </div>
          <div className="text-[11px] text-text-muted">
            Tài xế: <strong>{transfer.driverName || 'N/A'}</strong>
            {transfer.driverPhone && ` (${transfer.driverPhone})`}
          </div>
        </div>

        {/* Export details */}
        <div className="space-y-1">
          <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
            Xuất kho nguồn
          </span>
          <div className="flex items-center gap-1 text-xs font-bold text-text-main">
            <UserOutlined className="text-text-muted" />
            <span>{transfer.senderName || 'Chưa ghi nhận'}</span>
          </div>
          <div className="text-[11px] text-text-muted">
            Thời điểm: <strong>{transfer.exportDate || transfer.departureTime || 'Chưa xuất'}</strong>
          </div>
        </div>

        {/* Receive details */}
        <div className="space-y-1">
          <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
            Nhập kho đích
          </span>
          <div className="flex items-center gap-1 text-xs font-bold text-text-main">
            <UserOutlined className="text-text-muted" />
            <span>{transfer.receiverName || 'Chưa tiếp nhận'}</span>
          </div>
          <div className="text-[11px] text-text-muted">
            Thời điểm: <strong>{transfer.receiveDate || transfer.arrivalTime || 'Chờ tiếp nhận'}</strong>
          </div>
        </div>
      </div>
    </div>
  );
});

TransferDetailHeader.displayName = 'TransferDetailHeader';

