import React from 'react';
import {
  ArrowLeftOutlined,
  CloseOutlined,
  EditOutlined,
  ExportOutlined,
  PlusOutlined,
  SaveOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { Button, Card, Tag } from '@shared/ui';
import type { TileProductDetail } from '@features/products/types';

export interface ProductDetailHeaderProps {
  product: TileProductDetail;
  isEditing: boolean;
  canEdit: boolean;
  isSales?: boolean;
  editName?: string;
  hasPackaging: boolean;
  onBack: () => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onConfigurePackaging: () => void;
  onToggleStatus: () => void;
  onCreateNewGrade: () => void;
  onCreateIssueRequest?: () => void;
}

export const ProductDetailHeader: React.FC<ProductDetailHeaderProps> = React.memo(({
  product,
  isEditing,
  canEdit,
  isSales = false,
  editName,
  hasPackaging,
  onBack,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onConfigurePackaging,
  onToggleStatus,
  onCreateNewGrade,
  onCreateIssueRequest,
}) => {
  return (
    <>
      {/* Top Bar Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border-divider/70 pb-3">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={onBack}
            leftIcon={<ArrowLeftOutlined />}
            className="px-2! font-medium"
          >
            Quay lại danh sách sản phẩm
          </Button>
          <span className="text-text-muted">&bull;</span>
          <span className="font-mono text-xs font-semibold text-text-muted">
            ID: {product.id}
          </span>
        </div>

        {/* Global Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          {isSales && onCreateIssueRequest && (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<ExportOutlined />}
              onClick={onCreateIssueRequest}
            >
              Tạo yêu cầu xuất cho sản phẩm này
            </Button>
          )}
          {canEdit && (
            <>
              {isEditing ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<CloseOutlined />}
                    onClick={onCancelEdit}
                  >
                    Huỷ bỏ
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<SaveOutlined />}
                    onClick={onSaveEdit}
                  >
                    Lưu thay đổi
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<EditOutlined />}
                    onClick={onStartEdit}
                  >
                    Chỉnh sửa thông tin
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<SettingOutlined />}
                    onClick={onConfigurePackaging}
                  >
                    Cấu hình quy cách
                  </Button>
                  <Button
                    variant={product.status === 'active' ? 'danger-outline' : 'outline'}
                    size="sm"
                    onClick={onToggleStatus}
                  >
                    {product.status === 'active' ? 'Ngừng kinh doanh' : 'Kinh doanh lại'}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<PlusOutlined />}
                    onClick={onCreateNewGrade}
                  >
                    Tạo SKU phẩm cấp khác
                  </Button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* PRODUCT HERO CARD */}
      <Card className="border-border-divider shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
          <div className="h-16 w-16 rounded-xl bg-brand-light border border-brand/20 flex flex-col items-center justify-center font-bold text-brand shrink-0">
            <span className="text-sm font-extrabold">
              {product.dimensions.length}×{product.dimensions.width}
            </span>
            <span className="text-[10px] text-brand/80 font-normal">mm</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-extrabold text-brand bg-brand-light px-2.5 py-0.5 rounded">
                {product.sku}
              </span>
              <Tag className="rounded-full bg-brand/10 border-brand/20 text-brand text-xs font-semibold px-2.5 py-0.5">
                Loại {product.grade}
              </Tag>
              <Tag
                className={`rounded-full text-xs font-semibold px-2.5 py-0.5 ${
                  product.status === 'active'
                    ? 'bg-bg-neutral-pill border-border-divider text-text-secondary'
                    : 'bg-status-error/10 border-status-error/30 text-status-error'
                }`}
              >
                {product.status === 'active' ? 'Đang kinh doanh' : 'Ngừng kinh doanh'}
              </Tag>
              {!hasPackaging && (
                <Tag className="rounded-full bg-status-error/15 border-status-error/30 text-status-error text-xs font-semibold">
                  Chưa có quy cách
                </Tag>
              )}
              {isEditing && (
                <Tag className="rounded-full bg-brand text-white text-xs font-bold animate-pulse">
                  Đang ở chế độ chỉnh sửa
                </Tag>
              )}
            </div>

            <h1 className="mt-2 text-xl font-black text-text-main truncate">
              {isEditing ? editName || product.name || product.sku : product.name || product.sku}
            </h1>

            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
              <span className="font-semibold text-text-secondary">{product.brand}</span>
              <span>&bull;</span>
              <span>{product.category}</span>
              <span>&bull;</span>
              <span>
                Kích thước {product.dimensions.length}×{product.dimensions.width} mm
              </span>
              <span>&bull;</span>
              <span>Xương {product.material}</span>
              <span>&bull;</span>
              <span>Men {product.surface}</span>
            </div>
          </div>
        </div>
      </Card>
    </>
  );
});

ProductDetailHeader.displayName = 'ProductDetailHeader';

