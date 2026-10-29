import React from 'react';
import {
  AuditOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  FileDoneOutlined,
  InfoCircleOutlined,
  PlusCircleOutlined,
  SwapOutlined,
  TruckOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import type { StockAdjustment } from '@features/adjustments/types';

export const renderSourceDocBadge = (type: StockAdjustment['sourceDocType']): React.ReactNode => {
  switch (type) {
    case 'stocktake':
      return (
        <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold bg-brand-light text-brand border border-border-brand/30">
          <AuditOutlined className="text-[10px]" /> Kiểm kê định kỳ
        </span>
      );
    case 'transfer_discrepancy':
      return (
        <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold bg-bg-neutral text-text-main border border-border-divider">
          <SwapOutlined className="text-[10px]" /> Lệch chuyển kho
        </span>
      );
    case 'defect_note':
      return (
        <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold bg-status-error/10 text-status-error border border-status-error/20">
          <WarningOutlined className="text-[10px]" /> Biên bản hàng hỏng
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold bg-bg-neutral text-text-muted border border-border-divider">
          <FileDoneOutlined className="text-[10px]" /> Điều chỉnh thủ công
        </span>
      );
  }
};

export const renderReasonBadge = (category?: StockAdjustment['reasonCategory']): React.ReactNode => {
  switch (category) {
    case 'forklift_breakage':
      return (
        <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-status-error/10 text-status-error border border-status-error/20">
          <WarningOutlined className="text-[10px]" /> Vỡ do xe nâng
        </span>
      );
    case 'moisture_damage':
      return (
        <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-status-error/10 text-status-error border border-status-error/20">
          <WarningOutlined className="text-[10px]" /> Ẩm ướt rạn men
        </span>
      );
    case 'transit_loss':
      return (
        <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-bg-neutral text-text-main border border-border-divider">
          <TruckOutlined className="text-[10px]" /> Sự cố xe tải
        </span>
      );
    case 'count_error':
      return (
        <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-brand-light text-brand border border-border-brand/30">
          <AuditOutlined className="text-[10px]" /> Sai số kiểm đếm
        </span>
      );
    case 'normal_tolerance':
      return (
        <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-bg-neutral text-text-secondary border border-border-divider">
          <CheckCircleOutlined className="text-[10px]" /> Định mức ≤ 1.5%
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-text-muted bg-bg-neutral">
          <InfoCircleOutlined className="text-[10px]" /> Chưa phân loại
        </span>
      );
  }
};

export const renderSeverityBadge = (
  val: number,
  sev?: StockAdjustment['severity'],
): React.ReactNode => {
  if (val > 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-brand-light text-brand border border-border-brand/30">
        <PlusCircleOutlined className="text-[10px]" /> Thừa tồn (+)
      </span>
    );
  }
  if (sev === 'critical' || Math.abs(val) >= 2000000) {
    return (
      <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold bg-status-error/10 text-status-error border border-status-error/20">
        <ExclamationCircleOutlined className="text-[10px]" /> Thất thoát cao
      </span>
    );
  }
  if (sev === 'medium' || Math.abs(val) >= 500000) {
    return (
      <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-bg-neutral text-text-main border border-border-divider">
        <InfoCircleOutlined className="text-[10px]" /> Mức trung bình
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-text-muted bg-bg-neutral">
      <CheckCircleOutlined className="text-[10px]" /> Mức nhẹ
    </span>
  );
};


