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
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-bold text-xs">
        <CloseCircleOutlined className="text-rose-600" />
        <span>Đã từ chối yêu cầu</span>
      </div>
    );
  }

  if (status === 'REVISION_REQUIRED') {
    return (
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 font-bold text-xs">
        <ExclamationCircleOutlined className="text-amber-600" />
        <span>Yêu cầu sửa đổi bổ sung</span>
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
    { index: 1, label: 'Dự thảo', icon: <FileTextOutlined /> },
    { index: 2, label: 'Chờ duyệt', icon: <ClockCircleOutlined /> },
    { index: 3, label: 'Đã duyệt', icon: <CheckCircleOutlined /> },
    { index: 4, label: 'Đã lập PO', icon: <ShoppingCartOutlined /> },
  ];

  return (
    <div className="flex items-center overflow-x-auto py-1">
      <div className="flex items-center gap-1 text-xs font-semibold">
        {stages.map((stage, idx) => {
          const isDone = stage.index < currentStage;
          const isCurrent = stage.index === currentStage;

          return (
            <React.Fragment key={stage.index}>
              {idx > 0 && (
                <div
                  className={`w-3 sm:w-5 h-0.5 ${
                    isDone ? 'bg-emerald-500' : isCurrent ? 'bg-brand' : 'bg-border-divider'
                  }`}
                />
              )}
              <div
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition-all ${
                  isCurrent
                    ? 'bg-brand text-white border-brand shadow-xs font-bold'
                    : isDone
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 font-medium'
                      : 'bg-bg-app text-text-muted border-border-divider'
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
