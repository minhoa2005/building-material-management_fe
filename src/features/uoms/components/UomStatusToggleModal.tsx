import React, { useState, useEffect } from 'react';
import { Modal, Input, Alert, Button } from '@shared/ui';
import { useToggleUomStatusMutation } from '../api/uomsApi';
import type { Uom } from '../types';

interface UomStatusToggleModalProps {
  open: boolean;
  onClose: () => void;
  uom: Uom | null;
}

export const UomStatusToggleModal: React.FC<UomStatusToggleModalProps> = ({
  open,
  onClose,
  uom,
}) => {
  const [reason, setReason] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [toggleStatus, { isLoading }] = useToggleUomStatusMutation();

  useEffect(() => {
    setReason('');
    setErrorMsg('');
  }, [open, uom]);

  if (!uom) return null;

  const nextStatus = !uom.isActive;
  const actionLabel = nextStatus ? 'Kích hoạt lại' : 'Ngừng sử dụng';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setErrorMsg('Vui lòng nhập lý do thay đổi trạng thái.');
      return;
    }

    try {
      await toggleStatus({
        id: uom._id,
        body: {
          isActive: nextStatus,
          expectedUpdatedAt: uom.updatedAt,
          reason: trimmedReason,
        },
      }).unwrap();
      onClose();
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'data' in err) {
        const errorData = (err as { data?: { message?: string } }).data;
        setErrorMsg(errorData?.message || 'Có lỗi xảy ra khi cập nhật trạng thái.');
      } else {
        setErrorMsg('Có lỗi xảy ra khi cập nhật trạng thái. Vui lòng thử lại.');
      }
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={`${actionLabel} đơn vị tính: ${uom.name} (${uom.code})`}
      footer={null}
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        {errorMsg && <Alert type="error" showIcon message={errorMsg} />}

        {!nextStatus ? (
          <p className="text-sm text-slate-600">
            Khi ngừng sử dụng, đơn vị <strong className="text-slate-900">{uom.name}</strong> sẽ không
            thể chọn cho sản phẩm hoặc chứng từ mới. Các chứng từ và sản phẩm đã tạo trước đây vẫn giữ
            nguyên snapshot lịch sử.
          </p>
        ) : (
          <p className="text-sm text-slate-600">
            Kích hoạt lại đơn vị <strong className="text-slate-900">{uom.name}</strong> để cho phép
            chọn lại trong danh mục sản phẩm và chứng từ.
          </p>
        )}

        <div>
          <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
            Lý do thay đổi <span className="text-rose-500">*</span>
          </label>
          <Input.TextArea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={isLoading}
            placeholder="Nhập lý do thay đổi trạng thái..."
            rows={3}
            maxLength={2000}
          />
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
          <Button onClick={onClose} disabled={isLoading}>
            Hủy
          </Button>
          <Button
            type="primary"
            danger={!nextStatus}
            htmlType="submit"
            loading={isLoading}
          >
            Xác nhận {actionLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
