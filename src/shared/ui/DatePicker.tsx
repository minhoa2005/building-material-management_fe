import {
  DatePicker as AntDatePicker,
  type DatePickerProps as AntDatePickerProps,
  type GetRef,
  type TimeRangePickerProps,
} from 'antd';
import type { RangePickerProps as AntRangePickerProps } from 'antd/es/date-picker';
import clsx from 'clsx';
import dayjs, { type Dayjs } from 'dayjs';
import { forwardRef, useCallback, useMemo } from 'react';

export const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';

export type DateInputValue = Dayjs | string | Date | number | null | undefined;
export type DateRangeInputValue = readonly [DateInputValue, DateInputValue] | null | undefined;

type AntPickerRef = GetRef<typeof AntDatePicker>;
type AntRangePickerRef = GetRef<typeof AntDatePicker.RangePicker>;
type DisabledTimes = ReturnType<NonNullable<AntDatePickerProps['disabledTime']>>;

const VN_PARTS_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: VN_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

function instantToVnDayjs(instant: Date): Dayjs | null {
  if (Number.isNaN(instant.getTime())) return null;
  const parts = VN_PARTS_FORMATTER.formatToParts(instant);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  const year = pick('year');
  const month = pick('month');
  const day = pick('day');
  const rawHour = pick('hour');
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = pick('minute');
  const second = pick('second');
  const d = new Date(year, month - 1, day, hour, minute, second);
  const parsed = dayjs(d);
  return parsed.isValid() ? parsed : null;
}

function buildLocalDayjs(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): Dayjs | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
    return null;
  }
  const d = new Date(year, month - 1, day, hour, minute, second);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
    return null;
  }
  const parsed = dayjs(d);
  return parsed.isValid() ? parsed : null;
}

/** Current wall-clock time in Vietnam (`Asia/Ho_Chi_Minh`) as a Dayjs instance. */
export function vnNowDayjs(): Dayjs {
  return instantToVnDayjs(new Date()) ?? dayjs();
}

/**
 * Safely normalizes `Dayjs | string | Date | number` into a valid `Dayjs` in `Asia/Ho_Chi_Minh` wall-clock time.
 * Supports `YYYY-MM-DD`, `YYYY-MM`, `YYYY-MM-DDTHH:mm(:ss)?`, `D/M/YYYY`, `DD/MM/YYYY`, and zoned ISO strings.
 */
export function toDayjs(val: unknown): Dayjs | null {
  if (val === null || val === undefined || val === '') return null;
  if (dayjs.isDayjs(val)) return val.isValid() ? val : null;

  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;

    // Plain YYYY-MM-DD
    const ymdMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
    if (ymdMatch) {
      return buildLocalDayjs(Number(ymdMatch[1]), Number(ymdMatch[2]), Number(ymdMatch[3]));
    }

    // Plain YYYY-MM
    const ymMatch = /^(\d{4})-(\d{1,2})$/.exec(trimmed);
    if (ymMatch) {
      return buildLocalDayjs(Number(ymMatch[1]), Number(ymMatch[2]), 1);
    }

    // Plain local YYYY-MM-DDTHH:mm(:ss)? without timezone offset
    const localDtMatch =
      /^(\d{4})-(\d{1,2})-(\d{1,2})[T ](\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
    if (localDtMatch) {
      return buildLocalDayjs(
        Number(localDtMatch[1]),
        Number(localDtMatch[2]),
        Number(localDtMatch[3]),
        Number(localDtMatch[4]),
        Number(localDtMatch[5]),
        Number(localDtMatch[6] ?? 0),
      );
    }

    // Vietnamese D/M/YYYY or DD/MM/YYYY with optional HH:mm(:ss)?
    const dmyMatch =
      /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(trimmed);
    if (dmyMatch) {
      return buildLocalDayjs(
        Number(dmyMatch[3]),
        Number(dmyMatch[2]),
        Number(dmyMatch[1]),
        Number(dmyMatch[4] ?? 0),
        Number(dmyMatch[5] ?? 0),
        Number(dmyMatch[6] ?? 0),
      );
    }

    // Zoned ISO / RFC timestamp -> project instant to Asia/Ho_Chi_Minh
    const instant = new Date(trimmed);
    if (!Number.isNaN(instant.getTime())) {
      return instantToVnDayjs(instant);
    }

    const fallback = dayjs(trimmed);
    return fallback.isValid() ? fallback : null;
  }

  if (val instanceof Date) {
    return instantToVnDayjs(val);
  }

  if (typeof val === 'number' && Number.isFinite(val)) {
    return instantToVnDayjs(new Date(val));
  }

  return null;
}

