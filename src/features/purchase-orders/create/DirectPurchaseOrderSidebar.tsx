import { AuditOutlined, CloseOutlined, ReloadOutlined, SaveOutlined } from '@ant-design/icons';
import { Button, Card, DatePicker, Select } from '@shared/ui';
import { FieldError } from '@shared/components/FieldError';
import { formatCurrency, vnToday, VND_ONLY } from '@shared/lib';
import type { DirectPurchaseOrderOptionWarehouse } from '@shared/types/purchase-orders/purchase-order.types';

export interface DirectPurchaseOrderSidebarProps {
  warehouses: DirectPurchaseOrderOptionWarehouse[];
  initialWarehouse?: { id: string; code?: string | null; name?: string | null } | null;
  suppliers: Array<{ id: string; name: string }>;
  initialSupplier?: { id: string; name?: string | null } | null;
  loadingWarehouses: boolean;
  loadingSuppliers: boolean;
  loadingProduct: boolean;
  saving: boolean;
  uncertain: boolean;
  isEdit: boolean;
  warehouseId: string;
  supplierId: string;
  expectedOn: string;
  lineCount: number;
  totalAmount: string;
  errors: {
    warehouseId?: string;
    supplierId?: string;
    expectedOn?: string;
    total?: string;
  };
  disabled: boolean;
  onWarehouseChange: (warehouseId: string) => void;
  onSupplierChange: (supplierId: string) => void;
  onExpectedOnChange: (expectedOn: string) => void;
  onSave: () => void;
  onCancel: () => void;
}

export function DirectPurchaseOrderSidebar({
  warehouses,
  initialWarehouse,
  suppliers,
  initialSupplier,
  loadingWarehouses,
  loadingSuppliers,
  loadingProduct,
  saving,
  uncertain,
  isEdit,
  warehouseId,
  supplierId,
  expectedOn,
  lineCount,
  totalAmount,
  errors,
  disabled,
  onWarehouseChange,
  onSupplierChange,
  onExpectedOnChange,
  onSave,
  onCancel,
}: DirectPurchaseOrderSidebarProps) {
  const warehouseOptions = warehouses.map((w) => ({
    value: w.id,
    label: w.name || w.code || w.id,
  }));
  if (
    initialWarehouse?.id &&
    !warehouseOptions.some((opt) => opt.value === initialWarehouse.id)
  ) {
    warehouseOptions.unshift({
      value: initialWarehouse.id,
      label: initialWarehouse.name || initialWarehouse.code || initialWarehouse.id,
    });
  }

  const supplierOptions = suppliers.map((s) => ({
    value: s.id,
    label: s.name,
  }));
  if (
    initialSupplier?.id &&
    !supplierOptions.some((opt) => opt.value === initialSupplier.id)
  ) {
    supplierOptions.unshift({
      value: initialSupplier.id,
      label: initialSupplier.name || initialSupplier.id,
    });
  }

  return (
    <Card className="bg-bg-card border-border-divider">
      <div className="border-b border-border-divider pb-3 mb-4">
        <h2 className="text-(length:--font-size-lg) font-semibold text-text-main flex items-center gap-2">
          <AuditOutlined className="text-brand" aria-hidden="true" />
          <span>Thông tin đơn mua</span>
        </h2>
      </div>

      <div className="space-y-4">
        <div>
          <label
            htmlFor="direct-po-warehouse"
            className="mb-1 block text-(length:--font-size-sm) font-medium text-text-secondary"
          >
            <span>Kho nhận hàng</span> <span aria-hidden="true">*</span>
          </label>
          <FieldError error={errors.warehouseId}>
            {(aria) => (
              <Select
                {...aria}
                id="direct-po-warehouse"
                aria-label="Kho nhận hàng"
                aria-required="true"
                status={errors.warehouseId ? 'error' : undefined}
                value={warehouseId || undefined}
                loading={loadingWarehouses}
                disabled={disabled || isEdit}
                placeholder="Chọn kho nhận hàng..."
                options={warehouseOptions}
                onChange={(value) => onWarehouseChange(String(value))}
                className="w-full"
              />
            )}
          </FieldError>
        </div>

        <div>
          <label
            htmlFor="direct-po-supplier"
            className="mb-1 block text-(length:--font-size-sm) font-medium text-text-secondary"
          >
            <span>Nhà cung cấp</span> <span aria-hidden="true">*</span>
          </label>
          <FieldError error={errors.supplierId}>
            {(aria) => (
              <Select
                {...aria}
                id="direct-po-supplier"
                aria-label="Nhà cung cấp"
                aria-required="true"
                showSearch
                optionFilterProp="label"
                status={errors.supplierId ? 'error' : undefined}
                value={supplierId || undefined}
                loading={loadingSuppliers}
                disabled={disabled}
                placeholder="Chọn nhà cung cấp..."
                options={supplierOptions}
                onChange={(value) => onSupplierChange(String(value))}
                className="w-full"
              />
            )}
          </FieldError>
        </div>

        <div>
          <label
            htmlFor="direct-po-expected-on"
            className="mb-1 block text-(length:--font-size-sm) font-medium text-text-secondary"
          >
            Ngày dự kiến giao
          </label>
          <FieldError error={errors.expectedOn}>
            {(aria) => (
              <DatePicker
                {...aria}
                id="direct-po-expected-on"
                aria-label="Ngày dự kiến giao"
                minDate={isEdit ? undefined : vnToday()}
                status={errors.expectedOn ? 'error' : undefined}
                value={expectedOn || undefined}
                disabled={disabled}
                className="w-full"
                onValueChange={(value) => onExpectedOnChange(value)}
              />
            )}
          </FieldError>
        </div>
      </div>

      <div className="mt-4 border-t border-border-divider pt-4 space-y-2 text-(length:--font-size-md)">
        <div className="flex items-center justify-between gap-2">
          <span className="text-text-secondary">Số mặt hàng</span>
          <span className="font-semibold text-text-main tabular-nums">{lineCount}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-text-secondary">Tổng tiền (VNĐ)</span>
          <span className="text-(length:--font-size-lg) font-bold text-text-main tabular-nums">
            {formatCurrency(totalAmount, undefined, VND_ONLY)}
          </span>
        </div>
        <FieldError error={errors.total} />
      </div>

      <div className="mt-4 border-t border-border-divider pt-4 space-y-2">
        <Button
          type="primary"
          leftIcon={uncertain ? <ReloadOutlined aria-hidden="true" /> : <SaveOutlined aria-hidden="true" />}
          className="w-full justify-center"
          loading={saving}
          disabled={loadingProduct}
          onClick={onSave}
        >
          {uncertain ? 'Thử lại' : isEdit ? 'Lưu' : 'Lưu nháp'}
        </Button>

        <Button
          variant="ghost"
          leftIcon={<CloseOutlined aria-hidden="true" />}
          className="w-full justify-center text-text-secondary hover:text-text-main"
          disabled={saving || uncertain}
          onClick={onCancel}
        >
          Hủy
        </Button>
      </div>
    </Card>
  );
}
