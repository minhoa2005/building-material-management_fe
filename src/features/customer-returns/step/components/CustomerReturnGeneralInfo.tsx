import React from 'react';
import { Select, Input, Tag } from '@shared/ui';
import {
  ExclamationCircleOutlined,
  CameraOutlined,
  DeleteOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import type { Warehouse } from '@features/warehouses/types';
import type { IssueRequest } from '@features/issue-requests/issueRequestTypes';
import {
  CUSTOMER_RETURN_REASON_LABELS,
  type CustomerReturnReason,
} from '@features/customer-returns/customerReturnTypes';

interface CustomerReturnGeneralInfoProps {
  eligibleCustomers: { id: string; name: string; phone: string; address: string }[];
  selectedCustomerId: string;
  onSelectCustomer: (id: string) => void;
  filteredRequests: IssueRequest[];
  selectedRequestId: string;
  onSelectSourceRequest: (id: string) => void;
  currentSourceRequest?: IssueRequest;
  returnDate: string;
  setReturnDate: (d: string) => void;
  sourceDate: string;
  maxAllowedPolicyDate: string;
  isReturnDateOverdue: boolean;
  isReturnDateBeforeSource: boolean;
  returnDaysWindow: number;
  warehouses: Warehouse[];
  warehouseId: string;
  setWarehouseId: (id: string) => void;
  mainReason: CustomerReturnReason;
  onMainReasonChange: (reason: CustomerReturnReason) => void;
  notes: string;
  setNotes: (n: string) => void;
  photos: string[];
  onAddPhoto: (dataUrl: string) => void;
  onRemovePhoto: (idx: number) => void;
  errors: Record<string, string>;
}

export const CustomerReturnGeneralInfo: React.FC<CustomerReturnGeneralInfoProps> = React.memo(({
  eligibleCustomers,
  selectedCustomerId,
  onSelectCustomer,
  filteredRequests,
  selectedRequestId,
  onSelectSourceRequest,
  currentSourceRequest,
  returnDate,
  setReturnDate,
  sourceDate,
  maxAllowedPolicyDate,
  isReturnDateOverdue,
  isReturnDateBeforeSource,
  returnDaysWindow,
  warehouses,
  warehouseId,
  setWarehouseId,
  mainReason,
  onMainReasonChange,
  notes,
  setNotes,
  photos,
  onAddPhoto,
  onRemovePhoto,
  errors,
}) => {
  const requiresPhoto =
    mainReason === 'broken' ||
    mainReason === 'manufacturing_defect' ||
    mainReason === 'shade_variance';

  // Sample photos helper for quick testing / demo
  const samplePhotoPresets = [
    {
      label: '+ Ảnh gạch nứt vỡ',
      url: 'https://images.unsplash.com/photo-1590381105924-c72589b9ef3f?auto=format&fit=crop&w=400&q=80',
    },
    {
      label: '+ Ảnh lệch tone màu',
      url: 'https://images.unsplash.com/photo-1584467735871-8e85353a8413?auto=format&fit=crop&w=400&q=80',
    },
    {
      label: '+ Ảnh bao bì nguyên vẹn',
      url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=400&q=80',
    },
  ];

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.size > 5 * 1024 * 1024) {
        alert(`Ảnh ${file.name} vượt quá dung lượng 5MB!`);
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onAddPhoto(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  return (
    <div className="rounded-xl border border-border-divider bg-bg-card p-5 space-y-5">
      <div className="flex items-center justify-between border-b border-border-divider pb-3">
        <h2 className="text-sm font-bold text-text-main uppercase tracking-wide">
          Nhóm 1 — Thông Tin Phiếu Trả Hàng
        </h2>
        <span className="text-xs text-text-muted">
          Các trường có dấu <span className="text-status-danger">*</span> là bắt buộc
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* Customer selection */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-text-secondary">
            Khách hàng <span className="text-status-danger">*</span>
          </label>
          <Select
            showSearch
            aria-label="Chọn khách hàng"
            value={selectedCustomerId || undefined}
            onChange={(val) => onSelectCustomer(val as string)}
            placeholder="Tìm và chọn khách hàng..."
            options={eligibleCustomers.map((c) => ({
              value: c.id,
              label: `${c.name} (${c.phone})`,
            }))}
            className="w-full h-9! text-xs"
          />
          {errors.customerId && (
            <p className="mt-1 text-xs text-status-danger">{errors.customerId}</p>
          )}
        </div>

        {/* Source Issue Request */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-text-secondary">
            Yêu cầu xuất gốc <span className="text-status-danger">*</span>
          </label>
          <Select
            aria-label="Chọn yêu cầu xuất gốc"
            value={selectedRequestId || undefined}
            onChange={(val) => onSelectSourceRequest(val as string)}
            placeholder="Chọn yêu cầu xuất kho đã giao..."
            options={filteredRequests.map((r) => ({
              value: r.id,
              label: `${r.code} • ${r.customerName} (${r.status === 'delivered' ? 'Đã giao' : 'Đã xuất'})`,
            }))}
            className="w-full h-9! text-xs"
          />
          {errors.requestId && (
            <p className="mt-1 text-xs text-status-danger">{errors.requestId}</p>
          )}
          {currentSourceRequest && (
            <p className="mt-1 text-[11px] text-brand flex items-center gap-1 font-medium">
              <CheckCircleOutlined className="text-xs" />
              Xuất ngày {currentSourceRequest.createdAt.substring(0, 10)} tại {currentSourceRequest.warehouseName}
            </p>
          )}
        </div>

        {/* Return Date with Policy Validation */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-text-secondary">
            Ngày khách trả hàng <span className="text-status-danger">*</span>
          </label>
          <Input
            type="date"
            aria-label="Ngày khách trả hàng"
            value={returnDate}
            onChange={(e) => setReturnDate(e.target.value)}
            className={`w-full h-9! text-xs ${
              isReturnDateOverdue || isReturnDateBeforeSource ? '!border-amber-500' : ''
            }`}
          />
          {errors.returnDate ? (
            <p className="mt-1 text-xs text-status-danger">{errors.returnDate}</p>
          ) : isReturnDateOverdue ? (
            <p className="mt-1 text-[11px] text-amber-700 font-medium flex items-center gap-1">
              <ExclamationCircleOutlined />
              Quá hạn trả ({returnDaysWindow} ngày) theo chính sách bán hàng (Hạn chót: {maxAllowedPolicyDate})
            </p>
          ) : isReturnDateBeforeSource ? (
            <p className="mt-1 text-[11px] text-amber-700 font-medium flex items-center gap-1">
              <ExclamationCircleOutlined />
              Ngày trả trước ngày xuất gốc ({sourceDate})
            </p>
          ) : (
            <p className="mt-1 text-[11px] text-text-muted flex items-center gap-1">
              <CalendarOutlined />
              Hạn nhận trả tối đa đến ngày: <strong className="text-text-main">{maxAllowedPolicyDate}</strong>
            </p>
          )}
        </div>

        {/* Warehouse */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-text-secondary">
            Kho nhận lại <span className="text-status-danger">*</span>
          </label>
          <Select
            aria-label="Chọn kho nhận lại"
            value={warehouseId || undefined}
            onChange={(val) => setWarehouseId(val as string)}
            placeholder="Chọn kho tiếp nhận..."
            options={warehouses.map((w) => ({
              value: w.id,
              label: w.name,
            }))}
            className="w-full h-9! text-xs"
          />
          {errors.warehouseId && (
            <p className="mt-1 text-xs text-status-danger">{errors.warehouseId}</p>
          )}
        </div>

        {/* Main Return Reason (6 options) */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-text-secondary">
            Lý do trả chính <span className="text-status-danger">*</span>
          </label>
          <Select
            aria-label="Lý do trả chính"
            value={mainReason}
            onChange={(val) => onMainReasonChange(val as CustomerReturnReason)}
            options={(Object.keys(CUSTOMER_RETURN_REASON_LABELS) as CustomerReturnReason[]).map(
              (key) => ({
                value: key,
                label: CUSTOMER_RETURN_REASON_LABELS[key],
              }),
            )}
            className="w-full h-9! text-xs"
          />
          {requiresPhoto && (
            <p className="mt-1 text-[11px] text-amber-700 font-semibold flex items-center gap-1">
              <ExclamationCircleOutlined />
              Lý do này bắt buộc phải có ít nhất 1 hình ảnh hiện trạng đính kèm
            </p>
          )}
        </div>

        {/* Notes */}
        <div className="md:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-text-secondary">
              Ghi chú thêm
            </label>
            <span className="text-[11px] text-text-muted">{notes.length}/500</span>
          </div>
          <Input.TextArea
            rows={2}
            maxLength={500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Chi tiết phản ánh của khách hàng / thoả thuận giao nhận..."
            className="w-full text-xs"
          />
        </div>
      </div>

      {/* Photo Upload Section */}
      <div className="pt-2 border-t border-border-divider space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CameraOutlined className="text-base text-brand" />
            <span className="text-xs font-bold text-text-main">
              Ảnh hiện trạng hàng trả ({photos.length}/5 ảnh)
            </span>
            {requiresPhoto && (
              <Tag className="border-0 bg-red-100 text-[10px] font-bold text-status-danger">
                BẮT BUỘC ≥ 1 ẢNH
              </Tag>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-text-muted">Chọn ảnh nhanh demo:</span>
            {samplePhotoPresets.map((preset, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onAddPhoto(preset.url)}
                disabled={photos.length >= 5}
                className="rounded border border-border-divider bg-bg-card px-2 py-0.5 text-[11px] font-medium text-text-secondary hover:border-brand hover:text-brand cursor-pointer disabled:opacity-50"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {errors.photos && (
          <p className="text-xs font-semibold text-status-danger">{errors.photos}</p>
        )}

        {/* Image Grid + File Upload Trigger */}
        <div className="flex flex-wrap items-center gap-3">
          {photos.map((url, idx) => (
            <div
              key={idx}
              className="group relative h-20 w-20 overflow-hidden rounded-lg border border-border-divider bg-slate-100"
            >
              <img
                src={url}
                alt={`Hiện trạng ${idx + 1}`}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => onRemovePhoto(idx)}
                aria-label={`Xoá ảnh ${idx + 1}`}
                className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white hover:bg-status-danger cursor-pointer"
              >
                <DeleteOutlined className="text-[10px]" />
              </button>
            </div>
          ))}

          {photos.length < 5 && (
            <label className="flex h-20 w-28 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-border-divider bg-bg-card hover:border-brand hover:bg-brand/5 transition-all text-center p-2">
              <CameraOutlined className="text-lg text-text-muted" />
              <span className="mt-1 text-[11px] font-semibold text-brand">Tải ảnh lên</span>
              <span className="text-[9px] text-text-muted">≤ 5MB / ảnh</span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          )}
        </div>
      </div>
    </div>
  );
});

CustomerReturnGeneralInfo.displayName = 'CustomerReturnGeneralInfo';


