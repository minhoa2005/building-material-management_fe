import React from 'react';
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
  onPriceChange,
  onPriceUnitChange,
}) => {
  const selectOptions = unitOptions.map((unit) => ({
    value: unit.code,
    label: unit.label,
  }));

  return (
    <Space.Compact className="w-full">
      <Input
        aria-label={priceAriaLabel}
        inputMode="decimal"
        placeholder="Nhập giá..."
        status={priceStatus}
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
        status={unitStatus}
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
  );
};
