import React from 'react';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  EditOutlined,
  ShopOutlined,
  StopOutlined,
} from '@ant-design/icons';
import { Button, Tag } from '@shared/ui';
import type { SupplierPartner } from '@features/suppliers/types';

export interface SupplierDetailHeaderProps {
  supplier: SupplierPartner;
  isAccountant: boolean;
  isEditing: boolean;
  onEditToggle: () => void;
  onToggleCooperation: () => void;
  onBack: () => void;
}

export const SupplierDetailHeader: React.FC<SupplierDetailHeaderProps> = ({
  supplier,
  isAccountant,
  isEditing,
  onEditToggle,
  onToggleCooperation,
  onBack,
}) => {
  const isSuspended = supplier.status === 'suspended';

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border-divider/60 pb-5">
      <div>
        <div className="flex flex-wrap items-center gap-2 mb-1.5">
          <Button
            variant="ghost"
            size="small"
            leftIcon={<ArrowLeftOutlined />}
            onClick={onBack}
            className="text-xs text-text-muted hover:text-text-main p-0 h-auto"
          >
            Nhà Cung Cấp
          </Button>
          <span className="text-text-muted text-xs">/</span>
          <span className="font-mono text-xs font-bold text-brand bg-brand-light px-2 py-0.5 rounded">
            {supplier.code}
          </span>
          <Tag
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              isSuspended
                ? 'bg-status-error/10 text-status-error border-status-error/30'
                : 'bg-status-success/10 text-status-success border-status-success/30'
            }`}
          >
            {isSuspended ? 'Tạm dừng hợp tác' : 'Đang hợp tác'}
          </Tag>
        </div>

        <h1 className="text-2xl font-black tracking-tight text-text-main flex items-center gap-2">
          <ShopOutlined className="text-brand text-xl" />
          {supplier.name}
        </h1>
        <p className="text-xs text-text-secondary mt-1">
          {supplier.categories || 'Nhà máy sản xuất gạch ốp lát & vật liệu xây dựng'} &bull; SĐT: {supplier.phone}
        </p>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Accountant edit action (UC-21) */}
        {isAccountant && !isEditing && (
          <Button
            variant="outline"
            leftIcon={<EditOutlined />}
            onClick={onEditToggle}
            className="text-xs font-semibold text-brand border-brand/40 hover:border-brand"
          >
            Sửa thông tin
          </Button>
        )}

        {/* Toggle cooperation action (UC-22) - Available for both Accountant and Owner */}
        {!isEditing && (
          <Button
            variant={isSuspended ? 'outline' : 'danger-outline'}
            leftIcon={isSuspended ? <CheckCircleOutlined /> : <StopOutlined />}
            onClick={onToggleCooperation}
            className="text-xs font-semibold"
          >
            {isSuspended ? 'Kích hoạt lại' : 'Ngừng hợp tác'}
          </Button>
        )}
      </div>
    </div>
  );
};

