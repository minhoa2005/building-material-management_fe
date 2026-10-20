import React from 'react';
import {
  ArrowRightOutlined,
  CameraOutlined,
  CheckCircleOutlined,
  FileDoneOutlined,
  PictureOutlined,
} from '@ant-design/icons';
import { Button, Dialog, Input, Select, Tag } from '@shared/ui';
import type { StockTransfer, TransferEvidence } from '@features/owner/ownerTypes';

interface TransferApprovalModalsProps {
  // Quick Approve
  quickApproveModalOpen: boolean;
  onCloseQuickApprove: () => void;
  quickTransfer: StockTransfer | null;
  quickResolution: 'source_loss' | 'dest_excess' | 'transit_damage' | 'tone_calibre_mismatch' | 'recount';
  setQuickResolution: (v: 'source_loss' | 'dest_excess' | 'transit_damage' | 'tone_calibre_mismatch' | 'recount') => void;
  quickNotes: string;
  setQuickNotes: (v: string) => void;
  onConfirmQuickApprove: () => void;

  // Batch Approve
  batchModalOpen: boolean;
  onCloseBatchModal: () => void;
  selectedPendingItems: StockTransfer[];
  selectedTotalLoss: number;
  batchResolution: 'source_loss' | 'dest_excess' | 'transit_damage' | 'tone_calibre_mismatch' | 'recount';
  setBatchResolution: (v: 'source_loss' | 'dest_excess' | 'transit_damage' | 'tone_calibre_mismatch' | 'recount') => void;
  batchNotes: string;
  setBatchNotes: (v: string) => void;
  onConfirmBatchApprove: () => void;

  // Reject / Recount
  rejectModalOpen: boolean;
  onCloseRejectModal: () => void;
  rejectTransfer: StockTransfer | null;
  rejectReason: string;
  setRejectReason: (v: string) => void;
  onConfirmReject: () => void;

  // Evidence Photo
  evidenceModalOpen: boolean;
  onCloseEvidenceModal: () => void;
  evidenceList: TransferEvidence[];
  evidenceContext: { code: string; route: string; driver?: string } | null;
  selectedEvidenceIndex: number;
  setSelectedEvidenceIndex: (v: number) => void;

  formatVND: (num: number) => string;
}

