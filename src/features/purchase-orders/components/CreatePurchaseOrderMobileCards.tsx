import { exactOrZero } from '@shared/lib/exactDecimal';
import { formatViQty } from '@shared/lib/unitQuantity';
import { useUomCatalog } from '@shared/lib/useUnitName';
import { Checkbox, Input, Select } from '@shared/ui';
import { FieldError } from '@shared/components/FieldError';
import { ProductSpecificationCell } from '@shared/components';
import type { ReplenishmentOptionProduct, ReplenishmentOptionUnit } from '@shared/types/replenishments/replenishment.types';
import type { LineRowState } from './CreatePurchaseOrderModal';
import { PriceUnitInput } from './PriceUnitInput';
import {
  formatLineAmount,
  formatPricingQuantity,
  formatUomLabel,
  MAX_LINE_NOTE_LENGTH,
  orderedBaseNote,
  quantityLimitText,
} from './purchaseOrderLineUtils';

export interface CreatePurchaseOrderMobileCardsProps {
  lineRows: LineRowState[];
  isSubmitting: boolean;
  uncertain: boolean;
  unitOptionsFetching: boolean;
  optionProductFor: (row: LineRowState) => ReplenishmentOptionProduct | undefined;
  unitsFor: (row: LineRowState) => ReplenishmentOptionUnit[];
  priceUnitsFor: (row: LineRowState) => NonNullable<ReplenishmentOptionProduct['priceUnits']>;
  priceUnitFor: (row: LineRowState) => NonNullable<ReplenishmentOptionProduct['priceUnits']>[number] | undefined;
  limitsFor: (row: LineRowState) => ReturnType<typeof import('./purchaseOrderLineUtils').maxEnteredQtyInGroup>;
  pricingFor: (row: LineRowState) => {
    enteredQty: string;
    unitPurchasePrice: string;
    qtyBase?: string;
    priceUnitsPerBase?: string;
  };
  getRowValidation: (row: LineRowState, submit?: boolean) => {
    qtyError?: string;
    noteError?: string;
    priceError?: string;
    amountError?: string;
    priceUnitError?: string;
    orderUnitError?: string;
  };
  onSelectAll: (checked: boolean) => void;
  onRowSelect: (rowKey: string, checked: boolean) => void;
  onUnitChange: (row: LineRowState, uomCode: string) => void;
  onQtyChange: (rowKey: string, enteredQty: string) => void;
  onQtyBlur: (row: LineRowState) => void;
  onPriceChange: (rowKey: string, priceUnit: string, val: string) => void;
  onPriceBlur: (row: LineRowState) => void;
  onNoteChange: (rowKey: string, note: string) => void;
}

