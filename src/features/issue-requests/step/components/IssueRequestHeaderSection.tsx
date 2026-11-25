import React from 'react';
import {
  BankOutlined,
  CalendarOutlined,
  CarOutlined,
  EnvironmentOutlined,
  PhoneOutlined,
  ThunderboltOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Card, Input, Select, Tag } from '@shared/ui';
import { CUSTOMER_PRESETS } from '@features/issue-requests/issueRequestStore';
import type { Warehouse } from '@features/warehouses/types';

export interface IssueRequestHeaderSectionProps {
  selectedCustomerId: string;
  onSelectCustomer: (id: string) => void;
  customerName: string;
  onChangeCustomerName: (val: string) => void;
  customerPhone: string;
  onChangeCustomerPhone: (val: string) => void;
  deliveryAddress: string;
  onChangeDeliveryAddress: (val: string) => void;
  isCustomCustomer: boolean;
  warehouses: Warehouse[];
  selectedWarehouseId: string;
  onChangeWarehouseId: (id: string) => void;
  suggestedWarehouse?: {
    warehouse: Warehouse;
    coveredCount: number;
    totalCount: number;
  };
  deliveryDate: string;
  onChangeDeliveryDate: (val: string) => void;
  priority: 'normal' | 'urgent';
  onChangePriority: (p: 'normal' | 'urgent') => void;
  deliveryMethod: 'delivery' | 'pickup';
  onChangeDeliveryMethod: (m: 'delivery' | 'pickup') => void;
  generalNotes: string;
  onChangeGeneralNotes: (val: string) => void;
  formErrors?: {
    customerName?: string;
    customerPhone?: string;
    deliveryAddress?: string;
    deliveryDate?: string;
  };
}

