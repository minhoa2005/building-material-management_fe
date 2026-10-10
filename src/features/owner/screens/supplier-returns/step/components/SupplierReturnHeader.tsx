import React from 'react';
import { ArrowLeftOutlined, SaveOutlined, SendOutlined, RollbackOutlined } from '@ant-design/icons';
import { Button } from '@shared/ui';

export interface SupplierReturnHeaderProps {
  onCancel: () => void;
  onSaveDraft: () => void;
  onSubmit: () => void;
  isSubmitting?: boolean;
}

export const SupplierReturnHeader: React.FC<SupplierReturnHeaderProps> = ({
  onCancel,
  onSaveDraft,
  onSubmit,
  isSubmitting = false,
}) => {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border-divider/60 pb-5">
      <div>
        <div className="flex flex-wrap items-center gap-2 mb-1.5">
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<ArrowLeftOutlined />}
            onClick={onCancel}
            className="text-xs text-text-muted hover:text-text-main p-0 h-auto"
          >
            Trả Hàng NCC
          </Button>
          <span className="text-text-muted text-xs">/</span>
          <span className="text-xs font-semibold text-text-main">Tạo Yêu Cầu Mới</span>
        </div>
        <h1 className="text-2xl font-black tracking-tight text-text-main flex items-center gap-2">
          <RollbackOutlined className="text-brand text-xl" />
          Tạo Yêu Cầu Trả Hàng Nhà Cung Cấp
        </h1>
        <p className="text-xs text-text-secondary mt-1">
          Lập hồ sơ trả gạch lỗi, vỡ hỏng hoặc sai quy cách về nhà cung cấp kèm biên bản kiểm định KCS
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
          className="text-xs font-semibold"
        >
          Huỷ bỏ
        </Button>
        <Button
          variant="outline"
          leftIcon={<SaveOutlined />}
          onClick={onSaveDraft}
          loading={isSubmitting}
          className="text-xs font-semibold text-brand border-brand/40 hover:border-brand"
        >
          Lưu nháp
        </Button>
        <Button
          variant="primary"
          leftIcon={<SendOutlined />}
          onClick={onSubmit}
          loading={isSubmitting}
          className="text-xs font-semibold"
        >
          Gửi duyệt
        </Button>
      </div>
    </div>
  );
};
