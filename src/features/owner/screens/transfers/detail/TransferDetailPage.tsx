import React, { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  LockOutlined,
} from '@ant-design/icons';
import { Button, Card, EmptyState } from '@shared/ui';
import {
  useTransferDetail,
  TransferDetailHeader,
  TransferStatusStepper,
  TransferItemsTable,
  TransferDiscrepancyCard,
  TransferReceiveModal,
  TransferActionModals,
} from './components';

export const TransferDetailPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    transfer,
    permissions,
    stats,
    assignedWarehouseName,
    exportModalOpen,
    setExportModalOpen,
    receiveModalOpen,
    setReceiveModalOpen,
    approveModalOpen,
    setApproveModalOpen,
    rejectModalOpen,
    setRejectModalOpen,
    evidenceModalOpen,
    setEvidenceModalOpen,
    selectedEvidenceIndex,
    setSelectedEvidenceIndex,
    resolutionChoice,
    setResolutionChoice,
    approvalNotes,
    setApprovalNotes,
    rejectReason,
    setRejectReason,
    handleConfirmExport,
    handleConfirmReceive,
    handleConfirmApproval,
    handleConfirmReject,
  } = useTransferDetail();

  const formatVND = useCallback((num: number) => {
    return new Intl.NumberFormat('vi-VN').format(Math.round(num)) + ' đ';
  }, []);

  // Not found state
  if (!transfer) {
    return (
      <div className="w-full min-w-0 space-y-6 p-6">
        <EmptyState
          description="Không tìm thấy phiếu chuyển kho hoặc đã bị xoá khỏi hệ thống."
          action={
            <Button
              variant="primary"
              leftIcon={<ArrowLeftOutlined />}
              onClick={() => navigate('/transfers')}
            >
              Quay lại danh sách chuyển kho
            </Button>
          }
        />
      </div>
    );
  }

  // Permission blocked for warehouse staff
  if (!permissions.isAuthorized) {
    return (
      <div className="w-full min-w-0 space-y-6 p-6">
        <div className="bg-white p-8 rounded-xl border border-border-divider shadow-xs text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-status-error/10 text-status-error flex items-center justify-center text-3xl">
            <LockOutlined />
          </div>
          <h2 className="text-lg font-bold text-text-main">
            Không có quyền truy cập phiếu chuyển kho này
          </h2>
          <p className="text-sm text-text-secondary leading-relaxed">
            Tài khoản nhân viên kho chỉ được xem và xử lý các phiếu chuyển kho phát sinh tại kho được phân công phụ trách ({assignedWarehouseName || 'Kho của bạn'}).
          </p>
          <div className="pt-2">
            <Button
              variant="outline"
              leftIcon={<ArrowLeftOutlined />}
              onClick={() => navigate('/transfers')}
            >
              Quay lại danh sách chuyển kho
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* 1. Header with Metadata & Actions */}
      <TransferDetailHeader
        transfer={transfer}
        permissions={permissions}
        onOpenExportModal={() => setExportModalOpen(true)}
        onOpenReceiveModal={() => setReceiveModalOpen(true)}
        onOpenApproveModal={() => setApproveModalOpen(true)}
        onOpenRejectModal={() => setRejectModalOpen(true)}
      />

      {/* 2. 6-Step Status Stepper */}
      <TransferStatusStepper
        status={transfer.status}
        hasDiscrepancy={Boolean(transfer.discrepancy)}
      />

      {/* 3. KPI Summary Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Total Export */}
        <Card className="p-4 rounded-xl border-border-divider bg-white shadow-2xs">
          <span className="text-[11px] font-semibold text-text-muted block">
            TỔNG XUẤT KHO NGUỒN
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl sm:text-2xl font-mono font-black text-brand">
              {stats.totalBoxes}
            </span>
            <span className="text-xs text-text-secondary font-medium">hộp</span>
          </div>
          <span className="text-xs text-text-muted mt-0.5 block font-mono">
            {stats.totalSqm.toFixed(1)} m² gạch
          </span>
        </Card>

        {/* Total Receive */}
        <Card className="p-4 rounded-xl border-border-divider bg-white shadow-2xs">
          <span className="text-[11px] font-semibold text-text-muted block">
            THỰC NHẬN KHO ĐÍCH
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl sm:text-2xl font-mono font-black text-text-main">
              {stats.receivedBoxes}
            </span>
            <span className="text-xs text-text-secondary font-medium">hộp</span>
          </div>
          <span className="text-xs text-text-muted mt-0.5 block font-mono">
            {stats.receivedSqm.toFixed(1)} m² gạch
          </span>
        </Card>

        {/* Discrepancy */}
        <Card
          className={`p-4 rounded-xl border shadow-2xs ${
            stats.diffBoxes !== 0
              ? 'border-status-error/30 bg-status-error/5'
              : 'border-border-divider bg-white'
          }`}
        >
          <span className="text-[11px] font-semibold text-text-muted block">
            CHÊNH LỆCH ĐỐI SOÁT
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`text-xl sm:text-2xl font-mono font-black ${
                stats.diffBoxes !== 0 ? 'text-status-error' : 'text-brand'
              }`}
            >
              {stats.diffBoxes === 0 ? '0' : Math.abs(stats.diffBoxes)}
            </span>
            <span className="text-xs text-text-secondary font-medium">
              {stats.diffBoxes === 0
                ? 'hộp (Khớp)'
                : stats.diffBoxes < 0
                ? 'hộp thiếu'
                : 'hộp thừa'}
            </span>
          </div>
          <span className="text-xs font-mono font-bold text-status-error mt-0.5 block">
            {stats.diffValue > 0 ? formatVND(stats.diffValue) : '0 đ'}
          </span>
        </Card>

        {/* Total Value */}
        <Card className="p-4 rounded-xl border-border-divider bg-white shadow-2xs">
          <span className="text-[11px] font-semibold text-text-muted block">
            GIÁ TRỊ CHUYẾN HÀNG
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-lg sm:text-xl font-mono font-black text-text-main truncate">
              {formatVND(transfer.totalValue || 0)}
            </span>
          </div>
          <span className="text-[11px] text-text-muted mt-0.5 block">
            Bảo hiểm vận chuyển đầy đủ
          </span>
        </Card>
      </div>

      {/* 4. UC-69 Discrepancy & Inspection Card */}
      <TransferDiscrepancyCard
        transfer={transfer}
        formatVND={formatVND}
        onOpenApproveModal={() => setApproveModalOpen(true)}
        onOpenRejectModal={() => setRejectModalOpen(true)}
        onViewEvidencePhoto={(idx) => {
          setSelectedEvidenceIndex(idx);
          setEvidenceModalOpen(true);
        }}
        canApprove={permissions.canApprove}
      />

      {/* 5. Transfer Items Table */}
      <TransferItemsTable
        items={transfer.items || []}
        formatVND={formatVND}
      />

      {/* 6. Destination Warehouse Receive Modal */}
      <TransferReceiveModal
        open={receiveModalOpen}
        onClose={() => setReceiveModalOpen(false)}
        transfer={transfer}
        onConfirm={handleConfirmReceive}
        formatVND={formatVND}
      />

      {/* 7. Action Modals (Export, Approve, Reject, Evidence) */}
      <TransferActionModals
        transfer={transfer}
        exportModalOpen={exportModalOpen}
        onCloseExportModal={() => setExportModalOpen(false)}
        onConfirmExport={handleConfirmExport}
        approveModalOpen={approveModalOpen}
        onCloseApproveModal={() => setApproveModalOpen(false)}
        resolutionChoice={resolutionChoice}
        setResolutionChoice={setResolutionChoice}
        approvalNotes={approvalNotes}
        setApprovalNotes={setApprovalNotes}
        onConfirmApproval={handleConfirmApproval}
        rejectModalOpen={rejectModalOpen}
        onCloseRejectModal={() => setRejectModalOpen(false)}
        rejectReason={rejectReason}
        setRejectReason={setRejectReason}
        onConfirmReject={handleConfirmReject}
        evidenceModalOpen={evidenceModalOpen}
        onCloseEvidenceModal={() => setEvidenceModalOpen(false)}
        selectedEvidenceIndex={selectedEvidenceIndex}
        setSelectedEvidenceIndex={setSelectedEvidenceIndex}
        formatVND={formatVND}
      />
    </div>
  );
};
