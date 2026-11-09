import React, { useState } from 'react';
import {
  CameraOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  DollarOutlined,
  ExportOutlined,
  FileDoneOutlined,
  PictureOutlined,
} from '@ant-design/icons';
import { Button, Dialog, Input, Select, Tag } from '@shared/ui';
import type { StockTransfer } from '@features/transfers/types';
import type { ResolutionChoice } from './types';

interface TransferActionModalsProps {
  transfer: StockTransfer;

  // Export
  exportModalOpen: boolean;
  onCloseExportModal: () => void;
  onConfirmExport: (senderName?: string) => void;

  // Approve
  approveModalOpen: boolean;
  onCloseApproveModal: () => void;
  resolutionChoice: ResolutionChoice;
  setResolutionChoice: (c: ResolutionChoice) => void;
  approvalNotes: string;
  setApprovalNotes: (notes: string) => void;
  onConfirmApproval: () => void;

  // Reject
  rejectModalOpen: boolean;
  onCloseRejectModal: () => void;
  rejectReason: string;
  setRejectReason: (r: string) => void;
  onConfirmReject: () => void;

  // Evidence
  evidenceModalOpen: boolean;
  onCloseEvidenceModal: () => void;
  selectedEvidenceIndex: number;
  setSelectedEvidenceIndex: (idx: number) => void;

  formatVND: (num: number) => string;
}

