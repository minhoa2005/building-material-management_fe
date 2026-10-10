import React from 'react';
import { ExclamationCircleOutlined } from '@ant-design/icons';
import { Button, Dialog } from '@shared/ui';
import type { TileProductDetail } from '@features/owner/ownerTypes';

export interface ProductToggleStatusModalProps {
  open: boolean;
  product: TileProductDetail | null;
  onClose: () => void;
  onConfirm: (id: string) => void;
}

export const ProductToggleStatusModal: React.FC<ProductToggleStatusModalProps> = React.memo(
  ({ open, product, onClose, onConfirm }) => {
    if (!open) return null;
    return (
      <Dialog
        open={open}
        onClose={onClose}
        title="Xác nhận ngừng kinh doanh"
        width={460}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={onClose}>
              Huỷ
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (product) onConfirm(product.id);
              }}
            >
              Xác nhận ngừng
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs text-text-main">
          <p className="font-semibold text-status-error flex items-center gap-2">
            <ExclamationCircleOutlined className="text-base" />
            Cảnh báo tồn kho còn lại!
          </p>
          <p>
            Sản phẩm <strong>{product?.name}</strong> ({product?.sku}) hiện vẫn còn tồn{' '}
            <strong>{product?.currentStockSqm.toLocaleString()} m²</strong> ({product?.currentBoxes} hộp).
          </p>
          <p className="text-text-secondary">
            Ngừng kinh doanh sẽ <strong>chặn tạo đơn mua / nhập kho mới</strong>, nhưng hệ thống vẫn cho phép kho xuất bán hết số lượng tồn hiện có.
          </p>
        </div>
      </Dialog>
    );
  },
);

ProductToggleStatusModal.displayName = 'ProductToggleStatusModal';