export const IssueRequestHeaderSection: React.FC<IssueRequestHeaderSectionProps> = React.memo(
  ({
    selectedCustomerId,
    onSelectCustomer,
    customerName,
    onChangeCustomerName,
    customerPhone,
    onChangeCustomerPhone,
    deliveryAddress,
    onChangeDeliveryAddress,
    isCustomCustomer,
    warehouses,
    selectedWarehouseId,
    onChangeWarehouseId,
    suggestedWarehouse,
    deliveryDate,
    onChangeDeliveryDate,
    priority,
    onChangePriority,
    deliveryMethod,
    onChangeDeliveryMethod,
    generalNotes,
    onChangeGeneralNotes,
    formErrors,
  }) => {
    const todayStr = new Date().toISOString().split('T')[0];

    const customerOptions = [
      ...CUSTOMER_PRESETS.map((c) => ({
        value: c.id,
        label: `${c.name}, ${c.phone}`,
      })),
      {
        value: 'new',
        label: '+ Thêm khách hàng mới...',
      },
    ];

    const warehouseOptions = warehouses.map((w) => {
      const isSuggested = suggestedWarehouse?.warehouse.id === w.id && suggestedWarehouse.totalCount > 0;
      return {
        value: w.id,
        label: isSuggested
          ? `${w.name} (Gợi ý: đủ cùng tone ${suggestedWarehouse.coveredCount}/${suggestedWarehouse.totalCount} dòng)`
          : w.name,
      };
    });

    return (
      <Card className="border-border-divider shadow-xs">
        <div className="border-b border-border-divider/70 pb-3 mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand/10 text-xs font-bold text-brand">
              1
            </span>
            <h2 className="text-sm font-bold text-text-main">
              Thông Tin Khách Hàng &amp; Giao Hàng
            </h2>
          </div>
          <span className="text-xs text-text-muted">Các mục đánh dấu (*) là bắt buộc</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Chọn khách hàng */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-text-main flex items-center gap-1">
              <UserOutlined className="text-brand" />
              Khách hàng / Đối tác <span className="text-status-error">*</span>
            </label>
            <Select
              className="w-full"
              value={selectedCustomerId}
              onChange={onSelectCustomer}
              options={customerOptions}
              placeholder="Chọn khách hàng hoặc nhập mới"
            />
          </div>

          {/* Tên khách hàng */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-text-main flex items-center gap-1">
              Tên liên hệ / Công trình <span className="text-status-error">*</span>
            </label>
            <Input
              value={customerName}
              status={formErrors?.customerName ? 'error' : undefined}
              onChange={(e) => onChangeCustomerName(e.target.value)}
              placeholder="Họ tên khách hàng hoặc tên công trình"
              disabled={!isCustomCustomer && selectedCustomerId !== 'new'}
              maxLength={100}
            />
            {formErrors?.customerName && (
              <span className="text-status-error text-xs mt-1 block">
                {formErrors.customerName}
              </span>
            )}
          </div>

          {/* Số điện thoại */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-text-main flex items-center gap-1">
              <PhoneOutlined className="text-brand" />
              Số điện thoại liên hệ <span className="text-status-error">*</span>
            </label>
            <Input
              value={customerPhone}
              status={formErrors?.customerPhone ? 'error' : undefined}
              onChange={(e) => onChangeCustomerPhone(e.target.value)}
              placeholder="10 - 11 chữ số (VD: 0912345678)"
              maxLength={11}
            />
            {formErrors?.customerPhone && (
              <span className="text-status-error text-xs mt-1 block">
                {formErrors.customerPhone}
              </span>
            )}
          </div>

          {/* Địa chỉ giao hàng / công trình */}
          <div className="space-y-2 md:col-span-2 lg:col-span-3">
            <label className="text-xs font-semibold text-text-main flex items-center gap-1">
              <EnvironmentOutlined className="text-brand" />
              Địa chỉ nhận hàng / Vị trí công trình <span className="text-status-error">*</span>
              <span className="text-(length:--font-size-sm) font-normal text-text-muted ml-auto">
                {deliveryAddress.length}/255 ký tự
              </span>
            </label>
            <Input.TextArea
              value={deliveryAddress}
              status={formErrors?.deliveryAddress ? 'error' : undefined}
              onChange={(e) => onChangeDeliveryAddress(e.target.value)}
              placeholder="Địa chỉ cụ thể, số nhà, tầng, cổng vào công trường..."
              rows={2}
              maxLength={255}
            />
            {formErrors?.deliveryAddress && (
              <span className="text-status-error text-xs mt-1 block">
                {formErrors.deliveryAddress}
              </span>
            )}
          </div>

          {/* Kho xuất hàng */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-text-main flex items-center gap-1">
                <BankOutlined className="text-brand" />
                Kho xuất hàng <span className="text-status-error">*</span>
              </label>
              {suggestedWarehouse && suggestedWarehouse.totalCount > 0 && (
                <Tag color="warning" className="text-(length:--font-size-sm) m-0! px-2! py-0">
                  Gợi ý tối ưu tone
                </Tag>
              )}
            </div>
            <Select
              className="w-full"
              value={selectedWarehouseId}
              onChange={onChangeWarehouseId}
              options={warehouseOptions}
            />
            {suggestedWarehouse && suggestedWarehouse.totalCount > 0 && (
              <p className="text-(length:--font-size-sm) text-text-muted mt-0.5">
                Gợi ý: <strong>{suggestedWarehouse.warehouse.name}</strong> có cùng tone đủ cho{' '}
                <span className="text-brand font-semibold">
                  {suggestedWarehouse.coveredCount}/{suggestedWarehouse.totalCount}
                </span>{' '}
                sản phẩm.
              </p>
            )}
          </div>

          {/* Ngày giao mong muốn */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-text-main flex items-center gap-1">
              <CalendarOutlined className="text-brand" />
              Ngày giao mong muốn <span className="text-status-error">*</span>
            </label>
            <Input
              type="date"
              value={deliveryDate}
              status={formErrors?.deliveryDate ? 'error' : undefined}
              min={todayStr}
              onChange={(e) => onChangeDeliveryDate(e.target.value)}
            />
            {formErrors?.deliveryDate && (
              <span className="text-status-error text-xs mt-1 block">
                {formErrors.deliveryDate}
              </span>
            )}
          </div>

          {/* Mức ưu tiên & Hình thức giao */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-text-main flex items-center gap-1">
                <ThunderboltOutlined className="text-status-warning" />
                Ưu tiên
              </label>
              <Select
                className="w-full"
                value={priority}
                onChange={onChangePriority}
                options={[
                  { value: 'normal', label: 'Thường' },
                  { value: 'urgent', label: 'Gấp' },
                ]}
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-semibold text-text-main flex items-center gap-1">
                <CarOutlined className="text-brand" />
                Hình thức
              </label>
              <Select
                className="w-full"
                value={deliveryMethod}
                onChange={onChangeDeliveryMethod}
                options={[
                  { value: 'delivery', label: 'Giao tận nơi' },
                  { value: 'pickup', label: 'Khách tự lấy' },
                ]}
              />
            </div>
          </div>

          {/* Ghi chú giao hàng */}
          <div className="space-y-2 md:col-span-2 lg:col-span-3">
            <label className="text-xs font-semibold text-text-main flex items-center justify-between">
              <span>Ghi chú điều phối / Vận chuyển</span>
              <span className="text-(length:--font-size-sm) font-normal text-text-muted">
                {generalNotes.length}/500 ký tự
              </span>
            </label>
            <Input
              value={generalNotes}
              onChange={(e) => onChangeGeneralNotes(e.target.value)}
              placeholder="VD: Đường hẹp xe tải nhỏ dưới 2.5 tấn, giao lên tầng 3 thang bộ, gọi trước 30 phút..."
              maxLength={500}
            />
          </div>
        </div>
      </Card>
    );
  },
);

IssueRequestHeaderSection.displayName = 'IssueRequestHeaderSection';


