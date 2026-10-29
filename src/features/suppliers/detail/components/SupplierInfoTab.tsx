import React from 'react';
import {
  BankOutlined,
  ContactsOutlined,
  CreditCardOutlined,
  ExclamationCircleOutlined,
  MailOutlined,
  PhoneOutlined,
  TagOutlined,
} from '@ant-design/icons';
import { Card, Tag } from '@shared/ui';
import type { SupplierPartner } from '@features/suppliers/types';
import { SupplierForm } from '../../components/SupplierForm';

export interface SupplierInfoTabProps {
  supplier: SupplierPartner;
  isEditing: boolean;
  onSave: (data: Omit<SupplierPartner, 'id' | 'defectRate90d' | 'openPoCount'>) => Promise<void> | void;
  onCancelEdit: () => void;
  isSubmitting?: boolean;
}

export const SupplierInfoTab: React.FC<SupplierInfoTabProps> = ({
  supplier,
  isEditing,
  onSave,
  onCancelEdit,
  isSubmitting = false,
}) => {
  // If in edit mode, render the reusable SupplierForm
  if (isEditing) {
    return (
      <SupplierForm
        initialValues={supplier}
        isEditMode={true}
        onSave={onSave}
        onCancel={onCancelEdit}
        isSubmitting={isSubmitting}
      />
    );
  }

  const categoryList = (supplier.categories || '')
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);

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
              Thông Tin Doanh Nghiệp &amp; Định Danh Pháp Lý
            </h3>
            <p className="text-[11px] text-text-muted">
              Mã quản lý và thông tin đăng ký thuế của đối tác
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 text-xs">
          <div>
            <span className="text-text-muted block text-[11px] font-semibold mb-1">
              Mã Nhà Cung Cấp
            </span>
            <span className="font-mono font-bold text-brand text-sm bg-brand-light px-2.5 py-1 rounded inline-block">
              {supplier.code}
            </span>
          </div>

          <div className="md:col-span-1 lg:col-span-2">
            <span className="text-text-muted block text-[11px] font-semibold mb-1">
              Tên Nhà Cung Cấp / Nhà Máy
            </span>
            <span className="font-bold text-text-main text-sm">
              {supplier.name}
            </span>
          </div>

          <div>
            <span className="text-text-muted block text-[11px] font-semibold mb-1">
              Mã Số Thuế (MST)
            </span>
            <span className="font-mono font-semibold text-text-main">
              {supplier.taxCode || 'Chưa cập nhật'}
            </span>
          </div>

          <div className="md:col-span-2">
            <span className="text-text-muted block text-[11px] font-semibold mb-1">
              Nhóm Hàng Vật Tư Cung Cấp
            </span>
            <div className="flex flex-wrap gap-1.5 mt-0.5">
              {categoryList.length > 0 ? (
                categoryList.map((cat, idx) => (
                  <Tag
                    key={idx}
                    className="rounded-full bg-bg-neutral text-text-secondary border-border-divider text-xs px-2.5 py-0.5"
                  >
                    <TagOutlined className="text-[10px] mr-1 text-brand" /> {cat}
                  </Tag>
                ))
              ) : (
                <span className="text-text-muted">Chưa phân loại nhóm hàng</span>
              )}
            </div>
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
              Thông Tin Liên Hệ &amp; Trụ Sở Giao Dịch
            </h3>
            <p className="text-[11px] text-text-muted">
              Đầu mối phụ trách đơn hàng và địa chỉ kho xưởng xuất hàng
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
          <div>
            <span className="text-text-muted block text-[11px] font-semibold mb-1">
              Người Liên Hệ Trực Tiếp
            </span>
            <span className="font-semibold text-text-main">
              {supplier.contactPerson || 'Chưa cập nhật'}
            </span>
          </div>

          <div>
            <span className="text-text-muted block text-[11px] font-semibold mb-1">
              Số Điện Thoại
            </span>
            <span className="font-mono font-semibold text-text-main flex items-center gap-1.5">
              <PhoneOutlined className="text-brand text-xs" />
              {supplier.phone}
            </span>
          </div>

          <div>
            <span className="text-text-muted block text-[11px] font-semibold mb-1">
              Email Nhà Cung Cấp
            </span>
            <span className="font-medium text-text-main flex items-center gap-1.5 truncate">
              <MailOutlined className="text-brand text-xs" />
              {supplier.email || 'Chưa cập nhật'}
            </span>
          </div>

          <div className="md:col-span-3">
            <span className="text-text-muted block text-[11px] font-semibold mb-1">
              Địa Chỉ Trụ Sở / Nhà Máy Sản Xuất
            </span>
            <span className="font-medium text-text-main">
              {supplier.address || 'Chưa cập nhật'}
            </span>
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
              Điều Khoản Thương Mại &amp; Giao Nhận
            </h3>
            <p className="text-[11px] text-text-muted">
              Chính sách công nợ thanh toán và thời hạn cam kết giao hàng
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 text-xs">
          <div>
            <span className="text-text-muted block text-[11px] font-semibold mb-1">
              Điều Khoản Thanh Toán
            </span>
            <Tag className="rounded-md font-semibold text-brand bg-brand-light border-border-brand/40 text-xs px-2.5 py-1">
              {supplier.paymentTerms || 'Net 30'}
            </Tag>
          </div>

          <div>
            <span className="text-text-muted block text-[11px] font-semibold mb-1">
              Thời Gian Giao Dự Kiến
            </span>
            <span className="font-mono font-bold text-text-main text-sm">
              {supplier.leadTimeDays ?? 7} ngày
            </span>
            <span className="text-[11px] text-text-muted ml-1.5">(từ khi xác nhận PO)</span>
          </div>

          <div>
            <span className="text-text-muted block text-[11px] font-semibold mb-1">
              Tỉ Lệ Lỗi 90 Ngày
            </span>
            <span
              className={`font-mono font-bold text-sm ${
                (supplier.defectRate90d || 0) > 2.0
                  ? 'text-status-error'
                  : 'text-text-main'
              }`}
            >
              {(supplier.defectRate90d || 0)}%
            </span>
            <span className="text-[11px] text-text-muted ml-1.5">
              {(supplier.defectRate90d || 0) > 2.0 ? '(Vượt ngưỡng >2%)' : '(Đạt chuẩn)'}
            </span>
          </div>

          {supplier.notes && (
            <div className="md:col-span-2 lg:col-span-3 pt-2 border-t border-border-divider/40">
              <span className="text-text-muted block text-[11px] font-semibold mb-1">
                Ghi Chú Hợp Tác
              </span>
              <p className="text-text-secondary whitespace-pre-wrap">{supplier.notes}</p>
            </div>
          )}

          {supplier.statusReason && supplier.status === 'suspended' && (
            <div className="md:col-span-2 lg:col-span-3 p-3 bg-status-error/5 border border-status-error/20 rounded-lg">
              <span className="text-status-error block text-[11px] font-bold mb-0.5 flex items-center gap-1">
                <ExclamationCircleOutlined /> Lý do tạm dừng hợp tác:
              </span>
              <p className="text-xs text-status-error/90">{supplier.statusReason}</p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};