/** Normalizes a two-element date tuple into `[Dayjs | null, Dayjs | null] | null`. */
export function toDayjsRange(val: unknown): [Dayjs | null, Dayjs | null] | null {
  if (!Array.isArray(val) || val.length < 2) return null;
  const start = toDayjs(val[0]);
  const end = toDayjs(val[1]);
  if (!start && !end) return null;
  return [start, end];
}

/** Formats a Dayjs value into a string using `formatStr` (returns `''` when null/invalid). */
export function fromDayjs(val: Dayjs | null | undefined, formatStr: string): string {
  return val && val.isValid() ? val.format(formatStr) : '';
}

/** Default Vietnamese quick-select presets for `DatePicker.RangePicker`. */
export const DEFAULT_RANGE_PRESETS: NonNullable<TimeRangePickerProps['presets']> = [
  {
    label: 'Hôm nay',
    value: () => {
      const now = vnNowDayjs();
      return [now.startOf('day'), now.endOf('day')];
    },
  },
  {
    label: '7 ngày qua',
    value: () => {
      const now = vnNowDayjs();
      return [now.subtract(6, 'day').startOf('day'), now.endOf('day')];
    },
  },
  {
    label: '30 ngày qua',
    value: () => {
      const now = vnNowDayjs();
      return [now.subtract(29, 'day').startOf('day'), now.endOf('day')];
    },
  },
  {
    label: 'Tháng này',
    value: () => {
      const now = vnNowDayjs();
      return [now.startOf('month'), now.endOf('day')];
    },
  },
  {
    label: 'Tháng trước',
    value: () => {
      const prev = vnNowDayjs().subtract(1, 'month');
      return [prev.startOf('month'), prev.endOf('month')];
    },
  },
];

function rangeInt(start: number, end: number): number[] {
  const result: number[] = [];
  for (let i = start; i <= end; i += 1) result.push(i);
  return result;
}

function mergeDisabledNumbers(a?: () => number[], b?: () => number[]): (() => number[]) | undefined {
  if (!a && !b) return undefined;
  return () => {
    const merged = new Set<number>([...(a?.() ?? []), ...(b?.() ?? [])]);
    return [...merged];
  };
}

function hasSecondsInShowTime(showTime: AntDatePickerProps['showTime'] | AntRangePickerProps['showTime']): boolean {
  if (typeof showTime === 'object' && showTime !== null && typeof showTime.format === 'string') {
    return showTime.format.includes('s');
  }
  return false;
}

function resolveDefaults(
  picker: AntDatePickerProps['picker'],
  showTime: AntDatePickerProps['showTime'] | AntRangePickerProps['showTime'],
): {
  displayFormat: string[];
  valueFormat: string;
  placeholder: string;
} {
  if (picker === 'month') {
    return {
      displayFormat: ['MM/YYYY', 'YYYY-MM'],
      valueFormat: 'YYYY-MM',
      placeholder: 'MM/YYYY',
    };
  }
  if (showTime) {
    if (hasSecondsInShowTime(showTime)) {
      return {
        displayFormat: ['DD/MM/YYYY HH:mm:ss', 'YYYY-MM-DDTHH:mm:ss'],
        valueFormat: 'YYYY-MM-DDTHH:mm:ss',
        placeholder: 'DD/MM/YYYY HH:mm:ss',
      };
    }
    return {
      displayFormat: ['DD/MM/YYYY HH:mm', 'YYYY-MM-DDTHH:mm', 'DD/MM/YYYY'],
      valueFormat: 'YYYY-MM-DDTHH:mm',
      placeholder: 'DD/MM/YYYY HH:mm',
    };
  }
  return {
    displayFormat: ['DD/MM/YYYY', 'D/M/YYYY', 'YYYY-MM-DD'],
    valueFormat: 'YYYY-MM-DD',
    placeholder: 'DD/MM/YYYY',
  };
}

