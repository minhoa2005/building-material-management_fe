import React from 'react';
import {
  CameraOutlined,
  CheckCircleOutlined,
  FileDoneOutlined,
  PictureOutlined,
} from '@ant-design/icons';
import { Button, Dialog, Input, Select } from '@shared/ui';
import type { SupplierReturnOrder, SupplierReturnEvidence } from '@features/supplier-returns/types';

// --- 1. Quick Approve Modal ---
interface QuickApproveModalProps {
  open: boolean;
  onClose: () => void;
  item: SupplierReturnOrder | null;
  compensation: 'debt_deduction' | 'exchange' | 'refund';
  setCompensation: (val: 'debt_deduction' | 'exchange' | 'refund') => void;
  notes: string;
  setNotes: (val: string) => void;
  onConfirm: () => void;
  formatVND: (num: number) => string;
}

export const QuickApproveModal: React.FC<QuickApproveModalProps> = React.memo(
  ({
    open,
    onClose,
    item,
    compensation,
    setCompensation,
    notes,
    setNotes,
    onConfirm,
    formatVND,
  }) => {
    return (
      <Dialog
        open={open}
        onClose={onClose}
        title="Duyệt nhanh yêu cầu trả hàng NCC"
        width={500}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={onClose}>
              Huỷ
            </Button>
            <Button variant="primary" onClick={onConfirm}>
              Xác nhận phê duyệt
            </Button>
          </div>
        }
      >
        {item && (
          <div className="space-y-3 py-2 text-xs">
            <div className="p-3 bg-brand-light/30 rounded-xl border border-border-brand space-y-1">
              <div className="flex justify-between items-center">
                <span className="font-mono font-bold text-brand">{item.code}</span>
                <span className="font-mono font-bold text-status-error">
                  {formatVND(item.returnTotalValue)}
                </span>
              </div>
              <p className="font-semibold text-text-main">{item.supplierName}</p>
              <p className="text-text-muted text-[11px]">
                Tỉ lệ lỗi 90d: <strong>{item.supplierDefectRate90d}%</strong> &bull; Kho: {item.warehouseName}
              </p>
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">
                Phương thức bồi thường:
              </label>
              <Select
                value={compensation}
                onChange={(v) => setCompensation(v as 'debt_deduction' | 'exchange' | 'refund')}
                options={[
                  { value: 'debt_deduction', label: 'Cấn trừ công nợ phải trả NCC (Khuyến nghị)' },
                  { value: 'exchange', label: 'Đổi lô hàng mới cùng Tone & Calibre' },
                  { value: 'refund', label: 'Hoàn tiền mặt / Chuyển khoản' },
                ]}
                className="w-full"
              />
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">Ghi chú duyệt:</label>
              <Input.TextArea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="VD: Duyệt trừ công nợ đối soát thanh toán kỳ 1..."
                rows={2}
              />
            </div>
          </div>
        )}
      </Dialog>
    );
  },
);

QuickApproveModal.displayName = 'QuickApproveModal';

// --- 2. Batch Approve Modal ---
interface BatchApproveModalProps {
  open: boolean;
  onClose: () => void;
  items: SupplierReturnOrder[];
  totalValue: number;
  compensation: 'debt_deduction' | 'exchange' | 'refund';
  setCompensation: (val: 'debt_deduction' | 'exchange' | 'refund') => void;
  notes: string;
  setNotes: (val: string) => void;
  onConfirm: () => void;
  formatVND: (num: number) => string;
}

export const BatchApproveModal: React.FC<BatchApproveModalProps> = React.memo(
  ({
    open,
    onClose,
    items,
    totalValue,
    compensation,
    setCompensation,
    notes,
    setNotes,
    onConfirm,
    formatVND,
  }) => {
    return (
      <Dialog
        open={open}
        onClose={onClose}
        title={`Phê duyệt đồng loạt ${items.length} phiếu trả hàng NCC`}
        width={550}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={onClose}>
              Huỷ
            </Button>
            <Button variant="primary" onClick={onConfirm} leftIcon={<CheckCircleOutlined />}>
              Xác nhận duyệt ({formatVND(totalValue)})
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-text-secondary">
            Bạn đang thực hiện phê duyệt hàng loạt cho <strong>{items.length}</strong> phiếu trả hàng nhà cung cấp chờ duyệt:
          </p>

          <div className="max-h-40 overflow-y-auto space-y-1.5 p-2 bg-bg-neutral/40 rounded-xl border border-border-divider">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex justify-between items-center text-xs p-1.5 bg-white rounded border border-border-divider/50"
              >
                <span className="font-mono font-bold text-brand">{item.code}</span>
                <span className="text-text-main truncate max-w-[200px]">{item.supplierName}</span>
                <span className="font-mono font-bold text-status-error">{formatVND(item.returnTotalValue)}</span>
              </div>
            ))}
          </div>

          <div className="flex justify-between items-center p-2.5 bg-brand-light/30 rounded-lg border border-brand/20">
            <span className="font-bold text-brand">Tổng giá trị cấn trừ:</span>
            <span className="font-mono font-black text-brand text-base">{formatVND(totalValue)}</span>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">
              Phương thức áp dụng cho tất cả phiếu:
            </label>
            <Select
              value={compensation}
              onChange={(v) => setCompensation(v as 'debt_deduction' | 'exchange' | 'refund')}
              options={[
                { value: 'debt_deduction', label: 'Cấn trừ công nợ phải trả NCC (Khuyến nghị)' },
                { value: 'exchange', label: 'Yêu cầu giao bù lô mới cùng quy cách' },
                { value: 'refund', label: 'Nhà máy hoàn tiền chuyển khoản' },
              ]}
              className="w-full"
            />
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">Ghi chú phê duyệt:</label>
            <Input.TextArea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="VD: Duyệt đồng loạt cấn trừ công nợ kỳ đối soát tháng 10/2026..."
              rows={2}
            />
          </div>
        </div>
      </Dialog>
    );
  },
);

