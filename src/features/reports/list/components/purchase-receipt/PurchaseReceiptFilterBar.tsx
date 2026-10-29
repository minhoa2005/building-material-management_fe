import React from 'react';
import { FilterOutlined, ReloadOutlined } from '@ant-design/icons';
import { Button, Card, Input, Select } from '@shared/ui';
import type { SupplierPartner } from '@features/suppliers/types';
import type { TileProductDetail } from '@features/products/types';
import type { Warehouse } from '@features/warehouses/types';
import type { PurchaseReceiptFilterParams, PurchaseReceiptGroupBy } from './types';

export interface PurchaseReceiptFilterBarProps {
  filters: PurchaseReceiptFilterParams;
  onFilterChange: (updates: Partial<PurchaseReceiptFilterParams>) => void;
  onReset: () => void;
  suppliers: SupplierPartner[];
  products: TileProductDetail[];
  warehouses: Warehouse[];
}

export const PurchaseReceiptFilterBar: React.FC<PurchaseReceiptFilterBarProps> = ({
  filters,
  onFilterChange,
  onReset,
  suppliers,
  products,
  warehouses,
}) => {
  const supplierOptions = [
    { value: 'all', label: 'Tất cả nhà cung cấp' },
    ...suppliers.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` })),
  ];

  const productOptions = [
    { value: 'all', label: 'Tất cả sản phẩm' },
    ...products.map((p) => ({ value: p.id, label: `${p.name} (${p.sku})` })),
  ];

  const warehouseOptions = [
    { value: 'all', label: 'Tất cả kho nhận' },
    ...warehouses.map((w) => ({ value: w.id, label: `${w.name} (${w.code})` })),
  ];

  const statusOptions = [
    { value: 'all', label: 'Tất cả trạng thái PO' },
    { value: 'draft', label: 'Nháp' },
    { value: 'sent', label: 'Đã gửi NCC' },
    { value: 'confirmed', label: 'NCC đã xác nhận' },
    { value: 'partially_received', label: 'Nhận một phần' },
    { value: 'completed', label: 'Hoàn tất' },
    { value: 'cancelled', label: 'Đã huỷ' },
  ];

  const groupByOptions: Array<{ value: PurchaseReceiptGroupBy; label: string }> = [
    { value: 'supplier', label: 'Theo Nhà Cung Cấp' },
    { value: 'product', label: 'Theo Sản Phẩm' },
    { value: 'month', label: 'Theo Tháng Đặt Hàng' },
  ];

  return (
    <Card className="border-border-divider bg-white p-4 shadow-2xs">
      <div className="flex flex-col gap-4">
        {/* Top Header of Filters */}
        <div className="flex items-center justify-between border-b border-border-divider/60 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-light text-brand">
              <FilterOutlined className="text-sm" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-text-main">
              Bộ Lọc &amp; Tiêu Chí Báo Cáo
            </span>
          </div>

          <Button
            size="small"
            variant="outline"
            leftIcon={<ReloadOutlined />}
            onClick={onReset}
            className="text-xs text-text-secondary"
          >
            Mặc định
          </Button>
        </div>

        {/* Filter Input Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {/* Khoảng ngày: Từ ngày */}
          <div>
            <label className="block text-[11px] font-semibold text-text-secondary mb-1">
              Từ Ngày <span className="text-status-error">*</span>
            </label>
            <Input
              type="date"
              value={filters.dateFrom}
              onChange={(e) => onFilterChange({ dateFrom: e.target.value })}
              className="w-full text-xs"
            />
          </div>

          {/* Khoảng ngày: Đến ngày */}
          <div>
            <label className="block text-[11px] font-semibold text-text-secondary mb-1">
              Đến Ngày <span className="text-status-error">*</span>
            </label>
            <Input
              type="date"
              value={filters.dateTo}
              onChange={(e) => onFilterChange({ dateTo: e.target.value })}
              className="w-full text-xs"
            />
          </div>

          {/* Nhà cung cấp */}
          <div>
            <label className="block text-[11px] font-semibold text-text-secondary mb-1">
              Nhà Cung Cấp
            </label>
            <Select
              value={filters.supplierId}
              onChange={(val) => onFilterChange({ supplierId: String(val) })}
              options={supplierOptions}
              className="w-full text-xs"
              showSearch
              filterOption={(input, option) =>
                (option?.label as string ?? '').toLowerCase().includes(input.toLowerCase())
              }
            />
          </div>

          {/* Sản phẩm / Nhóm hàng */}
          <div>
            <label className="block text-[11px] font-semibold text-text-secondary mb-1">
              Sản Phẩm / Dòng Hàng
            </label>
            <Select
              value={filters.productId}
              onChange={(val) => onFilterChange({ productId: String(val) })}
              options={productOptions}
              className="w-full text-xs"
              showSearch
              filterOption={(input, option) =>
                (option?.label as string ?? '').toLowerCase().includes(input.toLowerCase())
              }
            />
          </div>

          {/* Kho nhận */}
          <div>
            <label className="block text-[11px] font-semibold text-text-secondary mb-1">
              Kho Nhận Hàng
            </label>
            <Select
              value={filters.warehouseId}
              onChange={(val) => onFilterChange({ warehouseId: String(val) })}
              options={warehouseOptions}
              className="w-full text-xs"
            />
          </div>

          {/* Trạng thái PO */}
          <div>
            <label className="block text-[11px] font-semibold text-text-secondary mb-1">
              Trạng Thái Đơn PO
            </label>
            <Select
              value={filters.status}
              onChange={(val) => onFilterChange({ status: String(val) })}
              options={statusOptions}
              className="w-full text-xs"
            />
          </div>
        </div>

        {/* Group By Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-border-divider/40">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-text-main">
              Gom nhóm bảng theo:
            </span>
            <Select
              value={filters.groupBy}
              onChange={(val) => onFilterChange({ groupBy: val as PurchaseReceiptGroupBy })}
              options={groupByOptions}
              className="w-56 text-xs"
            />
          </div>

          <div className="text-[11px] text-text-muted">
            * Báo cáo áp dụng cho toàn bộ giao dịch mua và nhập hàng hóa vật liệu xây dựng
          </div>
        </div>
      </div>
    </Card>
  );
};

