import React, { useState } from 'react';
import {
  CheckCircleOutlined,
  CloseOutlined,
  LockOutlined,
  PauseCircleOutlined,
  UnlockOutlined,
} from '@ant-design/icons';
import clsx from 'clsx';
import { Alert, Button, Input, Modal, Radio, Tag, message } from '@shared/ui';
import {
  useChangeSupplierStatusMutation,
  type ApiResponse,
  type SupplierCooperationStatus,
  type SupplierListItem,
} from '@features/suppliers/api/suppliersApi';
import { SUPPLIER_FIELD_LIMITS, SUPPLIER_STATUS_META } from '@features/suppliers/constants';

export interface SupplierStatusModalProps {
  supplier: Pick<SupplierListItem, 'id' | 'code' | 'name' | 'status' | 'statusReason' | 'updatedAt'>;
  initialTargetStatus?: SupplierCooperationStatus;
  onClose: () => void;
  onUpdated?: () => void;
}

const STATUS_ORDER: SupplierCooperationStatus[] = ['ACTIVE', 'SUSPENDED', 'TERMINATED'];

const STATUS_ICONS: Record<SupplierCooperationStatus, React.ReactNode> = {
  ACTIVE: <CheckCircleOutlined aria-hidden="true" className="text-status-success" />,
  SUSPENDED: <PauseCircleOutlined aria-hidden="true" className="text-status-warning" />,
  TERMINATED: <LockOutlined aria-hidden="true" className="text-status-danger" />,
};

