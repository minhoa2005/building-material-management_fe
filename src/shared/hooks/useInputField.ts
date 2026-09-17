import type { ChangeEvent, Dispatch, SetStateAction } from 'react';
import { useCallback, useState } from 'react';

/**
 * Event type supported by handleInputValue:
 * - Native React ChangeEvent (input, textarea, select)
 * - Synthetic/custom event objects containing a `target`
 * - Direct value of type T (e.g. Ant Design components like InputNumber, Select, Switch)
 * - Functional updater `(prev: T) => T`
 */
export type InputChangeEvent<T> =
  | ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  | {
      target: {
        value?: unknown;
        checked?: boolean;
        type?: string;
        valueAsNumber?: number;
      };
    }
  | SetStateAction<T>;

export type UseInputFieldTuple<T> = [
  value: T,
  setValue: Dispatch<SetStateAction<T>>,
  handleInputValue: (e?: InputChangeEvent<T>) => void,
];

export type UseInputFieldResult<T> = UseInputFieldTuple<T> & {
  value: T;
  setValue: Dispatch<SetStateAction<T>>;
  handleInputValue: (e?: InputChangeEvent<T>) => void;
};

const isEventObject = (
  e: unknown,
): e is {
  target: {
    value?: unknown;
    checked?: boolean;
    type?: string;
    valueAsNumber?: number;
  };
} => {
  return (
    typeof e === 'object' &&
    e !== null &&
    'target' in e &&
    typeof (e as { target: unknown }).target === 'object' &&
    (e as { target: unknown }).target !== null
  );
};

/**
 * Generic React Hook to manage state values for input fields, forms, and custom controls.
 * Compatible with React's `useState<T>`, supporting multiple data types (string, number, boolean, objects)
 * as well as direct value updates and special character filtering.
 *
 * @param defaultValue Initial value of the field
 * @param specialCharsAllow Boolean flag or custom RegExp pattern for filtering characters in strings
 * @returns [value, setValue, handleInputValue] tuple with object property access (.value, .setValue, .handleInputValue)
 */
export function useInputField(): UseInputFieldResult<string>;
export function useInputField<T>(
  defaultValue: T,
  specialCharsAllow?: boolean | RegExp,
): UseInputFieldResult<T>;
export function useInputField<T>(
  defaultValue: T = '' as unknown as T,
  specialCharsAllow: boolean | RegExp = true,
): UseInputFieldResult<T> {
  const [value, setValue] = useState<T>(defaultValue);

  const handleInputValue = useCallback(
    (e?: InputChangeEvent<T>) => {
      if (e === undefined) {
        setValue(defaultValue);
        return;
      }

      if (typeof e === 'function') {
        setValue(e as (prev: T) => T);
        return;
      }

      let nextValue: unknown;

      if (isEventObject(e)) {
        const target = e.target;
        if (target.type === 'checkbox' && typeof target.checked === 'boolean') {
          nextValue = target.checked;
        } else if (
          target.type === 'number' &&
          typeof target.valueAsNumber === 'number' &&
          !Number.isNaN(target.valueAsNumber)
        ) {
          nextValue = target.valueAsNumber;
        } else {
          nextValue = target.value;
        }
      } else {
        nextValue = e;
      }

      if (typeof nextValue === 'string') {
        if (specialCharsAllow instanceof RegExp) {
          nextValue = nextValue.replace(specialCharsAllow, '');
        } else if (!specialCharsAllow) {
          nextValue = nextValue.replace(/[^\w\s]/gi, '');
        }
      }

      setValue(nextValue as T);
    },
    [defaultValue, specialCharsAllow],
  );

  const result = [value, setValue, handleInputValue] as unknown as UseInputFieldResult<T>;
  result.value = value;
  result.setValue = setValue;
  result.handleInputValue = handleInputValue;

  return result;
}

export default useInputField;

// Regex Expressions to handle Special Characters depending on UseCase
/*
 * Replaces all Special Characters:
 *    val.replace(/[^\w\s]/gi, "")
 * Replaces all Special Characters Except Comma(,):
 *    val.replace(/[^\w\s,]/gi, "")
 * Allows only Numeric Digits and Comma(,):
 *    val.replace(/[^0-9\.,]/g, "")
 *
 **/
