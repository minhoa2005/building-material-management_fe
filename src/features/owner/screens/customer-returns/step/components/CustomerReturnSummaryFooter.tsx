import React from 'react';
import { Button } from '@shared/ui';
import {
  PrinterOutlined,
  SaveOutlined,
  SendOutlined,
  CloseOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import { formatCurrency } from '@shared/lib/format';

const formatNumber = (val: number | undefined | null) =>
  (val ?? 0).toLocaleString('vi-VN');

interface CustomerReturnSummaryFooterProps {
  totals: {
    selectedLineCount: number;
    totalBoxes: number;
    totalLoosePieces: number;
    totalSqm: number;
    totalAmount: number;
    totalWeightKg: number;
  };
  hasSavedReturn: boolean;
  onCancel: () => void;
  onPrint: () => void;
  onSaveDraft: () => void;
  onSubmitToWarehouse: () => void;
}

export const CustomerReturnSummaryFooter: React.FC<CustomerReturnSummaryFooterProps> = React.memo(({
  totals,
  hasSavedReturn,
  onCancel,
  onPrint,
  onSaveDraft,
  onSubmitToWarehouse,
}) => {
  return (
    <div className="rounded-xl border border-border-divider bg-bg-card p-5 space-y-4">
      {/* Metrics Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 border-b border-border-divider pb-4 text-xs">
        <div className="space-y-0.5">
          <span className="text-text-muted text-[11px]">Số mặt hàng trả</span>
          <p className="text-sm font-bold text-text-main">
            {totals.selectedLineCount} dòng
          </p>
        </div>
        <div className="space-y-0.5">
          <span className="text-text-muted text-[11px]">Tổng số lượng</span>
          <p className="text-sm font-bold text-text-main">
            {formatNumber(totals.totalBoxes)} hộp
            {totals.totalLoosePieces > 0 && ` + ${totals.totalLoosePieces} viên`}
          </p>
        </div>
        <div className="space-y-0.5">
          <span className="text-text-muted text-[11px]">Tổng diện tích trả</span>
          <p className="text-sm font-bold text-text-main">
            {formatNumber(totals.totalSqm)} m²
          </p>
        </div>
        <div className="space-y-0.5">
          <span className="text-text-muted text-[11px]">Tổng trọng lượng</span>
          <p className="text-sm font-bold text-text-main">
            {formatNumber(totals.totalWeightKg)} kg
          </p>
        </div>
        <div className="space-y-0.5 col-span-2 sm:col-span-1">
          <span className="text-text-muted text-[11px]">Giá trị ước tính hoàn trả</span>
          <p className="text-base font-bold text-brand">
            {formatCurrency(totals.totalAmount)}
          </p>
        </div>
      </div>

      {/* Notice & Action Buttons */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between pt-1">
        <div className="flex items-start gap-2 text-[11px] text-text-muted max-w-xl">
          <InfoCircleOutlined className="mt-0.5 text-brand" />
          <span>
            <strong>Lưu ý:</strong> Việc lập phiếu tại đây <strong>không làm thay đổi số tồn kho ngay</strong>.
            Tồn kho chỉ được ghi nhận và phân bổ sau khi Thủ kho kiểm đếm thực tế và xác nhận tại màn hình M-N36.
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <Button
            variant="secondary"
            onClick={onCancel}
            className="flex items-center gap-1.5 text-xs font-semibold"
          >
            <CloseOutlined className="text-xs" />
            Huỷ
          </Button>

          {hasSavedReturn && (
            <Button
              variant="secondary"
              onClick={onPrint}
              className="flex items-center gap-1.5 text-xs font-semibold"
            >
              <PrinterOutlined className="text-xs" />
              In phiếu trả hàng
            </Button>
          )}

          <Button
            variant="secondary"
            onClick={onSaveDraft}
            className="flex items-center gap-1.5 text-xs font-semibold"
          >
            <SaveOutlined className="text-xs" />
            Lưu nháp
          </Button>

          <Button
            type="primary"
            variant="primary"
            onClick={onSubmitToWarehouse}
            className="flex items-center gap-1.5 text-xs font-semibold"
          >
            <SendOutlined className="text-xs" />
            Gửi cho kho xác nhận
          </Button>
        </div>
      </div>
    </div>
  );
});

CustomerReturnSummaryFooter.displayName = 'CustomerReturnSummaryFooter';