function computeDisabledTimeBounds(
  current: Dayjs,
  minBound: Dayjs | null,
  maxBound: Dayjs | null,
): DisabledTimes {
  const disabledHoursSet = new Set<number>();
  if (minBound && current.isSame(minBound, 'day')) {
    rangeInt(0, minBound.hour() - 1).forEach((h) => disabledHoursSet.add(h));
  }
  if (maxBound && current.isSame(maxBound, 'day')) {
    rangeInt(maxBound.hour() + 1, 23).forEach((h) => disabledHoursSet.add(h));
  }

  return {
    disabledHours: () => [...disabledHoursSet],
    disabledMinutes: (selectedHour: number) => {
      const mins = new Set<number>();
      if (minBound && current.isSame(minBound, 'day') && selectedHour === minBound.hour()) {
        rangeInt(0, minBound.minute() - 1).forEach((m) => mins.add(m));
      }
      if (maxBound && current.isSame(maxBound, 'day') && selectedHour === maxBound.hour()) {
        rangeInt(maxBound.minute() + 1, 59).forEach((m) => mins.add(m));
      }
      return [...mins];
    },
    disabledSeconds: (selectedHour: number, selectedMinute: number) => {
      const secs = new Set<number>();
      if (
        minBound &&
        current.isSame(minBound, 'day') &&
        selectedHour === minBound.hour() &&
        selectedMinute === minBound.minute()
      ) {
        rangeInt(0, minBound.second() - 1).forEach((s) => secs.add(s));
      }
      if (
        maxBound &&
        current.isSame(maxBound, 'day') &&
        selectedHour === maxBound.hour() &&
        selectedMinute === maxBound.minute()
      ) {
        rangeInt(maxBound.second() + 1, 59).forEach((s) => secs.add(s));
      }
      return [...secs];
    },
  };
}

export interface DatePickerProps
  extends Omit<
    AntDatePickerProps,
    'value' | 'defaultValue' | 'minDate' | 'maxDate' | 'onChange' | 'multiple'
  > {
  value?: DateInputValue;
  defaultValue?: DateInputValue;
  /** Minimum selectable date/month (`Dayjs | string | Date`). */
  minDate?: DateInputValue;
  /** Maximum selectable date/month (`Dayjs | string | Date`). */
  maxDate?: DateInputValue;
  /** Disables dates/times strictly after `vnNowDayjs()`. */
  disableFuture?: boolean;
  /** String format emitted by `onValueChange` (defaults to `YYYY-MM-DD`, `YYYY-MM`, or `YYYY-MM-DDTHH:mm(:ss)`). */
  valueFormat?: string;
  /** Emits formatted string as the first arg of `onChange` instead of `Dayjs`. */
  stringMode?: boolean;
  onChange?: (value: Dayjs | string | null, dateString: string | null) => void;
  /** Convenience callback receiving the formatted string (empty string when cleared) and the `Dayjs` object. */
  onValueChange?: (value: string, date: Dayjs | null) => void;
}

export interface RangePickerProps
  extends Omit<
    AntRangePickerProps,
    'value' | 'defaultValue' | 'minDate' | 'maxDate' | 'onChange' | 'presets'
  > {
  value?: DateRangeInputValue;
  defaultValue?: DateRangeInputValue;
  minDate?: DateInputValue;
  maxDate?: DateInputValue;
  disableFuture?: boolean;
  valueFormat?: string;
  /** Pass `false` to hide the default Vietnamese quick-select presets. */
  presets?: AntRangePickerProps['presets'] | false;
  onChange?: AntRangePickerProps['onChange'];
  onValueChange?: (values: [string, string], dates: [Dayjs | null, Dayjs | null] | null) => void;
}

