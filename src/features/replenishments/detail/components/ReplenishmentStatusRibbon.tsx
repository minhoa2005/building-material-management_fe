import React from 'react';
import { DocumentStatusRibbon } from '@shared/components/DocumentStatusRibbon';
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  FileTextOutlined,
  LockOutlined,
  ShoppingCartOutlined,
} from '@ant-design/icons';
import type { ReplenishmentWorkflowStatus } from '@shared/types/replenishments/replenishment.types';

interface ReplenishmentStatusRibbonProps {
  status: ReplenishmentWorkflowStatus;
  hasPurchaseOrder?: boolean;
}

export const ReplenishmentStatusRibbon: React.FC<ReplenishmentStatusRibbonProps> = ({
  status,
  hasPurchaseOrder = false,
}) => {
  // If rejected, show specialized prominent alert badge
  if (status === 'REJECTED') {
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-status-danger-light border border-status-danger-border text-status-danger font-semibold text-xs">
        <CloseCircleOutlined className="text-status-danger" />
        <span>Đã từ chối yêu cầu</span>
      </div>
    );
  }

  if (status === 'CANCELLED') {
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-neutral-bg border border-neutral-border text-neutral-text font-semibold text-(length:--font-size-sm)">
        <CloseCircleOutlined className="text-neutral-text" />
        <span>Đã hủy yêu cầu</span>
      </div>
    );
  }

  if (status === 'CLOSED') {
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-neutral-bg border border-neutral-border text-neutral-text font-semibold text-(length:--font-size-sm)">
        <LockOutlined className="text-neutral-text" />
        <span>Đã đóng đề nghị</span>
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

  return <DocumentStatusRibbon stages={stages} current={currentStage - 1} />;
};
