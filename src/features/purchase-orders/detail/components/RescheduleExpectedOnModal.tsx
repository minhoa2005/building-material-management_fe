import React, { useState } from 'react';
import { CalendarOutlined, CheckOutlined, CloseOutlined, ExclamationCircleOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Dialog, Input, message } from '@shared/ui';
import { vnToday } from '@shared/lib';
import {
  useReschedulePurchaseOrderExpectedOnMutation,
  type PurchaseOrderDetail,
} from '../../api/purchaseOrdersApi';
import { commandErrorMessage } from './purchaseOrderCommandErrors';
import { formatDayVi } from '@shared/lib/format';

export interface RescheduleExpectedOnModalProps {
  order: PurchaseOrderDetail;
  onClose: () => void;
  onSuccess?: () => void;
}

export function formatDateToIsoOffset(dateStr: string): string {
  // Format as ISO 8601 with offset: e.g. "2026-12-03T09:00:00+07:00"
  return `${dateStr}T09:00:00+07:00`;
}

export const RescheduleExpectedOnModal: React.FC<RescheduleExpectedOnModalProps> = ({
  order,
  onClose,
  onSuccess,
}) => {
  const [reschedule, { isLoading }] = useReschedulePurchaseOrderExpectedOnMutation();
  const initialDate = order.expectedOn
    ? new Date(order.expectedOn).toLocaleDateString('en-CA')
    : '';

  const [expectedDate, setExpectedDate] = useState<string>(initialDate);
  const [reason, setReason] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [isConflict, setIsConflict] = useState<boolean>(false);

  const currentDateDisplay = order.expectedOn
    ? formatDayVi(order.expectedOn)
    : 'Chưa có';

  const handleSubmit = async () => {
    if (!expectedDate) {
      setError('Vui lòng chọn ngày dự kiến giao mới.');
      return;
    }
    if (expectedDate < vnToday()) {
      setError('Ngày dự kiến giao mới không được trước hôm nay.');
      return;
    }
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setError('Vui lòng nhập lý do đổi ngày dự kiến.');
      return;
    }
    if (trimmedReason.length > 2000) {
      setError('Lý do không được vượt quá 2.000 ký tự.');
      return;
    }

    setError('');
    setIsConflict(false);

    try {
      const isoOffsetDate = formatDateToIsoOffset(expectedDate);
      await reschedule({
        id: order.id,
        expectedVersion: order.version,
        expectedOn: isoOffsetDate,
        reason: trimmedReason,
      }).unwrap();

      message.success('Đã cập nhật ngày dự kiến giao hàng thành công.');
      onSuccess?.();
      onClose();
    } catch (failure: unknown) {
      if (failure && typeof failure === 'object' && 'status' in failure && failure.status === 409) {
        setIsConflict(true);
        setError(
          'Đơn mua hàng đã thay đổi bởi thao tác khác. Vui lòng tải lại trước khi thử lại.'
        );
      } else {
        setError(commandErrorMessage(failure));
      }
    }
  };

  return (
    <Dialog
      open
      title={
        <div className="flex items-center gap-2">
          <CalendarOutlined className="text-brand" />
          <span>Đổi ngày dự kiến giao, {order.documentNo}</span>
        </div>
      }
      onClose={() => {
        if (!isLoading) onClose();
      }}
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="outline" leftIcon={<CloseOutlined />} disabled={isLoading} onClick={onClose}>
            Hủy
          </Button>
          <Button
            type="primary"
            leftIcon={<CheckOutlined />}
            loading={isLoading}
            onClick={() => void handleSubmit()}
          >
            Lưu
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-2">
        {/* PO context banner */}
        <div className="rounded-md border border-border-divider bg-bg-surface p-3 text-xs text-text-secondary">
          <div>
            <span className="text-text-secondary">Ngày dự kiến hiện tại:</span>{' '}
            <strong className="text-text-main">{currentDateDisplay}</strong>
          </div>
        </div>

        {/* Date picker */}
        <div>
          <label
            htmlFor="expected-on-input"
            className="block text-xs font-semibold text-text-secondary mb-1"
          >
            Ngày dự kiến giao mới <span className="text-status-danger">*</span>
          </label>
          <Input
            id="expected-on-input"
            type="date"
            value={expectedDate}
            min={vnToday()}
            onChange={(e) => {
              setExpectedDate(e.target.value);
              setError('');
            }}
          />
          <span className="text-(length:--font-size-sm) text-text-secondary mt-1 block">
            Ngày nhà cung cấp hẹn lại thời điểm giao hàng (được gửi kèm múi giờ hệ thống).
          </span>
        </div>

        {/* Reason field */}
        <div>
          <label
            htmlFor="reschedule-reason-input"
            className="block text-xs font-semibold text-text-secondary mb-1"
          >
            Lý do đổi ngày <span className="text-status-danger">*</span>
          </label>
          <Input.TextArea
            id="reschedule-reason-input"
            rows={3}
            placeholder="Nhập lý do nhà cung cấp đổi lịch hoặc yêu cầu hoãn ngày..."
            value={reason}
            maxLength={2000}
            showCount
            onChange={(e) => {
              setReason(e.target.value);
              setError('');
            }}
          />
          <span className="text-(length:--font-size-sm) text-text-secondary mt-1 block">
            Bắt buộc, tối đa 2.000 ký tự. Sẽ được lưu vào nhật ký sự kiện của đơn mua.
          </span>
        </div>

        {error && (
          <Alert
            type={isConflict ? 'warning' : 'error'}
            showIcon
            icon={isConflict ? <ReloadOutlined /> : <ExclamationCircleOutlined />}
            message={error}
          />
        )}
      </div>
    </Dialog>
  );
};
