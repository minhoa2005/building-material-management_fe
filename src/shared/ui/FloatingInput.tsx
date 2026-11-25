import { CloseCircleFilled, InfoCircleOutlined } from '@ant-design/icons';
import {
  DatePicker,
  Input,
  InputNumber,
  Select,
  TimePicker,
  Tooltip,
  TreeSelect,
  type DatePickerProps,
  type InputNumberProps,
  type InputProps,
  type SelectProps,
  type TimePickerProps,
  type TreeSelectProps,
} from 'antd';
import type { RangePickerProps } from 'antd/es/date-picker';
import type { TextAreaProps } from 'antd/es/input';
import clsx from 'clsx';
import dayjs, { type Dayjs } from 'dayjs';
import { useId, useMemo, type CSSProperties, type FC, type ReactNode } from 'react';

const CLEAR_ICON = (
  <CloseCircleFilled
    tabIndex={-1}
    aria-hidden="true"
    onMouseDown={(e) => e.preventDefault()}
    className="text-text-muted hover:text-text-secondary cursor-pointer"
  />
);

// `value`/`defaultValue`/`onChange` stay untyped (`any`) on purpose:
// this component multiplexes several unrelated AntD controls
// (Input/InputNumber/DatePicker/Select/TreeSelect...) behind one `type` prop,
// each with an incompatible value/onChange shape. A shared type across all of
// them would be `any` in disguise while forcing every caller to cast; a
// documented escape hatch here is more honest, per docs/CONVENTIONS.md §3.

function toDayjs(val: unknown): Dayjs | null {
  if (!val) return null;
  if (dayjs.isDayjs(val)) return val.isValid() ? val : null;
  if (typeof val === 'string') {
    let parsed = dayjs(val);
    if (!parsed.isValid() && val.includes('/')) {
      const parts = val.split(/[\s/:]+/);
      if (parts.length >= 3) {
        parsed = dayjs(`${parts[2]}-${parts[1]}-${parts[0]}`);
      }
    }
    return parsed.isValid() ? parsed : null;
  }
  if (val instanceof Date || typeof val === 'number') {
    const parsed = dayjs(val);
    return parsed.isValid() ? parsed : null;
  }
  return null;
}

/**
 * Các loại điều khiển nhập liệu hỗ trợ trong FloatingInput:
 * - text, password, number, textarea
 * - date, date-range, time
 * - select, tree-select
 */
export type FloatingInputType =
  | 'text'
  | 'password'
  | 'number'
  | 'textarea'
  | 'date'
  | 'date-range'
  | 'time'
  | 'select'
  | 'tree-select';

/**
 * Kích cỡ ô nhập nhãn nổi (small, middle, large).
 */
export type FloatingInputSize = 'small' | 'middle' | 'large';

const SIZE_CLASSES: Record<FloatingInputSize, string> = {
  small: 'h-[40px] min-h-[40px] max-h-[40px] text-xs px-3 py-0.5',
  middle: 'h-[40px] min-h-[40px] max-h-[40px] text-sm px-3 py-0.5',
  large: 'h-[40px] min-h-[40px] max-h-[40px] text-base px-4 py-1',
};

const DEFAULT_RANGE_PLACEHOLDER: [string, string] = ['Từ ngày', 'Đến ngày'];
const DEFAULT_LABEL_STYLE: CSSProperties = {
  top: '-8px',
  backgroundColor: 'var(--color-input-label-bg, var(--color-bg-card, #ffffff))',
};

/**
 * Props của component FloatingInput.
 * Hỗ trợ nhãn nổi (label), tooltip hướng dẫn, helperText, thông báo lỗi (error), trạng thái status, cùng props riêng cho từng loại control.
 */
export interface FloatingInputProps {
  type?: FloatingInputType;
  label?: ReactNode;
  required?: boolean;
  tooltip?: ReactNode;
  helperText?: ReactNode;
  error?: ReactNode;
  status?: 'error' | 'warning';
  disabled?: boolean;
  size?: FloatingInputSize;
  className?: string;
  containerClassName?: string;
  labelClassName?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  value?: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  defaultValue?: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onChange?: any;
  placeholder?: string;
  allowClear?: boolean;
  prefix?: ReactNode;
  suffix?: ReactNode;
  options?: SelectProps['options'];
  treeData?: TreeSelectProps['treeData'];
  showSearch?: boolean;
  mode?: SelectProps['mode'];
  format?: string;
  disabledDate?: DatePickerProps['disabledDate'];
  min?: number;
  max?: number;
  step?: number;
  rows?: number;
  maxLength?: number;
  inputProps?: InputProps;
  numberProps?: InputNumberProps;
  textAreaProps?: TextAreaProps;
  dateProps?: DatePickerProps;
  rangeProps?: RangePickerProps;
  timeProps?: TimePickerProps;
  selectProps?: SelectProps;
  treeSelectProps?: TreeSelectProps;
}

