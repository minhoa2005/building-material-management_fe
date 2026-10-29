import React from 'react';
import {
  AlertOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  EnvironmentOutlined,
  LockOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import { Button, Dialog } from '@shared/ui';
import type { StocktakeAudit } from '@features/stocktakes/types';

interface StocktakeLockBookModalProps {
  open: boolean;
  onClose: () => void;
  audit: StocktakeAudit;
  onConfirm: () => void;
}

export const StocktakeLockBookModal: React.FC<StocktakeLockBookModalProps> = ({
  open,
  onClose,
  audit,
  onConfirm,
}) => {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Xác Nhận Chốt Số Dư Sổ Sách Tại Cut-off (UC-73)"
      width={560}
      footer={
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
          <Button variant="outline" onClick={onClose}>
            Huỷ bỏ
          </Button>
          <Button
            variant="primary"
            leftIcon={<LockOutlined />}
            onClick={onConfirm}
            className="bg-[#11025e] hover:bg-[#1f0b7a] font-bold"
          >
            Xác nhận chốt & khóa số dư
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-2 text-xs">
        {/* Warning notification */}
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-amber-800">
            <AlertOutlined />
            <span>LƯU Ý NGHIỆP VỤ QUAN TRỌNG:</span>
          </div>
          <p className="leading-relaxed">
            Hành động này sẽ thực hiện chụp nhanh (snapshot) và <strong>khoá cứng</strong> số lượng
            tồn kho sổ sách cho toàn bộ các mặt hàng trong phạm vi kiểm kê. Sau khi chốt, mọi giao
            dịch xuất/nhập/điều chuyển phát sinh sau thời điểm cut-off sẽ không làm thay đổi số dư so
            khớp của đợt này.
          </p>
          <p className="font-semibold text-amber-900">
            Thao tác này chỉ thực hiện 01 lần duy nhất và không thể hoàn tác!
          </p>
        </div>

        {/* Snapshot Summary Details */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
          <div className="text-slate-500 font-semibold uppercase text-[11px] tracking-wide">
            Thông số chốt số dư sổ sách:
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="space-y-0.5">
              <span className="text-slate-400 block text-[11px] flex items-center gap-1">
                <CalendarOutlined /> Thời điểm Cut-off:
              </span>
              <span className="font-bold text-slate-800 font-mono text-xs">{audit.cutOffTime}</span>
            </div>

            <div className="space-y-0.5">
              <span className="text-slate-400 block text-[11px] flex items-center gap-1">
                <EnvironmentOutlined /> Kho kiểm kê:
              </span>
              <span className="font-semibold text-slate-800 text-xs">{audit.warehouseName}</span>
            </div>

            <div className="col-span-2 space-y-0.5 border-t border-slate-200/60 pt-2">
              <span className="text-slate-400 block text-[11px]">Phạm vi mặt bằng kiểm kê:</span>
              <span className="font-medium text-slate-700 text-xs">{audit.scope}</span>
            </div>

            <div className="space-y-0.5 border-t border-slate-200/60 pt-2">
              <span className="text-slate-400 block text-[11px] flex items-center gap-1">
                <UnorderedListOutlined /> Số dòng tồn chụp lại:
              </span>
              <span className="font-black text-[#11025e] text-sm">
                {audit.items?.length || audit.totalLines} dòng hàng
              </span>
            </div>

            <div className="space-y-0.5 border-t border-slate-200/60 pt-2">
              <span className="text-slate-400 block text-[11px] flex items-center gap-1">
                <CheckCircleOutlined /> Trạng thái sau chốt:
              </span>
              <span className="font-bold text-indigo-700 text-xs">
                Đã chốt sổ sách (Sẵn sàng đếm)
              </span>
            </div>
          </div>
        </div>
      </div>
    </Dialog>
  );
};

