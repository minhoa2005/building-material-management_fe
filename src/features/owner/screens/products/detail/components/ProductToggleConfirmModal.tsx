import React from 'react';
import { WarningOutlined } from '@ant-design/icons';
import { Button, Dialog } from '@shared/ui';
import type { TileProductDetail } from '@features/owner/ownerTypes';

export interface ProductToggleConfirmModalProps {
  open: boolean;
  product: TileProductDetail;
  hasInventory: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export const ProductToggleConfirmModal: React.FC<ProductToggleConfirmModalProps> = React.memo(({
  open,
  product,
  hasInventory,
  onClose,
  onConfirm,
}) => {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Xác nhận đổi trạng thái kinh doanh"
      width={450}
      footer={
        <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
          <Button variant="outline" onClick={onClose}>
            Huỷ
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            Đồng ý thay đổi
          </Button>
        </div>
      }
    >
      <div className="py-2 text-xs text-text-main space-y-2">
        {product.status === 'active' && hasInventory && (
          <p className="text-status-error font-semibold flex items-center gap-1.5">
            <WarningOutlined />
            Sản phẩm vẫn còn tồn {product.currentStockSqm.toLocaleString()} m². Khi ngừng kinh doanh,
            hệ thống sẽ chặn nhập mới nhưng vẫn cho phép kho xuất bán số hàng còn lại.
          </p>
        )}
        <p>
          Bạn có chắc muốn chuyển trạng thái sản phẩm <strong>{product.sku}</strong> sang{' '}
          <strong>
            {product.status === 'active' ? 'Ngừng kinh doanh' : 'Đang kinh doanh'}
          </strong>?
        </p>
      </div>
    </Dialog>
  );
});

ProductToggleConfirmModal.displayName = 'ProductToggleConfirmModal';
