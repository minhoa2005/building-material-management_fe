import React, { useState, useEffect, useRef } from 'react';
import { CheckCircleOutlined, CloseOutlined, StopOutlined } from '@ant-design/icons';
import { Modal, Input, Alert, Button } from '@shared/ui';
import { useToggleUomStatusMutation } from '../api/uomsApi';
import type { Uom } from '../types';

interface UomStatusToggleModalProps {
  open: boolean;
  onClose: () => void;
  uom: Uom | null;
}

export const UomStatusToggleModal: React.FC<UomStatusToggleModalProps> = (props) =>
  props.open && props.uom ? <UomStatusSession key={props.uom._id} {...props} /> : null;

const UomStatusSession: React.FC<UomStatusToggleModalProps> = ({
  open,
  onClose,
  uom,
}) => {
  const [reason, setReason] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [toggleStatus, { isLoading }] = useToggleUomStatusMutation();

  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  if (!uom) return null;

  const nextStatus = !uom.isActive;
  const actionLabel = nextStatus ? 'Dùng lại' : 'Ngừng dùng';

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
      if (active.current) onClose();
    } catch (err: unknown) {
      if (!active.current) return;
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
          <p className="text-sm text-text-secondary">
            Khi ngừng dùng, đơn vị <strong className="text-text-main">{uom.name}</strong> sẽ không
            chọn được cho sản phẩm hoặc phiếu mới. Các phiếu đã tạo trước đây vẫn giữ nguyên thông tin cũ.
          </p>
        ) : (
          <p className="text-sm text-text-secondary">
            Mở lại đơn vị <strong className="text-text-main">{uom.name}</strong> để cho phép
            chọn lại trong sản phẩm và phiếu nhập xuất.
          </p>
        )}

        <div>
          <label className="block text-xs font-semibold text-text-secondary mb-1">
            Lý do thay đổi <span className="text-status-danger">*</span>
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

        <div className="flex justify-end gap-2 pt-4 border-t border-border-divider">
          <Button leftIcon={<CloseOutlined />} onClick={onClose} disabled={isLoading}>
            Hủy
          </Button>
          <Button
            type="primary"
            danger={!nextStatus}
            htmlType="submit"
            leftIcon={nextStatus ? <CheckCircleOutlined /> : <StopOutlined />}
            loading={isLoading}
          >
            {actionLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
