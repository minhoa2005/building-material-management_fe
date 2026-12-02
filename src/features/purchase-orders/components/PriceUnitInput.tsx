import React from 'react';
import { useId } from 'react';
import { FieldError } from '@shared/components/FieldError';
import { Input, Select, Space } from '@shared/ui';

export interface PriceUnitOption {
  code: string;
  label: string;
}

export interface PriceUnitInputProps {
  /** Raw decimal string for unit purchase price (without thousand commas). */
  price: string;
  /** Currently selected price unit code, if any. */
  priceUnitCode?: string;
  /** Available price units for the product. */
  unitOptions: PriceUnitOption[];
  priceAriaLabel: string;
  unitAriaLabel: string;
  priceDisabled?: boolean;
  unitDisabled?: boolean;
  loading?: boolean;
  priceStatus?: 'error' | 'warning';
  unitStatus?: 'error' | 'warning';
  priceError?: string;
  unitError?: string;
  compactErrors?: boolean;
  onPriceChange: (rawValue: string) => void;
  onPriceUnitChange: (unitCode: string) => void;
}

function formatPriceWithCommas(raw: string): string {
  return raw.replace(/^(\d+)/, (digits) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ','));
}

/**
 * Combined unit-price input with an inline right-attached price-unit selector (`VNĐ/<unit>`).
 */
export const PriceUnitInput: React.FC<PriceUnitInputProps> = ({
  price,
  priceUnitCode,
  unitOptions,
  priceAriaLabel,
  unitAriaLabel,
  priceDisabled,
  unitDisabled,
  loading,
  priceStatus,
  unitStatus,
  priceError,
  unitError,
  compactErrors,
  onPriceChange,
  onPriceUnitChange,
}) => {
  const priceId = useId();
  const unitId = useId();
  const selectOptions = unitOptions.map((unit) => ({
    value: unit.code,
    label: unit.label,
  }));

  return (
    <div data-invalid-field={priceError || unitError ? "" : undefined}>
    <Space.Compact className="w-full">
      <Input
        aria-label={priceAriaLabel}
        inputMode="decimal"
        placeholder="Nhập giá..."
        status={priceError ? "error" : priceStatus}
        aria-invalid={Boolean(priceError) || undefined}
        aria-describedby={priceError ? priceId : undefined}
        value={formatPriceWithCommas(price)}
        disabled={priceDisabled}
        onChange={(e) => onPriceChange(e.target.value.replace(/,/g, ''))}
        className="min-w-0 flex-1 text-right font-medium tabular-nums"
      />
      <Select
        aria-label={unitAriaLabel}
        value={priceUnitCode}
        placeholder={
          <span className="text-(length:--font-size-sm) text-text-secondary select-none">
            VNĐ/Đơn vị
          </span>
        }
        options={selectOptions}
        loading={loading}
        disabled={unitDisabled}
        status={unitError ? "error" : unitStatus}
        aria-invalid={Boolean(unitError) || undefined}
        aria-describedby={unitError ? unitId : undefined}
        popupMatchSelectWidth={false}
        placement="bottomRight"
        labelRender={({ label, value }) => (
          <span className="text-(length:--font-size-sm) font-medium text-text-secondary select-none">
            VNĐ/{label ?? value}
          </span>
        )}
        onChange={onPriceUnitChange}
        className="shrink-0 min-w-28"
      />
    </Space.Compact>
    {compactErrors ? (
      <>
        {priceError && <span id={priceId} className="sr-only">{priceError}</span>}
        {unitError && <span id={unitId} className="sr-only">{unitError}</span>}
        <FieldError error={[priceError, unitError].filter(Boolean).join(" ")} compact />
      </>
    ) : (
      <>
        {priceError && <p id={priceId} className="mt-1 text-sm text-status-danger" role="alert">{priceError}</p>}
        {unitError && <p id={unitId} className="mt-1 text-sm text-status-danger" role="alert">{unitError}</p>}
      </>
    )}
    </div>
  );
};