/**
 * Ô nhập liệu đa năng có nhãn nổi (Floating Label Input):
 * Hỗ trợ floating label thu nhỏ lên viền trên khi focus/có giá trị.
 * Tích hợp đa dạng loại control (văn bản, số, ngày tháng, khoảng ngày, giờ, select dropdown, tree select).
 */
export const FloatingInput: FC<FloatingInputProps> = ({
  type = 'text',
  label,
  required = false,
  tooltip,
  helperText,
  error,
  status,
  disabled = false,
  size = 'middle',
  className,
  containerClassName,
  labelClassName,
  value,
  defaultValue,
  onChange,
  placeholder,
  allowClear = true,
  prefix,
  suffix,
  options,
  treeData,
  showSearch,
  mode,
  format,
  disabledDate,
  min,
  max,
  step,
  rows = 3,
  maxLength,
  inputProps,
  numberProps,
  textAreaProps,
  dateProps,
  rangeProps,
  timeProps,
  selectProps,
  treeSelectProps,
}) => {
  const generatedId = useId();
  const isError = Boolean(error) || status === 'error';
  const isWarning = status === 'warning' && !isError;

  const rangePlaceholder: [string, string] = useMemo(
    () => (placeholder ? [placeholder, placeholder] : DEFAULT_RANGE_PLACEHOLDER),
    [placeholder],
  );

  const clearProp = allowClear ? { clearIcon: CLEAR_ICON } : false;

  const renderControl = (): ReactNode => {
    switch (type) {
      case 'password':
        return (
          <Input.Password
            id={generatedId}
            value={value}
            defaultValue={defaultValue}
            onChange={onChange}
            placeholder={placeholder}
            disabled={disabled}
            allowClear={clearProp}
            prefix={prefix}
            suffix={suffix}
            maxLength={maxLength}
            variant="borderless"
            {...inputProps}
            className={clsx(
              'bg-transparent! p-0! border-none! shadow-none! w-full',
              inputProps?.className,
            )}
          />
        );

      case 'number':
        return (
          <InputNumber
            id={generatedId}
            value={value}
            defaultValue={defaultValue}
            onChange={onChange}
            placeholder={placeholder}
            disabled={disabled}
            min={min}
            max={max}
            step={step}
            prefix={prefix}
            variant="borderless"
            {...numberProps}
            className={clsx(
              'h-full! bg-transparent! p-0! border-none! shadow-none! w-full',
              numberProps?.className,
            )}
          />
        );

      case 'textarea':
        return (
          <Input.TextArea
            id={generatedId}
            value={value}
            defaultValue={defaultValue}
            onChange={onChange}
            placeholder={placeholder}
            disabled={disabled}
            allowClear={clearProp}
            rows={rows}
            maxLength={maxLength}
            variant="borderless"
            {...textAreaProps}
            className={clsx(
              'bg-transparent! p-0! border-none! shadow-none! w-full resize-y',
              textAreaProps?.className,
            )}
          />
        );

      case 'date': {
        const safeValue = toDayjs(value);
        const safeDefault = toDayjs(defaultValue);
        return (
          <DatePicker
            id={generatedId}
            value={safeValue}
            defaultValue={safeDefault ?? undefined}
            onChange={onChange}
            placeholder={placeholder ?? 'DD/MM/YYYY'}
            format={format ?? 'DD/MM/YYYY'}
            disabled={disabled}
            allowClear={clearProp}
            disabledDate={disabledDate}
            variant="borderless"
            {...dateProps}
            className={clsx(
              'bg-transparent! p-0! border-none! shadow-none! w-full',
              dateProps?.className,
            )}
          />
        );
      }

      case 'date-range':
        return (
          <DatePicker.RangePicker
            id={generatedId}
            value={value}
            defaultValue={defaultValue}
            onChange={onChange}
            placeholder={rangePlaceholder}
            format={format ?? 'DD/MM/YYYY'}
            disabled={disabled}
            allowClear={clearProp}
            disabledDate={disabledDate}
            variant="borderless"
            {...rangeProps}
            className={clsx(
              'bg-transparent! p-0! border-none! shadow-none! w-full',
              rangeProps?.className,
            )}
          />
        );

      case 'time':
        return (
          <TimePicker
            id={generatedId}
            value={value}
            defaultValue={defaultValue}
            onChange={onChange}
            placeholder={placeholder ?? 'HH:mm'}
            format={format ?? 'HH:mm'}
            disabled={disabled}
            allowClear={clearProp}
            variant="borderless"
            {...timeProps}
            className={clsx(
              'bg-transparent! p-0! border-none! shadow-none! w-full',
              timeProps?.className,
            )}
          />
        );

      case 'select':
        return (
          <Select
            id={generatedId}
            value={value}
            defaultValue={defaultValue}
            onChange={onChange}
            placeholder={placeholder}
            disabled={disabled}
            allowClear={clearProp}
            options={options}
            showSearch={showSearch}
            mode={mode}
            suffixIcon={suffix}
            variant="borderless"
            {...selectProps}
            className={clsx(
              'bg-transparent! p-0! border-none! shadow-none! w-full',
              selectProps?.className,
            )}
          />
        );

      case 'tree-select':
        return (
          <TreeSelect
            id={generatedId}
            value={value}
            defaultValue={defaultValue}
            onChange={onChange}
            placeholder={placeholder}
            disabled={disabled}
            allowClear={clearProp}
            treeData={treeData}
            showSearch={showSearch}
            variant="borderless"
            {...treeSelectProps}
            className={clsx(
              'bg-transparent! p-0! border-none! shadow-none! w-full',
              treeSelectProps?.className,
            )}
          />
        );

      case 'text':
      default:
        return (
          <Input
            id={generatedId}
            type="text"
            value={value}
            defaultValue={defaultValue}
            onChange={onChange}
            placeholder={placeholder}
            disabled={disabled}
            allowClear={clearProp}
            prefix={prefix}
            suffix={suffix}
            maxLength={maxLength}
            variant="borderless"
            {...inputProps}
            className={clsx(
              'bg-transparent! p-0! border-none! shadow-none! w-full',
              inputProps?.className,
            )}
          />
        );
    }
  };

  return (
    <div className={clsx('flex w-full flex-col', className)}>
      <div
        className={clsx(
          'relative box-border flex w-full items-center rounded-md border transition-colors duration-200',
          type === 'textarea'
            ? 'h-auto! max-h-none! min-h-12.5! items-start px-3 pt-2'
            : mode === 'multiple' || mode === 'tags'
              ? 'h-auto! max-h-none! min-h-10! items-center px-3 py-1'
              : SIZE_CLASSES[size],
          disabled
            ? 'cursor-not-allowed border-border-standard bg-bg-surface text-text-muted'
            : isError
              ? 'border-status-danger bg-bg-card focus-within:border-status-danger focus-within:shadow-[0_0_0_2px_var(--color-input-shadow-error)]'
              : isWarning
                ? 'border-status-warning bg-bg-card focus-within:border-status-warning focus-within:shadow-[0_0_0_2px_var(--color-input-shadow-warning)]'
                : 'border-border-standard bg-bg-card hover:border-brand! focus-within:border-brand! focus-within:shadow-[0_0_0_2px_var(--color-input-shadow-focus)]',
          containerClassName,
        )}
      >
        {label ? (
          <label
            htmlFor={generatedId}
            style={DEFAULT_LABEL_STYLE}
            className={clsx(
              'pointer-events-none absolute left-2.5 z-10 flex select-none items-center gap-1 px-1 text-(length:--font-size-sm) font-semibold leading-none transition-colors duration-150',
              disabled
                ? 'text-text-muted'
                : isError
                  ? 'text-status-danger'
                  : isWarning
                    ? 'text-status-warning'
                    : 'text-text-secondary',
              labelClassName,
            )}
          >
            <span>{label}</span>
            {required ? <span className="font-bold text-status-danger">*</span> : null}
            {tooltip ? (
              <Tooltip title={tooltip}>
                <InfoCircleOutlined className="cursor-help text-(length:--font-size-sm) text-text-muted" />
              </Tooltip>
            ) : null}
          </label>
        ) : null}

        <div className="floating-input-control flex w-full min-w-0 flex-1 items-center">
          {renderControl()}
        </div>
      </div>

      {isError && typeof error === 'string' ? (
        <span className="mt-1 pl-1 text-(length:--font-size-sm) font-normal leading-tight text-status-danger">
          {error}
        </span>
      ) : null}
      {!isError && helperText ? (
        <span className="mt-1 pl-1 text-(length:--font-size-sm) font-normal leading-tight text-text-muted">
          {helperText}
        </span>
      ) : null}
    </div>
  );
};
