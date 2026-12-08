import React, { useId, useLayoutEffect, useRef } from 'react';
import { FieldError } from '@shared/components/FieldError';
import { Input, Select, Space, type InputRef } from '@shared/ui';

export function formatPriceDisplay(raw: string): string {
  if (!raw) return '';
  const match = /^(\d+)(?:\.(\d*))?$/.exec(raw);
  if (!match) return raw;
  const [, whole, fraction] = match;
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return raw.includes('.') ? `${grouped},${fraction ?? ''}` : grouped;
}

export function parsePriceInput(display: string): string {
  const stripped = display.replace(/[\s.]/g, '');
  if (!stripped) return '';
  if (/^\d+(?:,\d*)?$/.test(stripped)) {
    return stripped.replace(',', '.');
  }
  return stripped;
}

export interface PriceUnitOption {
  code: string;
  label: string;
}

export interface PriceUnitInputProps {
  /** Raw text currently entered for the unit purchase price. */
  price: string;
  /** Currently selected price unit code, if any. */
  priceUnitCode?: string;
  /** Available price units for the product. */
  unitOptions: PriceUnitOption[];
  priceAriaLabel: string;
  unitAriaLabel: string;
  priceRole?: React.AriaRole;
  priceDisabled?: boolean;
  unitDisabled?: boolean;
  loading?: boolean;
  priceStatus?: 'error' | 'warning';
  unitStatus?: 'error' | 'warning';
  priceError?: string;
  unitError?: string;
  compactErrors?: boolean;
  onPriceBlur: () => void;
  onPriceChange: (rawValue: string) => void;
  onPriceUnitChange: (unitCode: string) => void;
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
  priceRole,
  priceDisabled,
  unitDisabled,
  loading,
  priceStatus,
  unitStatus,
  priceError,
  unitError,
  compactErrors,
  onPriceBlur,
  onPriceChange,
  onPriceUnitChange,
}) => {
  const priceId = useId();
  const unitId = useId();
  const inputRef = useRef<InputRef>(null);
  const pendingCaretTokens = useRef<number | null>(null);
  const displayValue = formatPriceDisplay(price);

  useLayoutEffect(() => {
    const targetTokens = pendingCaretTokens.current;
    if (targetTokens === null) return;
    pendingCaretTokens.current = null;
    const el = inputRef.current?.input;
    if (!el || document.activeElement !== el) return;
    let seen = 0;
    let pos = 0;
    while (pos < displayValue.length && seen < targetTokens) {
      const ch = displayValue[pos];
      if (ch !== '.' && ch !== ' ') seen += 1;
      pos += 1;
    }
    el.setSelectionRange(pos, pos);
  }, [displayValue]);

  const selectOptions = unitOptions.map((unit) => ({
    value: unit.code,
    label: unit.label,
  }));

  return (
    <div data-invalid-field={priceError || unitError ? "" : undefined}>
    <Space.Compact className="w-full">
      <Input
        ref={inputRef}
        aria-label={priceAriaLabel}
        role={priceRole}
        inputMode="decimal"
        placeholder="Nhập giá..."
        status={priceError ? "error" : priceStatus}
        aria-invalid={Boolean(priceError) || undefined}
        aria-describedby={priceError ? priceId : undefined}
        value={displayValue}
        disabled={priceDisabled}
        onChange={(e) => {
          const selectionStart = e.target.selectionStart;
          if (selectionStart !== null) {
            let count = 0;
            for (let i = 0; i < selectionStart; i += 1) {
              const ch = e.target.value[i];
              if (ch !== '.' && ch !== ' ') count += 1;
            }
            pendingCaretTokens.current = count;
          }
          onPriceChange(parsePriceInput(e.target.value));
        }}
        onBlur={onPriceBlur}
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
        className="shrink-0 min-w-24 sm:min-w-28"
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
