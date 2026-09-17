import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ChoiceInput, type ChoiceOption } from './ChoiceInput';

const options: ChoiceOption<'A' | 'B'>[] = [
  { value: 'A', label: 'Một' },
  { value: 'B', label: 'Hai' },
];

describe('ChoiceInput', () => {
  it('disables the selected option and keeps the others clickable', () => {
    render(<ChoiceInput label="Loại" options={options} value="A" onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Một' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Hai' })).toBeEnabled();
  });

  it('reports the clicked option', async () => {
    const onChange = vi.fn();
    render(<ChoiceInput label="Loại" options={options} value="A" onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Hai' }));
    expect(onChange).toHaveBeenCalledWith('B');
  });

  it('keeps the label and the buttons inside one framed group', () => {
    render(<ChoiceInput label="Loại" options={options} value="A" onChange={vi.fn()} />);
    const group = screen.getByRole('group', { name: 'Loại' });
    expect(within(group).getByText('Loại')).toBeInTheDocument();
    expect(within(group).getAllByRole('button')).toHaveLength(2);
  });
});