BatchApproveModal.displayName = 'BatchApproveModal';

// --- 3. Reject Modal ---
interface RejectModalProps {
  open: boolean;
  onClose: () => void;
  reason: string;
  setReason: (val: string) => void;
  onConfirm: () => void;
}

export const RejectModal: React.FC<RejectModalProps> = React.memo(
  ({ open, onClose, reason, setReason, onConfirm }) => {
    return (
      <Dialog
        open={open}
        onClose={onClose}
        title="Từ chối yêu cầu xuất trả hàng NCC"
        width={450}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={onClose}>
              Huỷ
            </Button>
            <Button variant="danger" onClick={onConfirm}>
              Xác nhận từ chối
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-text-secondary">
            Bắt buộc phải nhập lý do từ chối để bộ phận kho và kế toán nắm rõ nguyên nhân xử lý nội bộ.
          </p>

          {/* Quick preset reasons */}
          <div>
            <span className="text-[11px] text-text-muted block mb-1">Gợi ý lý do từ chối nhanh:</span>
            <div className="flex flex-wrap gap-1">
              {[
                'Lỗi vỡ do va quệt xe nâng nội bộ kho',
                'Quá hạn khiếu nại 15 ngày theo hợp đồng',
                'Độ phẳng nằm trong dung sai cho phép TCVN',
              ].map((preset) => (
                <Button
                  key={preset}
                  variant="ghost"
                  size="sm"
                  onClick={() => setReason(preset)}
                  className="h-auto! px-2! py-0.5! rounded bg-bg-neutral hover:bg-brand-light text-[11px] text-text-secondary border border-border-divider font-normal"
                >
                  {preset}
                </Button>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">
              Lý do từ chối <span className="text-status-error">*</span>:
            </label>
            <Input.TextArea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Nhập lý do chi tiết..."
              rows={3}
            />
          </div>
        </div>
      </Dialog>
    );
  },
);

RejectModal.displayName = 'RejectModal';

// --- 4. Evidence Viewer Modal ---
interface EvidenceViewerModalProps {
  open: boolean;
  onClose: () => void;
  evidenceList: SupplierReturnEvidence[];
  selectedIndex: number;
  setSelectedIndex: (idx: number) => void;
  context: { code: string; supplier: string; inspector?: string } | null;
}

export const EvidenceViewerModal: React.FC<EvidenceViewerModalProps> = React.memo(
  ({
    open,
    onClose,
    evidenceList,
    selectedIndex,
    setSelectedIndex,
    context,
  }) => {
    return (
      <Dialog
        open={open}
        onClose={onClose}
        title="Biên Bản Giám Định KCS & Ảnh Lỗi Gạch Hiện Trường"
        width={650}
        footer={
          <div className="flex justify-between items-center pt-2 border-t border-border-divider">
            <span className="text-xs text-text-muted">
              Ảnh {selectedIndex + 1} / {evidenceList.length}
            </span>
            <Button variant="outline" onClick={onClose}>
              Đóng
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          {context && (
            <div className="p-2.5 bg-bg-neutral/40 rounded-lg flex items-center justify-between text-xs">
              <div>
                <span className="font-mono font-bold text-brand mr-2">{context.code}</span>
                <span className="text-text-secondary">{context.supplier}</span>
              </div>
              <span className="text-text-muted text-[11px]">
                KCS: {context.inspector || 'Nguyễn Văn Tuấn'}
              </span>
            </div>
          )}

          {/* Active Photo Detail Box */}
          {evidenceList[selectedIndex] && (
            <div className="space-y-2">
              <div className="h-56 rounded-xl bg-bg-neutral border border-border-divider flex flex-col items-center justify-center p-4 text-center">
                <PictureOutlined className="text-5xl text-brand mb-2 opacity-80" />
                <span className="text-sm font-bold text-text-main">
                  {evidenceList[selectedIndex].title}
                </span>
                <span className="text-xs text-text-muted mt-1 max-w-md">
                  {evidenceList[selectedIndex].description}
                </span>
                <div className="mt-3 flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-status-error/15 text-status-error text-[11px] font-bold border border-status-error/30">
                    {evidenceList[selectedIndex].tag}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white text-text-muted text-[11px] border border-border-divider font-mono">
                    Độ lệch: Vượt ngưỡng TCVN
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
                      onClick={() => setSelectedIndex(idx)}
                      className={`h-auto! p-2! block! rounded-lg border text-center transition-all flex-1 min-w-[120px] ${
                        selectedIndex === idx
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
              Kết luận thẩm định: Lỗi do công đoạn phân loại và đóng gói tại nhà máy sản xuất, đủ điều kiện đối soát giảm trừ công nợ 100%.
            </span>
          </div>
        </div>
      </Dialog>
    );
  },
);

EvidenceViewerModal.displayName = 'EvidenceViewerModal';