const InternalDatePicker = forwardRef<AntPickerRef, DatePickerProps>(
  (
    {
      value,
      defaultValue,
      minDate,
      maxDate,
      disableFuture = false,
      picker,
      showTime,
      format,
      placeholder,
      valueFormat,
      stringMode = false,
      disabledDate,
      disabledTime,
      allowClear = true,
      className,
      onChange,
      onValueChange,
      ...rest
    },
    ref,
  ) => {
    const defaults = useMemo(() => resolveDefaults(picker, showTime), [picker, showTime]);
    const effectiveFormat = format ?? defaults.displayFormat;
    const effectivePlaceholder = placeholder ?? defaults.placeholder;
    const effectiveValueFormat = valueFormat ?? defaults.valueFormat;

    const parsedValue = useMemo(() => toDayjs(value), [value]);
    const parsedDefaultValue = useMemo(() => toDayjs(defaultValue) ?? undefined, [defaultValue]);
    const parsedMin = useMemo(() => toDayjs(minDate), [minDate]);
    const parsedMax = useMemo(() => toDayjs(maxDate), [maxDate]);
    const unit = picker === 'month' ? 'month' : 'day';

    const mergedDisabledDate = useCallback<NonNullable<AntDatePickerProps['disabledDate']>>(
      (current, info) => {
        if (parsedMin && current.isBefore(parsedMin, unit)) return true;
        const effectiveMax = disableFuture
          ? parsedMax && parsedMax.isBefore(vnNowDayjs())
            ? parsedMax
            : vnNowDayjs()
          : parsedMax;
        if (effectiveMax && current.isAfter(effectiveMax, unit)) return true;
        return disabledDate ? disabledDate(current, info) : false;
      },
      [parsedMin, parsedMax, disableFuture, unit, disabledDate],
    );

    const hasBounds = Boolean(parsedMin || parsedMax || disableFuture);
    const mergedDisabledTime = useMemo<AntDatePickerProps['disabledTime']>(() => {
      if (!showTime || (!hasBounds && !disabledTime)) return disabledTime;
      return (current) => {
        const callerTimes = disabledTime?.(current) ?? {};
        if (!current) return callerTimes;
        const effectiveMax = disableFuture
          ? parsedMax && parsedMax.isBefore(vnNowDayjs())
            ? parsedMax
            : vnNowDayjs()
          : parsedMax;
        const boundTimes = computeDisabledTimeBounds(current, parsedMin, effectiveMax);
        return {
          disabledHours: mergeDisabledNumbers(boundTimes.disabledHours, callerTimes.disabledHours),
          disabledMinutes: (hour: number) => [
            ...new Set([
              ...(boundTimes.disabledMinutes?.(hour) ?? []),
              ...(callerTimes.disabledMinutes?.(hour) ?? []),
            ]),
          ],
          disabledSeconds: (hour: number, minute: number) => [
            ...new Set([
              ...(boundTimes.disabledSeconds?.(hour, minute) ?? []),
              ...(callerTimes.disabledSeconds?.(hour, minute) ?? []),
            ]),
          ],
        };
      };
    }, [showTime, hasBounds, disabledTime, parsedMin, parsedMax, disableFuture]);

    const handleChange: AntDatePickerProps['onChange'] = (date, dateString) => {
      const validDate = date && dayjs.isDayjs(date) && date.isValid() ? date : null;
      const formattedValue = fromDayjs(validDate, effectiveValueFormat);
      const displayStr = Array.isArray(dateString) ? (dateString[0] ?? '') : (dateString ?? '');
      onValueChange?.(formattedValue, validDate);
      if (onChange) {
        onChange(stringMode ? (formattedValue || null) : validDate, displayStr || null);
      }
    };

    return (
      <AntDatePicker
        ref={ref}
        picker={picker}
        showTime={showTime}
        format={effectiveFormat}
        placeholder={effectivePlaceholder}
        allowClear={allowClear}
        value={value === undefined ? undefined : parsedValue}
        defaultValue={parsedDefaultValue}
        disabledDate={hasBounds || disabledDate ? mergedDisabledDate : undefined}
        disabledTime={mergedDisabledTime}
        onChange={handleChange}
        className={clsx(className)}
        {...rest}
      />
    );
  },
);

InternalDatePicker.displayName = 'DatePicker';

