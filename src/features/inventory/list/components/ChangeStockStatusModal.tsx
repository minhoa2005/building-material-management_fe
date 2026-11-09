import React, { useEffect, useState } from 'react';
import {
  CameraOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import { Button, Dialog, Input, Select, Tag } from '@shared/ui';
import type { ChangeStockStatusInput, InventoryBalance } from '@features/inventory/inventoryTypes';

interface ChangeStockStatusModalProps {
  open: boolean;
  onClose: () => void;
  balance: InventoryBalance | null;
  onConfirm: (input: ChangeStockStatusInput) => void;
  actorName: string;
  actorRole?: string;
}

const REASONS: Array<{
  value: ChangeStockStatusInput['reason'];
  label: string;
}> = [
  { value: 'Phát hiện vỡ / mẻ', label: 'Phát hiện vỡ / mẻ (bể góc, nứt vỡ trong lưu kho)' },
  { value: 'Lỗi men / lệch màu', label: 'Lỗi men / lệch màu (bề mặt loang lổ, biến dạng)' },
  { value: 'Nghi sai tone so với lô', label: 'Nghi sai tone so với lô (cần KCS đối chiếu)' },
  { value: 'Chờ kiểm định', label: 'Chờ kiểm định (tạm phong toả theo yêu cầu)' },
  { value: 'Khác', label: 'Khác (điều chuyển phục hồi hoặc lý do nghiệp vụ)' },
];

export const ChangeStockStatusModal: React.FC<ChangeStockStatusModalProps> = React.memo(({
  open,
  onClose,
  balance,
  onConfirm,
  actorName,
  actorRole,
}) => {
  const [targetStatus, setTargetStatus] = useState<'available' | 'pending' | 'damaged'>('pending');
  const [quantityBoxes, setQuantityBoxes] = useState<number>(1);
  const [reason, setReason] = useState<ChangeStockStatusInput['reason']>('Phát hiện vỡ / mẻ');
  const [targetLocationCode, setTargetLocationCode] = useState<string>('');
  const [evidencePhotos, setEvidencePhotos] = useState<string[]>([]);
  const [notes, setNotes] = useState<string>('');
  const [fieldErrors, setFieldErrors] = useState<{ quantityBoxes?: string; notes?: string }>({});

  useEffect(() => {
    if (balance) {
      // Determine smart initial targetStatus
      if (balance.status === 'available') {
        setTargetStatus('pending');
        setReason('Chờ kiểm định');
      } else if (balance.status === 'pending') {
        setTargetStatus('available');
        setReason('Khác');
      } else {
        setTargetStatus('pending');
        setReason('Chờ kiểm định');
      }

      setQuantityBoxes(Math.min(balance.boxes, 1));
      setTargetLocationCode(balance.locationCode);
      setEvidencePhotos([]);
      setNotes('');
      setFieldErrors({});
    }
  }, [balance, open]);

  if (!balance) return null;

  const sqmPerBox = balance.sqmPerBox || 1.44;
  const calculatedSqm = Number((quantityBoxes * sqmPerBox).toFixed(2));

  // Filter available target statuses: cannot select current status
  const targetStatusOptions = [
    { value: 'available', label: 'Khả dụng (Đạt chuẩn xuất bán)' },
    { value: 'pending', label: 'Chờ xử lý (Tạm giữ / Kiểm định)' },
    { value: 'damaged', label: 'Hư hỏng (Bể vỡ / Lỗi ngoại quan)' },
  ].filter((opt) => opt.value !== balance.status);

  const handleAddSamplePhoto = () => {
    if (evidencePhotos.length >= 5) return;
    const samplePhotos = [
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=400&q=80',
      'https://images.unsplash.com/photo-1590381105924-c72589b9ef3f?auto=format&fit=crop&w=400&q=80',
      'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=400&q=80',
    ];
    const nextPhoto = samplePhotos[evidencePhotos.length % samplePhotos.length];
    setEvidencePhotos([...evidencePhotos, nextPhoto]);
  };

  const handleRemovePhoto = (index: number) => {
    setEvidencePhotos(evidencePhotos.filter((_, i) => i !== index));
  };

  const handleSubmit = () => {
    const newErrors: { quantityBoxes?: string; notes?: string } = {};

    if (quantityBoxes <= 0 || quantityBoxes > balance.boxes) {
      newErrors.quantityBoxes = `Số lượng hộp phải từ 1 đến ${balance.boxes} hộp`;
    }
    if (!notes.trim()) {
      newErrors.notes = 'Vui lòng nhập ghi chú / biên bản giải trình';
    } else if (notes.length > 500) {
      newErrors.notes = 'Ghi chú không được vượt quá 500 ký tự';
    }

    if (Object.keys(newErrors).length > 0) {
      setFieldErrors(newErrors);
      return;
    }

    setFieldErrors({});
    onConfirm({
      balanceId: balance.id,
      sourceStatus: balance.status,
      targetStatus,
      quantityBoxes,
      reason,
      targetLocationCode: targetLocationCode.trim() || balance.locationCode,
      evidencePhotos,
      notes: notes.trim(),
      actor: actorName || 'Thủ kho phụ trách',
      actorRole: actorRole || 'Thủ kho',
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Chuyển trạng thái tồn kho (UC-49)"
      icon={<SwapOutlined />}
      width={540}
      footer={
        <div className="flex items-center justify-between pt-3">
          <span className="text-xs text-text-muted">
            {targetStatus === 'damaged' && (
              <span className="text-color-error font-medium flex items-center gap-1">
                <ExclamationCircleOutlined /> Sẽ tự động tạo biên bản xử lý hàng lỗi
              </span>
            )}
          </span>
          <div className="flex items-center gap-2">
            <Button onClick={onClose}>Huỷ bỏ</Button>
            <Button variant="primary" onClick={handleSubmit}>
              Xác nhận chuyển
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-4 py-1">
        {/* Nguồn tồn kho hiện tại */}
        <div className="p-3 bg-fill-quaternary border border-border-default rounded-lg">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-bold text-sm text-text-primary">
              {balance.productName}
            </span>
            <Tag color={balance.status === 'available' ? 'success' : balance.status === 'pending' ? 'warning' : 'error'}>
              {balance.status === 'available' ? 'Đang Khả dụng' : balance.status === 'pending' ? 'Đang Chờ xử lý' : 'Đang Hư hỏng'}
            </Tag>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs text-text-secondary">
            <div>
              Mã SKU: <span className="font-mono font-medium text-text-primary">{balance.productSku}</span>
            </div>
            <div>
              Số lô: <span className="font-mono font-medium text-text-primary">{balance.lotNumber}</span>
            </div>
            <div>
              Vị trí kho: <span className="font-medium text-brand-primary">{balance.locationCode}</span> ({balance.warehouseName})
            </div>
            <div>
              Tồn hiện tại: <strong className="text-text-primary">{balance.boxes} hộp</strong> ({balance.sqm} m²)
            </div>
          </div>
        </div>

        {/* Trạng thái đích */}
        <div>
          <label className="block mb-1 text-xs font-semibold text-text-muted">
            Chuyển sang trạng thái mới <span className="text-color-error">*</span>
          </label>
          <Select
            aria-label="Chọn trạng thái đích"
            value={targetStatus}
            onChange={(val) => {
              const nextStatus = val as 'available' | 'pending' | 'damaged';
              setTargetStatus(nextStatus);
              if (nextStatus === 'damaged') {
                setReason('Phát hiện vỡ / mẻ');
              } else if (nextStatus === 'pending') {
                setReason('Chờ kiểm định');
              } else {
                setReason('Khác');
              }
            }}
            options={targetStatusOptions}
            className="w-full h-10!"
          />
        </div>

        {/* Số lượng hộp chuyển */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block mb-1 text-xs font-semibold text-text-muted">
              Số lượng hộp chuyển (Tối đa: {balance.boxes}) <span className="text-color-error">*</span>
            </label>
            <Input
              type="number"
              min={1}
              max={balance.boxes}
              value={quantityBoxes || ''}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                setQuantityBoxes(isNaN(val) ? 0 : val);
                if (fieldErrors.quantityBoxes) {
                  setFieldErrors((prev) => ({ ...prev, quantityBoxes: undefined }));
                }
              }}
              status={fieldErrors.quantityBoxes ? 'error' : undefined}
              className="w-full"
            />
            {fieldErrors.quantityBoxes && (
              <span className="text-color-error text-xs mt-1 block">
                {fieldErrors.quantityBoxes}
              </span>
            )}
          </div>
          <div>
            <label className="block mb-1 text-xs font-semibold text-text-muted">
              Diện tích quy đổi (m²)
            </label>
            <Input
              value={`${calculatedSqm} m²`}
              disabled
              className="w-full bg-fill-tertiary"
            />
          </div>
        </div>

        {/* Lý do chuyển */}
        <div>
          <label className="block mb-1 text-xs font-semibold text-text-muted">
            Lý do chuyển trạng thái <span className="text-color-error">*</span>
          </label>
          <Select
            aria-label="Lý do chuyển trạng thái"
            value={reason}
            onChange={(val) => setReason(val as ChangeStockStatusInput['reason'])}
            options={REASONS}
            className="w-full h-10!"
          />
        </div>

        {/* Vị trí ô đích */}
        <div>
          <label className="block mb-1 text-xs font-semibold text-text-muted">
            Ô vị trí đích lưu trữ
          </label>
          <Input
            value={targetLocationCode}
            onChange={(e) => setTargetLocationCode(e.target.value)}
            placeholder={`Mặc định giữ nguyên vị trí: ${balance.locationCode}`}
            className="w-full"
          />
        </div>

        {/* Ảnh minh chứng (≤ 5 ảnh) */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-text-muted">
              Ảnh minh chứng / hiện trường ({evidencePhotos.length}/5 ảnh)
            </label>
            {evidencePhotos.length < 5 && (
              <Button
                size="small"
                variant="outline"
                onClick={handleAddSamplePhoto}
                className="text-xs"
              >
                <CameraOutlined className="mr-1" />
                Thêm ảnh chụp
              </Button>
            )}
          </div>

          {evidencePhotos.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {evidencePhotos.map((url, idx) => (
                <div
                  key={idx}
                  className="relative group w-16 h-16 rounded border border-border-default overflow-hidden bg-fill-tertiary"
                >
                  <img
                    src={url}
                    alt={`Ảnh minh chứng ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <div
                    onClick={() => handleRemovePhoto(idx)}
                    className="absolute inset-0 bg-black/50 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity text-xs"
                  >
                    <DeleteOutlined />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-3 text-center border border-dashed border-border-default rounded bg-fill-quaternary text-xs text-text-muted">
              Chưa đính kèm ảnh minh chứng. Nhấn &quot;Thêm ảnh chụp&quot; để tải lên tối đa 5 ảnh.
            </div>
          )}
        </div>

        {/* Ghi chú / Biên bản giải trình */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-semibold text-text-muted">
              Ghi chú / Biên bản giải trình <span className="text-color-error">*</span>
            </label>
            <span
              className={`text-[11px] ${
                notes.length > 500 ? 'text-color-error font-bold' : 'text-text-muted'
              }`}
            >
              {notes.length}/500 ký tự
            </span>
          </div>
          <Input.TextArea
            rows={3}
            maxLength={500}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              if (fieldErrors.notes) {
                setFieldErrors((prev) => ({ ...prev, notes: undefined }));
              }
            }}
            status={fieldErrors.notes ? 'error' : undefined}
            placeholder="Nhập chi tiết biên bản kiểm tra, hiện trạng gạch hoặc lý do điều chuyển..."
            className="w-full"
          />
          {fieldErrors.notes && (
            <span className="text-color-error text-xs mt-1 block">
              {fieldErrors.notes}
            </span>
          )}
        </div>
      </div>
    </Dialog>
  );
});

ChangeStockStatusModal.displayName = 'ChangeStockStatusModal';

