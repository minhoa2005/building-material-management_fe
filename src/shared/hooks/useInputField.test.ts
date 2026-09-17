import { act, renderHook } from '@testing-library/react';
import type { ChangeEvent } from 'react';
import { describe, expect, it } from 'vitest';

import { useInputField } from './useInputField';

describe('useInputField', () => {
  describe('string data type', () => {
    it('initializes with default value', () => {
      const { result } = renderHook(() => useInputField('initial'));
      expect(result.current[0]).toBe('initial');
      expect(result.current.value).toBe('initial');
    });

    it('initializes with empty string by default', () => {
      const { result } = renderHook(() => useInputField());
      expect(result.current[0]).toBe('');
    });

    it('updates value on handleInputValue with specialCharsAllow = true', () => {
      const { result } = renderHook(() => useInputField('', true));

      act(() => {
        result.current.handleInputValue({
          target: { value: 'Hello @World! 123' },
        } as ChangeEvent<HTMLInputElement>);
      });

      expect(result.current[0]).toBe('Hello @World! 123');
    });

    it('filters special characters when specialCharsAllow = false', () => {
      const { result } = renderHook(() => useInputField('', false));

      act(() => {
        result.current.handleInputValue({
          target: { value: 'Hello @World! 123' },
        } as ChangeEvent<HTMLInputElement>);
      });

      expect(result.current[0]).toBe('Hello World 123');
    });

    it('filters with custom RegExp pattern', () => {
      // Replaces all special characters except comma
      const { result } = renderHook(() => useInputField('', /[^\w\s,]/gi));

      act(() => {
        result.current.handleInputValue('Hello, @World! 123');
      });

      expect(result.current[0]).toBe('Hello, World 123');
    });
  });

  describe('number data type', () => {
    it('handles numeric direct value (e.g. Ant Design InputNumber)', () => {
      const { result } = renderHook(() => useInputField<number>(0));

      act(() => {
        result.current.handleInputValue(42);
      });

      expect(result.current[0]).toBe(42);
      expect(typeof result.current[0]).toBe('number');
    });

    it('handles HTML input type="number" with valueAsNumber', () => {
      const { result } = renderHook(() => useInputField<number>(0));

      act(() => {
        result.current.handleInputValue({
          target: { type: 'number', value: '100', valueAsNumber: 100 },
        });
      });

      expect(result.current[0]).toBe(100);
    });
  });

  describe('boolean data type', () => {
    it('handles direct boolean (e.g. Ant Design Switch)', () => {
      const { result } = renderHook(() => useInputField(false));

      act(() => {
        result.current.handleInputValue(true);
      });

      expect(result.current[0]).toBe(true);
    });

    it('handles checkbox event (e.target.checked)', () => {
      const { result } = renderHook(() => useInputField(false));

      act(() => {
        result.current.handleInputValue({
          target: { type: 'checkbox', checked: true },
        });
      });

      expect(result.current[0]).toBe(true);
    });
  });

  describe('objects, arrays and functional updates', () => {
    it('handles complex object state', () => {
      interface UserFilter {
        keyword: string;
        page: number;
      }
      const initial: UserFilter = { keyword: '', page: 1 };
      const { result } = renderHook(() => useInputField<UserFilter>(initial));

      act(() => {
        result.current.handleInputValue({ keyword: 'test', page: 2 });
      });

      expect(result.current[0]).toEqual({ keyword: 'test', page: 2 });
    });

    it('supports functional updates like standard useState', () => {
      const { result } = renderHook(() => useInputField<number>(10));

      act(() => {
        result.current.handleInputValue((prev) => prev + 5);
      });

      expect(result.current[0]).toBe(15);
    });

    it('resets to defaultValue when handleInputValue is called without arguments', () => {
      const { result } = renderHook(() => useInputField('default'));

      act(() => {
        result.current.handleInputValue('changed');
      });
      expect(result.current[0]).toBe('changed');

      act(() => {
        result.current.handleInputValue();
      });
      expect(result.current[0]).toBe('default');
    });

    it('allows direct state update via setValue', () => {
      const { result } = renderHook(() => useInputField(100));

      act(() => {
        result.current.setValue(200);
      });

      expect(result.current[0]).toBe(200);
    });
  });
});
