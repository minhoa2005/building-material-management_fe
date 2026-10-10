import React from 'react';
import { Button, Dialog, Input, Select } from '@shared/ui';
import type { TileLot } from '@features/owner/ownerTypes';

interface LotEditModalProps {
  open: boolean;
  onClose: () => void;
  selectedLot: TileLot | null;
  editTone: string;
  setEditTone: (val: string) => void;
  editCalibre: string;
  setEditCalibre: (val: string) => void;
  editQualityStatus: 'normal' | 'monitoring' | 'quarantine';
  setEditQualityStatus: (val: 'normal' | 'monitoring' | 'quarantine') => void;
  editReason: string;
  setEditReason: (val: string) => void;
  onSave: () => void;
}

export const LotEditModal: React.FC<LotEditModalProps> = React.memo(({
  open,
  onClose,
  selectedLot,
  editTone,
  setEditTone,
  editCalibre,
  setEditCalibre,
  editQualityStatus,
  setEditQualityStatus,
  editReason,
  setEditReason,
  onSave,
}) => {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Cập Nhật Thông Tin Tone, Cỡ & Trạng Thái Lô"
      width={520}
      footer={
        <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
          <Button variant="outline" onClick={onClose}>
            Huỷ
          </Button>
          <Button variant="primary" onClick={onSave}>
            Lưu Thay Đổi
          </Button>
        </div>
      }
    >
      {selectedLot && (
        <div className="space-y-4 py-2 text-xs">
          <div className="bg-bg-neutral-pill p-3 rounded-lg border border-border-divider">
            <p className="font-bold text-text-main">{selectedLot.productName}</p>
            <p className="text-text-muted font-mono mt-0.5">
              Mã lô: <strong>{selectedLot.lotNumber}</strong> &bull; Tồn: {selectedLot.remainingBoxes} hộp ({selectedLot.remainingSqm} m²)
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-text-main mb-1">Tone màu gạch:</label>
              <Input value={editTone} onChange={(e) => setEditTone(e.target.value)} />
            </div>
            <div>
              <label className="block font-semibold text-text-main mb-1">Cỡ gạch (Calibre):</label>
              <Input value={editCalibre} onChange={(e) => setEditCalibre(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">Trạng thái chất lượng lô:</label>
            <Select
              value={editQualityStatus}
              onChange={(val) => setEditQualityStatus(val as 'normal' | 'monitoring' | 'quarantine')}
              options={[
                { value: 'normal', label: 'Bình thường (Đạt KCS, cho phép xuất bán)' },
                { value: 'monitoring', label: 'Theo dõi (Cảnh báo khi nhân viên kinh doanh chọn)' },
                { value: 'quarantine', label: 'Phong toả (Khóa xuất bán, chờ xử lý)' },
              ]}
              className="w-full"
            />
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">
              Lý do thay đổi <span className="text-status-error">*</span> (Bắt buộc nếu đổi Tone / Cỡ hoặc Phong toả):
            </label>
            <Input.TextArea
              value={editReason}
              onChange={(e) => setEditReason(e.target.value)}
              placeholder="VD: Kiểm tra phát hiện mẻ cạnh hàng loạt; đính chính sai sót tone trên vỏ thùng nhà máy..."
              rows={3}
            />
          </div>
        </div>
      )}
    </Dialog>
  );
});

LotEditModal.displayName = 'LotEditModal';
