import { DeleteOutlined } from '@ant-design/icons';
import { Button, EmptyState, Input, Select, Table, type ColumnsType } from '@shared/ui';
import { ProductSpecificationCell } from '@shared/components';
import { FieldError } from '@shared/components/FieldError';
import { unitSelectOptions, useUomCatalog } from '@shared/lib/useUnitName';
import type { DirectPurchaseOrderOptionProduct } from '@shared/types/purchase-orders/purchase-order.types';
import { PriceUnitInput } from '../components/PriceUnitInput';
import {
  formatLineAmount,
  formatPricingQuantity,
  formatUomLabel,
  MAX_LINE_NOTE_LENGTH,
} from '../components/purchaseOrderLineUtils';
import {
  directLineConversionNote,
  directLinePricingInput,
  validateDirectLine,
  type DirectPoDraftLine,
} from './directPurchaseOrderUtils';

export interface DirectPurchaseOrderTableProps {
  lines: DirectPoDraftLine[];
  productCatalog: Record<string, DirectPurchaseOrderOptionProduct>;
  disabled: boolean;
  submitAttempted: boolean;
  onQtyChange: (localKey: string, value: string) => void;
  onQtyBlur: (localKey: string) => void;
  onUnitChange: (localKey: string, uomCode: string) => void;
  onPriceChange: (localKey: string, value: string) => void;
  onPriceBlur: (localKey: string) => void;
  onPriceUnitChange: (localKey: string, priceUnit: string) => void;
  onNoteChange: (localKey: string, note: string) => void;
  onRemoveLine: (localKey: string) => void;
}

