import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CartonQtyInput, formatCartons, joinCartons, splitCartons } from './CartonQtyInput';

describe('carton quantity helpers', () => {
  it('splits and joins exactly', () => {
    expect(splitCartons('435', 40)).toEqual({ cartons: '10', loose: '35' });
    expect(splitCartons('14', 4)).toEqual({ cartons: '3', loose: '2' });
    expect(splitCartons('2.5', 6)).toEqual({ cartons: '0', loose: '2.5' });
    expect(joinCartons('10', '35', 40)).toBe('435');
    expect(joinCartons('', '7', 40)).toBe('7');
    expect(joinCartons('3', '', 7)).toBe('21');
  });
  it('rejects invalid parts instead of guessing', () => {
    expect(joinCartons('1.5', '2', 40)).toBe('');
    expect(joinCartons('', '', 40)).toBe('');
    expect(joinCartons('2', '1', undefined)).toBe('');
  });
  it('accepts fractional cartons only when the outbound flow opts in, with exact base conversion', () => {
    expect(joinCartons('1.5', '', '4', true)).toBe('6');
    expect(joinCartons('1.5', '1', '4', true)).toBe('7');
    expect(joinCartons('1.5', '', '4')).toBe('');
    expect(joinCartons('0.000001', '', '0.000001', true)).toBe('');
  });
  it('formats read-only text and falls back without a carton size', () => {
    expect(formatCartons('435', 40, 'Viên')).toBe('10 Thùng + 35 Viên');
    expect(formatCartons('80', 40, 'Viên')).toBe('2 Thùng');
    expect(formatCartons('0', 40, 'Viên')).toBe('0 Viên');
    expect(formatCartons('435', undefined, 'Viên')).toBe('435 Viên');
  });
});

function Harness({ perCarton }: { perCarton?: number }) {
  const [value, setValue] = useState('435');
  return <><CartonQtyInput label="SL" value={value} perCarton={perCarton} baseUnit="Viên" onChange={setValue} /><output>{value}</output></>;
}

describe('CartonQtyInput', () => {
  it('reports the total in base units and does not renormalise while typing', () => {
    render(<Harness perCarton={40} />);
    expect(screen.getByLabelText('SL - số Thùng')).toHaveValue('10');
    expect(screen.getByLabelText('SL - số Viên lẻ')).toHaveValue('35');
    fireEvent.change(screen.getByLabelText('SL - số Viên lẻ'), { target: { value: '50' } });
    expect(screen.getByRole('status')).toHaveTextContent('450');
    expect(screen.getByLabelText('SL - số Viên lẻ')).toHaveValue('50');
  });
  it('shows only the base-unit field when the lot has no carton size', () => {
    render(<Harness />);
    expect(screen.queryByLabelText('SL - số Thùng')).toBeNull();
    expect(screen.getByLabelText('SL - số Viên lẻ')).toHaveValue('435');
  });
});
