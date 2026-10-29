import React from 'react';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  ExportOutlined,
  FileTextOutlined,
  ImportOutlined,
  TruckOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import type { StockTransfer } from '@features/transfers/types';

interface TransferStatusStepperProps {
  status: StockTransfer['status'];
  hasDiscrepancy?: boolean;
}

export const TransferStatusStepper: React.FC<TransferStatusStepperProps> = React.memo(({
  status,
  hasDiscrepancy,
}) => {
  const steps = [
    { key: 'draft', label: '1. Nháp', icon: <FileTextOutlined /> },
    { key: 'shipped', label: '2. Đã xuất kho', icon: <ExportOutlined /> },
    { key: 'in_transit', label: '3. Đang vận chuyển', icon: <TruckOutlined /> },
    { key: 'received', label: '4. Đã nhận hàng', icon: <ImportOutlined /> },
    {
      key: 'discrepancy_pending',
      label: '5. Chênh lệch chờ duyệt',
      icon: <WarningOutlined />,
    },
    { key: 'completed', label: '6. Hoàn tất', icon: <CheckCircleOutlined /> },
  ];

  const getStepState = (stepKey: string) => {
    if (status === 'rejected') {
      if (stepKey === 'discrepancy_pending') return 'rejected';
      if (['draft', 'shipped', 'in_transit', 'received'].includes(stepKey)) return 'done';
      return 'idle';
    }

    if (status === 'completed') {
      if (stepKey === 'discrepancy_pending' && !hasDiscrepancy) return 'skipped';
      return 'done';
    }

    if (status === 'discrepancy_pending') {
      if (stepKey === 'discrepancy_pending') return 'current';
      if (['draft', 'shipped', 'in_transit', 'received'].includes(stepKey)) return 'done';
      return 'idle';
    }

    if (status === 'in_transit') {
      if (stepKey === 'in_transit') return 'current';
      if (['draft', 'shipped'].includes(stepKey)) return 'done';
      return 'idle';
    }

    if (status === 'shipped') {
      if (stepKey === 'shipped') return 'current';
      if (stepKey === 'draft') return 'done';
      return 'idle';
    }

    if (status === 'draft') {
      if (stepKey === 'draft') return 'current';
      return 'idle';
    }

    return 'idle';
  };

  return (
    <div className="bg-white p-4 rounded-xl border border-border-divider shadow-xs">
      <div className="flex items-center justify-between text-xs font-semibold text-text-muted mb-2">
        <span className="flex items-center gap-1.5">
          <ClockCircleOutlined className="text-brand" /> Tiến trình vận hành chuyến chuyển kho
        </span>
        {status === 'rejected' && (
          <span className="text-status-error font-bold flex items-center gap-1">
            <CloseCircleOutlined /> Bị từ chối - Yêu cầu đếm lại
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {steps.map((s) => {
          const state = getStepState(s.key);
          const isDone = state === 'done';
          const isCurrent = state === 'current';
          const isRejected = state === 'rejected';
          const isSkipped = state === 'skipped';

          let bgClass = 'bg-bg-neutral text-text-muted border-border-divider';
          if (isDone) bgClass = 'bg-brand-light text-brand border-border-brand font-bold';
          if (isCurrent) bgClass = 'bg-brand text-white border-brand font-black shadow-xs';
          if (isRejected) bgClass = 'bg-status-error/10 text-status-error border-status-error/40 font-bold';
          if (isSkipped) bgClass = 'bg-bg-neutral/40 text-text-muted border-dashed border-border-divider';

          return (
            <div
              key={s.key}
              className={`p-2.5 rounded-lg border text-center transition-all flex flex-col items-center justify-center gap-1 text-xs ${bgClass}`}
            >
              <span className="text-sm">{s.icon}</span>
              <span className="leading-tight">{s.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
});

TransferStatusStepper.displayName = 'TransferStatusStepper';

