import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CartonQtyInput, formatCartons, joinCartons, splitCartons } from '@shared/components/CartonQtyInput';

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

  it('formats read-only text and falls back without a carton size', () => {
    expect(formatCartons('435', 40, 'Viên')).toBe('10 Thùng + 35 Viên');
    expect(formatCartons('80', 40, 'Viên')).toBe('2 Thùng');
    expect(formatCartons('0', 40, 'Viên')).toBe('0 Viên');
    expect(formatCartons('435', undefined, 'Viên')).toBe('435 Viên');
  });

  // QĐ-02: one shared "X Thùng + Y Viên" text, with Vietnamese digit grouping.
  it('groups thousands in both parts and in the base-unit fallback', () => {
    expect(formatCartons('43500', 40, 'Viên')).toBe('1.087 Thùng + 20 Viên');
    expect(formatCartons('48000', 40, 'Viên')).toBe('1.200 Thùng');
    expect(formatCartons('12345', undefined, 'Viên')).toBe('12.345 Viên');
    expect(formatCartons('2.5', 6, 'Viên')).toBe('2,5 Viên');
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