export const TransferApprovalModals: React.FC<TransferApprovalModalsProps> = React.memo(({
  quickApproveModalOpen,
  onCloseQuickApprove,
  quickTransfer,
  quickResolution,
  setQuickResolution,
  quickNotes,
  setQuickNotes,
  onConfirmQuickApprove,
  batchModalOpen,
  onCloseBatchModal,
  selectedPendingItems,
  selectedTotalLoss,
  batchResolution,
  setBatchResolution,
  batchNotes,
  setBatchNotes,
  onConfirmBatchApprove,
  rejectModalOpen,
  onCloseRejectModal,
  rejectTransfer: _rejectTransfer,
  rejectReason,
  setRejectReason,
  onConfirmReject,
  evidenceModalOpen,
  onCloseEvidenceModal,
  evidenceList,
  evidenceContext,
  selectedEvidenceIndex,
  setSelectedEvidenceIndex,
  formatVND,
}) => {
  return (
    <>
      {/* 1. Quick Approve Modal */}
      <Dialog
        open={quickApproveModalOpen}
        onClose={onCloseQuickApprove}
        title="Duyệt nhanh xử lý chênh lệch chuyển kho"
        width={500}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={onCloseQuickApprove}>
              Huỷ
            </Button>
            <Button variant="primary" onClick={onConfirmQuickApprove}>
              Xác nhận hướng xử lý
            </Button>
          </div>
        }
      >
        {quickTransfer && quickTransfer.discrepancy && (
          <div className="space-y-3 py-2 text-xs">
            <div className="p-3 bg-brand-light/30 rounded-xl border border-border-brand space-y-1">
              <div className="flex justify-between items-center">
                <span className="font-mono font-bold text-brand">{quickTransfer.code}</span>
                <span className="font-mono font-bold text-status-error">
                  {formatVND(quickTransfer.discrepancy.diffValue)}
                </span>
              </div>
              <p className="font-semibold text-text-main flex items-center">
                {quickTransfer.fromWarehouse} <ArrowRightOutlined className="text-[10px] mx-1 text-text-muted" /> {quickTransfer.toWarehouse}
              </p>
              <p className="text-text-muted text-[11px]">
                {quickTransfer.discrepancy.productName} • Lệch: <strong>{quickTransfer.discrepancy.diffQty} hộp</strong>
              </p>
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">
                Hướng phân định trách nhiệm:
              </label>
              <Select
                value={quickResolution}
                onChange={(v) =>
                  setQuickResolution(
                    v as 'source_loss' | 'dest_excess' | 'transit_damage' | 'tone_calibre_mismatch' | 'recount',
                  )
                }
                options={[
                  { value: 'transit_damage', label: 'Ghi nhận vỡ do vận chuyển (chuyển hàng hư hỏng)' },
                  { value: 'source_loss', label: 'Thất thoát kho nguồn (kho xuất chịu chi phí)' },
                  { value: 'dest_excess', label: 'Nhận thừa kho đích (nhập thêm vào tồn kho)' },
                  { value: 'tone_calibre_mismatch', label: 'Sai Tone/Calibre (chuyển trả kho tổng)' },
                  { value: 'recount', label: 'Yêu cầu kiểm đếm lại lần 2' },
                ]}
                className="w-full"
              />
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">Ghi chú quyết định:</label>
              <Input.TextArea
                value={quickNotes}
                onChange={(e) => setQuickNotes(e.target.value)}
                placeholder="VD: Duyệt chuyển 4 hộp vào kho hàng hỏng..."
                rows={2}
              />
            </div>
          </div>
        )}
      </Dialog>

      {/* 2. Batch Approve Modal */}
      <Dialog
        open={batchModalOpen}
        onClose={onCloseBatchModal}
        title={`Phê duyệt đồng loạt ${selectedPendingItems.length} chuyến chuyển kho`}
        width={550}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={onCloseBatchModal}>
              Huỷ
            </Button>
            <Button variant="primary" onClick={onConfirmBatchApprove} leftIcon={<CheckCircleOutlined />}>
              Xác nhận duyệt ({formatVND(selectedTotalLoss)})
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-text-secondary">
            Bạn đang phê duyệt hướng xử lý cho <strong>{selectedPendingItems.length}</strong> chuyến chuyển kho có chênh lệch:
          </p>

          <div className="max-h-40 overflow-y-auto space-y-1.5 p-2 bg-bg-neutral/40 rounded-xl border border-border-divider">
            {selectedPendingItems.map((item) => (
              <div key={item.id} className="flex justify-between items-center text-xs p-1.5 bg-white rounded border border-border-divider/50">
                <span className="font-mono font-bold text-brand">{item.code}</span>
                <span className="text-text-main truncate max-w-[200px] flex items-center">
                  {item.fromWarehouse} <ArrowRightOutlined className="text-[10px] mx-1 text-text-muted" /> {item.toWarehouse}
                </span>
                <span className="font-mono font-bold text-status-error">
                  {formatVND(item.discrepancy?.diffValue || 0)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex justify-between items-center p-2.5 bg-brand-light/30 rounded-lg border border-brand/20">
            <span className="font-bold text-brand">Tổng giá trị chênh lệch:</span>
            <span className="font-mono font-black text-brand text-base">{formatVND(selectedTotalLoss)}</span>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">
              Hướng áp dụng cho tất cả chuyến:
            </label>
            <Select
              value={batchResolution}
              onChange={(v) =>
                setBatchResolution(
                  v as 'source_loss' | 'dest_excess' | 'transit_damage' | 'tone_calibre_mismatch' | 'recount',
                )
              }
              options={[
                { value: 'transit_damage', label: 'Ghi nhận vỡ do vận chuyển (chuyển hàng hư hỏng)' },
                { value: 'source_loss', label: 'Thất thoát kho nguồn (kho xuất chịu chi phí)' },
                { value: 'dest_excess', label: 'Nhận thừa kho đích (nhập thêm vào tồn kho)' },
                { value: 'tone_calibre_mismatch', label: 'Sai Tone/Calibre (chuyển trả kho tổng)' },
              ]}
              className="w-full"
            />
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">Ghi chú quyết định:</label>
            <Input.TextArea
              value={batchNotes}
              onChange={(e) => setBatchNotes(e.target.value)}
              placeholder="VD: Duyệt đồng loạt chuyển gạch vỡ sang kho hàng hỏng..."
              rows={2}
            />
          </div>
        </div>
      </Dialog>

      {/* 3. Reject Modal (Yêu cầu đếm lại) */}
      <Dialog
        open={rejectModalOpen}
        onClose={onCloseRejectModal}
        title="Yêu cầu kiểm đếm lại chuyển kho"
        width={450}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={onCloseRejectModal}>
              Huỷ
            </Button>
            <Button variant="danger" onClick={onConfirmReject}>
              Xác nhận trả về đếm lại
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-text-secondary">
            Bắt buộc phải nhập lý do yêu cầu đếm lại để thủ kho hai đầu đối soát camera và kiểm đếm thùng hàng.
          </p>

          <div>
            <span className="text-[11px] text-text-muted block mb-1">Gợi ý lý do từ chối nhanh:</span>
            <div className="flex flex-wrap gap-1">
              {[
                'Không có biên bản đồng kiểm của lái xe',
                'Số lượng chênh lệch lớn bất thường',
                'Yêu cầu kiểm tra camera bãi xe bốc hàng',
              ].map((reason) => (
                <Tag
                  key={reason}
                  onClick={() => setRejectReason(reason)}
                  className="cursor-pointer px-2 py-0.5 rounded bg-bg-neutral hover:bg-brand-light text-[11px] text-text-secondary border border-border-divider hover:text-brand hover:border-brand"
                >
                  {reason}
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
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Nhập lý do chi tiết..."
              rows={3}
            />
          </div>
        </div>
      </Dialog>

      {/* 4. Evidence Photo Viewer Dialog */}
      <Dialog
        open={evidenceModalOpen}
        onClose={onCloseEvidenceModal}
        title="Biên Bản Đồng Kiểm & Ảnh Hiện Trường Vỡ Gạch"
        width={650}
        footer={
          <div className="flex justify-between items-center pt-2 border-t border-border-divider">
            <span className="text-xs text-text-muted">
              Ảnh {selectedEvidenceIndex + 1} / {evidenceList.length}
            </span>
            <Button variant="outline" onClick={onCloseEvidenceModal}>
              Đóng
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          {evidenceContext && (
            <div className="p-2.5 bg-bg-neutral/40 rounded-lg flex items-center justify-between text-xs">
              <div>
                <span className="font-mono font-bold text-brand mr-2">{evidenceContext.code}</span>
                <span className="text-text-secondary">{evidenceContext.route}</span>
              </div>
              <span className="text-text-muted text-[11px]">
                Lái xe: {evidenceContext.driver || 'Nguyễn Văn Hùng'}
              </span>
            </div>
          )}

          {/* Active Photo */}
          {evidenceList[selectedEvidenceIndex] && (
            <div className="space-y-2">
              <div className="h-56 rounded-xl bg-bg-neutral border border-border-divider flex flex-col items-center justify-center p-4 text-center">
                <PictureOutlined className="text-5xl text-brand mb-2 opacity-80" />
                <span className="text-sm font-bold text-text-main">
                  {evidenceList[selectedEvidenceIndex].title}
                </span>
                <span className="text-xs text-text-muted mt-1 max-w-md">
                  {evidenceList[selectedEvidenceIndex].description}
                </span>
                <div className="mt-3 flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-status-error/15 text-status-error text-[11px] font-bold border border-status-error/30">
                    {evidenceList[selectedEvidenceIndex].tag}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white text-text-muted text-[11px] border border-border-divider font-mono">
                    Hiện trường xác thực
                  </span>
                </div>
              </div>

              {/* Thumbnails */}
              {evidenceList.length > 1 && (
                <div className="flex gap-2 pt-2 overflow-x-auto">
                  {evidenceList.map((photo, idx) => (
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
              Xác nhận: Có biên bản ký nhận đồng kiểm giữa tài xế và thủ kho đích, đủ cơ sở xử lý điều chỉnh sổ kho.
            </span>
          </div>
        </div>
      </Dialog>
    </>
  );
});

TransferApprovalModals.displayName = 'TransferApprovalModals';
