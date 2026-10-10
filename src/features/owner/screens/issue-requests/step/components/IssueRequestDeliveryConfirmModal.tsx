import React, { useState } from 'react';
import { CameraOutlined, CheckCircleOutlined, DeleteOutlined } from '@ant-design/icons';
import { Button, Dialog } from '@shared/ui';

interface IssueRequestDeliveryConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  requestCode: string;
  deliveryPhoto: string;
  onDeliveryPhotoChange: (url: string) => void;
}

export const IssueRequestDeliveryConfirmModal: React.FC<IssueRequestDeliveryConfirmModalProps> = React.memo(({
  open,
  onClose,
  onConfirm,
  requestCode,
  deliveryPhoto,
  onDeliveryPhotoChange,
}) => {
  const [isSimulatingUpload, setIsSimulatingUpload] = useState(false);

  const handleAddSamplePhoto = () => {
    setIsSimulatingUpload(true);
    setTimeout(() => {
      onDeliveryPhotoChange(
        'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=600&q=80',
      );
      setIsSimulatingUpload(false);
    }, 300);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Xác nhận đã giao hàng thành công (${requestCode})`}
      icon={<CheckCircleOutlined />}
      width={500}
      footer={
        <div className="flex items-center justify-end gap-2 pt-3">
          <Button onClick={onClose}>Huỷ bỏ</Button>
          <Button type="primary" onClick={onConfirm}>
            Xác nhận đã giao
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-1">
        <p className="text-xs text-text-secondary leading-relaxed">
          Xác nhận khách hàng hoặc đại diện công trình đã ký nhận đủ hàng theo phiếu{' '}
          <strong>{requestCode}</strong>. Trạng thái phiếu sẽ chuyển sang <strong>Đã giao</strong>.
        </p>

        {/* Ảnh biên bản giao nhận */}
        <div>
          <label className="block mb-1 text-xs font-semibold text-text-muted">
            Ảnh biên bản giao nhận / Chữ ký khách hàng (Tuỳ chọn)
          </label>

          {deliveryPhoto ? (
            <div className="relative group w-36 h-28 rounded-lg border border-border-default overflow-hidden bg-fill-tertiary">
              <img
                src={deliveryPhoto}
                alt="Biên bản giao nhận"
                className="w-full h-full object-cover"
              />
              <div
                onClick={() => onDeliveryPhotoChange('')}
                className="absolute inset-0 bg-black/50 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity text-xs"
              >
                <DeleteOutlined className="mr-1" /> Xoá ảnh
              </div>
            </div>
          ) : (
            <div className="p-4 border border-dashed border-border-default rounded-lg text-center bg-fill-quaternary space-y-2">
              <span className="text-xs text-text-muted block">
                Chưa đính kèm ảnh chụp biên bản giao nhận hàng
              </span>
              <Button
                size="small"
                variant="outline"
                loading={isSimulatingUpload}
                onClick={handleAddSamplePhoto}
                className="text-xs"
              >
                <CameraOutlined className="mr-1" />
                Tải ảnh biên bản mẫu
              </Button>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
});

IssueRequestDeliveryConfirmModal.displayName = 'IssueRequestDeliveryConfirmModal';
