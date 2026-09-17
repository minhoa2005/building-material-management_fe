import { describe, expect, it } from 'vitest';

import { formatCurrency, formatOracleDate, stripHtml } from './format';

describe('stripHtml', () => {
  it('removes tags and trims', () => {
    expect(stripHtml('<b>Chi nhánh Hà Nội</b>')).toBe('Chi nhánh Hà Nội');
    expect(stripHtml('  <span class="x">A</span> ')).toBe('A');
  });

  it('returns an empty string for nullish or empty input', () => {
    expect(stripHtml()).toBe('');
    expect(stripHtml(null)).toBe('');
    expect(stripHtml('')).toBe('');
  });
});

describe('formatCurrency', () => {
  it('formats numbers in the Vietnamese grouping with a đ suffix', () => {
    expect(formatCurrency(35_000_000)).toBe('35.000.000 đ');
    expect(formatCurrency('120000000')).toBe('120.000.000 đ');
  });

  it('falls back to zero for nullish, empty and non-numeric input', () => {
    expect(formatCurrency()).toBe('0 đ');
    expect(formatCurrency(null)).toBe('0 đ');
    expect(formatCurrency('')).toBe('0 đ');
    expect(formatCurrency('abc')).toBe('0 đ');
  });
});

describe('formatOracleDate', () => {
  it('converts yyyymmdd to dd/mm/yyyy', () => {
    expect(formatOracleDate('20260815')).toBe('15/08/2026');
  });

  it('blanks the 30000101 sentinel and other "no date" values', () => {
    expect(formatOracleDate('30000101')).toBe('');
    expect(formatOracleDate('01/01/3000')).toBe('');
    expect(formatOracleDate('0')).toBe('');
    expect(formatOracleDate(null)).toBe('');
    expect(formatOracleDate(undefined)).toBe('');
  });

  it('passes through a value that is not an 8-digit string', () => {
    expect(formatOracleDate('15/08/2026')).toBe('15/08/2026');
  });

  it('normalises input the same way the old private helper did', () => {
    // leading whitespace
    expect(formatOracleDate(' 20260815')).toBe('15/08/2026');
    // sentinel with trailing whitespace
    expect(formatOracleDate('30000101 ')).toBe('');
    // HTML-wrapped value
    expect(formatOracleDate('<b>20260815</b>')).toBe('15/08/2026');
    // numeric (non-string) input
    expect(formatOracleDate(20260815)).toBe('15/08/2026');
  });
});
