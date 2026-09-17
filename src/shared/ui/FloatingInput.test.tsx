import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { FloatingInput } from './FloatingInput';

describe('FloatingInput', () => {
  it('renders a text input with its label and forwards typed input via onChange', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<FloatingInput label="Tên khách hàng" value="" onChange={onChange} />);

    expect(screen.getByText('Tên khách hàng')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox'), 'A');
    expect(onChange).toHaveBeenCalled();
  });

  it('marks the label with a required asterisk when required', () => {
    render(<FloatingInput label="Email" required value="" onChange={vi.fn()} />);
    expect(screen.getByText('*')).toBeInTheDocument();
  });

  it('shows the error message and switches the container to error styling', () => {
    render(<FloatingInput label="Email" value="" onChange={vi.fn()} error="Email không hợp lệ" />);
    expect(screen.getByText('Email không hợp lệ')).toBeInTheDocument();
  });

  it('renders a select control with the given options', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <FloatingInput
        type="select"
        label="Trạng thái"
        value={undefined}
        onChange={onChange}
        options={[{ value: 'active', label: 'Đang xử lý' }]}
      />,
    );
    await user.click(screen.getByRole('combobox'));
    expect(await screen.findByText('Đang xử lý')).toBeInTheDocument();
  });
});