export const TransferActionModals: React.FC<TransferActionModalsProps> = React.memo(({
  transfer,
  exportModalOpen,
  onCloseExportModal,
  onConfirmExport,
  approveModalOpen,
  onCloseApproveModal,
  resolutionChoice,
  setResolutionChoice,
  approvalNotes,
  setApprovalNotes,
  onConfirmApproval,
  rejectModalOpen,
  onCloseRejectModal,
  rejectReason,
  setRejectReason,
  onConfirmReject,
  evidenceModalOpen,
  onCloseEvidenceModal,
  selectedEvidenceIndex,
  setSelectedEvidenceIndex,
  formatVND,
}) => {
  const [senderName, setSenderName] = useState(
    transfer.senderName || 'Trần Văn Mạnh (Thủ kho xuất)',
  );
  const [senderNameError, setSenderNameError] = useState('');
  const [rejectReasonError, setRejectReasonError] = useState('');

  const handleExport = () => {
    if (!senderName.trim()) {
      setSenderNameError('Vui lòng nhập tên thủ kho xuất');
      return;
    }
    setSenderNameError('');
    onConfirmExport(senderName);
  };

  const handleReject = () => {
    if (!rejectReason.trim()) {
      setRejectReasonError('Vui lòng nhập lý do yêu cầu đếm lại');
      return;
    }
    setRejectReasonError('');
    onConfirmReject();
  };

  return (
    <>
      {/* 1. Confirm Export Modal */}
      <Dialog
        open={exportModalOpen}
        onClose={onCloseExportModal}
        title="Xác nhận xuất kho chuyến chuyển hàng"
        width={500}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={onCloseExportModal}>
              Huỷ
            </Button>
            <Button
              variant="primary"
              leftIcon={<ExportOutlined />}
              onClick={handleExport}
              className="font-bold shadow-sm"
            >
              Xác nhận xuất kho
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-text-secondary leading-relaxed">
            Hệ thống sẽ ghi nhận biến động xuất kho chuyển hàng, giảm tồn kho thực tế tại kho nguồn và chuyển trạng thái chuyến xe sang <strong>Đang vận chuyển</strong>.
          </p>

          <div className="p-3 bg-bg-neutral/40 rounded-lg border border-border-divider space-y-1.5">
            <div className="flex justify-between">
              <span className="text-text-muted">Kho nguồn xuất:</span>
              <span className="font-semibold text-text-main">{transfer.fromWarehouse}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Kho đích nhận:</span>
              <span className="font-semibold text-text-main">{transfer.toWarehouse}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Phương tiện & Lái xe:</span>
              <span className="font-mono font-bold text-text-main">
                {transfer.vehiclePlate || '29C-842.15'} ({transfer.driverName || 'Nguyễn Văn Hùng'})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Tổng số lượng xuất:</span>
              <span className="font-mono font-bold text-brand">
                {transfer.totalBoxes || 0} hộp ({transfer.totalSqm || 0} m²)
              </span>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">
              Người xác nhận xuất kho (Thủ kho) <span className="text-status-error">*</span>:
            </label>
            <Input
              value={senderName}
              status={senderNameError ? 'error' : undefined}
              onChange={(e) => {
                setSenderName(e.target.value);
                if (senderNameError) setSenderNameError('');
              }}
              placeholder="Nhập tên thủ kho..."
            />
            {senderNameError && (
              <span className="text-status-error text-xs mt-1 block">{senderNameError}</span>
            )}
          </div>
        </div>
      </Dialog>

      {/* 2. Approve Discrepancy Modal */}
      <Dialog
        open={approveModalOpen}
        onClose={onCloseApproveModal}
        title="Phê duyệt hướng xử lý chênh lệch chuyển kho (UC-69)"
        width={560}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={onCloseApproveModal}>
              Huỷ
            </Button>
            <Button
              variant="primary"
              leftIcon={<CheckCircleOutlined />}
              onClick={onConfirmApproval}
              className="font-bold shadow-sm"
            >
              Xác nhận phê duyệt
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5 py-2 text-xs">
          <div className="p-3 bg-status-error/10 rounded-xl border border-status-error/30 flex items-center justify-between">
            <div>
              <span className="text-status-error font-bold block text-sm">
                Giá trị chênh lệch: {formatVND(transfer.discrepancy?.diffValue || 0)}
              </span>
              <span className="text-text-muted text-[11px]">
                {Math.abs(transfer.discrepancy?.diffQty || 0)} hộp gạch • Lý do: {transfer.discrepancy?.reason}
              </span>
            </div>
          </div>

          <div>
            <label className="block font-bold text-text-main mb-1">
              Chọn hướng phân định trách nhiệm & điều chỉnh sổ kho <span className="text-status-error">*</span>:
            </label>
            <Select
              value={resolutionChoice}
              onChange={(v) => setResolutionChoice(v as ResolutionChoice)}
              options={[
                {
                  value: 'transit_damage',
                  label: 'Ghi nhận vỡ do vận chuyển (chuyển phần vỡ sang Hư hỏng)',
                },
                {
                  value: 'source_loss',
                  label: 'Ghi nhận mất mát kho nguồn (kho xuất bốc thiếu, thủ kho chịu phạt)',
                },
                {
                  value: 'dest_excess',
                  label: 'Ghi nhận thừa tại kho đích (nhập thêm vào tồn kho chi nhánh)',
                },
                {
                  value: 'tone_calibre_mismatch',
                  label: 'Sai Tone/Calibre (chuyển trả ngược lại kho tổng để đúng lô dự án)',
                },
                {
                  value: 'recount',
                  label: 'Yêu cầu kiểm đếm lại (soi camera bốc dỡ)',
                },
              ]}
              className="w-full"
            />
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">
              Ghi chú chỉ đạo Store Owner:
            </label>
            <Input.TextArea
              value={approvalNotes}
              onChange={(e) => setApprovalNotes(e.target.value)}
              placeholder="VD: Lập biên bản tài xế hỗ trợ 50% chi phí, chuyển 4 hộp vào kho hàng hỏng..."
              rows={2}
            />
          </div>

          <div className="p-2.5 rounded bg-brand-light/40 border border-brand/20 text-brand text-[11px] flex items-center gap-2">
            <DollarOutlined className="text-sm shrink-0" />
            <span>
              Hệ thống sẽ tự động sinh mã phiếu điều chỉnh kho <strong>ĐCK-2026-xxx</strong> và đồng bộ sang module Điều Chỉnh Kho.
            </span>
          </div>
        </div>
      </Dialog>

      {/* 3. Reject Modal */}
      <Dialog
        open={rejectModalOpen}
        onClose={onCloseRejectModal}
        title="Yêu cầu kiểm đếm lại chuyến chuyển kho"
        width={460}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={onCloseRejectModal}>
              Huỷ
            </Button>
            <Button
              variant="danger"
              leftIcon={<CloseCircleOutlined />}
              onClick={handleReject}
            >
              Xác nhận yêu cầu đếm lại
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-text-secondary">
            Bắt buộc phải nhập lý do từ chối để thủ kho hai đầu đối soát camera và kiểm đếm lại thùng hàng.
          </p>

          <div>
            <span className="text-[11px] text-text-muted block mb-1">Gợi ý lý do nhanh:</span>
            <div className="flex flex-wrap gap-1">
              {[
                'Không có biên bản đồng kiểm của lái xe',
                'Số lượng chênh lệch lớn bất thường',
                'Yêu cầu kiểm tra camera bãi xe bốc hàng',
              ].map((r) => (
                <Tag
                  key={r}
                  onClick={() => {
                    setRejectReason(r);
                    if (rejectReasonError) setRejectReasonError('');
                  }}
                  className="cursor-pointer px-2 py-0.5 rounded bg-bg-neutral hover:bg-brand-light text-[11px] text-text-secondary border border-border-divider hover:text-brand hover:border-brand"
                >
                  {r}
                </Tag>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">
              Lý do yêu cầu đếm lại <span className="text-status-error">*</span>:
            </label>
            <Input.TextArea
              value={rejectReason}
              status={rejectReasonError ? 'error' : undefined}
              onChange={(e) => {
                setRejectReason(e.target.value);
                if (rejectReasonError) setRejectReasonError('');
              }}
              placeholder="Nhập lý do chi tiết..."
              rows={3}
            />
            {rejectReasonError && (
              <span className="text-status-error text-xs mt-1 block">
                {rejectReasonError}
              </span>
            )}
          </div>
        </div>
      </Dialog>

      {/* 4. Evidence Photos Viewer */}
      <Dialog
        open={evidenceModalOpen}
        onClose={onCloseEvidenceModal}
        title="Biên Bản Đồng Kiểm & Hiện Trường Vỡ Gạch"
        width={650}
        footer={
          <div className="flex justify-between items-center pt-2 border-t border-border-divider">
            <span className="text-xs text-text-muted">
              Ảnh {selectedEvidenceIndex + 1} / {(transfer.evidencePhotos || []).length}
            </span>
            <Button variant="outline" onClick={onCloseEvidenceModal}>
              Đóng
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          {transfer.evidencePhotos && transfer.evidencePhotos[selectedEvidenceIndex] && (
            <div className="space-y-2">
              <div className="h-56 rounded-xl bg-bg-neutral border border-border-divider flex flex-col items-center justify-center p-4 text-center">
                <PictureOutlined className="text-5xl text-brand mb-2 opacity-80" />
                <span className="text-sm font-bold text-text-main">
                  {transfer.evidencePhotos[selectedEvidenceIndex].title}
                </span>
                <span className="text-xs text-text-muted mt-1 max-w-md">
                  {transfer.evidencePhotos[selectedEvidenceIndex].description}
                </span>
                <div className="mt-3 flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-status-error/15 text-status-error text-[11px] font-bold border border-status-error/30">
                    {transfer.evidencePhotos[selectedEvidenceIndex].tag}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white text-text-muted text-[11px] border border-border-divider font-mono">
                    Hiện trường xác thực
                  </span>
                </div>
              </div>

              {/* Thumbnails */}
              {(transfer.evidencePhotos || []).length > 1 && (
                <div className="flex gap-2 pt-2 overflow-x-auto">
                  {transfer.evidencePhotos?.map((photo, idx) => (
                    <Button
                      key={photo.id}
                      variant="ghost"
                      onClick={() => setSelectedEvidenceIndex(idx)}
                      className={`h-auto! p-2! block! rounded-lg border text-center transition-all flex-1 min-w-[120px] ${
                        selectedEvidenceIndex === idx
                          ? '!border-brand !bg-brand-light ring-1 ring-brand'
                          : 'border-border-divider! bg-white! hover:border-text-muted!'
                      }`}
                    >
                      <CameraOutlined className="text-sm text-brand mb-1 block mx-auto" />
                      <span className="text-[11px] font-semibold text-text-main line-clamp-1 block">
                        {photo.title}
                      </span>
                      <span className="text-[10px] text-text-muted block">{photo.tag}</span>
                    </Button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="p-2.5 rounded bg-brand-light border border-brand/20 text-brand text-[11px] flex items-center gap-2">
            <FileDoneOutlined className="text-sm shrink-0" />
            <span>
              Biên bản đồng kiểm có chữ ký của tài xế {transfer.driverName || 'Nguyễn Văn Hùng'} và thủ kho tiếp nhận.
            </span>
          </div>
        </div>
      </Dialog>
    </>
  );
});

TransferActionModals.displayName = 'TransferActionModals';

