import React from 'react';
import { ArrowLeftOutlined, SaveOutlined } from '@ant-design/icons';
import { Button } from '@shared/ui';
import type { TileProductDetail } from '@features/owner/ownerTypes';

export interface PackagingHeaderProps {
  product: TileProductDetail;
  hasChanges: boolean;
  onBack: () => void;
  onSave: () => void;
}

export const PackagingHeader: React.FC<PackagingHeaderProps> = React.memo(({
  product,
  hasChanges,
  onBack,
  onSave,
}) => {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border-divider/60 pb-4">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={onBack}
          leftIcon={<ArrowLeftOutlined />}
        >
          Quay lại chi tiết
        </Button>
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-brand-light px-2.5 py-0.5 text-xs font-semibold text-brand">
              Quy cách đóng gói
            </span>
            <span className="text-xs text-text-muted">SKU: {product.sku}</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Cấu Hình Quy Cách Đóng Gói &amp; Quy Đổi
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button variant="outline" onClick={onBack}>
          Huỷ bỏ
        </Button>
        <Button
          variant="primary"
          disabled={!hasChanges}
          leftIcon={<SaveOutlined />}
          onClick={onSave}
        >
          Lưu quy cách đóng gói
        </Button>
      </div>
    </div>
  );
});

PackagingHeader.displayName = 'PackagingHeader';
