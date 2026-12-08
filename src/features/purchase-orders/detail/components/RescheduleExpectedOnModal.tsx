import React, { useState } from 'react';
import { CalendarOutlined, CheckOutlined, CloseOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, DatePicker, Dialog, Input, message } from '@shared/ui';
import { vnToday } from '@shared/lib';
import {
  useReschedulePurchaseOrderExpectedOnMutation,
} from '../../api/purchaseOrdersApi';
import type { PurchaseOrderDetail } from '@shared/types/purchase-orders/purchase-order.types';
import { FieldError, focusFirstFieldError } from '@shared/components/FieldError';
import { useRetryableCommand } from '@shared/hooks';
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
    ? new Date(order.expectedOn).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })
    : '';

  const [expectedDate, setExpectedDate] = useState<string>(initialDate);
  const [reason, setReason] = useState<string>('');
  const [submitted, setSubmitted] = useState(false);
  const command = useRetryableCommand();
  const locked = isLoading || command.uncertain;
  const [isConflict, setIsConflict] = useState<boolean>(false);

  const currentDateDisplay = order.expectedOn
    ? formatDayVi(order.expectedOn)
    : 'Chưa có';

  const dateError = !expectedDate ? 'Vui lòng chọn ngày dự kiến giao mới.'
    : expectedDate < vnToday() ? 'Ngày dự kiến giao mới không được trước hôm nay.' : undefined;
  const reasonError = !reason.trim() ? 'Vui lòng nhập lý do đổi ngày dự kiến.'
    : reason.trim().length > 2000 ? 'Lý do không được vượt quá 2.000 ký tự.' : undefined;
  const handleSubmit = async () => {
    if (isLoading) return;
    if (!command.uncertain) {
      setSubmitted(true);
      if (dateError || reasonError) { focusFirstFieldError(); return; }
    }
    setIsConflict(false);
    try {
      await command.run('reschedule', () => ({
        id: order.id,
        expectedVersion: order.version,
        expectedOn: formatDateToIsoOffset(expectedDate),
        reason: reason.trim(),
        operationKey: crypto.randomUUID(),
      }), (payload) => reschedule(payload).unwrap());
      message.success('Đã cập nhật ngày dự kiến giao hàng thành công.');
      onSuccess?.();
      onClose();
    } catch (failure) {
      if (failure && typeof failure === 'object' && 'status' in failure && failure.status === 409) setIsConflict(true);
      if (failure instanceof Error) message.error(failure.message);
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
        if (!locked) onClose();
      }}
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="outline" leftIcon={<CloseOutlined />} disabled={locked} onClick={onClose}>
            Hủy
          </Button>
          <Button
            type="primary"
            leftIcon={<CheckOutlined />}
            loading={isLoading}
            onClick={() => void handleSubmit()}
          >
            {command.uncertain ? 'Thử lại' : 'Lưu'}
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
          <FieldError error={submitted ? dateError : undefined}>{(aria) => <DatePicker
            {...aria} disabled={locked}
            status={aria["aria-invalid"] ? "error" : undefined}
            id="expected-on-input"
            value={expectedDate}
            minDate={vnToday()}
            className="w-full"
            onValueChange={setExpectedDate}
          />}</FieldError>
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
          <FieldError error={submitted ? reasonError : undefined}>{(aria) => <Input.TextArea
            {...aria} disabled={locked}
            status={aria["aria-invalid"] ? "error" : undefined}
            id="reschedule-reason-input"
            rows={3}
            placeholder="Nhập lý do nhà cung cấp đổi lịch hoặc yêu cầu hoãn ngày..."
            value={reason}
            maxLength={2000}
            showCount
            onChange={(e) => setReason(e.target.value)}
          />}</FieldError>
          <span className="text-(length:--font-size-sm) text-text-secondary mt-1 block">
            Bắt buộc, tối đa 2.000 ký tự. Sẽ được lưu vào nhật ký sự kiện của đơn mua.
          </span>
        </div>

        {isConflict && <Alert type="warning" showIcon icon={<ReloadOutlined />}
          message="Đơn mua hàng đã thay đổi. Quay lại chi tiết để tải dữ liệu mới." />}
        {command.uncertain && <Alert type="warning" showIcon
          message="Chưa xác định kết quả đổi ngày. Hãy thử lại cùng yêu cầu." />}
      </div>
    </Dialog>
  );
};