const InternalRangePicker = forwardRef<AntRangePickerRef, RangePickerProps>(
  (
    {
      value,
      defaultValue,
      minDate,
      maxDate,
      disableFuture = false,
      picker,
      showTime,
      format,
      placeholder,
      valueFormat,
      presets,
      disabledDate,
      allowClear = true,
      allowEmpty = [true, true],
      className,
      onChange,
      onValueChange,
      ...rest
    },
    ref,
  ) => {
    const defaults = useMemo(() => resolveDefaults(picker, showTime), [picker, showTime]);
    const effectiveFormat = format ?? defaults.displayFormat;
    const effectiveValueFormat = valueFormat ?? defaults.valueFormat;
    const effectivePlaceholder: [string, string] =
      placeholder ?? (picker === 'month' ? ['Từ tháng', 'Đến tháng'] : ['Từ ngày', 'Đến ngày']);

    const parsedValue = useMemo(() => toDayjsRange(value), [value]);
    const parsedDefaultValue = useMemo(() => toDayjsRange(defaultValue) ?? undefined, [defaultValue]);
    const parsedMin = useMemo(() => toDayjs(minDate), [minDate]);
    const parsedMax = useMemo(() => toDayjs(maxDate), [maxDate]);
    const unit = picker === 'month' ? 'month' : 'day';

    const effectivePresets = useMemo(() => {
      if (presets === false) return undefined;
      if (presets !== undefined) return presets;
      return !picker || picker === 'date' ? DEFAULT_RANGE_PRESETS : undefined;
    }, [presets, picker]);

    const hasBounds = Boolean(parsedMin || parsedMax || disableFuture);
    const mergedDisabledDate = useCallback<NonNullable<AntRangePickerProps['disabledDate']>>(
      (current, info) => {
        if (parsedMin && current.isBefore(parsedMin, unit)) return true;
        const effectiveMax = disableFuture
          ? parsedMax && parsedMax.isBefore(vnNowDayjs())
            ? parsedMax
            : vnNowDayjs()
          : parsedMax;
        if (effectiveMax && current.isAfter(effectiveMax, unit)) return true;
        return disabledDate ? disabledDate(current, info) : false;
      },
      [parsedMin, parsedMax, disableFuture, unit, disabledDate],
    );

    const handleChange: AntRangePickerProps['onChange'] = (dates, dateStrings) => {
      const start = dates?.[0] && dates[0].isValid() ? dates[0] : null;
      const end = dates?.[1] && dates[1].isValid() ? dates[1] : null;
      const nextPair: [Dayjs | null, Dayjs | null] | null = start || end ? [start, end] : null;
      onValueChange?.(
        [fromDayjs(start, effectiveValueFormat), fromDayjs(end, effectiveValueFormat)],
        nextPair,
      );
      onChange?.(dates, dateStrings);
    };

    return (
      <AntDatePicker.RangePicker
        ref={ref}
        picker={picker}
        showTime={showTime}
        format={effectiveFormat}
        placeholder={effectivePlaceholder}
        allowClear={allowClear}
        allowEmpty={allowEmpty}
        presets={effectivePresets}
        value={value === undefined ? undefined : parsedValue}
        defaultValue={parsedDefaultValue}
        disabledDate={hasBounds || disabledDate ? mergedDisabledDate : undefined}
        onChange={handleChange}
        className={clsx(className)}
        {...rest}
      />
    );
  },
);

InternalRangePicker.displayName = 'DatePicker.RangePicker';

type CompoundedDatePicker = typeof InternalDatePicker & {
  RangePicker: typeof InternalRangePicker;
};

/**
 * Standard date/time picker (`DD/MM/YYYY`, `Asia/Ho_Chi_Minh` timezone).
 * Supports string values (`YYYY-MM-DD`, `YYYY-MM`, ISO) and `Dayjs`, `minDate`/`maxDate`/`disableFuture`,
 * `showTime`, `picker="month"`, and `DatePicker.RangePicker` with Vietnamese presets.
 */
export const DatePicker: CompoundedDatePicker = Object.assign(InternalDatePicker, {
  RangePicker: InternalRangePicker,
});