export function CreatePurchaseOrderMobileCards({
  lineRows,
  isSubmitting,
  uncertain,
  unitOptionsFetching,
  optionProductFor,
  unitsFor,
  priceUnitsFor,
  priceUnitFor,
  limitsFor,
  pricingFor,
  getRowValidation,
  onSelectAll,
  onRowSelect,
  onUnitChange,
  onQtyChange,
  onQtyBlur,
  onPriceChange,
  onPriceBlur,
  onNoteChange,
}: CreatePurchaseOrderMobileCardsProps) {
  const { unitName, lookupName } = useUomCatalog();
  const locked = isSubmitting || uncertain;
  const allSelected =
    lineRows.length > 0 &&
    lineRows.every((r) => r.selected || r.remainingQtyBase === '0');

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-md border border-border-divider bg-bg-app px-3 py-2">
        <Checkbox
          aria-label="Chọn tất cả mặt hàng"
          disabled={locked}
          checked={allSelected}
          onChange={(e) => onSelectAll(e.target.checked)}
        >
          <span className="text-(length:--font-size-sm) font-medium text-text-main">
            Chọn tất cả mặt hàng còn lại
          </span>
        </Checkbox>
      </div>

      {lineRows.map((row) => {
        const productOpt = optionProductFor(row);
        const sourceLabel = unitName(row.sourceUomCode) || 'Đơn vị';
        const baseUnitLabel = unitName(row.baseUomCode);
        const diffUnit = Boolean(row.sourceUomCode !== row.baseUomCode && baseUnitLabel);
        const baseLabel = baseUnitLabel || sourceLabel;
        const matchedUnit = unitsFor(row).find((unit) => unit.code === row.uomCode);
        const uomLabel = matchedUnit
          ? formatUomLabel(matchedUnit, unitName(row.uomCode) || 'Đơn vị', lookupName)
          : unitName(row.uomCode) || row.uomName || 'Đơn vị';
        const cartonUnitLabel = row.cartonUnitCode ? unitName(row.cartonUnitCode) : row.cartonUnit;
        const {
          qtyError,
          noteError,
          priceError,
          priceUnitError,
          amountError,
          orderUnitError,
        } = getRowValidation(row);

        const unitSelectOptions = unitsFor(row).map((unit) => ({
          value: unit.code,
          label: formatUomLabel(unit, '', lookupName),
        }));
        if (!unitSelectOptions.some((option) => option.value === row.sourceUomCode)) {
          unitSelectOptions.unshift({
            value: row.sourceUomCode,
            label: sourceLabel,
          });
        }

        const limit = limitsFor(row);
        const hintId = `po-quantity-mobile-${row.rowKey}`;
        const priceUnit = priceUnitFor(row);
        const pricing = pricingFor(row);
        const lineAmount =
          !priceError && row.selected
            ? formatLineAmount(pricing, row.unitPurchasePrice)
            : null;
        const baseNote =
          !qtyError && row.uomCode !== row.baseUomCode
            ? orderedBaseNote(
                row.enteredQty,
                row.factor,
                row.roundArea,
                row.remainingQtyBase,
                baseUnitLabel || row.baseUomCode || '',
                row.isCarton ? row.factor : row.cartonSize,
                row.isCarton ? uomLabel : cartonUnitLabel,
              )
            : null;

        return (
          <article
            key={row.rowKey}
            className={`rounded-lg border border-border-divider p-3.5 space-y-3 ${
              !row.selected ? 'opacity-65 bg-bg-app' : 'bg-bg-card'
            }`}
          >
            {/* Header: checkbox + product spec */}
            <div className="flex items-start gap-2.5">
              <div className="pt-0.5 shrink-0">
                <Checkbox
                  aria-label={`Chọn mặt hàng ${row.productSku}`}
                  checked={row.selected}
                  disabled={locked || (!row.selected && row.remainingQtyBase === '0')}
                  onChange={(e) => onRowSelect(row.rowKey, e.target.checked)}
                />
              </div>
              <div className="min-w-0 flex-1">
                <ProductSpecificationCell
                  sku={row.productSku !== '—' ? row.productSku : productOpt?.sku}
                  name={row.productName !== '—' ? row.productName : productOpt?.name}
                  productSpec={
                    productOpt
                      ? {
                          sku: productOpt.sku,
                          name: productOpt.name,
                          lengthMm: productOpt.lengthMm,
                          widthMm: productOpt.widthMm,
                        }
                      : null
                  }
                />
              </div>
            </div>

            {/* Approved / Linked / Remaining summary */}
            <div className="rounded-md bg-bg-app border border-border-divider px-3 py-2 text-(length:--font-size-sm) tabular-nums space-y-0.5">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-text-secondary">Số lượng duyệt</span>
                <span className="font-semibold text-text-main">
                  {formatViQty(row.approvedSourceQty)} {sourceLabel}
                  {diffUnit && ` (${formatViQty(row.approvedQtyBase)} ${baseUnitLabel})`}
                </span>
              </div>
              {exactOrZero(row.linkedQtyBase).gt(0) && (
                <>
                  <div className="flex flex-wrap justify-between gap-2 text-text-secondary">
                    <span>Đã đặt</span>
                    <span>
                      {diffUnit
                        ? `${formatViQty(row.linkedSourceQty)} ${sourceLabel} (${formatViQty(row.linkedQtyBase)} ${baseUnitLabel})`
                        : `${formatViQty(row.linkedQtyBase)} ${baseLabel}`}
                    </span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="text-text-secondary">Còn lại</span>
                    <span
                      className={
                        row.remainingQtyBase !== '0'
                          ? 'font-semibold text-brand'
                          : 'font-medium text-text-secondary'
                      }
                    >
                      {row.remainingQtyBase !== '0'
                        ? diffUnit
                          ? `${formatViQty(row.remainingSourceQty)} ${sourceLabel} (${formatViQty(row.remainingQtyBase)} ${baseUnitLabel})`
                          : `${formatViQty(row.remainingQtyBase)} ${baseLabel}`
                        : 'Đã lập đủ PO'}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Order Unit + Quantity */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="block text-(length:--font-size-sm) font-medium text-text-secondary">
                  Đơn vị đặt
                </span>
                <FieldError error={orderUnitError} compact>
                  {(aria) => (
                    <Select
                      {...aria}
                      status={orderUnitError ? 'error' : undefined}
                      aria-label={`Đơn vị đặt ${row.productSku}`}
                      className="w-full"
                      value={row.uomCode}
                      options={unitSelectOptions}
                      loading={unitOptionsFetching}
                      disabled={!row.selected || locked}
                      onChange={(value) => onUnitChange(row, value)}
                    />
                  )}
                </FieldError>
              </div>

              <div className="space-y-1">
                <span className="block text-(length:--font-size-sm) font-medium text-text-secondary">
                  Số lượng đặt mua
                </span>
                <FieldError error={qtyError} compact>
                  {(aria) => (
                    <Input
                      {...aria}
                      aria-label={`Số lượng đặt mua ${row.productSku}`}
                      inputMode="decimal"
                      aria-describedby={aria['aria-describedby'] ?? hintId}
                      status={qtyError ? 'error' : undefined}
                      placeholder="Nhập SL..."
                      value={row.enteredQty}
                      disabled={locked || !row.selected || row.remainingQtyBase === '0'}
                      onChange={(e) => onQtyChange(row.rowKey, e.target.value)}
                      onBlur={() => onQtyBlur(row)}
                      className="w-full text-right font-medium tabular-nums"
                      suffix={
                        <span className="text-(length:--font-size-sm) text-text-secondary select-none">
                          {uomLabel}
                        </span>
                      }
                    />
                  )}
                </FieldError>
                {!qtyError && (
                  <div
                    id={hintId}
                    className="mt-1 text-(length:--font-size-sm) leading-normal text-text-secondary tabular-nums"
                  >
                    {row.remainingQtyBase === '0'
                      ? 'Đã lập đủ PO'
                      : quantityLimitText(limit, uomLabel)}
                  </div>
                )}
                {baseNote && (
                  <div className="mt-0.5 text-(length:--font-size-sm) text-status-info tabular-nums leading-normal">
                    {baseNote}
                  </div>
                )}
              </div>
            </div>

            {/* Unit Price */}
            <div className="space-y-1">
              <span className="block text-(length:--font-size-sm) font-medium text-text-secondary">
                Đơn giá
              </span>
              <PriceUnitInput
                price={row.unitPurchasePrice}
                priceUnitCode={priceUnit?.code}
                unitOptions={priceUnitsFor(row).map((unit) => ({
                  code: unit.code,
                  label: formatUomLabel(unit, '', lookupName),
                }))}
                priceAriaLabel={`Đơn giá mua ${row.productSku}`}
                unitAriaLabel={`Tính giá theo ${row.productSku}`}
                priceDisabled={!row.selected || !priceUnit || locked}
                unitDisabled={!row.selected || locked}
                loading={unitOptionsFetching}
                priceError={priceError}
                unitError={priceUnitError}
                compactErrors
                onPriceBlur={() => onPriceBlur(row)}
                onPriceChange={(val) => {
                  if (priceUnit) onPriceChange(row.rowKey, priceUnit.code, val);
                }}
                onPriceUnitChange={(value) => onPriceChange(row.rowKey, value, '')}
              />
              <FieldError error={amountError} compact />
              {!priceError && lineAmount !== null && (
                <div className="text-(length:--font-size-sm) text-text-secondary mt-1 tabular-nums">
                  {formatPricingQuantity(pricing)} {formatUomLabel(priceUnit, '', lookupName)} × {row.unitPurchasePrice}{' '}
                  = <strong className="font-semibold text-text-main">{lineAmount} VNĐ</strong>
                </div>
              )}
            </div>

            {/* Note */}
            <div className="space-y-1">
              <span className="block text-(length:--font-size-sm) font-medium text-text-secondary">
                Ghi chú
              </span>
              <FieldError error={noteError} compact>
                {(aria) => (
                  <Input
                    {...aria}
                    aria-label={`Ghi chú ${row.productSku}`}
                    status={noteError ? 'error' : undefined}
                    value={row.note}
                    maxLength={MAX_LINE_NOTE_LENGTH}
                    placeholder="VD: Lô TA2311..."
                    disabled={locked || !row.selected || row.remainingQtyBase === '0'}
                    onChange={(e) => onNoteChange(row.rowKey, e.target.value)}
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
