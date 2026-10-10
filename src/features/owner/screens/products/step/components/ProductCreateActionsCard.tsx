import React from 'react';
import {
  ArrowRightOutlined,
  FileDoneOutlined,
  InfoCircleOutlined,
  PlusOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import { Button, Card } from '@shared/ui';

export interface ProductCreateActionsCardProps {
  onSave: (target: 'detail' | 'packaging' | 'create-next') => void;
  onCancelClick: () => void;
}

export const ProductCreateActionsCard: React.FC<ProductCreateActionsCardProps> = React.memo(({
  onSave,
  onCancelClick,
}) => {
  return (
    <>
      {/* CARD 3: TRUNG TÂM THAO TÁC LƯU & XUẤT */}
      <Card className="border-brand/30 bg-white shadow-xs">
        <span className="text-xs font-bold uppercase tracking-wider text-brand flex items-center gap-1.5 mb-3">
          <span className="h-2 w-2 rounded-full bg-brand" />
          Trung Tâm Thao Tác Lưu Dữ Liệu
        </span>

        <div className="space-y-2.5">
          <Button
            variant="primary"
            onClick={() => onSave('packaging')}
            leftIcon={<FileDoneOutlined />}
            rightIcon={<ArrowRightOutlined />}
            className="w-full !justify-center py-2.5 font-bold shadow-xs"
          >
            Lưu &amp; Cấu hình quy cách đóng gói
          </Button>

          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              onClick={() => onSave('detail')}
              leftIcon={<SaveOutlined />}
              className="w-full !justify-center text-xs"
            >
              Lưu (Xem chi tiết)
            </Button>
            <Button
              variant="outline"
              onClick={() => onSave('create-next')}
              leftIcon={<PlusOutlined />}
              className="w-full !justify-center text-xs"
            >
              Lưu &amp; Tạo tiếp
            </Button>
          </div>

          <Button
            variant="ghost"
            onClick={onCancelClick}
            className="w-full !justify-center text-xs text-text-muted hover:text-status-error"
          >
            Huỷ bỏ &amp; Quay lại danh sách
          </Button>
        </div>
      </Card>

      {/* CARD 4: QUY TẮC ERP NGÀNH GẠCH */}
      <div className="rounded-xl border border-border-divider/70 bg-bg-neutral-pill/50 p-3.5 text-[11px] space-y-1.5 text-text-secondary">
        <div className="font-bold text-text-main flex items-center gap-1.5">
          <InfoCircleOutlined className="text-brand" />
          Quy Chuẩn ERP Gạch Ốp Lát (WMSD):
        </div>
        <p>&bull; Mỗi phẩm cấp (Loại 1, Loại 2, Loại 3) là <strong>1 SKU riêng biệt</strong>, giá bán riêng, tuyệt đối không gộp tồn chung.</p>
        <p>&bull; Gạch không có hạn sử dụng (HSD); quản trị chặt theo Lô sản xuất = Tone màu + Cỡ kích thước.</p>
      </div>
    </>
  );
});

ProductCreateActionsCard.displayName = 'ProductCreateActionsCard';