export const SupplierStatusModal: React.FC<SupplierStatusModalProps> = ({
  supplier,
  initialTargetStatus,
  onClose,
  onUpdated,
}) => {
  const defaultTarget: SupplierCooperationStatus =
    initialTargetStatus && initialTargetStatus !== supplier.status
      ? initialTargetStatus
      : supplier.status === 'ACTIVE'
        ? 'SUSPENDED'
        : 'ACTIVE';

  const [targetStatus, setTargetStatus] = useState<SupplierCooperationStatus>(defaultTarget);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [apiErrorMsg, setApiErrorMsg] = useState('');

  const [changeStatus, { isLoading, error }] = useChangeSupplierStatusMutation();
  const stale = Boolean(error && 'status' in error && error.status === 409);
  const missingUpdatedAt = !supplier.updatedAt;
  const isUnchanged = targetStatus === supplier.status;

  const currentMeta = SUPPLIER_STATUS_META[supplier.status];
  const targetMeta = SUPPLIER_STATUS_META[targetStatus];

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (missingUpdatedAt || isLoading || stale || isUnchanged) return;

    setApiErrorMsg('');
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setReasonError('Vui lòng nhập lý do thay đổi trạng thái hợp tác.');
      return;
    }

    try {
      await changeStatus({
        id: supplier.id,
        expectedUpdatedAt: supplier.updatedAt,
        status: targetStatus,
        reason: trimmedReason,
      }).unwrap();

      message.success(
        `Đã chuyển nhà cung cấp "${supplier.name}" sang trạng thái ${targetMeta.label.toLowerCase()}.`,
      );
      onUpdated?.();
      onClose();
    } catch (err: unknown) {
      const apiErr = err as { status?: number; data?: Partial<ApiResponse<unknown>> };
      if (apiErr.status === 409) {
        setApiErrorMsg(
          'Thông tin nhà cung cấp vừa được người khác cập nhật. Vui lòng đóng hộp thoại và tải lại trang.',
        );
        return;
      }
      setApiErrorMsg(apiErr.data?.message || 'Đã xảy ra lỗi khi đổi trạng thái nhà cung cấp.');
    }
  };

  return (
    <Modal
      open
      centered
      title={
        supplier.status === 'ACTIVE'
          ? 'Khóa / thay đổi trạng thái nhà cung cấp'
          : 'Mở khóa / thay đổi trạng thái nhà cung cấp'
      }
      width="var(--size-modal-md)"
      onCancel={() => {
        if (!isLoading) onClose();
      }}
      styles={{
        container: { display: 'flex', flexDirection: 'column', maxHeight: '90dvh' },
        body: { overflowY: 'auto' },
        footer: { flexShrink: 0 },
      }}
      footer={
        <div className="space-y-3">
          {(apiErrorMsg || missingUpdatedAt) && (
            <Alert
              type="error"
              showIcon
              message={
                apiErrorMsg || 'Thông tin nhà cung cấp chưa đầy đủ. Vui lòng đóng và tải lại trang.'
              }
            />
          )}
          <div className="flex flex-col-reverse justify-end gap-2 md:flex-row">
            <Button
              variant="outline"
              leftIcon={<CloseOutlined />}
              disabled={isLoading}
              onClick={onClose}
              className="w-full md:w-auto"
            >
              Hủy
            </Button>
            <Button
              variant={targetMeta.isLocking ? 'danger' : 'primary'}
              leftIcon={targetMeta.isLocking ? <LockOutlined /> : <UnlockOutlined />}
              loading={isLoading}
              disabled={missingUpdatedAt || stale || isUnchanged}
              onClick={handleConfirm}
              className="w-full md:w-auto"
            >
              {targetMeta.actionLabel}
            </Button>
          </div>
        </div>
      }
    >
      <form onSubmit={handleConfirm} className="space-y-5 pt-2">
        <dl className="grid grid-cols-1 gap-3 rounded-lg border border-border-divider bg-bg-app p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-text-secondary">Nhà cung cấp</dt>
            <dd className="mt-1 font-semibold text-text-main">
              {supplier.name}{' '}
              <span className="font-mono text-xs text-text-secondary">({supplier.code})</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-text-secondary">Trạng thái hiện tại</dt>
            <dd className="mt-1">
              <Tag color={currentMeta.tagColor}>{currentMeta.label}</Tag>
            </dd>
          </div>
        </dl>

        <fieldset className="space-y-2.5">
          <legend className="text-sm font-semibold text-text-main">
            Chọn trạng thái mới <span className="text-status-danger">*</span>
          </legend>

          <Radio.Group
            value={targetStatus}
            onChange={(e) => {
              setTargetStatus(e.target.value as SupplierCooperationStatus);
              setApiErrorMsg('');
            }}
            disabled={isLoading}
            className="flex w-full flex-col gap-2.5"
          >
            {STATUS_ORDER.map((statusKey) => {
              const meta = SUPPLIER_STATUS_META[statusKey];
              const isSelected = targetStatus === statusKey;
              const isCurrent = supplier.status === statusKey;
              const optionDisabled = isCurrent || isLoading;

              return (
                <label
                  key={statusKey}
                  className={clsx(
                    'flex items-start gap-3 rounded-lg border p-3 transition-colors',
                    optionDisabled
                      ? 'cursor-not-allowed border-border-divider bg-bg-surface opacity-60'
                      : isSelected
                        ? 'cursor-pointer border-border-brand bg-bg-row-active'
                        : 'cursor-pointer border-border-divider bg-bg-card hover:border-border-standard',
                  )}
                >
                  <Radio value={statusKey} disabled={optionDisabled} className="mt-0.5" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-text-main">
                      {STATUS_ICONS[statusKey]}
                      <span>{meta.label}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-text-secondary">{meta.description}</p>
                  </div>
                </label>
              );
            })}
          </Radio.Group>
        </fieldset>

        <div className="space-y-1.5">
          <label
            htmlFor="supplier-status-reason"
            className="block text-sm font-semibold text-text-main"
          >
            Lý do thay đổi <span className="text-status-danger">*</span>
          </label>
          <Input.TextArea
            id="supplier-status-reason"
            rows={3}
            maxLength={SUPPLIER_FIELD_LIMITS.statusReasonMax}
            showCount
            disabled={isLoading}
            status={reasonError ? 'error' : undefined}
            aria-invalid={reasonError ? true : false}
            aria-describedby={reasonError ? 'supplier-status-reason-error' : undefined}
            placeholder="Nhập lý do cụ thể (ví dụ: tạm ngưng do tỷ lệ hàng lỗi cao, hết hợp đồng, hợp tác lại...)"
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (reasonError) setReasonError('');
            }}
          />
          {reasonError && (
            <p id="supplier-status-reason-error" className="text-xs text-status-danger">
              {reasonError}
            </p>
          )}
        </div>
      </form>
    </Modal>
  );
};
