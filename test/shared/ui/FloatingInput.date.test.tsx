import type { ReactElement } from 'react';
import { render, screen } from '@testing-library/react';
import viVN from 'antd/locale/vi_VN';
import dayjs from 'dayjs';
import { describe, expect, it, vi } from 'vitest';

import { appTheme } from '@config/theme';
import { ConfigProvider, FloatingInput } from '@shared/ui';

function renderWithProvider(ui: ReactElement) {
  return render(
    <ConfigProvider locale={viVN} theme={appTheme}>
      {ui}
    </ConfigProvider>,
  );
}

describe('FloatingInput date & date-range synchronization (Nhóm 0 #4)', () => {
  it('renders type="date" from ISO YYYY-MM-DD, DD/MM/YYYY, and Dayjs values as DD/MM/YYYY', () => {
    const { rerender } = renderWithProvider(
      <FloatingInput type="date" label="Ngày giao" value="2026-12-04" onChange={vi.fn()} />,
    );
    expect(screen.getByLabelText('Ngày giao')).toHaveValue('04/12/2026');

    rerender(
      <ConfigProvider locale={viVN} theme={appTheme}>
        <FloatingInput type="date" label="Ngày giao" value="05/12/2026" onChange={vi.fn()} />
      </ConfigProvider>,
    );
    expect(screen.getByLabelText('Ngày giao')).toHaveValue('05/12/2026');

    rerender(
      <ConfigProvider locale={viVN} theme={appTheme}>
        <FloatingInput type="date" label="Ngày giao" value={dayjs('2026-12-06')} onChange={vi.fn()} />
      </ConfigProvider>,
    );
    expect(screen.getByLabelText('Ngày giao')).toHaveValue('06/12/2026');
  });

  it('converts string tuple values in type="date-range" using toDayjs and renders DD/MM/YYYY', () => {
    const { container } = renderWithProvider(
      <FloatingInput
        type="date-range"
        label="Khoảng ngày"
        value={['2026-12-01', '2026-12-04']}
        onChange={vi.fn()}
      />,
    );

    const inputs = container.querySelectorAll<HTMLInputElement>('input');
    expect(inputs).toHaveLength(2);
    expect(inputs[0]).toHaveValue('01/12/2026');
    expect(inputs[1]).toHaveValue('04/12/2026');
  });

  it('converts string tuple defaultValue in type="date-range" safely without throwing', () => {
    const { container } = renderWithProvider(
      <FloatingInput
        type="date-range"
        label="Khoảng mặc định"
        defaultValue={['2026-11-10', '2026-11-20']}
        onChange={vi.fn()}
      />,
    );

    const inputs = container.querySelectorAll<HTMLInputElement>('input');
    expect(inputs).toHaveLength(2);
    expect(inputs[0]).toHaveValue('10/11/2026');
    expect(inputs[1]).toHaveValue('20/11/2026');
  });

  it('uses Vietnamese range placeholders ["Từ ngày", "Đến ngày"] by default', () => {
    const { container } = renderWithProvider(
      <FloatingInput type="date-range" label="Khoảng ngày" value={null} onChange={vi.fn()} />,
    );

    const inputs = container.querySelectorAll<HTMLInputElement>('input');
    expect(inputs[0]).toHaveAttribute('placeholder', 'Từ ngày');
    expect(inputs[1]).toHaveAttribute('placeholder', 'Đến ngày');
  });
});
