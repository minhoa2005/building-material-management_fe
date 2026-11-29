import clsx from 'clsx';
import type { ReactNode } from 'react';
import { Button } from './Button';

export interface ChoiceOption<T extends string> {
  value: T;
  label: ReactNode;
}

export interface ChoiceInputProps<T extends string> {
  label: ReactNode;
  options: ChoiceOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/**
 * Khung input 40px chứa group button (quy ước UI #2): nhãn bên trái, các lựa chọn
 * nằm trong cùng viền; lựa chọn đang chọn bị `disabled`. Sử dụng Button component chuẩn hóa.
 */
export function ChoiceInput<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: ChoiceInputProps<T>): ReactNode {
  return (
    <div
      role="group"
      aria-label={typeof label === 'string' ? label : undefined}
      className={clsx(
        'flex h-10 items-center gap-1 rounded-md border border-border-standard bg-bg-card pl-3 pr-1',
        className,
      )}
    >
      <span className="flex-1 truncate text-(length:--font-size-md) text-text-secondary">{label}</span>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Button
            key={option.value}
            size="sm"
            variant={active ? 'primary' : 'ghost'}
            disabled={active}
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={clsx(
              'h-8! rounded-md px-3! text-(length:--font-size-md) font-semibold border-0 shadow-none',
              active
                ? 'bg-btn-primary-bg! text-btn-primary-text! cursor-default'
                : 'bg-transparent! text-text-secondary! hover:bg-btn-secondary-bg! hover:text-btn-secondary-text! cursor-pointer',
            )}
          >
            {option.label}
          </Button>
        );
      })}
    </div>
  );
}
