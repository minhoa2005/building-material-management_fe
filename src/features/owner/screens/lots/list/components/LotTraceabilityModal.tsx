import React from 'react';
import { Button, Dialog } from '@shared/ui';
import type { TileLot } from '@features/owner/ownerTypes';

interface LotTraceabilityModalProps {
  open: boolean;
  onClose: () => void;
  traceLot: TileLot | null;
}

export const LotTraceabilityModal: React.FC<LotTraceabilityModalProps> = React.memo(({
  open,
  onClose,
  traceLot,
}) => {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Truy Xuất Nguồn Gốc Lô Gạch & Luồng Luân Chuyển"
      width={560}
      footer={
        <div className="flex justify-end pt-2 border-t border-border-divider">
          <Button variant="outline" onClick={onClose}>
            Đóng
          </Button>
        </div>
      }
    >
      {traceLot && (
        <div className="space-y-4 py-2 text-xs">
          <div className="bg-bg-neutral-pill p-3.5 rounded-xl border border-border-divider space-y-1">
            <div className="flex justify-between items-center">
              <span className="font-mono font-bold text-brand text-sm">{traceLot.lotNumber}</span>
              <span className="text-text-muted font-medium">{traceLot.warehouseName}</span>
            </div>
            <p className="font-semibold text-text-main text-sm">{traceLot.productName}</p>
            <p className="text-text-muted">
              Tone màu: <strong>{traceLot.colorTone}</strong> &bull; Cỡ calibre: <strong>{traceLot.calibre}</strong> &bull; NSX: {traceLot.manufactureDate}
            </p>
          </div>

          {/* FLOWCHART */}
          <div className="space-y-3 relative pl-5 border-l-2 border-brand ml-2">
            <div className="relative">
              <span className="absolute -left-[27px] top-0.5 h-3.5 w-3.5 rounded-full bg-brand ring-4 ring-white" />
              <p className="font-bold text-text-main">1. Nhập kho từ Nhà Cung Cấp</p>
              <p className="text-text-muted">
                Ngày {traceLot.firstImportDate} &bull; NCC: <strong>{traceLot.supplierName}</strong> &bull; Chứng từ:{' '}
                <strong className="text-brand font-mono">{traceLot.importDocNumber}</strong>
              </p>
              <p className="text-[11px] text-text-secondary mt-0.5">Số lượng ban đầu: {traceLot.initialImportBoxes} hộp</p>
            </div>

            <div className="relative">
              <span className="absolute -left-[27px] top-0.5 h-3.5 w-3.5 rounded-full bg-brand ring-4 ring-white" />
              <p className="font-bold text-text-main">2. Lưu kho tại vị trí Kệ</p>
              <p className="text-text-muted">
                Vị trí kệ: <strong className="text-text-main font-mono">{traceLot.locationName}</strong> ({traceLot.warehouseName})
              </p>
              <p className="text-[11px] text-text-secondary mt-0.5">
                Tồn hiện tại: {traceLot.remainingBoxes} hộp ({traceLot.remainingSqm} m²) &bull; Trạng thái: {traceLot.qualityStatus}
              </p>
            </div>

            <div className="relative">
              <span className="absolute -left-[27px] top-0.5 h-3.5 w-3.5 rounded-full bg-border-divider ring-4 ring-white" />
              <p className="font-bold text-text-main">3. Lịch sử xuất giao khách hàng</p>
              <p className="text-text-muted">
                Đã xuất giao {Math.max(0, traceLot.initialImportBoxes - traceLot.remainingBoxes)} hộp qua các phiếu xuất bán lẻ
              </p>
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
});

LotTraceabilityModal.displayName = 'LotTraceabilityModal';
