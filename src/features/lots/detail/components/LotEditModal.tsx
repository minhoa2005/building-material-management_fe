import React, { useMemo, useState } from 'react';
import {
  ExclamationCircleOutlined,
  LockOutlined,
  SaveOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Dialog,
  Form,
  Input,
  Select,
  Tag,
  message,
} from '@shared/ui';
import { getCurrentUser } from '@shared/hooks';
import { inventoryStore } from '@features/inventory/inventoryStore';
import { issueRequestStore } from '@features/issue-requests/issueRequestStore';
import { ownerStore } from '@shared/lib';
import type { TileLot } from '@features/lots/types';

export interface LotEditModalProps {
  open: boolean;
  onClose: () => void;
  lot: TileLot;
  onSuccess: (updatedLot: TileLot) => void;
}

export const LotEditModal: React.FC<LotEditModalProps> = ({
  open,
  onClose,
  lot,
  onSuccess,
}) => {
  const currentUser = getCurrentUser();
  const allSuppliers = useMemo(() => ownerStore.getSuppliers(), []);

  const todayYmd = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  // Form states initialized with lot values
  const [tone, setTone] = useState(lot.colorTone);
  const [calibre, setCalibre] = useState(lot.calibre);
  const [manufactureDateYmd, setManufactureDateYmd] = useState(() => {
    if (lot.manufactureDate) {
      const parts = lot.manufactureDate.split('/');
      if (parts.length === 3) {
        return `${parts[2]}-${parts[1]}-${parts[0]}`;
      }
    }
    return todayYmd;
  });
  const [supplierName, setSupplierName] = useState(lot.supplierName);
  const [qualityStatus, setQualityStatus] = useState<
    'normal' | 'monitoring' | 'quarantine'
  >(lot.qualityStatus);
  const [toneChangeReason, setToneChangeReason] = useState(
    lot.toneChangeReason || '',
  );
  const [quarantineReason, setQuarantineReason] = useState(
    lot.quarantineReason || '',
  );
  const [notes, setNotes] = useState(lot.notes || '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Check if lot code is locked
  const isLotNumberLocked =
    lot.initialImportBoxes > 0 || lot.remainingBoxes > 0;

  // Check if tone or calibre changed
  const isToneOrCalibreChanged =
    tone.trim() !== lot.colorTone.trim() ||
    calibre.trim() !== lot.calibre.trim();

  // Check if lot has export history (already issued to customers)
  const hasExportHistory = useMemo(() => {
    if (lot.remainingBoxes < lot.initialImportBoxes) return true;
    return (
      lot.historyLogs?.some(
        (h) => h.type === 'export' || h.type === 'transfer',
      ) || false
    );
  }, [lot]);

  // Check if lot has reserved boxes or issue requests
  const affectedRequests = useMemo(() => {
    if ((lot.reservedBoxes || 0) <= 0) return [];
    try {
      return issueRequestStore
        .getIssueRequests()
        .filter(
          (req) =>
            req.items?.some(
              (item) =>
                item.assignedLotId === lot.id ||
                item.assignedLotNumber === lot.lotNumber ||
                item.allocatedLots?.some(
                  (al) => al.lotNumber === lot.lotNumber,
                ),
            ) && req.status !== 'cancelled',
        );
    } catch {
      return [];
    }
  }, [lot]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const trimmedTone = tone.trim();
    const trimmedCalibre = calibre.trim();
    const newErrors: Record<string, string> = {};

    if (!trimmedTone) {
      newErrors.tone = 'Tone màu không được để trống.';
    }
    if (!trimmedCalibre) {
      newErrors.calibre = 'Cỡ kích thước không được để trống.';
    }
    if (isToneOrCalibreChanged && !toneChangeReason.trim()) {
      newErrors.toneChangeReason = 'Bắt buộc nhập lý do điều chỉnh khi thay đổi Tone màu hoặc Cỡ gạch.';
    }
    if (qualityStatus === 'quarantine' && !quarantineReason.trim()) {
      newErrors.quarantineReason = 'Bắt buộc nhập lý do phong toả lô hàng.';
    }
    if (manufactureDateYmd && manufactureDateYmd > todayYmd) {
      newErrors.manufactureDate = 'Ngày sản xuất không được vượt quá ngày hôm nay.';
    }
    if (notes.trim().length > 500) {
      newErrors.notes = 'Ghi chú không được vượt quá 500 ký tự.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      message.error('Vui lòng kiểm tra và sửa các thông tin chưa hợp lệ bên dưới.');
      return;
    }
    setErrors({});

    try {
      setSubmitting(true);

      const parts = manufactureDateYmd.split('-');
      const formattedMfgDate =
        parts.length === 3
          ? `${parts[2]}/${parts[1]}/${parts[0]}`
          : lot.manufactureDate;

      const now = new Date();
      const currentFormattedDate = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      // Build updated lot object
      const updatedLot: TileLot = {
        ...lot,
        colorTone: trimmedTone,
        calibre: trimmedCalibre,
        manufactureDate: formattedMfgDate,
        supplierName: supplierName.trim() || lot.supplierName,
        qualityStatus: qualityStatus,
        toneChangeReason: isToneOrCalibreChanged
          ? toneChangeReason.trim()
          : lot.toneChangeReason,
        quarantineReason:
          qualityStatus === 'quarantine'
            ? quarantineReason.trim()
            : undefined,
        notes: notes.trim() || undefined,
        historyLogs: [
          ...(lot.historyLogs || []),
          {
            id: `h-${Date.now()}`,
            timestamp: currentFormattedDate,
            type: qualityStatus === 'quarantine' ? 'quarantine' : 'adjust',
            docCode: 'DIEU-CHINH-LO',
            description: `Cập nhật thông tin lô: ${
              isToneOrCalibreChanged
                ? `Đổi Tone: ${trimmedTone}, Cỡ: ${trimmedCalibre} (${toneChangeReason.trim()}). `
                : ''
            }Trạng thái: ${qualityStatus}`,
            boxChange: 0,
            actor: currentUser?.name || 'Chủ cửa hàng',
          },
        ],
      };

      // Apply quality status side effect to inventory balances
      if (lot.qualityStatus !== qualityStatus) {
        inventoryStore.updateLotQualityStatus(lot.id, qualityStatus);
      }

      ownerStore.saveLot(updatedLot);
      message.success('Cập nhật thông tin lô hàng thành công!');
      onSuccess(updatedLot);
      onClose();
    } catch (err: unknown) {
      const errMsg =
        err instanceof Error
          ? err.message
          : 'Có lỗi xảy ra khi cập nhật lô hàng.';
      message.error(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        <div className='flex items-center gap-2'>
          <span className='font-bold text-gray-900'>
            Cập nhật thông tin lô hàng
          </span>
          <Tag color='geekblue' className='font-mono'>
            {lot.lotNumber}
          </Tag>
        </div>
      }
      footer={null}
      className='max-w-[580px]'
    >
      <form onSubmit={handleSubmit} className='space-y-4 pt-2 text-xs'>
        {/* Info header box */}
        <div className='rounded-lg border border-gray-200 bg-gray-50/80 p-3'>
          <div className='font-bold text-gray-900'>{lot.productName}</div>
          <div className='mt-1 flex flex-wrap items-center gap-3 text-gray-500'>
            <span>
              SKU: <strong className='text-indigo-900'>{lot.productSku}</strong>
            </span>
            <span>•</span>
            <span>
              Tồn: <strong>{lot.remainingBoxes}</strong> hộp (~
              {lot.remainingSqm} m²)
            </span>
            <span>•</span>
            <span>
              Giữ chỗ: <strong>{lot.reservedBoxes || 0}</strong> hộp
            </span>
          </div>
        </div>

        {/* 1. Mã lô: Locked */}
        <div>
          <Form.Item
            label={
              <span className='text-xs font-semibold text-gray-700'>
                Mã lô hàng
              </span>
            }
            className='mb-1!'
          >
            <Input
              value={lot.lotNumber}
              disabled
              prefix={<LockOutlined className='text-gray-400' />}
              className='bg-gray-100 font-mono text-gray-600'
            />
          </Form.Item>
          {isLotNumberLocked && (
            <span className='text-[11px] text-gray-500'>
              Mã lô đã phát sinh tồn kho ({lot.initialImportBoxes} hộp), không
              thể thay đổi theo quy tắc bảo toàn chứng từ.
            </span>
          )}
        </div>

        {/* 2. Tone & Calibre */}
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
          <div>
            <Form.Item
              label={
                <span className='text-xs font-semibold text-gray-700'>
                  Tone màu *
                </span>
              }
              className='mb-1!'
            >
              <Input
                value={tone}
                onChange={(e) => {
                  setTone(e.target.value);
                  if (errors.tone) setErrors((prev) => ({ ...prev, tone: '' }));
                }}
                status={errors.tone ? 'error' : undefined}
                maxLength={20}
                placeholder='VD: B08, Tone A2...'
              />
            </Form.Item>
            {errors.tone && (
              <span className='mt-1 block text-xs text-status-error'>{errors.tone}</span>
            )}
          </div>

          <div>
            <Form.Item
              label={
                <span className='text-xs font-semibold text-gray-700'>
                  Cỡ gạch (Calibre) *
                </span>
              }
              className='mb-1!'
            >
              <Input
                value={calibre}
                onChange={(e) => {
                  setCalibre(e.target.value);
                  if (errors.calibre) setErrors((prev) => ({ ...prev, calibre: '' }));
                }}
                status={errors.calibre ? 'error' : undefined}
                maxLength={20}
                placeholder='VD: C2, Cỡ 01...'
              />
            </Form.Item>
            {errors.calibre && (
              <span className='mt-1 block text-xs text-status-error'>{errors.calibre}</span>
            )}
          </div>
        </div>

        {/* Warnings for tone/calibre change */}
        {isToneOrCalibreChanged && (
          <div className='space-y-2'>
            {hasExportHistory && (
              <Alert
                type='warning'
                showIcon
                icon={<WarningOutlined />}
                title='Cảnh báo: Lô đã từng xuất bán'
                description='Lô này đã xuất hàng cho khách. Việc đính chính Tone/Cỡ có thể ảnh hưởng đến các đơn đặt bổ sung cùng lô.'
                className='border-amber-200 bg-amber-50/70 text-xs'
              />
            )}

            <div>
              <Form.Item
                label={
                  <span className='text-xs font-semibold text-red-700'>
                    Lý do thay đổi Tone / Cỡ * (Bắt buộc)
                  </span>
                }
                className='mb-1!'
              >
                <Input.TextArea
                  rows={2}
                  value={toneChangeReason}
                  onChange={(e) => {
                    setToneChangeReason(e.target.value);
                    if (errors.toneChangeReason) setErrors((prev) => ({ ...prev, toneChangeReason: '' }));
                  }}
                  status={errors.toneChangeReason ? 'error' : undefined}
                  placeholder='VD: Đính chính sai sót tem nhãn vỏ hộp từ nhà máy, nghiệm thu thực tế chuẩn tone B08...'
                />
              </Form.Item>
              {errors.toneChangeReason && (
                <span className='mt-1 block text-xs text-status-error'>{errors.toneChangeReason}</span>
              )}
            </div>
          </div>
        )}

        {/* 3. Ngày sản xuất & Nhà cung cấp */}
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
          <div>
            <Form.Item
              label={
                <span className='text-xs font-semibold text-gray-700'>
                  Ngày sản xuất (≤ hôm nay)
                </span>
              }
              className='mb-1!'
            >
              <Input
                type='date'
                max={todayYmd}
                value={manufactureDateYmd}
                onChange={(e) => {
                  setManufactureDateYmd(e.target.value);
                  if (errors.manufactureDate) setErrors((prev) => ({ ...prev, manufactureDate: '' }));
                }}
                status={errors.manufactureDate ? 'error' : undefined}
              />
            </Form.Item>
            {errors.manufactureDate && (
              <span className='mt-1 block text-xs text-status-error'>{errors.manufactureDate}</span>
            )}
          </div>

          <div>
            <Form.Item
              label={
                <span className='text-xs font-semibold text-gray-700'>
                  Nhà cung cấp
                </span>
              }
              className='mb-1!'
            >
              <Select
                showSearch
                value={supplierName}
                onChange={(val) => setSupplierName(val)}
                options={allSuppliers.map((s) => ({
                  value: s.name,
                  label: s.name,
                }))}
                className='w-full'
              />
            </Form.Item>
          </div>
        </div>

        {/* 4. Trạng thái chất lượng */}
        <div>
          <Form.Item
            label={
              <span className='text-xs font-semibold text-gray-700'>
                Trạng thái chất lượng lô
              </span>
            }
            className='mb-1!'
          >
            <Select
              value={qualityStatus}
              onChange={(val) =>
                setQualityStatus(val as 'normal' | 'monitoring' | 'quarantine')
              }
              options={[
                {
                  value: 'normal',
                  label: 'Bình thường (Đạt KCS, cho phép xuất bán)',
                },
                {
                  value: 'monitoring',
                  label:
                    'Theo dõi (Cảnh báo chú ý khi nhân viên kinh doanh chọn)',
                },
                {
                  value: 'quarantine',
                  label:
                    'Phong toả (Khoá toàn bộ xuất bán, chuyển tồn sang Chờ xử lý)',
                },
              ]}
              className='w-full'
            />
          </Form.Item>

          {/* Quarantine warnings and reason */}
          {qualityStatus === 'quarantine' && (
            <div className='mt-2 space-y-2'>
              {affectedRequests.length > 0 && (
                <Alert
                  type='error'
                  showIcon
                  icon={<ExclamationCircleOutlined />}
                  title={`Cảnh báo: Có ${affectedRequests.length} phiếu xuất đang giữ chỗ lô này!`}
                  description={
                    <div className='space-y-1'>
                      <div>
                        Khi phong toả, toàn bộ {lot.remainingBoxes} hộp sẽ
                        chuyển sang "Chờ xử lý". Các yêu cầu xuất sau sẽ không
                        thể lấy hàng:
                      </div>
                      <ul className='list-disc pl-4 font-mono'>
                        {affectedRequests.map((req) => (
                          <li key={req.id}>
                            {req.code} ({req.customerName})
                          </li>
                        ))}
                      </ul>
                    </div>
                  }
                  className='border-red-200 bg-red-50/70 text-xs'
                />
              )}

              <div>
                <Form.Item
                  label={
                    <span className='text-xs font-semibold text-red-700'>
                      Lý do phong toả * (Bắt buộc)
                    </span>
                  }
                  className='mb-1!'
                >
                  <Input.TextArea
                    rows={2}
                    value={quarantineReason}
                    onChange={(e) => {
                      setQuarantineReason(e.target.value);
                      if (errors.quarantineReason) setErrors((prev) => ({ ...prev, quarantineReason: '' }));
                    }}
                    status={errors.quarantineReason ? 'error' : undefined}
                    placeholder='VD: Phát hiện lỗi rạn men hàng loạt khi kiểm tra định kỳ; đang khiếu nại NCC...'
                  />
                </Form.Item>
                {errors.quarantineReason && (
                  <span className='mt-1 block text-xs text-status-error'>{errors.quarantineReason}</span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 5. Ghi chú */}
        <div>
          <Form.Item
            label={
              <span className='text-xs font-semibold text-gray-700'>
                Ghi chú (≤ 500 ký tự)
              </span>
            }
            className='mb-1!'
          >
            <Input.TextArea
              rows={2}
              maxLength={500}
              showCount
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                if (errors.notes) setErrors((prev) => ({ ...prev, notes: '' }));
              }}
              status={errors.notes ? 'error' : undefined}
              placeholder='Ghi chú bổ sung về lô hàng...'
            />
          </Form.Item>
          {errors.notes && (
            <span className='mt-1 block text-xs text-status-error'>{errors.notes}</span>
          )}
        </div>

        {/* Footer actions */}
        <div className='flex items-center justify-end gap-2 border-t border-gray-100 pt-3'>
          <Button onClick={onClose} disabled={submitting}>
            Huỷ
          </Button>
          <Button
            type='primary'
            htmlType='submit'
            loading={submitting}
            icon={<SaveOutlined />}
            className='border-[#11025e]! bg-[#11025e]! text-white hover:bg-[#1c0880]!'
          >
            Lưu thay đổi
          </Button>
        </div>
      </form>
    </Dialog>
  );
};


