import React, { useState } from 'react';
import { Button, Dialog, Input, Alert, message } from '@shared/ui';
import { useChangeProductStatusMutation } from '@features/products/api/productsApi';

export interface ProductToggleStatusModalProps {
  open: boolean;
  product: { id: string; name: string; sku: string; isActive: boolean; version: number } | null;
  onClose: () => void;
  onSuccess: () => void;
}

export const ProductToggleStatusModal: React.FC<ProductToggleStatusModalProps> = ({
  open,
  product,
  onClose,
  onSuccess,
}) => {
  const [reason, setReason] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [changeStatus, { isLoading }] = useChangeProductStatusMutation();

  if (!open || !product) return null;

  const targetActive = !product.isActive;

  const handleConfirm = async () => {
    setErrorMsg('');
    if (!reason.trim()) {
      setErrorMsg('Vui lòng nhập lý do thay đổi trạng thái sản phẩm.');
      return;
    }

    try {
      await changeStatus({
        id: product.id,
        expectedVersion: product.version,
        isActive: targetActive,
        reason: reason.trim(),
      }).unwrap();

      message.success(
        targetActive
          ? 'Đã kích hoạt lại trạng thái kinh doanh cho sản phẩm.'
          : 'Đã chuyển sản phẩm sang ngừng kinh doanh.'
      );
      setReason('');
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const apiErr = err as { data?: { message?: string } };
      if (apiErr?.data?.message) {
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
      open={open}
      onClose={onClose}
      title={targetActive ? 'Kích hoạt kinh doanh sản phẩm' : 'Ngừng kinh doanh sản phẩm'}
      width={480}
      footer={null}
    >
      <div className="space-y-4 py-3">
        {errorMsg && <Alert type="error" message={errorMsg} showIcon />}

        <div className="text-sm text-text-main space-y-2">
          <p>
            Bạn đang thao tác thay đổi trạng thái sản phẩm{' '}
            <strong>{product.name || product.sku}</strong> ({product.sku}) sang{' '}
            <strong className={targetActive ? 'text-status-success' : 'text-status-error'}>
              {targetActive ? 'Đang kinh doanh' : 'Ngừng kinh doanh'}
            </strong>.
          </p>
          {!targetActive && (
            <p className="text-xs text-text-secondary">
              Lưu ý: Ngừng kinh doanh sẽ chặn tạo yêu cầu bổ sung hàng (RR) mới, nhưng tồn kho và chứng từ hiện có vẫn được bảo toàn.
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-text-main">
            Lý do thay đổi trạng thái (*):
          </label>
          <Input.TextArea
            rows={3}
            maxLength={300}
            showCount
            placeholder="Nhập nguyên nhân thay đổi (nhà máy ngừng sản xuất, hết mẫu mã, tiếp tục phân phối...)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
          <Button variant="outline" onClick={onClose}>
            Hủy bỏ
          </Button>
          <Button
            variant={targetActive ? 'primary' : 'danger'}
            loading={isLoading}
            onClick={handleConfirm}
          >
            {targetActive ? 'Xác nhận kích hoạt' : 'Xác nhận ngừng kinh doanh'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
