import { describe, expect, it } from 'vitest';
import { formatCsv } from '@shared/lib/download';

describe('formatCsv', () => {
  it('preserves Vietnamese, separators and quotes, and prevents spreadsheet formulas', () => {
    expect(formatCsv([['Nhà cung cấp', 'A,"B"\nC', ' =1+2', '@SUM(A1)', -10], ['dòng 2', 12]]))
      .toBe('\uFEFF"Nhà cung cấp","A,""B""\nC","\' =1+2","\'@SUM(A1)","-10"\r\n"dòng 2","12"');
  });
});
