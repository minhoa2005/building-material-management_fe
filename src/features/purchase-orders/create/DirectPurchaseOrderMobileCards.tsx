import { DeleteOutlined } from '@ant-design/icons';
import { Button, EmptyState, Input, Select } from '@shared/ui';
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

export interface DirectPurchaseOrderMobileCardsProps {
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

export function DirectPurchaseOrderMobileCards({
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
}: DirectPurchaseOrderMobileCardsProps) {
  const { unitName, lookupName } = useUomCatalog();

  if (lines.length === 0) {
    return (
      <div className="py-6">
        <EmptyState description="Chưa có mặt hàng nào. Tìm và chọn sản phẩm phía trên để thêm vào đơn mua." />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {lines.map((line, index) => {
        const product = productCatalog[line.productId];
        const productLabel = line.productName || line.productSku || line.productId;
        const errors = validateDirectLine(line, product, unitName, lookupName, submitAttempted);
        const unitOptions = unitSelectOptions(product?.units ?? [], line.uomCode, lookupName);
        const priceUnitOptions = (product?.priceUnits ?? []).map((unit) => ({
          code: unit.code,
          label: formatUomLabel(unit, unit.code, lookupName),
        }));
        const conversionHint = !errors.qtyError
          ? directLineConversionNote(line, product, unitName)
          : null;
        const pricingInput = directLinePricingInput(line, product, unitName, lookupName);
        const lineAmountText = formatLineAmount(pricingInput, line.unitPurchasePrice);
        const pricingQtyText =
          line.priceUnit && line.priceUnit !== line.baseUnit
            ? formatPricingQuantity(pricingInput)
            : null;
        const priceUnitLabel = line.priceUnit ? unitName(line.priceUnit) : '';

        return (
          <article
            key={line.localKey}
            className="rounded-lg border border-border-divider bg-bg-card p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                  Mặt hàng #{index + 1}
                </div>
                <ProductSpecificationCell
                  sku={line.productSku || product?.sku}
                  name={line.productName || product?.name}
                  productSpec={line.productSpec}
                  baseUnit={unitName(line.baseUnit || product?.baseUnit)}
                />
              </div>
              <Button
                variant="ghost"
                size="small"
                leftIcon={<DeleteOutlined aria-hidden="true" />}
                aria-label={`Xóa dòng ${productLabel}`}
                disabled={disabled || lines.length <= 1}
                onClick={() => onRemoveLine(line.localKey)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`direct-po-qty-${line.localKey}`}
                  className="mb-1 block text-(length:--font-size-sm) font-medium text-text-secondary"
                >
                  Số lượng <span aria-hidden="true">*</span>
                </label>
                <FieldError error={errors.qtyError} compact>
                  {(aria) => (
                    <Input
                      {...aria}
                      id={`direct-po-qty-${line.localKey}`}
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
                  <div className="mt-1 text-(length:--font-size-sm) text-text-secondary tabular-nums">
                    {conversionHint}
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor={`direct-po-uom-${line.localKey}`}
                  className="mb-1 block text-(length:--font-size-sm) font-medium text-text-secondary"
                >
                  Đơn vị đặt <span aria-hidden="true">*</span>
                </label>
                <FieldError error={errors.orderUnitError} compact>
                  {(aria) => (
                    <Select
                      {...aria}
                      id={`direct-po-uom-${line.localKey}`}
                      aria-label={`Đơn vị đặt ${productLabel}`}
                      aria-required="true"
                      status={errors.orderUnitError ? 'error' : undefined}
                      value={line.uomCode || undefined}
                      options={unitOptions}
                      disabled={disabled}
                      placeholder="Chọn đơn vị..."
                      onChange={(code) => onUnitChange(line.localKey, String(code))}
                      className="w-full"
                    />
                  )}
                </FieldError>
              </div>
            </div>

            <div>
              <span className="mb-1 block text-(length:--font-size-sm) font-medium text-text-secondary">
                Đơn giá &amp; Đơn vị tính giá <span aria-hidden="true">*</span>
              </span>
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
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-(length:--font-size-sm) tabular-nums">
                <span className="text-text-secondary">
                  {pricingQtyText && priceUnitLabel ? `${pricingQtyText} ${priceUnitLabel}` : 'Thành tiền'}
                </span>
                <span className="font-semibold text-text-main">
                  {lineAmountText ? `${lineAmountText} VNĐ` : '—'}
                </span>
              </div>
              <FieldError error={errors.amountError} compact />
            </div>

            <div>
              <label
                htmlFor={`direct-po-note-${line.localKey}`}
                className="mb-1 block text-(length:--font-size-sm) font-medium text-text-secondary"
              >
                Ghi chú
              </label>
              <FieldError error={errors.noteError} compact>
                {(aria) => (
                  <Input
                    {...aria}
                    id={`direct-po-note-${line.localKey}`}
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
            </div>
          </article>
        );
      })}
    </div>
  );
}
