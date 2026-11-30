import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ImportPreviewTable, type ImportColumn, type RowResult } from '@shared/components/ImportPreviewTable';
import type { ImportRow } from '@shared/lib/excelImport';

afterEach(cleanup);

type ColKey = 'sku' | 'qty';
const columns: ImportColumn<ColKey>[] = [
  { key: 'sku', title: 'SKU', required: true },
  { key: 'qty', title: 'Số lượng', required: true, input: 'number' },
];

describe('ImportPreviewTable', () => {
  it('displays cell errors with icon/text >= 12px and notifies parent on edit and delete', () => {
    const rows: ImportRow<ColKey>[] = [
      { _key: 'k1', rowNo: 2, values: { sku: 'SP-01', qty: '0' } },
      { _key: 'k2', rowNo: 3, values: { sku: 'SP-02', qty: '5' } },
    ];
    const resultsByKey: Record<string, RowResult> = {
      k1: { status: 'ERROR', errors: [{ field: 'qty', message: 'Số lượng phải > 0' }] },
      k2: { status: 'OK', errors: [] },
    };
    const onChange = vi.fn();

    render(
      <ImportPreviewTable
        columns={columns}
        rows={rows}
        resultsByKey={resultsByKey}
        onChange={onChange}
      />,
    );

    const errText = screen.getByText('Giá trị không hợp lệ');
    expect(errText).toBeInTheDocument();
    expect(errText.closest('div')).toHaveClass('text-sm');

    const qtyInput = screen.getByRole('textbox', { name: 'Dòng 2, Số lượng' });
    fireEvent.change(qtyInput, { target: { value: '10' } });
    expect(onChange).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ _key: 'k1', values: { sku: 'SP-01', qty: '10' } })]),
      { type: 'edit', key: 'k1', field: 'qty' },
    );

    fireEvent.click(screen.getByRole('button', { name: 'Xóa dòng 2' }));
    expect(onChange).toHaveBeenCalledWith(
      [expect.objectContaining({ _key: 'k2' })],
      { type: 'delete', key: 'k1' },
    );
  });
});
