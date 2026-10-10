import React from 'react';
import { SendOutlined } from '@ant-design/icons';
import { Button, Dialog } from '@shared/ui';
import { formatCurrency } from '@shared/lib/format';
import type { SupplierPartner } from '@features/owner/ownerTypes';
import type { ReturnItemDraft } from './SupplierReturnItemsTable';

export interface SupplierReturnConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  supplier?: SupplierPartner;
  requestDate: string;
  returnReason: string;
  sourceReceiptCode?: string;
  items: ReturnItemDraft[];
  isSubmitting?: boolean;
}

export const SupplierReturnConfirmModal: React.FC<SupplierReturnConfirmModalProps> = ({
  open,
  onClose,
  onConfirm,
  supplier,
  requestDate,
  returnReason,
  sourceReceiptCode,
  items,
  isSubmitting = false,
}) => {
  const totalBoxes = items.reduce((sum, item) => sum + (Number(item.requestedQty) || 0), 0);
  const totalSqm = items.reduce(
    (sum, item) => sum + (Number(item.requestedQty) || 0) * (item.sqmPerBox || 1.44),
    0,
  );
  const totalValue = items.reduce(
    (sum, item) =>
      sum +
      Math.round(
        (Number(item.requestedQty) || 0) * (item.sqmPerBox || 1.44) * (item.unitPrice || 0),
      ),
    0,
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Xác nhận gửi duyệt yêu cầu trả hàng NCC"
      icon={<SendOutlined className="text-brand" />}
      footer={
        <div className="flex justify-end gap-2 pt-2 border-t border-border-divider/50">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Quay lại chỉnh sửa
          </Button>
          <Button
            variant="primary"
            onClick={onConfirm}
            loading={isSubmitting}
            leftIcon={<SendOutlined />}
          >
            Xác nhận gửi duyệt
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-2 text-xs">
        <p className="text-text-secondary">
          Bạn đang gửi yêu cầu trả hàng về nhà cung cấp. Hồ sơ sẽ chuyển sang trạng thái{' '}
          <strong className="text-brand">Chờ duyệt (Pending)</strong> để Chủ cửa hàng thẩm định và
          phê duyệt phương thức bồi hoàn (UC-100).
        </p>

        <div className="bg-bg-neutral/60 border border-border-divider rounded-xl p-3.5 space-y-2">
          <div className="flex justify-between">
            <span className="text-text-secondary">Nhà cung cấp:</span>
            <span className="font-semibold text-text-main">
              {supplier?.name} ({supplier?.code})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-secondary">Ngày yêu cầu:</span>
            <span className="font-medium text-text-main">{requestDate}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-secondary">Lý do chính:</span>
            <span className="font-medium text-text-main">{returnReason}</span>
          </div>
          {sourceReceiptCode && (
            <div className="flex justify-between">
              <span className="text-text-secondary">Phiếu nhập nguồn:</span>
              <span className="font-mono font-semibold text-brand">{sourceReceiptCode}</span>
            </div>
          )}
          <div className="border-t border-border-divider/60 pt-2 flex justify-between">
            <span className="text-text-secondary">Tổng quy mô hoàn trả:</span>
            <span className="font-mono font-semibold text-text-main">
              {items.length} mặt hàng · {totalBoxes} hộp ({totalSqm.toFixed(2)} m²)
            </span>
          </div>
          <div className="flex justify-between items-center pt-1 border-t border-border-divider/60">
            <span className="text-text-main font-bold">Tổng giá trị dự kiến:</span>
            <span className="font-mono text-base font-black text-brand">
              {formatCurrency(totalValue)}
            </span>
          </div>
        </div>
      </div>
    </Dialog>
  );
};
