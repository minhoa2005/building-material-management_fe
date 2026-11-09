import React, { useState, useMemo } from 'react';
import {
  BankOutlined,
  CloseOutlined,
  ContactsOutlined,
  CreditCardOutlined,
  ExclamationCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import { Button, Card, Dialog, Input, Select } from '@shared/ui';
import { ownerStore } from '@shared/lib';
import type { SupplierPartner } from '@features/suppliers/types';

export interface SupplierFormData {
  code: string;
  name: string;
  taxCode: string;
  address: string;
  contactPerson: string;
  phone: string;
  email: string;
  paymentTerms: string;
  customPaymentTerms?: string;
  leadTimeDays: number;
  categories: string[];
  notes: string;
}

export interface SupplierFormProps {
  initialValues?: Partial<SupplierPartner>;
  isEditMode?: boolean;
  onSave: (data: Omit<SupplierPartner, 'id' | 'defectRate90d' | 'openPoCount'>) => Promise<void> | void;
  onSaveAndCreateAnother?: (data: Omit<SupplierPartner, 'id' | 'defectRate90d' | 'openPoCount'>) => Promise<void> | void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

const CATEGORY_OPTIONS = [
  { value: 'Gạch lát nền', label: 'Gạch lát nền (80x80, 60x60...)' },
  { value: 'Gạch ốp tường', label: 'Gạch ốp tường (30x60, 40x80...)' },
  { value: 'Gạch Granite', label: 'Gạch Granite bóng kiếng' },
  { value: 'Gạch Ceramic cao cấp', label: 'Gạch Ceramic cao cấp' },
  { value: 'Gạch men Matt chống trơn', label: 'Gạch men Matt chống trơn' },
  { value: 'Gạch mosaic', label: 'Gạch mosaic & trang trí' },
  { value: 'Gạch sân vườn ngoại thất Cotto', label: 'Gạch sân vườn ngoại thất Cotto' },
  { value: 'Keo dán gạch & Phụ gia', label: 'Keo dán gạch & Phụ gia' },
];

const PAYMENT_TERMS_PRESETS = [
  { value: 'Trả ngay', label: 'Trả ngay khi nhận hàng' },
  { value: 'Net 15', label: 'Net 15 (Thanh toán trong 15 ngày)' },
  { value: 'Net 30', label: 'Net 30 (Thanh toán trong 30 ngày)' },
  { value: 'Net 45', label: 'Net 45 (Thanh toán trong 45 ngày)' },
  { value: 'Khác', label: 'Điều khoản khác (nhập tuỳ chỉnh)' },
];

export const SupplierForm: React.FC<SupplierFormProps> = ({
  initialValues,
  isEditMode = false,
  onSave,
  onSaveAndCreateAnother,
  onCancel,
  isSubmitting = false,
}) => {
  const existingSuppliers = useMemo(() => ownerStore.getSuppliers(), []);

  const [formData, setFormData] = useState<SupplierFormData>(() => {
    const rawCategories = initialValues?.categories || '';
    const categories = rawCategories ? rawCategories.split(',').map((c) => c.trim()).filter(Boolean) : [];
    const isPresetTerms = Boolean(
      initialValues?.paymentTerms &&
        ['Trả ngay', 'Net 15', 'Net 30', 'Net 45'].includes(initialValues.paymentTerms),
    );

    return {
      code: initialValues?.code || '',
      name: initialValues?.name || '',
      taxCode: initialValues?.taxCode || '',
      address: initialValues?.address || '',
      contactPerson: initialValues?.contactName || initialValues?.contactPerson || '',
      phone: initialValues?.phone || '',
      email: initialValues?.email || '',
      paymentTerms: isPresetTerms
        ? (initialValues?.paymentTerms || 'Net 30')
        : initialValues?.paymentTerms
        ? 'Khác'
        : 'Net 30',
      customPaymentTerms: isPresetTerms ? '' : initialValues?.paymentTerms || '',
      leadTimeDays: initialValues?.leadTimeDays ?? 7,
      categories,
      notes: initialValues?.notes || '',
    };
  });

  const [errors, setErrors] = useState<Partial<Record<keyof SupplierFormData, string>>>({});
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  // Update a single field
  const updateField = <K extends keyof SupplierFormData>(field: K, value: SupplierFormData[K]) => {
    setIsDirty(true);
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Clear error for that field
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  // Generate unique code
  const handleAutoGenerateCode = () => {
    let candidate = '';
    const namePrefix = formData.name.trim();
    if (namePrefix.length >= 3) {
      // Try to generate from initials
      const words = namePrefix
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9\s]/g, '')
        .split(/\s+/)
        .filter(Boolean);

      const initials = words.map((w) => w[0]?.toUpperCase()).join('').substring(0, 4);
      if (initials.length >= 2) {
        candidate = `NCC-${initials}`;
      }
    }

    if (!candidate || existingSuppliers.some((s) => s.code.toUpperCase() === candidate)) {
      // Generate random suffix
      let found = false;
      for (let i = 0; i < 50; i++) {
        const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
        const testCode = `NCC-${rand}`;
        if (!existingSuppliers.some((s) => s.code.toUpperCase() === testCode)) {
          candidate = testCode;
          found = true;
          break;
        }
      }
      if (!found) candidate = `NCC-${Date.now().toString().slice(-4)}`;
    }

    updateField('code', candidate);
  };

  // Validation function
  const validateForm = (): boolean => {
    const newErrors: Partial<Record<keyof SupplierFormData, string>> = {};

    // 1. Mã NCC*: 3–20 chars, unique
    const cleanCode = formData.code.trim().toUpperCase();
    if (!cleanCode) {
      newErrors.code = 'Mã nhà cung cấp là bắt buộc';
    } else if (cleanCode.length < 3 || cleanCode.length > 20) {
      newErrors.code = 'Mã nhà cung cấp phải từ 3 đến 20 ký tự';
    } else {
      const codeExists = existingSuppliers.some(
        (s) => s.code.toUpperCase() === cleanCode && s.id !== initialValues?.id,
      );
      if (codeExists) {
        newErrors.code = 'Mã nhà cung cấp đã tồn tại trên hệ thống';
      }
    }

    // 2. Tên NCC*: 2–200 chars
    const cleanName = formData.name.trim();
    if (!cleanName) {
      newErrors.name = 'Tên nhà cung cấp là bắt buộc';
    } else if (cleanName.length < 2 || cleanName.length > 200) {
      newErrors.name = 'Tên nhà cung cấp phải từ 2 đến 200 ký tự';
    }

    // 3. MST: 10 or 13 digits, unique if given
    const cleanTaxCode = formData.taxCode.trim().replace(/[-\s]/g, '');
    if (cleanTaxCode) {
      if (!/^\d{10}$|^\d{13}$/.test(cleanTaxCode)) {
        newErrors.taxCode = 'Mã số thuế phải gồm 10 hoặc 13 chữ số';
      } else {
        const taxExists = existingSuppliers.some(
          (s) =>
            s.taxCode &&
            s.taxCode.replace(/[-\s]/g, '') === cleanTaxCode &&
            s.id !== initialValues?.id,
        );
        if (taxExists) {
          newErrors.taxCode = 'Mã số thuế này đã được sử dụng bởi nhà cung cấp khác';
        }
      }
    }

    // 4. Địa chỉ*: <= 255 chars
    const cleanAddress = formData.address.trim();
    if (!cleanAddress) {
      newErrors.address = 'Địa chỉ nhà cung cấp là bắt buộc';
    } else if (cleanAddress.length > 255) {
      newErrors.address = 'Địa chỉ không được vượt quá 255 ký tự';
    }

    // 5. Người liên hệ*
    const cleanContact = formData.contactPerson.trim();
    if (!cleanContact) {
      newErrors.contactPerson = 'Họ tên người liên hệ là bắt buộc';
    }

    // 6. Số điện thoại*: 10–11 digits
    const cleanPhone = formData.phone.trim().replace(/[\s.-]/g, '');
    if (!cleanPhone) {
      newErrors.phone = 'Số điện thoại liên hệ là bắt buộc';
    } else if (!/^\d{10,11}$/.test(cleanPhone)) {
      newErrors.phone = 'Số điện thoại phải gồm 10 đến 11 chữ số';
    }

    // 7. Email: valid format if provided
    const cleanEmail = formData.email.trim();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      newErrors.email = 'Định dạng email không hợp lệ (ví dụ: contact@prime.vn)';
    }

    // 8. Điều khoản thanh toán*
    if (!formData.paymentTerms) {
      newErrors.paymentTerms = 'Vui lòng chọn điều khoản thanh toán';
    } else if (formData.paymentTerms === 'Khác' && !formData.customPaymentTerms?.trim()) {
      newErrors.paymentTerms = 'Vui lòng nhập điều khoản thanh toán tuỳ chỉnh';
    }

    // 9. Thời gian giao hàng dự kiến: >= 0
    if (formData.leadTimeDays < 0 || isNaN(formData.leadTimeDays)) {
      newErrors.leadTimeDays = 'Thời gian giao hàng phải là số không âm';
    }

    // 10. Ghi chú: <= 500 chars
    if (formData.notes.trim().length > 500) {
      newErrors.notes = 'Ghi chú không được vượt quá 500 ký tự';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const preparePayload = (): Omit<SupplierPartner, 'id' | 'defectRate90d' | 'openPoCount'> => {
    const finalTerms =
      formData.paymentTerms === 'Khác'
        ? formData.customPaymentTerms?.trim() || 'Thoả thuận'
        : formData.paymentTerms;

    return {
      code: formData.code.trim().toUpperCase(),
      name: formData.name.trim(),
      taxCode: formData.taxCode.trim() || undefined,
      address: formData.address.trim(),
      contactPerson: formData.contactPerson.trim(),
      contactName: formData.contactPerson.trim(),
      phone: formData.phone.trim(),
      email: formData.email.trim(),
      paymentTerms: finalTerms,
      leadTimeDays: Number(formData.leadTimeDays) || 0,
      categories: formData.categories.join(', '),
      notes: formData.notes.trim() || undefined,
      status: initialValues?.status || 'active',
      statusReason: initialValues?.statusReason,
    };
  };

  const handleSave = async () => {
    if (!validateForm()) return;
    const payload = preparePayload();
    await onSave(payload);
  };

  const handleSaveAndAnother = async () => {
    if (!validateForm()) return;
    const payload = preparePayload();
    if (onSaveAndCreateAnother) {
      await onSaveAndCreateAnother(payload);
      // Reset form
      setFormData({
        code: '',
        name: '',
        taxCode: '',
        address: '',
        contactPerson: '',
        phone: '',
        email: '',
        paymentTerms: 'Net 30',
        customPaymentTerms: '',
        leadTimeDays: 7,
        categories: [],
        notes: '',
      });
      setIsDirty(false);
      setErrors({});
    }
  };

  const handleCancelClick = () => {
    if (isDirty) {
      setIsCancelConfirmOpen(true);
    } else {
      onCancel();
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* SECTION 1: Thông tin định danh & Doanh nghiệp */}
      <Card className="border-border-divider bg-white p-5 shadow-2xs">
        <div className="border-b border-border-divider/60 pb-3 mb-4 flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-light text-brand">
            <BankOutlined className="text-sm" />
          </span>
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-text-main">
              1. Thông Tin Doanh Nghiệp &amp; Định Danh
            </h3>
            <p className="text-[11px] text-text-muted">
              Mã quản lý và thông tin pháp lý của nhà máy sản xuất gạch
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Mã NCC */}
          <div>
            <label className="block text-xs font-semibold text-text-main mb-1">
              Mã Nhà Cung Cấp <span className="text-status-error">*</span>
            </label>
            <div className="flex gap-2">
              <Input
                value={formData.code}
                onChange={(e) => updateField('code', e.target.value.toUpperCase())}
                placeholder="VD: NCC-PRIME"
                disabled={isEditMode}
                status={errors.code ? 'error' : undefined}
                className="w-full font-mono text-xs font-bold uppercase"
              />
              {!isEditMode && (
                <Button
                  variant="outline"
                  size="small"
                  leftIcon={<ReloadOutlined />}
                  onClick={handleAutoGenerateCode}
                  className="shrink-0 text-xs text-brand border-brand/30 hover:border-brand"
                >
                  Tự sinh
                </Button>
              )}
            </div>
            {errors.code && (
              <span className="text-[11px] text-status-error block mt-1">{errors.code}</span>
            )}
          </div>

          {/* Tên nhà cung cấp */}
          <div className="md:col-span-1 lg:col-span-2">
            <label className="block text-xs font-semibold text-text-main mb-1">
              Tên Nhà Cung Cấp / Nhà Máy <span className="text-status-error">*</span>
            </label>
            <Input
              value={formData.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="VD: Công ty Cổ phần Prime Group"
              status={errors.name ? 'error' : undefined}
              className="w-full text-xs font-medium"
            />
            {errors.name && (
              <span className="text-[11px] text-status-error block mt-1">{errors.name}</span>
            )}
          </div>

          {/* Mã số thuế */}
          <div>
            <label className="block text-xs font-semibold text-text-main mb-1">
              Mã Số Thuế (MST)
            </label>
            <Input
              value={formData.taxCode}
              onChange={(e) => updateField('taxCode', e.target.value)}
              placeholder="VD: 0101567890 (10 hoặc 13 số)"
              status={errors.taxCode ? 'error' : undefined}
              className="w-full font-mono text-xs"
            />
            {errors.taxCode && (
              <span className="text-[11px] text-status-error block mt-1">{errors.taxCode}</span>
            )}
          </div>

          {/* Nhóm hàng cung cấp (Multi-select) */}
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-text-main mb-1">
              Nhóm Hàng Vật Tư Cung Cấp
            </label>
            <Select
              mode="multiple"
              value={formData.categories}
              onChange={(val) => updateField('categories', val as string[])}
              options={CATEGORY_OPTIONS}
              placeholder="Chọn các chủng loại gạch cung ứng..."
              className="w-full text-xs"
            />
          </div>
        </div>
      </Card>

      {/* SECTION 2: Thông tin liên hệ & Địa chỉ */}
      <Card className="border-border-divider bg-white p-5 shadow-2xs">
        <div className="border-b border-border-divider/60 pb-3 mb-4 flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-light text-brand">
            <ContactsOutlined className="text-sm" />
          </span>
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-text-main">
              2. Thông Tin Liên Hệ &amp; Trụ Sở Giao Dịch
            </h3>
            <p className="text-[11px] text-text-muted">
              Đầu mối phụ trách đơn hàng và địa chỉ xuất hóa đơn / vận chuyển
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Người liên hệ */}
          <div>
            <label className="block text-xs font-semibold text-text-main mb-1">
              Người Liên Hệ Trực Tiếp <span className="text-status-error">*</span>
            </label>
            <Input
              value={formData.contactPerson}
              onChange={(e) => updateField('contactPerson', e.target.value)}
              placeholder="VD: Nguyễn Văn Hùng"
              status={errors.contactPerson ? 'error' : undefined}
              className="w-full text-xs"
            />
            {errors.contactPerson && (
              <span className="text-[11px] text-status-error block mt-1">
                {errors.contactPerson}
              </span>
            )}
          </div>

          {/* Số điện thoại */}
          <div>
            <label className="block text-xs font-semibold text-text-main mb-1">
              Số Điện Thoại <span className="text-status-error">*</span>
            </label>
            <Input
              value={formData.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              placeholder="VD: 02438558899 hoặc 0987654321"
              status={errors.phone ? 'error' : undefined}
              className="w-full font-mono text-xs"
            />
            {errors.phone && (
              <span className="text-[11px] text-status-error block mt-1">{errors.phone}</span>
            )}
          </div>

          {/* Email */}
          <div>
            <label className="block text-xs font-semibold text-text-main mb-1">
              Email Nhà Cung Cấp
            </label>
            <Input
              type="email"
              value={formData.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="VD: contact@prime.vn"
              status={errors.email ? 'error' : undefined}
              className="w-full text-xs"
            />
            {errors.email && (
              <span className="text-[11px] text-status-error block mt-1">{errors.email}</span>
            )}
          </div>

          {/* Địa chỉ trụ sở / nhà máy */}
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-text-main mb-1">
              Địa Chỉ Trụ Sở / Nhà Máy Sản Xuất <span className="text-status-error">*</span>
            </label>
            <Input.TextArea
              value={formData.address}
              onChange={(e) => updateField('address', e.target.value)}
              rows={2}
              placeholder="VD: KCN Bình Xuyên, Huyện Bình Xuyên, Tỉnh Vĩnh Phúc"
              status={errors.address ? 'error' : undefined}
              className="w-full text-xs"
            />
            {errors.address && (
              <span className="text-[11px] text-status-error block mt-1">{errors.address}</span>
            )}
          </div>
        </div>
      </Card>

      {/* SECTION 3: Điều khoản thương mại & Giao nhận */}
      <Card className="border-border-divider bg-white p-5 shadow-2xs">
        <div className="border-b border-border-divider/60 pb-3 mb-4 flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-light text-brand">
            <CreditCardOutlined className="text-sm" />
          </span>
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-text-main">
              3. Điều Khoản Thương Mại &amp; Giao Nhận
            </h3>
            <p className="text-[11px] text-text-muted">
              Chính sách công nợ thanh toán và cam kết thời hạn giao hàng
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Điều khoản thanh toán */}
          <div>
            <label className="block text-xs font-semibold text-text-main mb-1">
              Điều Khoản Thanh Toán <span className="text-status-error">*</span>
            </label>
            <Select
              value={formData.paymentTerms}
              onChange={(val) => updateField('paymentTerms', String(val))}
              options={PAYMENT_TERMS_PRESETS}
              status={errors.paymentTerms ? 'error' : undefined}
              className="w-full text-xs"
            />
            {formData.paymentTerms === 'Khác' && (
              <div className="mt-2">
                <Input
                  value={formData.customPaymentTerms}
                  onChange={(e) => updateField('customPaymentTerms', e.target.value)}
                  placeholder="Nhập điều khoản (VD: Gối đầu 60 ngày)..."
                  status={errors.paymentTerms ? 'error' : undefined}
                  className="w-full text-xs"
                />
              </div>
            )}
            {errors.paymentTerms && (
              <span className="text-[11px] text-status-error block mt-1">
                {errors.paymentTerms}
              </span>
            )}
          </div>

          {/* Thời gian giao hàng dự kiến */}
          <div>
            <label className="block text-xs font-semibold text-text-main mb-1">
              Thời Gian Giao Dự Kiến (Ngày)
            </label>
            <Input
              type="number"
              value={formData.leadTimeDays}
              onChange={(e) => updateField('leadTimeDays', parseInt(e.target.value, 10) || 0)}
              min={0}
              placeholder="VD: 7"
              status={errors.leadTimeDays ? 'error' : undefined}
              className="w-full text-xs font-mono"
            />
            {errors.leadTimeDays && (
              <span className="text-[11px] text-status-error block mt-1">
                {errors.leadTimeDays}
              </span>
            )}
          </div>

          {/* Ghi chú */}
          <div className="md:col-span-2 lg:col-span-3">
            <label className="block text-xs font-semibold text-text-main mb-1">
              Ghi Chú Hợp Tác
            </label>
            <Input.TextArea
              value={formData.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              rows={3}
              placeholder="Nhập ghi chú thêm về chính sách chiết khấu, người phụ trách kho nhận, lịch giao định kỳ..."
              status={errors.notes ? 'error' : undefined}
              className="w-full text-xs"
            />
            {errors.notes && (
              <span className="text-[11px] text-status-error block mt-1">{errors.notes}</span>
            )}
            <div className="flex justify-between text-[10px] text-text-muted mt-0.5">
              <span>Tối đa 500 ký tự</span>
              <span>{formData.notes.length}/500</span>
            </div>
          </div>
        </div>
      </Card>

      {/* Action Buttons Toolbar */}
      <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-2">
        <Button
          variant="outline"
          leftIcon={<CloseOutlined />}
          onClick={handleCancelClick}
          disabled={isSubmitting}
        >
          Huỷ
        </Button>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          {!isEditMode && onSaveAndCreateAnother && (
            <Button
              variant="outline"
              leftIcon={<PlusOutlined />}
              onClick={handleSaveAndAnother}
              disabled={isSubmitting}
              className="text-brand border-brand/40 hover:border-brand"
            >
              Lưu và tạo tiếp
            </Button>
          )}

          <Button
            variant="primary"
            leftIcon={<SaveOutlined />}
            onClick={handleSave}
            disabled={isSubmitting}
          >
            {isEditMode ? 'Cập nhật nhà cung cấp' : 'Lưu nhà cung cấp'}
          </Button>
        </div>
      </div>

      {/* Confirmation Dialog on Cancel when dirty */}
      <Dialog
        open={isCancelConfirmOpen}
        onClose={() => setIsCancelConfirmOpen(false)}
        title="Xác nhận huỷ thao tác"
        icon={<ExclamationCircleOutlined className="text-status-warning" />}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider/50">
            <Button variant="outline" onClick={() => setIsCancelConfirmOpen(false)}>
              Tiếp tục chỉnh sửa
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setIsCancelConfirmOpen(false);
                onCancel();
              }}
            >
              Xác nhận huỷ
            </Button>
          </div>
        }
      >
        <p className="text-xs text-text-secondary py-2">
          Các thông tin bạn vừa nhập chưa được lưu lại. Bạn có chắc chắn muốn huỷ và quay về danh
          sách nhà cung cấp không?
        </p>
      </Dialog>
    </div>
  );
};


