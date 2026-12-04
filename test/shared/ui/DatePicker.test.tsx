import type { ReactElement } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import viVN from 'antd/locale/vi_VN';
import dayjs from 'dayjs';
import { describe, expect, it, vi } from 'vitest';

import { appTheme } from '@config/theme';
import { FieldError, focusFirstFieldError } from '@shared/components/FieldError';
import * as SharedUI from '@shared/ui';
import { ConfigProvider, Form } from '@shared/ui';

type SharedDatePickerComponent = React.FC<Record<string, unknown>> & {
  RangePicker: React.FC<Record<string, unknown>>;
};

function getDatePicker(): SharedDatePickerComponent {
  const picker = (SharedUI as Record<string, unknown>).DatePicker as SharedDatePickerComponent | undefined;
  expect(picker, 'DatePicker must be exported from @shared/ui').toBeDefined();
  return picker!;
}

function renderWithProvider(ui: ReactElement) {
  return render(
    <ConfigProvider locale={viVN} theme={appTheme}>
      {ui}
    </ConfigProvider>,
  );
}

describe('@shared/ui DatePicker (Đợt 1 — TDD)', () => {
  it('exports DatePicker and DatePicker.RangePicker from @shared/ui', () => {
    const DatePicker = getDatePicker();
    expect(DatePicker).toBeDefined();
    expect(DatePicker.RangePicker).toBeDefined();
  });

  describe('Single date (Đơn ngày — DD/MM/YYYY & string YYYY-MM-DD round-trip)', () => {
    it('formats YYYY-MM-DD string value as DD/MM/YYYY in the input', () => {
      const DatePicker = getDatePicker();
      renderWithProvider(
        <DatePicker
          id="expectedOn"
          aria-label="Ngày giao hàng dự kiến"
          value="2026-12-04"
          onChange={vi.fn()}
        />,
      );

      const input = screen.getByLabelText('Ngày giao hàng dự kiến');
      expect(input).toHaveValue('04/12/2026');
    });

    it('accepts Dayjs value and displays DD/MM/YYYY', () => {
      const DatePicker = getDatePicker();
      renderWithProvider(
        <DatePicker
          aria-label="Ngày sản xuất"
          value={dayjs('2026-08-19')}
          onChange={vi.fn()}
        />,
      );

      expect(screen.getByLabelText('Ngày sản xuất')).toHaveValue('19/08/2026');
    });

    it('preserves calendar date in Asia/Saigon without shifting backward at midnight/early morning', () => {
      const DatePicker = getDatePicker();
      renderWithProvider(
        <DatePicker
          aria-label="Ngày chứng từ"
          value="2026-12-01T00:30:00+07:00"
          onChange={vi.fn()}
        />,
      );

      // Must NOT shift to 30/11/2026 as UTC toISOString() would
      expect(screen.getByLabelText('Ngày chứng từ')).toHaveValue('01/12/2026');
    });

    it('emits YYYY-MM-DD string when user picks a date from calendar popup in string mode', async () => {
      const DatePicker = getDatePicker();
      const onChange = vi.fn();

      renderWithProvider(
        <DatePicker
          aria-label="Ngày cần hàng"
          value="2026-12-04"
          onChange={onChange}
        />,
      );

      const input = screen.getByLabelText('Ngày cần hàng');
      fireEvent.mouseDown(input);
      fireEvent.click(input);

      const cell = await waitFor(() => {
        const el = document.querySelector<HTMLElement>('td[title="2026-12-15"]');
        expect(el).not.toBeNull();
        return el!;
      });
      fireEvent.click(cell);

      expect(onChange).toHaveBeenCalled();
      const firstArg = onChange.mock.calls[0][0];
      const normalized = dayjs.isDayjs(firstArg) ? firstArg.format('YYYY-MM-DD') : firstArg;
      expect(normalized).toBe('2026-12-15');
    });

    it('supports clearing value and calls onChange with empty/null', () => {
      const DatePicker = getDatePicker();
      const onChange = vi.fn();

      const { container } = renderWithProvider(
        <DatePicker
          aria-label="Ngày dự kiến"
          value="2026-12-04"
          allowClear
          onChange={onChange}
        />,
      );

      const clearBtn = container.querySelector('.ant-picker-clear');
      expect(clearBtn).not.toBeNull();
      fireEvent.mouseDown(clearBtn!);
      fireEvent.mouseUp(clearBtn!);
      fireEvent.click(clearBtn!);

      expect(onChange).toHaveBeenCalled();
      const firstArg = onChange.mock.calls[0][0];
      expect(firstArg === '' || firstArg === null || firstArg === undefined).toBe(true);
    });
  });

  describe('Constraints (minDate / maxDate -> disabledDate)', () => {
    it('disables dates earlier than minDate while keeping minDate selectable', async () => {
      const DatePicker = getDatePicker();
      renderWithProvider(
        <DatePicker
          aria-label="Ngày cần hàng"
          value="2026-12-10"
          minDate="2026-12-10"
          onChange={vi.fn()}
        />,
      );

      const input = screen.getByLabelText('Ngày cần hàng');
      fireEvent.mouseDown(input);
      fireEvent.click(input);

      await waitFor(() => {
        const beforeCell = document.querySelector('td[title="2026-12-09"]');
        const minCell = document.querySelector('td[title="2026-12-10"]');
        expect(beforeCell).toHaveClass('ant-picker-cell-disabled');
        expect(minCell).not.toHaveClass('ant-picker-cell-disabled');
      });
    });

    it('disables dates later than maxDate while keeping maxDate selectable', async () => {
      const DatePicker = getDatePicker();
      renderWithProvider(
        <DatePicker
          aria-label="Ngày sản xuất"
          value="2026-12-10"
          maxDate="2026-12-10"
          onChange={vi.fn()}
        />,
      );

      const input = screen.getByLabelText('Ngày sản xuất');
      fireEvent.mouseDown(input);
      fireEvent.click(input);

      await waitFor(() => {
        const maxCell = document.querySelector('td[title="2026-12-10"]');
        const afterCell = document.querySelector('td[title="2026-12-11"]');
        expect(maxCell).not.toHaveClass('ant-picker-cell-disabled');
        expect(afterCell).toHaveClass('ant-picker-cell-disabled');
      });
    });
  });

  describe('Accessibility & Validation (FieldError + Form.Item)', () => {
    it('forwards id, aria-label, aria-required, aria-invalid, and aria-describedby to the inner input', () => {
      const DatePicker = getDatePicker();

      renderWithProvider(
        <div>
          <label htmlFor="neededOn">Ngày cần hàng</label>
          <FieldError error="Chọn ngày cần hàng.">
            {(aria) => (
              <DatePicker
                {...aria}
                id="neededOn"
                aria-label="Ngày cần hàng"
                aria-required="true"
                status="error"
                value=""
                onChange={vi.fn()}
              />
            )}
          </FieldError>
        </div>,
      );

      const input = screen.getByLabelText('Ngày cần hàng');
      expect(input).toHaveAttribute('id', 'neededOn');
      expect(input).toHaveAttribute('aria-required', 'true');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(input).toHaveAccessibleDescription('Chọn ngày cần hàng.');
    });

    it('works with focusFirstFieldError when wrapped in FieldError', async () => {
      const DatePicker = getDatePicker();

      const { container } = renderWithProvider(
        <FieldError error="Ngày giao không hợp lệ.">
          {(aria) => (
            <DatePicker
              {...aria}
              id="expectedDate"
              aria-label="Ngày giao dự kiến"
              value=""
              onChange={vi.fn()}
            />
          )}
        </FieldError>,
      );

      // JSDOM returns empty DOMRectList unless mocked
      const fieldWrapper = container.querySelector<HTMLElement>('[data-invalid-field]');
      expect(fieldWrapper).not.toBeNull();
      vi.spyOn(fieldWrapper!, 'getClientRects').mockReturnValue([
        { width: 100, height: 40 } as DOMRect,
      ] as unknown as DOMRectList);

      focusFirstFieldError(container);

      await waitFor(() => {
        expect(document.activeElement).toBe(screen.getByLabelText('Ngày giao dự kiến'));
      });
    });

    it('integrates cleanly inside Ant Design Form.Item with string initialValues', () => {
      const DatePicker = getDatePicker();

      renderWithProvider(
        <Form initialValues={{ manufacturedOn: '2026-11-20' }}>
          <Form.Item name="manufacturedOn" label="Ngày sản xuất">
            <DatePicker aria-label="Ngày sản xuất" />
          </Form.Item>
        </Form>,
      );

      expect(screen.getByLabelText('Ngày sản xuất')).toHaveValue('20/11/2026');
    });
  });

  describe('DatePicker.RangePicker (Khoảng ngày & Presets tiếng Việt)', () => {
    it('renders string tuple [from, to] formatted as DD/MM/YYYY', () => {
      const { RangePicker } = getDatePicker();

      const { container } = renderWithProvider(
        <RangePicker
          value={['2026-12-01', '2026-12-04']}
          onChange={vi.fn()}
        />,
      );

      const inputs = container.querySelectorAll<HTMLInputElement>('input');
      expect(inputs).toHaveLength(2);
      expect(inputs[0]).toHaveValue('01/12/2026');
      expect(inputs[1]).toHaveValue('04/12/2026');
    });

    it('displays Vietnamese presets (Hôm nay, 7 ngày qua, 30 ngày qua, Tháng này, Tháng trước)', async () => {
      const { RangePicker } = getDatePicker();
      const onChange = vi.fn();

      const { container } = renderWithProvider(
        <RangePicker value={[null, null]} onChange={onChange} />,
      );

      const firstInput = container.querySelector<HTMLInputElement>('input')!;
      fireEvent.mouseDown(firstInput);
      fireEvent.click(firstInput);

      for (const presetLabel of ['Hôm nay', '7 ngày qua', '30 ngày qua', 'Tháng này', 'Tháng trước']) {
        expect(await screen.findByText(presetLabel)).toBeInTheDocument();
      }

      fireEvent.click(screen.getByText('Hôm nay'));
      expect(onChange).toHaveBeenCalled();
    });
  });

  describe('DateTime (showTime — DD/MM/YYYY HH:mm & HH:mm:ss)', () => {
    it('formats YYYY-MM-DDTHH:mm as DD/MM/YYYY HH:mm when showTime is enabled', () => {
      const DatePicker = getDatePicker();

      renderWithProvider(
        <DatePicker
          aria-label="Thời điểm kiểm kho dự kiến"
          showTime
          value="2026-12-04T14:35"
          onChange={vi.fn()}
        />,
      );

      expect(screen.getByLabelText('Thời điểm kiểm kho dự kiến')).toHaveValue('04/12/2026 14:35');
    });

    it('supports seconds format DD/MM/YYYY HH:mm:ss for DirectSales step={1}', () => {
      const DatePicker = getDatePicker();

      renderWithProvider(
        <DatePicker
          aria-label="Thời điểm khách nhận"
          showTime={{ format: 'HH:mm:ss' }}
          format="DD/MM/YYYY HH:mm:ss"
          value="2026-12-04T14:35:09"
          onChange={vi.fn()}
        />,
      );

      expect(screen.getByLabelText('Thời điểm khách nhận')).toHaveValue('04/12/2026 14:35:09');
    });
  });

  describe('Month picker (picker="month" — MM/YYYY ↔ YYYY-MM)', () => {
    it('formats YYYY-MM value as MM/YYYY', () => {
      const DatePicker = getDatePicker();

      renderWithProvider(
        <DatePicker
          picker="month"
          aria-label="Kỳ kiểm kê"
          value="2026-12"
          onChange={vi.fn()}
        />,
      );

      expect(screen.getByLabelText('Kỳ kiểm kê')).toHaveValue('12/2026');
    });
  });
});
