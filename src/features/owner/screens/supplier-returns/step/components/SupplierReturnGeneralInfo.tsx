import React from 'react';
import {
  FileTextOutlined,
  ShopOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Card, Input, Select, Tag } from '@shared/ui';
import type { SupplierPartner } from '@features/owner/ownerTypes';
import type { SourceReceipt } from './mockReceipts';

export const RETURN_REASONS = [
  'Vỡ / mẻ',
  'Lỗi men / cong vênh',
  'Sai tone / cỡ so với PO',
  'Sai mẫu',
  'Giao thừa',
  'Khác',
];

export interface SupplierReturnGeneralInfoProps {
  suppliers: SupplierPartner[];
  selectedSupplierId: string;
  onSupplierChange: (supplierId: string) => void;
  requestDate: string;
  onRequestDateChange: (date: string) => void;
  returnReason: string;
  onReturnReasonChange: (reason: string) => void;
  sourceReceipts: SourceReceipt[];
  selectedReceiptCode: string;
  onReceiptChange: (receiptCode: string) => void;
  notes: string;
  onNotesChange: (notes: string) => void;
  errors: Record<string, string>;
}

export const SupplierReturnGeneralInfo: React.FC<SupplierReturnGeneralInfoProps> = ({
  suppliers,
  selectedSupplierId,
  onSupplierChange,
  requestDate,
  onRequestDateChange,
  returnReason,
  onReturnReasonChange,
  sourceReceipts,
  selectedReceiptCode,
  onReceiptChange,
  notes,
  onNotesChange,
  errors,
}) => {
  const selectedSupplier = suppliers.find((s) => s.id === selectedSupplierId);

  return (
    <Card className="border-border-divider bg-white p-5 rounded-xl shadow-2xs space-y-4">
      <div className="flex items-center gap-2 border-b border-border-divider/60 pb-3">
        <FileTextOutlined className="text-brand text-base" />
        <h2 className="text-base font-bold text-text-main m-0">Thông Tin Chung Yêu Cầu Trả Hàng</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Nhà cung cấp (Bắt buộc, Active only) */}
        <div>
          <label className="block text-xs font-semibold text-text-main mb-1.5">
            Nhà cung cấp <span className="text-status-error">*</span>
          </label>
          <Select
            value={selectedSupplierId || undefined}
            onChange={(val) => onSupplierChange(String(val))}
            placeholder="-- Chọn nhà cung cấp --"
            className="w-full text-xs"
            options={suppliers.map((s) => ({
              label: `${s.name} (${s.code})`,
              value: s.id,
            }))}
          />
          {errors.supplierId && (
            <span className="text-[11px] text-status-error block mt-1">{errors.supplierId}</span>
          )}
        </div>

        {/* 2. Ngày yêu cầu (Bắt buộc, mặc định hôm nay) */}
        <div>
          <label className="block text-xs font-semibold text-text-main mb-1.5">
            Ngày yêu cầu <span className="text-status-error">*</span>
          </label>
          <Input
            type="date"
            value={requestDate}
            onChange={(e) => onRequestDateChange(e.target.value)}
            className="w-full text-xs"
          />
          {errors.requestDate && (
            <span className="text-[11px] text-status-error block mt-1">{errors.requestDate}</span>
          )}
        </div>

        {/* 3. Lý do trả hàng (Bắt buộc) */}
        <div>
          <label className="block text-xs font-semibold text-text-main mb-1.5">
            Lý do trả hàng <span className="text-status-error">*</span>
          </label>
          <Select
            value={returnReason || undefined}
            onChange={(val) => onReturnReasonChange(String(val))}
            placeholder="-- Chọn lý do chính --"
            className="w-full text-xs"
            options={RETURN_REASONS.map((r) => ({ label: r, value: r }))}
          />
          {errors.returnReason && (
            <span className="text-[11px] text-status-error block mt-1">{errors.returnReason}</span>
          )}
        </div>

        {/* 4. Phiếu nhập nguồn (Tự động nạp dòng hàng) */}
        <div>
          <label className="block text-xs font-semibold text-text-main mb-1.5 flex items-center justify-between">
            <span>Phiếu nhập nguồn</span>
            <span className="text-[10px] text-text-secondary font-normal">Tự điền dòng hàng</span>
          </label>
          <Select
            value={selectedReceiptCode || undefined}
            onChange={(val) => onReceiptChange(String(val))}
            placeholder={
              selectedSupplierId
                ? sourceReceipts.length > 0
                  ? '-- Chọn phiếu nhập để nạp --'
                  : 'Không có phiếu nhập gần đây'
                : 'Chọn NCC trước'
            }
            disabled={!selectedSupplierId}
            allowClear
            className="w-full text-xs"
            options={[
              { label: '-- Không chọn phiếu nhập --', value: '' },
              ...sourceReceipts.map((r) => ({
                label: `${r.receiptCode} (${r.receivedDate} · ${r.items.length} SP)`,
                value: r.receiptCode,
              })),
            ]}
          />
        </div>
      </div>

      {/* Selected Supplier Context Banner */}
      {selectedSupplier && (
        <div className="bg-bg-neutral/60 border border-border-divider rounded-lg p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <ShopOutlined className="text-brand text-sm" />
            <span className="font-semibold text-text-main">{selectedSupplier.name}</span>
            <span className="font-mono text-brand font-bold bg-brand-light px-2 py-0.5 rounded text-[11px]">
              {selectedSupplier.code}
            </span>
            <span className="text-text-muted">•</span>
            <span className="text-text-secondary">SĐT: {selectedSupplier.phone}</span>
            <span className="text-text-muted">•</span>
            <span className="text-text-secondary">Điều khoản: {selectedSupplier.paymentTerms}</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-text-secondary">Tỉ lệ lỗi 90 ngày:</span>
            <Tag
              className={`rounded-full px-2 py-0.5 font-bold text-xs ${
                selectedSupplier.defectRate90d > 2.0
                  ? 'bg-status-error/10 text-status-error border-status-error/30'
                  : 'bg-status-success/10 text-status-success border-status-success/30'
              }`}
            >
              {selectedSupplier.defectRate90d > 2.0 && <WarningOutlined className="mr-1" />}
              {selectedSupplier.defectRate90d}%
            </Tag>
          </div>
        </div>
      )}

      {/* 5. Ghi chú */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-semibold text-text-main">Ghi chú bổ sung</label>
          <span className="text-[11px] text-text-secondary">
            {notes.length}/500 ký tự
          </span>
        </div>
        <Input.TextArea
          rows={2}
          value={notes}
          onChange={(e) => onNotesChange(e.target.value.slice(0, 500))}
          placeholder="Nhập ghi chú hoặc yêu cầu xử lý hoàn tiền / đổi bù gạch mới (tối đa 500 ký tự)..."
          className="w-full text-xs"
        />
        {errors.notes && (
          <span className="text-[11px] text-status-error block mt-1">{errors.notes}</span>
        )}
      </div>
    </Card>
  );
};
