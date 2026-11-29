import React, { useState, useEffect, useRef } from 'react';
import { CloseOutlined, PlusOutlined, SaveOutlined } from '@ant-design/icons';
import { Modal, Input, Alert, Button } from '@shared/ui';
import { useCreateUomMutation, useUpdateUomMutation } from '../api/uomsApi';
import type { Uom } from '../types';
import { m2ToMm2, mm2ToM2 } from '@shared/lib/units';

interface UomFormModalProps {
  open: boolean;
  onClose: () => void;
  editingUom?: Uom | null;
}

export const UomFormModal: React.FC<UomFormModalProps> = (props) =>
  props.open ? <UomFormSession key={props.editingUom?._id ?? "new"} {...props} /> : null;

const UomFormSession: React.FC<UomFormModalProps> = ({
  open,
  onClose,
  editingUom,
}) => {
  const [code, setCode] = useState(editingUom?.code ?? '');
  const [name, setName] = useState(editingUom?.name ?? '');
  const [areaMm2, setAreaMm2] = useState(mm2ToM2(editingUom?.areaMm2) ?? '');
  const [formError, setFormError] = useState('');

  const [createUom, { isLoading: isCreating }] = useCreateUomMutation();
  const [updateUom, { isLoading: isUpdating }] = useUpdateUomMutation();

  const isEdit = Boolean(editingUom);
  const isLoading = isCreating || isUpdating;

  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const trimmedCode = code.trim().toUpperCase();
    const trimmedName = name.trim();

    if (!isEdit && !trimmedCode) {
      setFormError('Vui lòng nhập mã đơn vị tính.');
      return;
    }
    if (!trimmedName) {
      setFormError('Vui lòng nhập tên đơn vị tính.');
      return;
    }
    // Entered in m²; the API keeps mm² (29/11/2026).
    const trimmedArea = areaMm2.trim() ? m2ToMm2(areaMm2) ?? '-' : '';
    if (!isEdit && trimmedArea && !(/^\d{1,14}(\.\d{1,6})?$/.test(trimmedArea) && Number(trimmedArea) > 0)) {
      setFormError('Diện tích (m²) phải là số dương, tối đa 12 chữ số thập phân.');
      return;
    }

    try {
      if (isEdit && editingUom) {
        await updateUom({
          id: editingUom._id,
          body: {
            name: trimmedName,
            expectedUpdatedAt: editingUom.updatedAt,
          },
        }).unwrap();
      } else {
        await createUom({
          code: trimmedCode,
          name: trimmedName,
          ...(trimmedArea && { areaMm2: trimmedArea }),
        }).unwrap();
      }
      if (active.current) onClose();
    } catch (err: unknown) {
      if (!active.current) return;
      if (err && typeof err === 'object' && 'data' in err) {
        const errorData = (err as { data?: { message?: string } }).data;
        setFormError(errorData?.message || 'Có lỗi xảy ra khi lưu đơn vị tính.');
      } else {
        setFormError('Có lỗi xảy ra khi lưu đơn vị tính. Vui lòng thử lại.');
      }
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={isEdit ? 'Sửa đơn vị tính' : 'Thêm đơn vị tính'}
      footer={null}
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        {formError && (
          <Alert type="error" showIcon message={formError} />
        )}

        <div>
          <label className="block text-xs font-semibold text-text-secondary mb-1">
            Mã đơn vị {isEdit && <span className="text-text-muted font-normal">(Không thể đổi)</span>}
          </label>
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            disabled={isEdit || isLoading}
            placeholder="VD: VIEN, THUNG, M2, MET, CUON"
            className="font-mono uppercase"
            maxLength={60}
          />
          {!isEdit && (
            <p className="mt-1 text-xs text-text-secondary">
              Viết hoa, không dấu, không trùng và không đổi được sau khi tạo.
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-text-secondary mb-1">
            Tên đơn vị <span className="text-status-danger">*</span>
          </label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isLoading}
            placeholder="VD: Viên, Thùng, Mét vuông, Cuộn"
            maxLength={160}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-text-secondary mb-1">
            Diện tích (m²) {isEdit && <span className="text-text-muted font-normal">(Không thể đổi)</span>}
          </label>
          <Input
            value={areaMm2}
            onChange={(e) => setAreaMm2(e.target.value)}
            disabled={isEdit || isLoading}
            placeholder="VD: 1 cho M2"
            inputMode="decimal"
            maxLength={21}
          />
          {!isEdit && (
            <p className="mt-1 text-xs text-text-secondary">
              Chỉ nhập cho đơn vị đo diện tích, tính bằng m² cho một đơn vị (M2 = 1). Tự quy đổi theo kích thước gạch; không đổi được sau khi tạo.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t border-border-divider">
          <Button leftIcon={<CloseOutlined />} onClick={onClose} disabled={isLoading}>
            Hủy
          </Button>
          <Button type="primary" htmlType="submit" leftIcon={isEdit ? <SaveOutlined /> : <PlusOutlined />} loading={isLoading}>
            {isEdit ? 'Lưu' : 'Tạo mới'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