export function DirectPurchaseOrderTable({
  lines,
  productCatalog,
  disabled,
  submitAttempted,
  onQtyChange,
  onQtyBlur,
  onUnitChange,
  onPriceChange,
  onPriceBlur,
  onPriceUnitChange,
  onNoteChange,
  onRemoveLine,
}: DirectPurchaseOrderTableProps) {
  const { unitName, lookupName } = useUomCatalog();

  if (lines.length === 0) {
    return (
      <div className="py-6">
        <EmptyState description="Chưa có mặt hàng nào. Tìm và chọn sản phẩm phía trên để thêm vào đơn mua." />
      </div>
    );
  }

  const columns: ColumnsType<DirectPoDraftLine> = [
    {
      title: 'STT',
      key: 'index',
      width: 52,
      align: 'center',
      render: (_value, _record, index) => (
        <span className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
          {index + 1}
        </span>
      ),
    },
    {
      title: 'Sản phẩm',
      key: 'product',
      width: 240,
      render: (_value, line) => {
        const product = productCatalog[line.productId];
        return (
          <ProductSpecificationCell
            sku={line.productSku || product?.sku}
            name={line.productName || product?.name}
            productSpec={line.productSpec}
            baseUnit={unitName(line.baseUnit || product?.baseUnit)}
          />
        );
      },
    },
    {
      title: (
        <span>
          Số lượng <span aria-hidden="true">*</span>
        </span>
      ),
      key: 'enteredQty',
      width: 170,
      render: (_value, line) => {
        const product = productCatalog[line.productId];
        const productLabel = line.productName || line.productSku || line.productId;
        const errors = validateDirectLine(line, product, unitName, lookupName, submitAttempted);
        const conversionHint = !errors.qtyError
          ? directLineConversionNote(line, product, unitName)
          : null;

        return (
          <div className="space-y-1">
            <FieldError error={errors.qtyError} compact>
              {(aria) => (
                <Input
                  {...aria}
                  role="spinbutton"
                  inputMode="decimal"
                  aria-label={`Số lượng ${productLabel}`}
                  aria-required="true"
                  status={errors.qtyError ? 'error' : undefined}
                  value={line.enteredQty}
                  disabled={disabled}
                  placeholder="Nhập SL..."
                  onChange={(e) => onQtyChange(line.localKey, e.target.value)}
                  onBlur={() => onQtyBlur(line.localKey)}
                  className="text-right font-medium tabular-nums"
                />
              )}
            </FieldError>
            {conversionHint && (
              <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                {conversionHint}
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: (
        <span>
          Đơn vị đặt <span aria-hidden="true">*</span>
        </span>
      ),
      key: 'uomCode',
      width: 145,
      render: (_value, line) => {
        const product = productCatalog[line.productId];
        const productLabel = line.productName || line.productSku || line.productId;
        const errors = validateDirectLine(line, product, unitName, lookupName, submitAttempted);
        const options = unitSelectOptions(product?.units ?? [], line.uomCode, lookupName);

        return (
          <FieldError error={errors.orderUnitError} compact>
            {(aria) => (
              <Select
                {...aria}
                aria-label={`Đơn vị đặt ${productLabel}`}
                aria-required="true"
                status={errors.orderUnitError ? 'error' : undefined}
                value={line.uomCode || undefined}
                options={options}
                disabled={disabled}
                placeholder="Chọn đơn vị..."
                popupMatchSelectWidth={false}
                onChange={(code) => onUnitChange(line.localKey, String(code))}
                className="w-full"
              />
            )}
          </FieldError>
        );
      },
    },
    {
      title: (
        <span>
          Đơn giá &amp; Thành tiền <span aria-hidden="true">*</span>
        </span>
      ),
      key: 'pricing',
      width: 270,
      render: (_value, line) => {
        const product = productCatalog[line.productId];
        const productLabel = line.productName || line.productSku || line.productId;
        const errors = validateDirectLine(line, product, unitName, lookupName, submitAttempted);
        const priceUnitOptions = (product?.priceUnits ?? []).map((unit) => ({
          code: unit.code,
          label: formatUomLabel(unit, unit.code, lookupName),
        }));
        const pricingInput = directLinePricingInput(line, product, unitName, lookupName);
        const lineAmountText = formatLineAmount(pricingInput, line.unitPurchasePrice);
        const pricingQtyText =
          line.priceUnit && line.priceUnit !== line.baseUnit
            ? formatPricingQuantity(pricingInput)
            : null;
        const priceUnitLabel = line.priceUnit ? unitName(line.priceUnit) : '';

        return (
          <div className="space-y-1">
            <PriceUnitInput
              price={line.unitPurchasePrice}
              priceUnitCode={line.priceUnit || undefined}
              unitOptions={priceUnitOptions}
              priceRole="spinbutton"
              priceAriaLabel={`Đơn giá ${productLabel}`}
              unitAriaLabel={`Đơn vị tính giá ${productLabel}`}
              priceDisabled={disabled}
              unitDisabled={disabled || priceUnitOptions.length === 0}
              priceError={errors.priceError}
              unitError={errors.priceUnitError}
              compactErrors
              onPriceChange={(raw) => onPriceChange(line.localKey, raw)}
              onPriceBlur={() => onPriceBlur(line.localKey)}
              onPriceUnitChange={(code) => onPriceUnitChange(line.localKey, code)}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-(length:--font-size-sm) tabular-nums">
              <span className="text-text-secondary">
                {pricingQtyText && priceUnitLabel ? `${pricingQtyText} ${priceUnitLabel}` : 'Thành tiền'}
              </span>
              <span className="font-semibold text-text-main">
                {lineAmountText ? `${lineAmountText} VNĐ` : '—'}
              </span>
            </div>
            <FieldError error={errors.amountError} compact />
          </div>
        );
      },
    },
    {
      title: 'Ghi chú',
      key: 'note',
      width: 180,
      render: (_value, line) => {
        const product = productCatalog[line.productId];
        const productLabel = line.productName || line.productSku || line.productId;
        const errors = validateDirectLine(line, product, unitName, lookupName, submitAttempted);
        return (
          <FieldError error={errors.noteError} compact>
            {(aria) => (
              <Input
                {...aria}
                aria-label={`Ghi chú ${productLabel}`}
                status={errors.noteError ? 'error' : undefined}
                maxLength={MAX_LINE_NOTE_LENGTH}
                value={line.note}
                disabled={disabled}
                placeholder="Ghi chú dòng..."
                onChange={(e) => onNoteChange(line.localKey, e.target.value)}
              />
            )}
          </FieldError>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 76,
      align: 'center',
      render: (_value, line) => {
        const productLabel = line.productName || line.productSku || line.productId;
        return (
          <Button
            variant="ghost"
            size="small"
            leftIcon={<DeleteOutlined aria-hidden="true" />}
            aria-label={`Xóa dòng ${productLabel}`}
            disabled={disabled || lines.length <= 1}
            onClick={() => onRemoveLine(line.localKey)}
          />
        );
      },
    },
  ];

  return (
    <Table
      columns={columns}
      dataSource={lines}
      rowKey="localKey"
      pagination={false}
      scroll={{ x: 'max-content' }}
    />
  );
}
