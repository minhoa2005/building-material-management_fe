import React from 'react';
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  FileTextOutlined,
  ShoppingCartOutlined,
} from '@ant-design/icons';
import type { ReplenishmentWorkflowStatus } from '@features/replenishments/replenishmentTypes';

interface ReplenishmentStatusRibbonProps {
  status: ReplenishmentWorkflowStatus;
  hasPurchaseOrder?: boolean;
}

export const ReplenishmentStatusRibbon: React.FC<ReplenishmentStatusRibbonProps> = ({
  status,
  hasPurchaseOrder = false,
}) => {
  // If rejected or revision required, show specialized prominent alert badge
  if (status === 'REJECTED') {
    return (
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-status-danger-light border border-status-danger-border text-status-danger font-semibold text-xs">
        <CloseCircleOutlined className="text-status-danger" />
        <span>Đã từ chối yêu cầu</span>
      </div>
    );
  }

  if (status === 'REVISION_REQUIRED') {
    return (
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-status-warning-light border border-status-warning-border text-status-warning font-semibold text-xs">
        <ExclamationCircleOutlined className="text-status-warning" />
        <span>Yêu cầu sửa đổi bổ sung</span>
      </div>
    );
  }

  if (status === 'CANCELLED') {
    return (
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-neutral-bg border border-neutral-border text-neutral-text font-semibold text-xs">
        <CloseCircleOutlined className="text-neutral-text" />
        <span>Đã hủy yêu cầu</span>
      </div>
    );
  }

  // Linear stages: 1: Draft, 2: Submitted, 3: Approved, 4: PO Created
  const getStageIndex = () => {
    if (status === 'DRAFT') return 1;
    if (status === 'SUBMITTED') return 2;
    if (status === 'APPROVED') return hasPurchaseOrder ? 4 : 3;
    return 1;
  };

  const currentStage = getStageIndex();

  const stages = [
    { index: 1, label: 'Nháp', icon: <FileTextOutlined /> },
    { index: 2, label: 'Chờ duyệt', icon: <ClockCircleOutlined /> },
    { index: 3, label: 'Đã duyệt', icon: <CheckCircleOutlined /> },
    { index: 4, label: 'Đã tạo đơn', icon: <ShoppingCartOutlined /> },
  ];

  return (
    <div className="flex items-center overflow-x-auto py-0.5">
      <div className="flex items-center gap-1 text-xs font-medium">
        {stages.map((stage, idx) => {
          const isDone = stage.index < currentStage;
          const isCurrent = stage.index === currentStage;

          return (
            <React.Fragment key={stage.index}>
              {idx > 0 && (
                <div
                  className={`w-3 sm:w-4 h-0.5 ${
                    isDone ? 'bg-status-success' : isCurrent ? 'bg-brand' : 'bg-border-divider'
                  }`}
                />
              )}
              <div
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border transition-colors ${
                  isCurrent
                    ? 'bg-brand text-text-inverse border-brand font-semibold'
                    : isDone
                      ? 'bg-status-success-light text-status-success border-status-success-border font-medium'
                      : 'bg-bg-app text-text-secondary border-border-divider'
                }`}
              >
                <span className="text-xs">{stage.icon}</span>
                <span className="whitespace-nowrap">{stage.label}</span>
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
