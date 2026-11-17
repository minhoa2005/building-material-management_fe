import React, { useState } from 'react';
import { CheckCircleOutlined, CloseOutlined, StopOutlined } from '@ant-design/icons';
import { Button, Dialog, Input, Alert, message } from '@shared/ui';
import { useChangeProductStatusMutation, type ProductListItem } from '@features/products/api/productsApi';

export interface ProductToggleStatusModalProps {
  product: Pick<ProductListItem, 'id' | 'name' | 'sku' | 'isActive' | 'updatedAt'>;
  onClose: () => void;
}

export const ProductToggleStatusModal: React.FC<ProductToggleStatusModalProps> = ({
  product,
  onClose,
}) => {
  const [reason, setReason] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [changeStatus, { isLoading, error }] = useChangeProductStatusMutation();
  const stale = error && 'status' in error && error.status === 409;
  const { updatedAt } = product;

  const targetActive = !product.isActive;

  const handleConfirm = async () => {
    if (!updatedAt || isLoading || stale) return;
    setErrorMsg('');
    if (!reason.trim()) {
      setErrorMsg('Vui lòng nhập lý do thay đổi trạng thái sản phẩm.');
      return;
    }

    try {
      await changeStatus({
        id: product.id,
        expectedUpdatedAt: updatedAt,
        isActive: targetActive,
        reason: reason.trim(),
      }).unwrap();

      message.success(
        targetActive
          ? 'Đã mở bán lại sản phẩm.'
          : 'Đã chuyển sản phẩm sang ngừng bán.'
      );
      onClose();
    } catch (err: unknown) {
      const apiErr = err as { status?: number; data?: { message?: string } };
      if (apiErr.status === 409) {
        setErrorMsg('Dữ liệu sản phẩm đã thay đổi. Hãy đóng hộp thoại và tải lại trước khi thử lại.');
      } else if (apiErr?.data?.message) {
        setErrorMsg(apiErr.data.message);
      } else if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Đã xảy ra lỗi khi thay đổi trạng thái sản phẩm.');
      }
    }
  };

  return (
    <Dialog
      open
      onClose={() => { if (!isLoading) onClose(); }}
      title={targetActive ? 'Mở bán lại sản phẩm' : 'Ngừng bán sản phẩm'}
    >
      <div className="space-y-4 py-3">
        {(errorMsg || !updatedAt) && (
          <Alert type="error" message={errorMsg || 'Hãy tải lại để lấy dữ liệu sản phẩm hiện tại.'} showIcon />
        )}

        <div className="text-sm text-text-main space-y-2">
          <p>
            Bạn đang chuyển trạng thái sản phẩm{' '}
            <strong>{product.name || product.sku}</strong> ({product.sku}) sang{' '}
            <strong className={targetActive ? 'text-status-success' : 'text-status-error'}>
              {targetActive ? 'Đang bán' : 'Ngừng bán'}
            </strong>.
          </p>
          {!targetActive && (
            <p className="text-xs text-text-secondary">
              Sản phẩm sẽ không dùng được cho đề nghị nhập hàng hoặc đơn mua hàng mới. Kho vẫn có thể cất hàng từ đơn mua đã mở trước đó.
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor="product-status-reason" className="text-sm font-semibold text-text-main">
            Lý do thay đổi (*):
          </label>
          <Input.TextArea
            id="product-status-reason"
            rows={3}
            maxLength={300}
            showCount
            placeholder="Nhập lý do (ví dụ: nhà máy ngừng sản xuất, hết mẫu, bán lại...)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>

        <div className="flex flex-col-reverse justify-end gap-2 pt-2 border-t border-border-divider md:flex-row">
          <Button variant="outline" leftIcon={<CloseOutlined />} onClick={onClose} disabled={isLoading}>
            Hủy
          </Button>
          <Button
            variant={targetActive ? 'primary' : 'danger'}
            leftIcon={targetActive ? <CheckCircleOutlined /> : <StopOutlined />}
            className="disabled:opacity-50"
            loading={isLoading}
            disabled={!updatedAt || stale}
            onClick={handleConfirm}
          >
            {targetActive ? 'Mở bán' : 'Ngừng bán'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
